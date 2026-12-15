/* Comfort Check. Only completed user gestures feed the per-session history. */
window.CozieComfortCheck = (() => {
  const shell = root.closest('#air2-phone-shell');
  const panel = root.ownerDocument.createElement('aside');
  panel.className = 'cc-panel';
  panel.setAttribute('aria-label','Comfort check');
  panel.setAttribute('aria-live','polite');
  let step, reported, side, question, cue, mode, switched, wasPaused, lastDrop, screen;
  let coachCompleted = false;
  const muted = new Set();
  const history = {};
  function clearHistory(){ history.l = {}; history.r = {}; lastDrop = null; }
  function reset(){
    coachCompleted = false;
    step = null; reported = false; panel.remove(); muted.clear(); clearHistory();
    mode = state.mode; switched = -Infinity; wasPaused = false;
  }
  reset();
  function position(){
    if (!step || !screen) return;
    panel.classList.toggle('cc-floating', screen.scrollTop > 24);
  }
  function ask(reason, target){
    if (step || state.pumpLevelCoach || muted.has(reason) || !screen) return;
    cue = reason; side = target;
    question = reason === 'mode' ? 'Did the mode change feel too strong?' :
      side ? 'Is your ' + (side === 'l' ? 'left' : 'right') + ' side uncomfortable?' :
      reason === 'reversal' ? 'Did that feel too strong?' : 'How does the suction feel?';
    show('ask');
  }
  function sync(){
    if (!state.running) { reset(); return; }
    const current = state.page === 'control' && !state.modal && !state.endingPending &&
      root.querySelector(':scope > .v4-control:has(.air2-level-card)');
    if (current !== screen) {
      screen?.removeEventListener?.('scroll',position);
      screen = current || null;
      screen?.addEventListener('scroll',position,{passive:true});
    }
    if (mode !== state.mode) {
      mode = state.mode; switched = performance.now(); clearHistory();
    }
    if (!screen) {panel.remove(); clearHistory(); return;}
    if (wasPaused !== !!state.paused) {
      wasPaused = !!state.paused;
      if (wasPaused && lastDrop && performance.now()-lastDrop.at < 4000) ask('pause',lastDrop.side);
      if (!wasPaused && step) {close(); return;}
      clearHistory();
      if (step) show(step);
    }
    if (step && !panel.isConnected) show(step);
    position();
  }
  function adjusted(before){
    if (!before || !state.running || state.paused || state.pumpLevelCoach || state.modal || step) return;
    const now = performance.now();
    const changes = [before[0]-state.levelL,before[1]-state.levelR];
    const target = changes.every(n=>n>0) ? '' : changes[0]>0 ? 'l' : 'r';
    let reversal = false, repeated = false;
    changes.forEach((change,i)=>{
      const h = history[i ? 'r' : 'l'];
      if (change < 0) {h.up=now; h.down=null;}
      if (change <= 0) return;
      reversal ||= change >= 2 && now-h.up <= 5000;
      repeated ||= h.down != null && now-h.down <= 6000;
      h.down=now;
    });
    if (!changes.some(n=>n>0)) {lastDrop=null;return;}
    lastDrop = {at:now,side:target};
    if (coachCompleted) {
      lastDrop = null;
      if (!shell.querySelector('.pump-level-coach-hop.is-returning')) ask('decrease',target);
      return;
    }
    if (mode==='expression' && now-switched<=5000) ask('mode',target);
    else if (reversal) ask('reversal',target);
    else if (repeated) ask('repeated',target);
  }
  const diagram = `<svg viewBox="0 0 300 86" role="img" aria-label="Front view of flange opening. Move the nipple away from the edge to the center.">
    <defs><g id="cc-ring"><circle r="25" fill="#fff2ec" stroke="#dcc3bc"/><circle r="18" fill="white" stroke="#bc908a" stroke-dasharray="3 2"/></g></defs>
    <use href="#cc-ring" x="76" y="32"/><use href="#cc-ring" x="224" y="32"/>
    <g fill="#f3ac9c" stroke="#bf7266"><circle cx="65" cy="32" r="9"/><circle cx="224" cy="32" r="9"/></g>
    <path d="M131 32h36m-7-7 7 7-7 7" stroke="#92647b" stroke-width="2" fill="none" stroke-linecap="round"/>
    <g font-size="12" font-weight="600" text-anchor="middle"><text x="76" y="76" fill="#9a294c">Off-center</text><text x="224" y="76" fill="#14745c">Centered</text></g>
    <path d="M100 11l8 8m0-8-8 8" stroke="#ab2750" stroke-width="2"/><path d="M246 15l4 4 8-9" fill="none" stroke="#14745c" stroke-width="2"/>
  </svg>`;
  const keys = () => side ? [side==='l'?'levelL':'levelR'] : ['levelL','levelR'];
  function show(next){
    step = next;
    const lower = keys().some(k=>state[k]>0);
    const name = side ? side==='l'?'left ':'right ' : '';
    const pages = {
      ask:[question,'',[['fine','Feels fine'],['strong','Too strong'],['pain','It hurts',true]]],
      strong:[lower?'Try one level lower?':'Already at the lowest level',
        lower ? (name ? 'Only the '+name+'side will change.' : 'This lowers suction on both sides.') : 'Check the fit before continuing.',
        [...(lower ? [['lower','Lower '+name+'suction',true]] : []),['check',state.paused?'Check fit':'Pause & check',!lower]]],
      better:[state.paused?'Suction lowered':'Does that feel better?',state.paused?'Pumping is still paused. Resume only when comfortable.':'',
        [['close',state.paused?'Done':'Feels better'],['check',state.paused?'Check fit':'Still uncomfortable',true]]],
      pain:['Let’s pause and check','Stop pumping if it hurts. If you’re injured or bleeding, contact a healthcare professional.',
        [['check','Pause & check',true],['help','Get help']]],
      rubbing:['Any rubbing or pinching?','Think about where your nipple sits in the flange opening.',
        [['center','Yes',true],['help','No'],['center','Not sure']]],
      center:['Check the position','Center your nipple in the flange opening, away from the sides.',
        [['ready','Centered now',true],['fit','Still rubbing']]],
      fit:['Check the flange size','If your nipple touches the sides or feels pinched, ask a lactation consultant to check the fit.',
        [['close','Stay paused'],['help','Get help',true]]],
      ready:['Take your time','Resume only if comfortable. If pain persists, stop and contact a healthcare professional.',
        [['close','Stay paused'],...(root.querySelector('[data-v4="pause"]') ? [['resume','Resume',true]] : [])]],
      help:['Get support','For persistent pain, injury or bleeding, contact a healthcare professional. Seek prompt care for a hot, swollen, painful breast with fever or chills.',
        [['close','Keep paused',true]]]
    };
    const [title,copy,buttons] = pages[next];
    const focused = panel.contains(root.ownerDocument.activeElement);
    panel.innerHTML = `<div class="cc-kicker"><img class="cc-avatar" src="${pumpLevelRestRabbit}" alt="">✦ &nbsp;Comfort check${state.paused?' &nbsp;·&nbsp; Paused':''}</div>
      <button type="button" data-cc="close" class="cc-close" aria-label="Dismiss comfort check">×</button>
      <strong class="cc-title">${title}</strong>${copy?`<p class="cc-copy">${copy}</p>`:''}
      ${next==='center'?diagram:''}
      <div class="cc-actions">${buttons.map(([action,label,main])=>`<button type="button" data-cc="${action}" class="${main?'cc-main':''}">${label}</button>`).join('')}</div>`;
    if (!panel.isConnected) shell.append(panel);
    position();
    if(focused) panel.querySelector('.cc-actions button').focus({preventScroll:true});
  }
  function close(){
    step=null; panel.remove(); clearHistory();
    if (state.pumpLevelCoach) {
      if (reported) {
        state.pumpLevelCoach=null;
        state.automaticLetdownDelayMs=pumpCoachLetdownDelay;
        state.automaticLetdownConfirmedAt=performance.now();
      }
      v4View();
    }
    reported=false;
    root.querySelector('.cc-entry')?.focus({preventScroll:true});
  }
  shell.addEventListener('click',event=>{
    const btn=event.target.closest('[data-cc]');
    if (!btn || !state.running) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const action=btn.dataset.cc;
    if (action==='open') {
      if (step) return;
      cue=null; side=''; question='How does the suction feel?';
      show('ask');
      if (state.pumpLevelCoach) v4View();
      return;
    }
    if (action==='strong' || action==='pain') reported=true;
    if (action==='fine' && cue && cue!=='decrease') muted.add(cue);
    if (action==='fine'||action==='close') return close();
    if (action==='resume') {
      close();
      const control=root.querySelector('[data-v4="pause"]');
      if (control && !control.disabled && state.paused) control.click();
      return;
    }
    if (action==='lower') {
      for(const k of keys()) state[k]=Math.max(0,state[k]-1);
      v4View(); show('better'); return;
    }
    if (action==='check'||action==='help'||(action==='pain' && state.paused)) {
      if (!state.paused) {
        state.paused=true; state.air2LastPhysicsAt=Date.now(); v4View();
      }
      show(action==='help'?'help':'rubbing'); return;
    }
    show(action);
  },true);
  function finishCoaching(){ coachCompleted = true; clearHistory(); }
  return {reset, sync, adjusted, finishCoaching, active:()=>Boolean(step)};
})();
