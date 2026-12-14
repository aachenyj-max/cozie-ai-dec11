(() => {
  const page = globalThis['document'];
  const shell = document.querySelector('#air2-phone-shell');
  const demo = document.getElementById('demo');
  const guideRabbit = 'assets/air1-first-pump-guide.webp';
  const savedRabbit = 'assets/air1-first-pump-saved.webp';
  const pumpModel = window.Air2PumpModels.get('air-1');
  const frames = {start:12900,ramp:12901,feedback:12902,checkStimulation:12903,savedStimulation:12904,switch:12905,carry:12906,checkExpression:12907,savedExpression:12908};
  const levelLimit = 9;
  const stableSeconds = 20;
  const demoRate = 4;
  const expressionNoticeMs = 3000;
  const gramsPerOunce = 28.3495;
  const baselineFlow = {l:.055,r:.046};
  let screen, session, origin, originalInert, clock, drag, hold, settingsOpen, backgrounded;
  let controls;

  function newSession({comfort,pain}) {
    const session = {
      mode:'stimulation', levels:{l:1,r:1}, saved:{}, running:false,
      paused:false, elapsed:0, phase:'start', speed:2, stableFrom:null, savedAt:null,
      feedback:null, waitForNewLevel:false, pumpingAt:null, fluidAt:null, measurementsExpanded:false,
      reportTrace:null
    };
    if (comfort) window.CozieAir1Comfort?.seed(session);
    if (pain) window.CozieAir1Pain?.seed(session);
    return session;
  }
  const level = n => Math.min(levelLimit,Math.max(0,Math.round(n)));
  const caption = ({l,r}) => l === r ? `Level ${l}` : `L${l} / R${r}`;
  const yAt = n => 151 - n * 13;

  function open({comfort = false,pain = false} = {}) {
    if (!shell || !page.documentElement.classList.contains('prototype-tab-host')) return false;
    if (screen) {
      if (settingsOpen) return false;
      cancelAllPointers();
      session = newSession({comfort,pain});
      backgrounded = false;
      location.hash = 'device';
      resetScroll();
      update();
      if (comfort) focusLevels();
      return true;
    }
    origin = location.hash;
    originalInert = demo.inert;
    session = newSession({comfort,pain});
    settingsOpen = false;
    backgrounded = false;
    screen = page.createElement('section');
    screen.className = 'air1-first-pump';
    screen.setAttribute('aria-label','Air 1 first pumping session');
    screen.innerHTML = markup();
    shell.append(screen);
    shell.scrollTop = 0;
    demo.inert = true;
    page.documentElement.classList.add('air1-first-pump-open');
    location.hash = 'device';
    window.dispatchEvent(new Event('cozie-air1-first-pump-view-change'));
    controls = {
      scroll:screen.querySelector('.fp-scroll'), modes:screen.querySelector('.fp-modes'),
      levels:screen.querySelector('.fp-levels'), coach:screen.querySelector('.fp-coach'),
      speed:screen.querySelector('.fp-speed'),
      feet:screen.querySelector('.fp-footer')
    };
    screen.addEventListener('click',click);
    screen.addEventListener('keydown',keys);
    screen.addEventListener('pointerdown',pointerDown);
    screen.addEventListener('pointermove',pointerMove);
    screen.addEventListener('pointerup',pointerUp);
    screen.addEventListener('pointercancel',cancelPointer);
    screen.addEventListener('lostpointercapture',cancelPointer);
    window.addEventListener('blur',cancelAllPointers);
    update();
    if (comfort) requestAnimationFrame(focusLevels);
    let last = performance.now();
    clock = setInterval(() => {
      const now = performance.now();
      const elapsedMs = Math.min(now-last,600);
      last = now;
      if (session.phase === 'savedExpression' && now >= session.expressionNoticeUntil) {
        session.phase = 'expressionSettled';
        update();
      }
      if (!session.running || session.paused || settingsOpen || shell.classList.contains('cozie-sheet-open')) return;
      session.elapsed += elapsedMs/1000*demoRate;
      tick();
    },200);
    return true;
  }

  function close({restoreRoute = true} = {}) {
    if (!screen) return false;
    clearInterval(clock);
    cancelAllPointers();
    window.removeEventListener('blur',cancelAllPointers);
    screen.remove();
    screen = session = controls = null;
    if (!settingsOpen) demo.inert = originalInert;
    settingsOpen = false;
    backgrounded = false;
    page.documentElement.classList.remove('air1-first-pump-open');
    if (restoreRoute && location.hash === '#device') location.hash = origin;
    window.dispatchEvent(new Event('cozie-air1-first-pump-view-change'));
    return true;
  }

  const button = (action,label,content,cls) => `<button type="button" class="${cls}" data-fp-action="${action}" aria-label="${label}">${content}</button>`;
  const icon = (name,attr='') => `<img src="./assets/${name}" alt="" ${attr}>`;
  function rail(side,label) {
    const both = side === 'both';
    return `<section class="fp-channel">
      <span class="fp-channel-label">${both ? icon('pdcp-level-link.svg') : ''}${label}</span>
      <div class="fp-rail fp-rail-${side}" data-fp-rail="${side}" role="slider" tabindex="0"
        aria-label="${both ? 'Both levels' : label === 'L' ? 'Left level' : 'Right level'}" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="9" aria-valuenow="1">
        <div class="fp-ticks" aria-hidden="true">${'<i></i>'.repeat(both ? 7 : 10)}</div>
        <span class="fp-thumb">${both ? icon('pdcp-level-knob.svg') : '<b>1</b>'}</span>
        ${both ? '<span class="fp-target" hidden></span><span class="r43-boss-toast" aria-live="polite"></span>' : '<span class="fp-delta" hidden></span><span class="fp-previous" aria-hidden="true" hidden></span><span class="fp-saved-mark" aria-hidden="true" hidden></span>'}
      </div>
    </section>`;
  }
  function markup() {
    return `<header class="fp-header">
      ${v4Back('home')}<h1>Pump Control</h1>
      <div class="fp-header-actions">${v4CozieEntry({glass:true})}
        ${button('settings','Settings',icon('pump-header-settings.svg'),'fp-header-circle')}
      </div>
    </header>
    <div class="fp-live">
      <div class="fp-devices">${['l','r'].map(side=>`<div class="fp-device-hardware" data-side="${side}"></div>`).join('')}</div>
      <div class="fp-readings"></div>
    </div>
    <main class="fp-scroll">
      <div class="fp-modes">${window.air1GuidedManualCard(session.mode)}</div>
      <section class="fp-levels fp-card" aria-label="Level">
        <h2>${icon('pdcp-level-gauge.svg')} Level <small>0~9</small><span class="fp-carry-tag" hidden></span></h2>
        <div class="fp-rails">${rail('l','L')}${rail('both','Both')}${rail('r','R')}</div>
      </section>
      <div class="fp-speed">${air2ManualSpeedCard(session.speed,true)}</div>
      <div class="fp-coach" role="status" aria-live="polite"></div>
    </main>
    <footer class="fp-footer">
      ${button('start','Start pumping','Start pumping','fp-start')}
      ${button('finish','Hold to Finish','<i aria-hidden="true"></i>Hold to Finish','fp-finish')}
      ${button('pause','Pause','<i aria-hidden="true"></i>','fp-pause')}
    </footer>
    <span class="fp-indicator" aria-hidden="true"></span>`;
  }

  function update() {
    const {phase,running,paused,mode,levels,saved} = session;
    if (frames[phase]) screen.dataset.nodeId = `1980:${frames[phase]}`;
    else delete screen.dataset.nodeId;
    screen.dataset.fpPhase = phase;
    screen.dataset.fpMode = mode;
    screen.classList.toggle('fp-running',running);
    screen.classList.toggle('fp-paused',paused);
    screen.querySelector('.fp-pause').setAttribute('aria-label',paused ? 'Resume' : 'Pause');
    screen.querySelectorAll('[data-fp-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.fpMode === mode)));
    screen.querySelectorAll('[data-fp-speed]').forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.fpSpeed)===session.speed)));
    screen.classList.toggle('fp-expanded-readings',session.measurementsExpanded);
    const carryTag = screen.querySelector('.fp-carry-tag');
    carryTag.hidden = phase !== 'switch';
    carryTag.textContent = phase === 'switch' ? `${caption(levels)} stays` : '';
    const target = screen.querySelector('.fp-target');
    target.hidden = phase !== 'ramp' && phase !== 'carry';
    if (!target.hidden) target.textContent = level(Math.min(levels.l,levels.r)+1);
    for (const side of ['l','r','both']) {
      const railNode = screen.querySelector(`[data-fp-rail="${side}"]`);
      const n = side === 'both' ? Math.min(levels.l,levels.r) : levels[side];
      railNode.setAttribute('aria-valuenow',n);
      railNode.setAttribute('aria-valuetext',side === 'both' ? caption(levels) : `Level ${n}`);
      railNode.setAttribute('aria-disabled',String(!running || paused));
      if (side === 'both') continue;
      railNode.style.setProperty('--fp-y',`${yAt(n)}px`);
      railNode.querySelector('.fp-thumb b').textContent = n;
      const delta = session.feedback?.differences[side];
      const recent = delta && performance.now() < session.feedback.until;
      const deltaNode = railNode.querySelector('.fp-delta');
      const previous = railNode.querySelector('.fp-previous');
      deltaNode.hidden = previous.hidden = !recent;
      if (recent) {
        deltaNode.textContent = delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
        previous.style.top = `${yAt(n-delta)}px`;
      }
      railNode.querySelector('.fp-saved-mark').hidden = saved[mode]?.[side] !== n;
    }
    updateClock();
    drawCoach();
    controls.coach.querySelectorAll('.fp-choice').forEach(choice=>{ choice.disabled = paused; });
  }

  function measurements() {
    const hasLetdown = session.running && session.fluidAt !== null;
    const letdownSeconds = hasLetdown ? Math.max(0,session.elapsed-session.fluidAt) : 0;
    const baselineSeconds = session.pumpingAt === null ? 0 : (session.fluidAt ?? session.elapsed)-session.pumpingAt;
    const baselineMilk = {};
    const volume = {};
    const flow = {};
    for (const side of ['l','r']) {
      const letdown = hasLetdown ? window.Air2DemoTriggers.milkSinceLetdown(side,letdownSeconds) : null;
      const baseline = baselineFlow[side]/gramsPerOunce;
      baselineMilk[side] = baselineSeconds*baseline;
      const amount = Math.min(AIR2_BOWL_CAPACITY_OZ,baselineMilk[side]+(letdown?.amount ?? 0));
      volume[side] = amount;
      flow[side] = session.running && !session.paused && amount < AIR2_BOWL_CAPACITY_OZ
        ? (letdown?.rate ?? baseline*60) : 0;
    }
    return {volume,flow,hasLetdown,baselineMilk};
  }

  function reportReading(volume) {
    const {elapsed,mode,levels,speed,paused} = session;
    return {timer:elapsed,mode,levelL:levels.l,levelR:levels.r,speed,paused,milkL:volume.l,milkR:volume.r};
  }

  function updateClock() {
    const clock = controls.modes.querySelector('.auto-mode-clock');
    clock.hidden = !session.running;
    clock.textContent = time(Math.floor(session.elapsed));
    const painClock = screen.querySelector('.fp-pain-time');
    if (painClock) painClock.textContent = clock.textContent;
    const {volume,flow,hasLetdown,baselineMilk} = measurements();
    if (session.running) {
      const reading = reportReading(volume);
      session.reportTrace ??= window.Air2Report.createAir1Trace(reading);
      const letdown = hasLetdown ? {start:session.fluidAt,baseline:baselineMilk} : null;
      session.reportTrace.sample(reading,letdown);
    }
    const earlyLetdown = hasLetdown && session.elapsed - session.fluidAt < 120;
    const display = {
      paused: session.paused,
      demoBowlFlow: flow,
      letdownPhase: earlyLetdown ? 'active' : 'baseline',
      mode: session.mode
    };
    for (const side of ['l','r']) {
      const amount = volume[side];
      const container = screen.querySelector(`.fp-device-hardware[data-side="${side}"]`);
      const phase = session.running ? 'running' : 'ready';
      if (container.dataset.phase !== phase) {
        container.dataset.phase = phase;
        container.innerHTML = session.running ? c32Vessel(side,amount,display,pumpModel) : c15Hardware(side,amount,pumpModel);
      } else if (session.running) {
        c32UpdateVessel(container.firstElementChild,side,amount,display);
      }
    }
    const readout = screen.querySelector('.fp-readings');
    const values = {
      left:session.running ? volume.l.toFixed(2) : 'L', right:session.running ? volume.r.toFixed(2) : 'R',
      leftFlow:flow.l.toFixed(2), rightFlow:flow.r.toFixed(2),
      letdowns:hasLetdown?'1':'0'
    };
    const layout = `${session.running}|${session.measurementsExpanded}`;
    if (readout.dataset.layout !== layout) {
      readout.dataset.layout = layout;
      readout.innerHTML = window.air1GuidedMeasurementStrip(values,session.running,session.measurementsExpanded);
    } else {
      readout.querySelectorAll('[data-measurement]').forEach(node=>{
        const value = values[node.dataset.measurement];
        if (node.textContent !== value) node.textContent = value;
      });
    }
    if (backgrounded) window.CozieAir1PumpingHome?.updateClock();
  }

  function drawCoach() {
    if (!session) return;
    const {coach} = controls;
    if (window.CozieAir1Pain?.render(session,{screen,...controls})) return;
    if (session.mode === 'mixed' || (!session.running && session.mode !== 'stimulation')) {
      delete screen.dataset.fpComfort;
      coach.hidden = true;
      delete coach.dataset.signature;
      return;
    }
    if (window.CozieAir1Comfort?.render(session,{screen,coach,levels:controls.levels})) return;
    if (session.phase === 'expressionSettled') {
      coach.hidden = true;
      delete coach.dataset.signature;
      coach.replaceChildren();
      return;
    }
    coach.hidden = false;
    const {phase,levels,saved} = session;
    const text = {
      start:`Stimulation at ${caption(levels)},<br>to help milk let down.`,
      ramp:'Go up one level at a time.',
      feedback:`${caption(levels)}.`,
      checkStimulation:'Comfortably strong helps<br>milk flow. Stay here?',
      savedStimulation:`<i class="fp-saved-check" aria-hidden="true">✓</i> Stimulation ${caption(saved.stimulation || levels)}<br>saved for next time.`,
      switch:'When milk flows,<br>Expression keeps it going.',
      carry:`Expression, ${caption(levels)}.<br>Go up only if comfortable.`,
      checkExpression:'Comfortably strong? Stay here.',
      savedExpression:`<i class="fp-saved-check" aria-hidden="true">✓</i> Expression ${caption(saved.expression || levels)}<br>saved for next time.`
    }[phase];
    const needsChoice = phase === 'checkStimulation' || phase === 'checkExpression';
    const usedRabbit = phase === 'savedStimulation' || phase === 'savedExpression' ? savedRabbit : guideRabbit;
    const where = phase === 'switch' ? controls.modes : controls.levels;
    const signature = phase+'|'+text;
    if (coach.dataset.signature === signature) return;
    const moved = coach.parentElement !== where;
    const source = moved && !reduceMotion()
      ? (coach.querySelector('.fp-rabbit') || screen.querySelector('.cozie-control-entry > img'))?.getBoundingClientRect() : null;
    if (moved) where.append(coach);
    coach.dataset.signature = signature;
    coach.innerHTML = `<div class="fp-bubble">
      <span>${text}</span>
      ${needsChoice ? `<div class="fp-response">${button('stay','Stay here','Stay here','fp-choice')}${button('too-strong','Too strong','Too strong','fp-choice')}</div>` : ''}
    </div><img class="fp-rabbit" src="${usedRabbit}" alt="" draggable="false">`;
    if (source?.width) {
      const rabbit = coach.querySelector('.fp-rabbit');
      const destination = rabbit.getBoundingClientRect();
      const scale = destination.width / rabbit.offsetWidth || 1;
      const dx = (source.left+source.width/2-destination.left-destination.width/2)/scale;
      const dy = (source.top+source.height/2-destination.top-destination.height/2)/scale;
      rabbit.animate([
        {transform:`translate(${dx}px,${dy}px) scale(${source.width/destination.width})`,opacity:.6},
        {transform:'none',opacity:1}
      ], {duration:430,easing:'cubic-bezier(.22,.72,.28,1)'});
    }
  }

  function tick() {
    const comfort = window.CozieAir1Comfort;
    let changed = comfort?.tick(session) ?? false;
    const {phase, mode, elapsed, stableFrom, feedback, savedAt, levels} = session;
    const checkingComfort = comfort?.blocksCheck(session) || window.CozieAir1Pain?.blocksCheck(session);
    if (feedback && performance.now() >= feedback.until) {
      session.feedback = null;
      changed = true;
    }
    if (!checkingComfort && phase === 'savedStimulation' && elapsed-savedAt >= 8) {
      session.phase = 'switch';
      session.fluidAt ??= elapsed;
      changed = true;
    } else if (mode !== 'mixed' && !checkingComfort && stableFrom !== null && !drag && !session.waitForNewLevel && Math.min(levels.l,levels.r)>0 &&
        !session.saved[mode] && elapsed-stableFrom >= stableSeconds) {
      session.stableFrom = null;
      session.phase = mode === 'stimulation' ? 'checkStimulation' : 'checkExpression';
      changed = true;
    }
    if (changed) update();
    else updateClock();
  }

  function adjust(side,n,relative = false) {
    if (!session.running || session.paused) return false;
    if (side === 'both') n = Math.max(-pumpBothLevelLimit,Math.min(pumpBothLevelLimit,n));
    const before = {...session.levels};
    const next = {...before};
    for (const key of side === 'both' ? ['l','r'] : [side]) {
      next[key] = level(relative || side === 'both' ? before[key]+n : n);
    }
    if (!commitLevels(next)) return false;
    finishAdjustment(before);
    return true;
  }

  function finishAdjustment(before) {
    if (window.CozieAir1Pain?.blocksCheck(session)) return;
    if (window.CozieAir1Comfort?.adjusted(session,before)) update();
  }

  function commitLevels(next) {
    const differences = {l:next.l-session.levels.l,r:next.r-session.levels.r};
    if (!differences.l && !differences.r) return false;
    session.levels = next;
    session.phase = session.mode === 'mixed' ? 'mixed' : 'feedback';
    session.feedback = {differences,until:performance.now()+1000};
    session.stableFrom = session.elapsed;
    session.waitForNewLevel = false;
    update();
    return true;
  }

  function changeMode(mode) {
    if (mode === session.mode || session.paused) return;
    session.mode = mode;
    session.phase = session.running ? activeModePhase(mode) : 'start';
    session.feedback = null;
    session.stableFrom = session.elapsed;
    session.waitForNewLevel = false;
    if (session.running && mode === 'expression') session.fluidAt ??= session.elapsed;
    update();
    if (session.running && mode !== 'mixed') revealLevels();
  }

  function activeModePhase(mode) {
    return mode === 'expression' ? 'carry' : mode === 'mixed' ? 'mixed' : 'ramp';
  }

  function click(event) {
    const action = event.target.closest('[data-fp-action]')?.dataset.fpAction;
    const mode = event.target.closest('button[data-fp-mode]')?.dataset.fpMode;
    const speed = event.target.closest('[data-fp-speed]')?.dataset.fpSpeed;
    const measurements = event.target.closest('.air2-measurements-toggle');
    if (measurements) {
      session.measurementsExpanded = !session.measurementsExpanded;
      update();
      screen.querySelector('.air2-measurements-toggle').focus({preventScroll:true});
      return;
    }
    if (mode) return changeMode(mode);
    if (speed && !session.paused) { session.speed = Number(speed); return update(); }
    if (event.target.closest('[data-v4="home"]')) {
      if (session.running) return window.CozieAir1PumpingHome.goHome();
      return close();
    }
    const cozie = event.target.closest('[data-cozie-sheet]');
    if (cozie) return window.dispatchEvent(new CustomEvent('cozie-air1-first-pump-chat',{detail:cozie}));
    if (action?.startsWith('pain-') && window.CozieAir1Pain?.answer(session,action)) return update();
    if (action?.startsWith('comfort-') && window.CozieAir1Comfort?.answer(session,action)) {
      update();
      if (!window.CozieAir1Pain?.blocksCheck(session)) focusLevels();
      return;
    }
    switch (action) {
      case 'settings': return openDevicePanel('settings');
      case 'method': return openDevicePanel('list');
      case 'start': {
        const idlePhotos = screen.querySelectorAll('.v4-front-view-pump .r2-hardware > img');
        session.running = true;
        session.pumpingAt = session.elapsed;
        session.phase = activeModePhase(session.mode);
        if (session.mode === 'expression') {
          session.stableFrom = session.elapsed;
          session.fluidAt ??= session.elapsed;
        }
        update();
        window.animatePumpActivation?.(screen, idlePhotos);
        return focusLevels();
      }
      case 'pause':
        session.paused = !session.paused;
        if (session.paused) window.CozieAir1Comfort?.paused(session);
        return update();
      case 'stay':
        if (session.paused || !session.phase.startsWith('check')) return;
        session.saved[session.mode] = {...session.levels};
        session.savedAt = session.elapsed;
        session.phase = session.mode === 'stimulation' ? 'savedStimulation' : 'savedExpression';
        if (session.mode === 'expression') session.expressionNoticeUntil = performance.now()+expressionNoticeMs;
        update();
        if (session.mode === 'expression') controls.scroll.scrollTop = 122;
        return;
      case 'too-strong':
        if (session.paused || !session.phase.startsWith('check')) return;
        session.waitForNewLevel = true;
        session.stableFrom = null;
        session.phase = 'feedback';
        window.CozieAir1Comfort?.relief(session);
        update();
        return focusLevels();
    }
  }

  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resetScroll = () => { controls.scroll.scrollTop = 0; };
  function revealLevels() {
    if (!screen || screen.hidden) return;
    if (screen.clientHeight < 735) {
      const overflow = controls.levels.getBoundingClientRect().bottom - controls.scroll.getBoundingClientRect().bottom;
      if (overflow > 0) controls.scroll.scrollTop += overflow+8;
    }
  }
  function focusLevels() {
    if (!screen || screen.hidden) return;
    revealLevels();
    controls.levels.querySelector('[data-fp-rail="both"]').focus({preventScroll:true});
  }

  function railScale(railNode) { return railNode.getBoundingClientRect().height / railNode.offsetHeight || 1; }

  function paintBothDrag(railNode,delta) {
    const toast = railNode.querySelector('.r43-boss-toast');
    railNode.classList.toggle('fp-both-dragging',delta !== 0);
    railNode.style.setProperty('--fp-both-offset',`${-delta*pumpBothDragStep}px`);
    toast.classList.toggle('visible',delta !== 0);
    toast.textContent = delta === 0 ? '' : delta > 0 ? `+${delta}` : String(delta);
  }

  function pointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const finish = event.target.closest('[data-fp-action="finish"]');
    if (finish && session.running) {
      if (hold == null) {
        finish.setPointerCapture(event.pointerId);
        beginHold(finish);
      }
      return;
    }
    const railNode = event.target.closest('[data-fp-rail]');
    if (!railNode || drag || !session.running || session.paused) return;
    const side = railNode.dataset.fpRail;
    drag = {id:event.pointerId,side,x:event.clientX,y:event.clientY,railNode,
      levels:{...session.levels},moved:false,delta:0,onThumb:!!event.target.closest('.fp-thumb')};
    railNode.focus({preventScroll:true});
    railNode.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function pointerMove(event) {
    if (event.pointerId !== drag?.id) return;
    const scale = railScale(drag.railNode);
    const offset = (drag.y-event.clientY) / scale;
    if (drag.side === 'both') {
      const delta = pumpBothDragDelta(offset);
      drag.moved ||= Math.hypot((drag.x-event.clientX)/scale,offset) > 5;
      if (delta !== drag.delta) {
        drag.delta = delta;
        paintBothDrag(drag.railNode,delta);
      }
      return;
    }
    const delta = Math.round(offset/13);
    if (!delta && !drag.moved) return;
    drag.moved = true;
    commitLevels({...session.levels,[drag.side]:level(drag.levels[drag.side]+delta)});
  }
  function pointerUp(event) {
    if (event.pointerId === drag?.id) {
      const {railNode,side,moved,onThumb,levels,delta} = drag;
      drag = null;
      if (side === 'both') {
        if (moved) {
          paintBothDrag(railNode,0);
          adjust(side,delta,true);
        } else {
          const thumb = railNode.querySelector('.fp-thumb').getBoundingClientRect();
          adjust(side,event.clientY < thumb.top+thumb.height/2 ? 1 : -1,true);
        }
      } else if (moved) {
        finishAdjustment(levels);
      } else if (!onThumb) {
        const y = (event.clientY-railNode.getBoundingClientRect().top)/railScale(railNode);
        adjust(side,Math.round((151-y)/13));
      }
    }
    cancelHold();
  }
  function cancelPointer(event) {
    if (event.pointerId === drag?.id) {
      const {railNode,side,moved,levels} = drag;
      drag = null;
      if (side === 'both') paintBothDrag(railNode,0);
      else if (moved) finishAdjustment(levels);
    }
    cancelHold();
  }
  function cancelAllPointers() {
    if (drag?.side === 'both') paintBothDrag(drag.railNode,0);
    drag = null;
    cancelHold();
  }
  function beginHold(button) {
    button.classList.add('is-holding');
    hold = setTimeout(endSession,2000);
  }
  function cancelHold() {
    if (hold == null) return;
    clearTimeout(hold);
    hold = null;
    screen.querySelector('.fp-finish').classList.remove('is-holding');
  }
  function endSession() {
    cancelHold();
    const snapshot = session.reportTrace.snapshot(reportReading(measurements().volume));
    Object.assign(session,{running:false,paused:false,phase:'ended'});
    screen.dataset.fpPhase = session.phase;
    delete screen.dataset.nodeId;
    delete screen.dataset.fpPain;
    screen.classList.remove('fp-running','fp-paused');
    window.CozieAir1AfterPump.open(snapshot);
    window.dispatchEvent(new Event('cozie-air1-first-pump-view-change'));
  }
  function keys(event) {
    const side = event.target.closest('[data-fp-rail]')?.dataset.fpRail;
    if (side && ['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].includes(event.key)) {
      event.preventDefault();
      const end = event.key === 'Home' || event.key === 'End';
      const delta = ['ArrowUp','ArrowRight'].includes(event.key) ? 1 : -1;
      adjust(side,end ? (event.key === 'Home' ? -levelLimit : levelLimit) : delta,true);
    }
    if (event.target.matches('[data-fp-action="finish"]') && event.key === 'Enter' && !event.repeat && hold == null && session.running) {
      event.preventDefault();
      beginHold(event.target);
    }
    if (event.key === 'Escape' && !shell.classList.contains('cozie-sheet-open')) {
      event.stopPropagation();
      close();
    }
  }
  shell.addEventListener('keyup',event=>{
    if (screen && event.key === 'Enter' && event.target.matches('[data-fp-action="finish"]')) cancelHold();
  });
  function openDevicePanel(panel) {
    if (!state.running) window.Air2PumpModels.select('air-1');
    settingsOpen = true;
    screen.hidden = true;
    demo.inert = false;
    state.page = panel;
    state.modal = null;
    v4View();
    demo.querySelector('#pump-settings-title')?.focus({preventScroll:true});
  }
  new MutationObserver(()=>{
    if (!screen || !settingsOpen || state.page !== 'control') return;
    settingsOpen = false;
    screen.hidden = false;
    demo.inert = true;
    screen.querySelector('[data-fp-action="settings"]').focus({preventScroll:true});
  }).observe(demo,{childList:true});
  window.addEventListener('hashchange',()=>{
    if (!screen) return;
    if (location.hash === '#device') {
      if (backgrounded) requestAnimationFrame(()=>screen?.querySelector('[data-v4="home"]').focus({preventScroll:true}));
      backgrounded = false;
    } else if (session.running && window.CozieAir1PumpingHome?.isHomeRoute()) {
      cancelAllPointers();
      backgrounded = true;
    } else if (!backgrounded) close({restoreRoute:false});
  });

  function openHomeDemo() {
    if (!open()) return false;
    Object.assign(session,{
      mode:'expression', levels:{l:8,r:9}, running:true, elapsed:372,
      pumpingAt:0, fluidAt:222, phase:'expressionSettled', waitForNewLevel:true
    });
    window.CozieAir1PumpingHome.resetIntro();
    update();
    return true;
  }

  function homeSession() {
    if (!session?.running) return null;
    return {clock:time(Math.floor(session.elapsed)),mode:session.mode,levels:session.levels,paused:session.paused};
  }

  window.CozieAir1FirstPump = {open,close,openHomeDemo,homeSession};
})();
