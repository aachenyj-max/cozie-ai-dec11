(() => {
  if (parent === window) return;
  const expectedOrigin = location.protocol === 'file:' ? 'null' : location.origin;
  const postOrigin = expectedOrigin === 'null' ? '*' : expectedOrigin;
  const scenario = new URLSearchParams(location.search).get('demo');
  const homePreview = scenario === 'home-preview';
  const deviceSetup = scenario === 'device-setup';
  const pumping = scenario === 'pumping';
  const personalRhythm = scenario === 'personal-rhythm';
  const find = selector => document.querySelector(selector);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = progress => progress * progress * (3 - 2 * progress);
  let playback = 0;
  let initialized = false;
  let awaitingGuide = false;
  const milkVoiceExample = '左边 120 毫升，右边 145 毫升';

  if (personalRhythm) {
    // Play the sample through the app's voice-input handlers without requesting microphone access.
    window.SpeechRecognition = class {
      start() { this.onaudiostart?.(); }
      stop() {
        const result = [{transcript:milkVoiceExample}];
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
    .air2-report .report-header button:focus-visible,
    .rr-list-sheet button:focus-visible { outline:none; }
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
    .report-demo-voice-caption {
      position:fixed; z-index:20000; margin:0; left:50%; translate:-50% 0;
      width:max-content; max-width:calc(100% - 32px); padding:8px 12px;
      border-radius:10px; border:1px solid #ead4df; background:white; color:#572740;
      font:13px/1.5 system-ui,sans-serif; text-align:center; pointer-events:none;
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

  function focusOn(target, zoom, horizontalInset = 0) {
    const element = typeof target === 'string' ? find(target) : target;
    if (!element) throw new Error('Missing demo focus: ' + target);
    const {left, top, width, height} = element.getBoundingClientRect();
    camera(zoom, {left:left + horizontalInset, top, width:width - 2 * horizontalInset, height});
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
    if (personalRhythm) {
      showPumpingReport();
      return;
    }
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
    state.running = false;
    window.dispatchEvent(new Event('report-rhythm-reset'));
    window.Air2Report.setDemoLearningSessions(9);
    window.Air2PumpModels.select('air-1');
    Object.assign(state, {
      page:'control', modal:null, timer:0, running:true, paused:false,
      milkL:0, milkR:0, mode:'stimulation', auto:false, autoSwitchPreference:true, selectedProgram:null,
      air2SessionEnded:false, stoppedSides:{l:false, r:false}, controlNotice:null, levelL:2, levelR:2,
      demoBowlFlow:null,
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

  function scrollReport(selector, duration, onComplete = () => {}, topInset = 14) {
    const target = find(selector);
    if (!target) throw new Error('Missing pumping report section: ' + selector);
    const pane = target.closest('.report-scroll');
    const start = pane.scrollTop;
    const end = start + target.getBoundingClientRect().top - pane.getBoundingClientRect().top - topInset;
    if (!duration) {
      pane.scrollTop = end;
      onComplete();
      return;
    }
    animate(duration, progress => {
      if (!pane.isConnected) return false;
      pane.scrollTop = start + (end - start) * ease(progress);
      if (progress === 1) onComplete();
    });
  }

  function openRhythmList() {
    tap('.report-actions [data-report="done"]', false);
    state.page = 'control';
    window.v4View();
    tap('#demo [data-v4="list"]', false);
  }

  function animatePumpingAmount(side, target) {
    const vessel = find(`.air2-report [data-r47-vessel="${side}"]`);
    if (!vessel) throw new Error('Missing milk amount control: ' + side);
    const setAmount = value => window.air2DragLogAmount(vessel, value);
    if (reducedMotion.matches) {
      setAmount(target);
      return;
    }
    const startAmount = side === 'l' ? state.milkL : state.milkR;
    const handle = vessel.querySelector('[data-r47-milk]');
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
      const rect = handle.getBoundingClientRect();
      marker.style.transform = `translate3d(${rect.left + rect.width / 2}px,${rect.top + rect.height / 2}px,0)`;
      if (progress === 1) marker.remove();
    });
  }

  function playMilkEntry(schedule) {
    const microphone = '.air2-report .r47-voice-icon';
    schedule(1500, () => animatePumpingAmount('l', 4.6));
    schedule(3100, () => animatePumpingAmount('r', 3.7));
    schedule(4850, () => tap(microphone));
    schedule(5450, () => {
      const caption = document.createElement('p');
      caption.className = 'report-demo-voice-caption';
      caption.lang = 'zh-CN';
      caption.textContent = `「${milkVoiceExample}」`;
      caption.style.top = find(microphone).getBoundingClientRect().bottom + 8 + 'px';
      document.body.append(caption);
    });
    schedule(7550, () => tap(microphone));
    schedule(8600, () => find('.report-demo-voice-caption')?.remove());
  }

  function playPersonalRhythm(schedule, from) {
    const chapters = [
      [0, () => playMilkEntry(schedule)],
      [10450, () => {
        scrollReport('#report-preferences-title', 0);
      }],
      [16400, () => {
        scrollReport('.report-comfort', 760, () => {
          focusOn('.report-comfort [role="group"]', 1.18, 13);
          schedule(650, () => tap('.report-comfort [data-comfort="8"]'));
        }, 230);
      }],
      [20700, () => {
        scrollReport('.report-learning', 700, () => focusOn('.report-learning', 1.16), 175);
        schedule(1750, () => window.Air2Report.setDemoLearningSessions(10));
        schedule(4850, () => {
          camera();
          openRhythmList();
        });
        schedule(5400, () => focusOn('.rr-smart-card', 1.14, 24));
        schedule(7550, () => {
          camera();
          tap('#demo [data-rr="smart-review"]');
        });
        schedule(8250, () => focusOn('.rr-smart-analysis', 1.15, 23));
        schedule(11100, () => {
          camera();
          const reading = find('.rr-smart-review [data-smart-reading].letdown');
          reading.scrollIntoView({block:'nearest'});
          showTap(reading);
          reading.click();
        });
        schedule(12550, () => tap('#demo .rr-smart-review [data-rr="back-created"]'));
        schedule(14600, () => {
          const playButton = find('#demo .rr-smart-card [data-rr="start-program"]');
          if (!playButton) throw new Error('Smart Program not found');
          playButton.scrollIntoView({block:'nearest'});
          showTap(playButton);
          playButton.click();
        });
        schedule(16100, () => tap('#demo [data-rr="confirm-program"]'));
        schedule(17200, () => focusOn('#demo [data-program-mode]', 1.2));
      }]
    ];
    const offset = chapters[from][0];
    chapters.slice(from).forEach(([delay, action], index) => {
      schedule(delay - offset, () => {
        camera();
        post('report-demo-step', from + index);
        action();
      });
    });
    schedule(42200 - offset, complete);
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
    document.querySelectorAll('.report-demo-tap, .report-demo-drag, .report-demo-voice-caption').forEach(marker => marker.remove());
    camera();
    showInitialState();
    if (personalRhythm) {
      schedule(0, () => playPersonalRhythm(schedule, from));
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
      document.querySelectorAll('.report-demo-tap, .report-demo-drag, .report-demo-voice-caption').forEach(marker => marker.remove());
      if (homePreview) showInitialState();
      if (pumping) showPumpingControl();
      if (personalRhythm && state.running) {
        state.running = false;
        window.v4View();
      }
      find('.report-guide-exit')?.classList.remove('report-guide-exit');
      find('.report-skip-target')?.classList.remove('report-skip-target', 'report-skip-pressed');
    }
  });
})();
