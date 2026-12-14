(() => {
  if (parent === window) return;
  const expectedOrigin = location.protocol === 'file:' ? 'null' : location.origin;
  const postOrigin = expectedOrigin === 'null' ? '*' : expectedOrigin;
  const scenario = new URLSearchParams(location.search).get('demo');
  const homePreview = scenario === 'home-preview';
  const deviceSetup = scenario === 'device-setup';
  const pumping = scenario === 'pumping';
  const pumpingReport = scenario === 'pumping-report';
  const find = selector => document.querySelector(selector);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = progress => progress * progress * (3 - 2 * progress);
  let playback = 0;
  let initialized = false;
  let awaitingGuide = false;

  if (pumpingReport) {
    // Feed a scripted recognition result through the real voice entry UI.
    window.SpeechRecognition = class {
      start() { this.onaudiostart?.(); }
      stop() {
        const result = [{transcript:'左边 101 毫升，右边 130 毫升'}];
        result.isFinal = true;
        this.onresult?.({resultIndex:0, results:[result]});
        this.onend?.();
      }
      abort() {}
    };
  }

  const style = document.createElement('style');
  style.textContent = `
    .demo-trigger-root { display:none !important; }
    #demo .beginner-guide [data-guide-next]:focus-visible { outline:none; }
    .report-demo-tap {
      position:fixed; z-index:20000; width:22px; height:22px; margin:-11px;
      border:2px solid white; border-radius:50%; background:#9f385b;
      box-shadow:0 0 0 4px #9f385b48; pointer-events:none;
      animation:report-demo-pulse 450ms ease-out both;
    }
    @keyframes report-demo-pulse {
      from { scale:.55; opacity:.9; }
      55% { scale:1.08; opacity:1; }
      to { scale:1.4; opacity:0; }
    }
    .report-demo-drag {
      position:fixed; z-index:20000; top:0; left:0; width:26px; height:26px;
      margin:-13px; border:2px solid white; border-radius:50%;
      background:#9f385bcc; box-shadow:0 0 0 4px #9f385b48; pointer-events:none;
    }
    #demo .beginner-guide [data-guide-skip].report-skip-target {
      background:#fbe7ee; color:#770523; border-color:#ae5873;
      box-shadow:0 0 0 4px #ee9ca746;
    }
    #demo .beginner-guide [data-guide-skip].report-skip-pressed {
      background:#770523; color:white; transform:scale(.92);
    }
    @media (prefers-reduced-motion:no-preference) {
      #demo .beginner-guide .report-skip-target { transition:background .16s ease, transform .16s ease; }
      #demo .beginner-guide.report-guide-exit { animation:report-guide-exit .24s ease-out both; }
    }
    @keyframes report-guide-exit { to { opacity:0; } }
    @media (prefers-reduced-motion:reduce) { .report-demo-tap { display:none; } }
  `;
  document.head.append(style);

  function post(type, step) {
    parent.postMessage({type, step}, postOrigin);
  }

  function camera(zoom = 1, {left: x, top: y, width, height} = {}) {
    parent.postMessage({type:'report-demo-camera', camera:zoom === 1 ? null : {x,y,width,height,zoom}}, postOrigin);
  }

  function focusOn(target, zoom) {
    const element = typeof target === 'string' ? find(target) : target;
    if (!element) throw new Error('Missing demo focus: ' + target);
    camera(zoom, element.getBoundingClientRect());
  }

  function animate(duration, update) {
    const run = playback;
    if (reducedMotion.matches) {
      update(1);
      return;
    }
    const start = performance.now();
    function frame(now) {
      if (run !== playback) return;
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      if (update(progress) !== false && progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function complete() {
    camera();
    post('report-demo-complete');
  }

  function showPumpingControl() {
    Object.assign(state, {
      page:'control',
      modal:null,
      running:false,
      paused:false,
      timer:0,
      controlNotice:null
    });
    window.Air2PumpModels.select('v3-pro');
    window.v4View();
  }

  function showInitialState() {
    if (pumpingReport) return;
    if (homePreview) {
      find('.da-selection-toolbar [data-da="exit"]')?.click();
      if (location.hash !== '#v1/nudge') location.hash = 'v1/nudge';
      return;
    }
    if (pumping) {
      showPumpingControl();
      return;
    }
    find('.cozie-sheet-layer.is-open .cozie-sheet-close')?.click();
    if (deviceSetup) tap('[data-demo-device-assistant]', false);
    else window.PumpBeginnerGuide.start();
  }

  function showTap(button) {
    const rect = button.getBoundingClientRect();
    const pulse = document.createElement('span');
    pulse.className = 'report-demo-tap';
    pulse.style.left = rect.left + rect.width / 2 + 'px';
    pulse.style.top = rect.top + rect.height / 2 + 'px';
    document.body.append(pulse);
    setTimeout(() => pulse.remove(), 480);
  }

  function tap(selector, animate = true) {
    const button = find(selector);
    if (!button) throw new Error('Missing demo control: ' + selector);
    if (animate) showTap(button);
    button.click();
  }

  function reopenFromCozie(schedule, entry, jumpToGuide = false) {
    const rabbit = find(`.pump-control-header [data-cozie-guide-notice="${entry}"]`);
    if (!rabbit) throw new Error('Cozie notice button not found');
    if (!jumpToGuide) showTap(rabbit);
    rabbit.click();
    if (!jumpToGuide) post('report-demo-step', 2);
    schedule(jumpToGuide ? 750 : 1250, () => {
      find('.cozie-sheet-layer.is-open .cozie-sheet-frame')?.contentWindow.postMessage({type:'report-demo-locate-guide'}, postOrigin);
    });
    schedule(jumpToGuide ? 2350 : 4750, () => {
      const frame = find('.cozie-sheet-layer.is-open .cozie-sheet-frame');
      if (!frame) throw new Error('Cozie sheet did not open');
      awaitingGuide = true;
      frame.contentWindow.postMessage({type:'report-demo-click-guide'}, postOrigin);
      schedule(2000, () => {
        if (awaitingGuide) throw new Error('Cozie guide card did not open');
      });
    });
  }

  function playDeviceSetup(schedule, from) {
    function zoomTap(delay, selector, target, zoom, next) {
      schedule(delay, () => {
        focusOn(target, zoom);
        schedule(800, () => {
          tap(selector);
          camera();
          next?.();
        });
      });
    }

    if (from > 0) {
      tap('[data-da="welcome"]', false);
      tap('.da-actions [data-da="detail"]', false);
      tap('[data-da="last"]', false);
    }
    if (from > 1) {
      tap('.da-toolbar [data-da="skip"]', false);
      schedule(500, () => reopenFromCozie(schedule, 'device', from === 3));
      return;
    }

    const offset = from === 1 ? 9300 : 0;
    if (from === 0) {
      schedule(250, () => focusOn('.da-pump-card header > div', 1.35));
      zoomTap(3800, '[data-da="welcome"]', '.da-quick-guide', 1.22);
      schedule(6650, () => tap('.da-actions [data-da="detail"]'));
      schedule(8300, () => tap('[data-da="last"]'));
    }
    zoomTap(9800 - offset, '.da-toolbar [data-da="skip"]', '.da-toolbar [data-da="skip"]', 1.25, () => {
      post('report-demo-step', 1);
      schedule(1400, () => {
        const rabbit = find('.pump-control-header [data-cozie-guide-notice="device"]');
        if (rabbit) focusOn(rabbit, 1.36);
      });
      schedule(3200, () => camera());
      schedule(3850, () => reopenFromCozie(schedule, 'device'));
    });
  }

  function fastForwardPumpingClock(onComplete) {
    let clock = find('#demo .v3-pro-clock');
    const duration = 10000;
    const from = state.timer;
    const target = 30 * 60 + 1;
    const clockRate = window.Air2PumpModels.current().demoClockRate;
    const normalAdvance = clockRate * (duration / 1000);
    const fastAdvance = target - from - normalAdvance;

    animate(duration, progress => {
      // Ease in and out at the pump clock's usual rate.
      const next = Math.floor(from + normalAdvance * progress + fastAdvance * ease(progress));
      if (next > state.timer) {
        state.timer = next;
        if (!clock.isConnected) clock = find('#demo .v3-pro-clock');
        clock.textContent = time(next);
      }
      if (progress === 1) onComplete();
    });
  }

  function playPumping(schedule, from) {
    function showWarning(trigger, step) {
      if (!window.Air2DemoTriggers.trigger(trigger)) {
        throw new Error('Could not play pumping trigger: ' + trigger);
      }
      post('report-demo-step', step);
      schedule(350, () => focusOn('.pump-start-warning', 1.38));
    }

    function warnOverThirtyMinutes() {
      showWarning('start-over-30-minutes', 2);
      schedule(4350, () => camera());
      schedule(5350, () => {
        post('report-demo-step', 3);
        complete();
      });
    }

    if (from === 0) {
      post('report-demo-step', 0);
      schedule(450, () => focusOn('#demo [data-v4="start"]', 1.32));
      schedule(1250, () => {
        tap('#demo [data-v4="start"]');
        camera();
      });
      schedule(2100, () => focusOn('.pump-start-popup', 1.4));
      schedule(5250, () => camera());
    } else {
      tap('#demo [data-v4="start"]', false);
    }
    if (from <= 1) {
      const offset = from === 1 ? 5700 : 0;
      schedule(6650 - offset, () => showWarning('start-low-battery', 1));
      schedule(10750 - offset, () => camera());
      schedule(11600 - offset, () => fastForwardPumpingClock(() => schedule(0, warnOverThirtyMinutes)));
      schedule(12300 - offset, () => {
        if (!reducedMotion.matches) focusOn('#demo .v3-pro-clock', 1.42);
      });
      return;
    }
    state.timer = from === 3 ? 30 * 60 + 1 : 30 * 60 - 1;
    window.v4View();
    schedule(450, () => {
      if (from === 2) warnOverThirtyMinutes();
      else {
        if (!window.Air2DemoTriggers.trigger('start-over-30-minutes')) {
          throw new Error('Could not play pumping dismissal');
        }
        post('report-demo-step', 3);
        focusOn('.pump-start-warning', 1.35);
        schedule(900, () => {
          tap('[data-dismiss-pump-start-warning]');
          camera();
        });
        schedule(1600, complete);
      }
    });
  }

  function showPumpingReport() {
    find('.report-header [data-report="done"]')?.click();
    window.Air2PumpModels.select('air-2');
    Object.assign(state, {
      page:'control', modal:null, timer:0, running:true, paused:false,
      milkL:0, milkR:0, mode:'stimulation', auto:false, selectedProgram:null,
      stoppedSides:{l:false, r:false}, controlNotice:null, levelL:2, levelR:2,
      air2ActiveSessionId:'report-demo-sample', logOriginPage:null
    });
    const report = window.Air2Report;
    const duration = 18 * 60 + 38;
    const flow = [0,.04,.92,1.20,.94,1.03,.73,.63,.56,.49,.45,.38,.34,.29,.24,.19,.15,.09,.04,.07,.16,.41,.23,.13,.39,.22,.61,.37,.15,.27,.13,.08,.05,.03,.01,0];
    const total = flow.reduce((sum, value) => sum + value, 0);
    let volume = 0;
    report.start(state);
    flow.forEach((value, index) => {
      state.timer = Math.round(index * duration / (flow.length - 1));
      volume += value;
      state.milkL = 3.4 * volume / total;
      state.milkR = 4.4 * volume / total;
      if (index === 2 || index === 21) report.letdown(state);
      report.sample(state, true);
      if (index === 7 || index === 30) report.endLetdown(state, 'phase');
      if (index === 6 || index === 23) {
        state.mode = index === 6 ? 'expression' : 'mixed';
        state.levelL = state.levelR = index === 6 ? 4 : 3;
        report.sample(state);
      }
    });
    Object.assign(state, {running:false, modal:'log'});
    window.v4View();
  }

  function playPumpingReport(schedule, from) {
    const scroll = (selector, duration, onComplete = () => {}) => {
      const target = find(selector);
      if (!target) throw new Error('Missing pumping report section: ' + selector);
      const pane = target.closest('.report-scroll');
      const headerBottom = find('.air2-report .report-header').getBoundingClientRect().bottom;
      const start = pane.scrollTop;
      const end = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight,
        start + target.getBoundingClientRect().top - headerBottom - 14));
      animate(duration, progress => {
        if (!pane.isConnected) return false;
        pane.scrollTop = start + (end - start) * ease(progress);
        if (progress === 1) onComplete();
      });
    };
    showPumpingReport();
    const offset = [0, 3000, 7200, 12100, 19000][from];
    const step = (index, delay, action) => {
      if (index < from) return;
      schedule(delay - offset, () => {
        action?.();
        post('report-demo-step', index);
      });
    };
    step(0, 0);
    step(1, 3450, () => {
      focusOn('.air2-report .r47-log-wrap', 1.48);
      schedule(730, animatePumpingAmount);
      schedule(3000, () => camera());
    });
    step(2, 7650, () => {
      focusOn('.air2-report .r47-voice-icon', 1.45);
      schedule(720, () => tap('.air2-report .r47-voice-icon'));
      schedule(2450, () => {
        tap('.air2-report .r47-voice-icon');
        camera();
      });
    });
    step(3, 12550, () => {
      scroll('#report-preferences-title', 840, () => focusOn('.report-preference-chart', 1.24));
      schedule(2350, () => camera());
      schedule(3000, () => {
        const detail = find('.report-preference-detail');
        if (!detail.open) tap('.report-preference-detail > summary');
        const letdown = find('.report-letdown');
        if (!letdown.open) tap('.report-letdown > summary');
        scroll('.report-letdown', 760, () => focusOn(letdown, 1.22));
      });
      schedule(5350, () => camera());
    });
    step(4, 19450, () => {
      if (!find('.report-preference-detail').open) tap('.report-preference-detail > summary', false);
      scroll('.report-stages', 920, complete);
    });
  }

  function animatePumpingAmount() {
    const vessel = find('.air2-report [data-r47-vessel="l"]');
    if (!vessel) throw new Error('Missing left milk amount control');
    const setAmount = value => window.air2DragLogAmount(vessel, value);
    const target = 4.6;
    if (reducedMotion.matches) {
      setAmount(target);
      return;
    }
    const startAmount = state.milkL;
    const handle = vessel.querySelector('[data-r47-milk]').getBoundingClientRect();
    const x = handle.left + handle.width / 2;
    const y = handle.top + handle.height / 2;
    const scale = vessel.getBoundingClientRect().height / vessel.offsetHeight;
    const knobTop = () => parseFloat(vessel.style.getPropertyValue('--knob-top'));
    const startTop = knobTop();
    const marker = document.createElement('span');
    marker.className = 'report-demo-drag';
    marker.setAttribute('aria-hidden', 'true');
    document.body.append(marker);
    animate(1150, progress => {
      if (!vessel.isConnected) {
        marker.remove();
        return false;
      }
      setAmount(startAmount + (target - startAmount) * ease(progress));
      marker.style.transform = `translate3d(${x}px,${y + (knobTop() - startTop) * scale}px,0)`;
      if (progress === 1) marker.remove();
    });
  }

  function playHomePreview(schedule, from) {
    const reminderStart = () => find('#cozie-v1')?.shadowRoot?.querySelector('[data-home-action="add-device"]');

    if (from === 0) {
      schedule(1100, () => {
        focusOn(reminderStart()?.closest('.postpartum-reminder'), 1.26);
        post('report-demo-step', 0);
      });
    }
    const openAt = from === 0 ? 3000 : 0;
    schedule(openAt, () => {
      const start = reminderStart();
      if (!start) throw new Error('Add device reminder not found');
      if (from === 0) showTap(start);
      start.click();
      camera();
      post('report-demo-step', 1);
    });
    schedule(openAt + 700, () => focusOn('.da-selection-notice:not([hidden])', 1.27));
    schedule(openAt + 3750, () => {
      tap('[data-da="dismiss-selection-notice"]');
      camera();
    });
    schedule(openAt + 4700, complete);
  }

  function play(from = 0) {
    const run = ++playback;
    awaitingGuide = false;
    const schedule = (delay, action) => setTimeout(() => {
      if (run !== playback) return;
      try { action(); } catch (error) {
        playback++;
        post('report-demo-error');
        console.error(error);
      }
    }, delay);
    document.querySelectorAll('.report-demo-tap, .report-demo-drag').forEach(marker => marker.remove());
    camera();
    showInitialState();
    if (pumpingReport) {
      schedule(0, () => playPumpingReport(schedule, from));
      return;
    }
    if (homePreview) {
      post('report-demo-step', -1);
      schedule(0, () => playHomePreview(schedule, from));
      return;
    }
    if (pumping) {
      schedule(0, () => playPumping(schedule, from));
      return;
    }
    if (deviceSetup) {
      if (from === 0) post('report-demo-step', 0);
      schedule(0, () => playDeviceSetup(schedule, from));
      return;
    }
    if (from >= 2) {
      requestAnimationFrame(() => schedule(0, () => {
        tap('[data-guide-skip]', false);
        schedule(500, () => reopenFromCozie(schedule, 'pump', from === 3));
      }));
      return;
    }
    if (from === 0) post('report-demo-step', 0);
    schedule(from === 1 ? 400 : 3300, () => {
      const skip = find('[data-guide-skip]');
      if (!skip) throw new Error('Skip button not found');
      const guide = skip.closest('.beginner-guide');
      skip.classList.add('report-skip-target');
      post('report-demo-step', 1);
      focusOn(skip.closest('.beginner-guide-card'), 1.28);

      schedule(650, () => {
        showTap(skip);
        skip.classList.add('report-skip-pressed');
      });
      schedule(1050, () => guide.classList.add('report-guide-exit'));
      schedule(1290, () => {
        camera();
        skip.click();
        schedule(1550, () => {
          const rabbit = find('[data-cozie-guide-notice]');
          if (rabbit) focusOn(rabbit, 1.36);
        });
        schedule(3900, () => camera());
        schedule(4600, () => reopenFromCozie(schedule, 'pump'));
      });
    });
  }

  window.addEventListener('message', event => {
    if (event.origin !== expectedOrigin) return;
    const sheetFrame = find('.cozie-sheet-layer.is-open .cozie-sheet-frame');
    if (sheetFrame && event.source === sheetFrame.contentWindow && event.data?.type === 'report-demo-guide-location') {
      const rect = sheetFrame.getBoundingClientRect();
      const {x, y, width, height} = event.data;
      if ([x,y,width,height].every(Number.isFinite)) {
        camera(1.48, {left:rect.left + x * rect.width, top:rect.top + y * rect.height,
          width:width * rect.width, height:height * rect.height});
      }
      return;
    }
    if (event.source === find('.cozie-sheet-frame')?.contentWindow && event.data?.type === 'report-demo-guide-clicked' && awaitingGuide) {
      awaitingGuide = false;
      post('report-demo-step', 3);
      complete();
      return;
    }
    if (event.source !== parent) return;
    if (event.data?.type === 'report-demo-init') {
      if (!initialized) showInitialState();
      initialized = true;
      post('report-demo-ready');
    }
    if (event.data?.type === 'report-demo-play') play(event.data.step);
    if (event.data?.type === 'report-demo-stop') {
      playback++;
      awaitingGuide = false;
      document.querySelectorAll('.report-demo-tap, .report-demo-drag').forEach(marker => marker.remove());
      if (homePreview) showInitialState();
      if (pumping) showPumpingControl();
      find('.report-guide-exit')?.classList.remove('report-guide-exit');
      find('.report-skip-target')?.classList.remove('report-skip-target', 'report-skip-pressed');
    }
  });
})();
