(() => {
  const sessions = new WeakMap();
  const prompts = {
    valve:{frame:12919, copy:'Check the valve and flange.', rabbit:'assets/air1-notice-valve.webp', duration:5500},
    finish:{frame:12920, copy:'Flow has slowed. Ready to finish?', rabbit:'assets/air1-notice-finish.webp', duration:9000}
  };
  const raiseOffsets = [46,23,0];

  function begin(session) {
    if (sessions.has(session)) return;
    const valveAt = Math.max(640,Math.ceil(session.elapsed+64));
    const lastMilkAt = Math.max(760,valveAt+120);
    sessions.set(session,{
      step:'raising', raiseIndex:0, valveAt, lastMilkAt, finishAt:lastMilkAt+180,
      approachRate:(valveAt-session.elapsed)/6.5
    });
  }

  function seed(session) {
    Object.assign(session,{mode:'expression',levels:{l:4,r:4},speed:2,running:true,
      elapsed:330,fluidAt:222,phase:'feedback',waitForNewLevel:true});
    begin(session);
  }

  function advance(session,delta,normalRate) {
    const demo = sessions.get(session);
    if (demo?.step === 'raising') return Math.min(demo.valveAt,session.elapsed+delta*demo.approachRate);
    if (demo?.step === 'slowing') return Math.min(demo.finishAt,session.elapsed+delta*demo.finishRate);
    return session.elapsed+delta*normalRate;
  }

  function blocksCheck(session) {
    const step = sessions.get(session)?.step;
    return Boolean(step && step !== 'done');
  }

  function stopsAt(session) { return sessions.get(session)?.lastMilkAt ?? Infinity; }

  function show(demo,step) {
    demo.step = step;
    demo.remainingMs = prompts[step].duration;
    demo.opened = false;
  }

  function dismiss(session) {
    const demo = sessions.get(session);
    if (demo?.step === 'valve') {
      demo.step = 'slowing';
      demo.finishRate = Math.max(4,(demo.finishAt-session.elapsed)/7.5);
      return true;
    }
    if (demo?.step === 'finish') {
      demo.step = 'done';
      session.stableFrom = null;
      session.waitForNewLevel = true;
      return true;
    }
    return false;
  }

  function openReminder(session) {
    const demo = sessions.get(session);
    if (prompts[demo?.step]) demo.opened = true;
  }

  function tick(session,elapsedMs,adjustBoth) {
    const demo = sessions.get(session);
    if (!demo) return false;

    if (demo.step === 'raising') {
      while (demo.raiseIndex < raiseOffsets.length &&
          session.elapsed >= demo.valveAt-raiseOffsets[demo.raiseIndex]) {
        adjustBoth(1);
        demo.raiseIndex++;
      }
      if (demo.raiseIndex === raiseOffsets.length) {
        demo.raisedLevels = {...session.levels};
        show(demo,'valve');
        return true;
      }
    } else if (prompts[demo.step]) {
      demo.remainingMs -= elapsedMs;
      if (demo.opened || demo.remainingMs <= 0) return dismiss(session);
    } else if (demo.step === 'slowing') {
      if (demo.raisedLevels) {
        // Keep any subsequent levels that the presenter has already chosen.
        const {l,r} = demo.raisedLevels;
        demo.raisedLevels = null;
        if (session.levels.l === l && session.levels.r === r) adjustBoth(-2);
      }
      if (session.elapsed >= demo.finishAt) {
        show(demo,'finish');
        return true;
      }
    }
    return false;
  }

  function animateRabbit(screen,coach,from) {
    const rabbit = coach.querySelector('.fp-rabbit');
    if (!from?.width || !rabbit || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dest = rabbit.getBoundingClientRect();
    const scale = screen.getBoundingClientRect().width/screen.offsetWidth;
    if (!scale || !dest.width) return;
    const x = (from.left+from.width/2-dest.left-dest.width/2)/scale;
    const y = (from.top+from.height/2-dest.top-dest.height/2)/scale;
    rabbit.animate([{transform:`translate(${x}px,${y}px)`,opacity:.45},{transform:'none',opacity:1}],
      {duration:430,easing:'cubic-bezier(.22,.72,.28,1)'});
  }

  function render(session,{screen,scroll,coach,levels,feet}) {
    const demo = sessions.get(session);
    const step = demo?.step;
    const notice = prompts[step];
    const previous = screen.dataset.fpReminder;
    const headerRabbit = screen.querySelector('.fp-header .cozie-control-entry');
    if (!notice && previous) {
      const focusHeader = coach.contains(coach.ownerDocument.activeElement);
      delete screen.dataset.fpReminder;
      delete headerRabbit.dataset.air1Reminder;
      delete coach.dataset.signature;
      if (focusHeader) headerRabbit.focus({preventScroll:true});
    }
    if (!notice) {
      if (!blocksCheck(session)) return false;
      coach.hidden = true;
      return true;
    }
    screen.dataset.nodeId = `1980:${notice.frame}`;
    coach.hidden = false;
    if (previous === step && coach.dataset.signature === `notice|${step}`) return true;
    const from = headerRabbit.querySelector('img').getBoundingClientRect();
    screen.dataset.fpReminder = step;
    headerRabbit.dataset.air1Reminder = step;
    (step === 'valve' ? levels : feet).append(coach);
    coach.dataset.signature = `notice|${step}`;
    coach.innerHTML = `<button type="button" class="fp-bubble fp-reminder-message pump-start-popup-chat"
      data-cozie-sheet data-air1-reminder="${step}">${notice.copy}</button>
      <img class="fp-rabbit fp-reminder-rabbit" src="${notice.rabbit}" alt="" draggable="false">`;
    const target = levels.offsetTop;
    const limit = Math.max(0,feet.offsetTop-scroll.offsetTop-12);
    if (step === 'valve' && target+levels.offsetHeight-scroll.scrollTop > limit) {
      scroll.scrollTop = Math.max(0,Math.min(target-12,target+levels.offsetHeight-limit));
    }
    animateRabbit(screen,coach,from);
    return true;
  }

  window.CozieAir1Notices = {begin,seed,advance,stopsAt,tick,blocksCheck,dismiss,openReminder,render};
})();
