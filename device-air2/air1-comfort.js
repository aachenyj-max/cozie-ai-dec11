(() => {
  const states = new WeakMap();
  const frames = {relief:12909,better:12910,ask:12911,ack:12912};
  const rabbitSrc = {
    relief:'assets/air1-comfort-relief.webp',
    better:'assets/air1-comfort-better.webp',
    ask:'assets/air1-comfort-ask.webp',
    ack:'assets/air1-comfort-ack.webp'
  };
  const adjustmentWindowMs = 30_000;
  const acknowledgmentTime = 1600;
  const levelLabel = ({l,r}) => l === r ? `Level ${l}` : `L${l} / R${r}`;

  function context(session) {
    let context = states.get(session);
    if (!context) {
      context = {stage:null,demo:false,changes:[]};
      states.set(session,context);
    }
    return context;
  }

  function seed(session) {
    Object.assign(session,{
      mode:'expression', levels:{l:5,r:5}, running:true, phase:'feedback', elapsed:270,
      fluidAt:208, waitForNewLevel:true
    });
    const state = context(session);
    state.demo = true;
    state.stage = 'relief';
  }

  function relief(session) {
    const state = context(session);
    state.stage = 'relief';
    state.changes = [];
  }

  function adjusted(session,before) {
    const deltas = ['l','r'].map(side=>session.levels[side]-before[side]);
    if (!deltas.some(Boolean)) return false;
    const state = context(session);
    const raised = deltas.some(n=>n>0);
    const lowered = deltas.some(n=>n<0);
    const inDemoPrompt = state.demo && (state.stage === 'relief' || state.stage === 'better');
    if ((!state.stage || state.stage === 'idle' || inDemoPrompt) && repeatedAdjustment(session,state,raised,lowered)) {
      state.stage = 'ask';
      state.changes = [];
      return true;
    }
    if (state.stage === 'relief' && lowered && !raised) {
      state.stage = 'better';
      return true;
    }
    return false;
  }

  function repeatedAdjustment(session,state,raised,lowered) {
    const {mode} = session;
    const now = performance.now();
    state.changes = state.changes.filter(change=>change.mode === mode && now-change.at <= adjustmentWindowMs);
    state.changes.push({mode,at:now,raised,lowered});
    const changedDirection = state.changes.some(change=>change.raised) && state.changes.some(change=>change.lowered);
    return state.changes.length >= 3 && Boolean(state.demo || session.saved[mode] || changedDirection);
  }

  function settle(session,state) {
    state.stage = 'idle';
    state.idlePhase = session.phase;
    state.changes = [];
    session.stableFrom = state.demo ? null : session.stableFrom === null ? null : session.elapsed;
  }

  function answer(session,action) {
    const state = states.get(session);
    if (!state || session.paused) return false;

    if (state.stage === 'ask' && action === 'comfort-yes') {
      relief(session);
    } else if (state.stage === 'ask' && action === 'comfort-no') {
      state.stage = 'ack';
      state.dismissAt = performance.now()+(state.demo ? 3000 : acknowledgmentTime);
    } else if (state.stage === 'better' && action === 'comfort-better') {
      settle(session,state);
    } else if (state.stage === 'better' && action === 'comfort-sore') {
      state.stage = 'await-pause';
    } else {
      return false;
    }
    return true;
  }

  function paused(session) {
    const state = states.get(session);
    if (state && (state.stage === 'await-pause' || state.stage === 'ack')) settle(session,state);
  }

  function tick(session) {
    const state = states.get(session);
    if (state?.stage !== 'ack' || performance.now()<state.dismissAt) return false;
    settle(session,state);
    return true;
  }

  function blocksCheck(session) {
    const state = states.get(session);
    return Boolean(state?.stage && (state.demo || state.stage !== 'idle'));
  }

  const choice = (action,label) => `<button type="button" class="fp-choice" data-fp-action="${action}">${label}</button>`;

  function returnRabbit(screen,coach) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rabbit = coach.querySelector('.fp-comfort-rabbit');
    const dock = screen.querySelector('.cozie-control-entry img');
    if (!rabbit || !dock) return;
    const from = rabbit.getBoundingClientRect();
    const to = dock.getBoundingClientRect();
    const bounds = screen.getBoundingClientRect();
    const scale = bounds.width / screen.offsetWidth;
    if (!from.width || !to.width || !scale) return;
    const moving = rabbit.cloneNode();
    moving.className = 'fp-comfort-return';
    moving.setAttribute('aria-hidden','true');
    Object.assign(moving.style,{
      left:`${(from.left-bounds.left)/scale}px`,top:`${(from.top-bounds.top)/scale}px`,
      width:`${from.width/scale}px`,height:`${from.height/scale}px`
    });
    screen.append(moving);
    const dx = (to.left+to.width/2-from.left-from.width/2)/scale;
    const dy = (to.top+to.height/2-from.top-from.height/2)/scale;
    const flight = moving.animate([
      {transform:'none',opacity:1},
      {transform:`translate(${dx}px,${dy}px) scale(${to.width/from.width})`,opacity:0}
    ],{duration:380,easing:'cubic-bezier(.22,.72,.28,1)'});
    const cleanup = () => moving.remove();
    flight.finished.then(cleanup,cleanup);
  }

  function render(session,{screen,coach,levels}) {
    const state = states.get(session);
    if (state?.stage === 'idle' && !state.demo && session.phase !== state.idlePhase) state.stage = null;
    const stage = state?.stage;
    if (!stage) {
      if (screen.hasAttribute('data-fp-comfort')) {
        delete screen.dataset.fpComfort;
        delete coach.dataset.signature;
        coach.hidden = false;
      }
      return false;
    }

    const previousStage = screen.dataset.fpComfort;
    screen.dataset.fpComfort = stage;
    const variant = stage === 'await-pause' ? 'relief' : stage;
    if (frames[variant]) screen.dataset.nodeId = `1980:${frames[variant]}`;
    const target = levels.querySelector('.fp-target');
    const lower = Math.max(0, Math.min(session.levels.l,session.levels.r)-1);
    target.hidden = stage !== 'relief' || !Math.max(session.levels.l,session.levels.r);
    if (!target.hidden) target.textContent = lower;
    if (stage === 'idle') {
      if (previousStage === 'ack') returnRabbit(screen,coach);
      coach.hidden = true;
      delete coach.dataset.signature;
      return true;
    }

    coach.hidden = false;
    if (coach.parentElement !== levels) levels.append(coach);
    const copy = {
      relief:'Lower one level, or pause.<br>Comfort comes first.',
      better:`${levelLabel(session.levels)} now. Better?`,
      ask:'Any discomfort?',
      ack:'Got it. Go at your own pace.'
    }[variant];
    const signature = `comfort|${stage}|${copy}`;
    if (coach.dataset.signature === signature) return true;
    coach.dataset.signature = signature;
    const responses = {
      better:choice('comfort-better','Yes')+choice('comfort-sore','Still sore'),
      ask:choice('comfort-yes','Yes')+choice('comfort-no','No')
    }[variant];
    coach.innerHTML = `<div class="fp-bubble">
      <span>${copy}</span>
      ${responses ? `<div class="fp-response">${responses}</div>` : ''}
    </div><img class="fp-rabbit fp-comfort-rabbit" src="${rabbitSrc[variant]}" alt="" draggable="false">`;
    return true;
  }

  window.CozieAir1Comfort = {seed,relief,adjusted,answer,paused,tick,blocksCheck,render};
})();
