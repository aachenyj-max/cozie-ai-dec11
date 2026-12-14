/* Pump level rails and the relative Both gesture. */
(function(){
  var rail=null,boss=null;
  let levelSwipe = null;
  function limit(element) { return Number(element.closest('[data-level-max]')?.dataset.levelMax) || 15; }
  function renderRailValues(){
    document.querySelectorAll('#demo .v4-track[data-side]').forEach(function(track){
      var max=limit(track), key=track.dataset.side==='r'?'levelR':'levelL';
      var value=clampPumpLevel(state[key],max), pill=track.querySelector('.v4-level-value');
      if(!pill)return;
      pill.textContent=String(value);
      pill.style.top=pumpLevelPosition(value,max);
      track.setAttribute('aria-valuenow',value);
      track.querySelectorAll('.ticks i').forEach(function(tick,index){
        tick.classList.toggle('level-tick-active',index>=max-value);
      });
    });
  }
  function paintBoss(delta){
    if(!boss)return;
    boss.el.dataset.drag=String(delta);
    var toast=boss.el.querySelector('.r43-boss-toast');
    if(toast){
      toast.textContent=(delta>0?'+':'')+delta;
      toast.classList.toggle('visible',delta!==0);
    }
  }
  function railValue(event){
    if(!rail||event.pointerId!==rail.id)return;
    event.preventDefault();event.stopImmediatePropagation();
    var rect=rail.el.getBoundingClientRect();
    state[rail.key]=clampPumpLevel(limit(rail.el) * (1 - (event.clientY-rect.top)/rect.height),limit(rail.el));
    renderRailValues();
  }
  function bossValue(event){
    if(!boss||event.pointerId!==boss.id)return;
    event.preventDefault();event.stopImmediatePropagation();
    var distance=boss.startY-event.clientY;
    var delta=pumpBothDragDelta(distance);
    if(delta===boss.delta)return;
    boss.delta=delta;paintBoss(delta);
  }
  function swipeDirection(event) {
    const {startX, startY, scale} = levelSwipe;
    const vertical = startY - event.clientY;
    if (Math.abs(vertical) < 12 * scale || Math.abs(vertical) <= Math.abs(event.clientX - startX)) return 0;
    return Math.sign(vertical);
  }

  function finishLevelSwipe(event) {
    if (!levelSwipe || event.pointerId !== levelSwipe.id) return false;
    const {keys, card} = levelSwipe;
    const step = event.type === 'pointerup' && card.isConnected ? swipeDirection(event) : 0;
    levelSwipe = null;
    if (step) {
      for (const key of keys) state[key] = clampPumpLevel(state[key] + step, 9);
      renderRailValues();
      if (updatePumpLevelCoachLevels()) v4View();
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    return true;
  }

  window.addEventListener('pointerdown',function(event){
    var bossHit=event.target.closest&&event.target.closest('#demo [data-r43-boss]');
    var railHit=event.target.closest&&event.target.closest('#demo [data-v4-drag="level"]');
    if((!bossHit&&!railHit)||document.body.classList.contains('review-static'))return;
    if (event.button !== 0 || rail || boss || levelSwipe) return;
    event.preventDefault();event.stopImmediatePropagation();
    const control = railHit || bossHit;
    const card = control.closest('[data-level-max="9"]');
    if (card) {
      const side = railHit?.dataset.side;
      levelSwipe = {
        id:event.pointerId, card, startX:event.clientX, startY:event.clientY,
        scale:card.getBoundingClientRect().height / card.offsetHeight || 1,
        keys:side === 'l' ? ['levelL'] : side === 'r' ? ['levelR'] : ['levelL','levelR']
      };
      control.setPointerCapture?.(event.pointerId);
      return;
    }
    if(railHit){
      rail={id:event.pointerId,el:railHit,key:railHit.dataset.side==='r'?'levelR':'levelL'};
      railHit.setPointerCapture&&railHit.setPointerCapture(event.pointerId);railValue(event);return;
    }
    boss={id:event.pointerId,el:bossHit,startY:event.clientY,baseL:state.levelL,baseR:state.levelR,max:limit(bossHit),delta:0};
    bossHit.setPointerCapture&&bossHit.setPointerCapture(event.pointerId);paintBoss(0);
  },true);
  window.addEventListener('pointermove',function(event){railValue(event);bossValue(event);},true);
  function release(event){
    if (finishLevelSwipe(event)) return;
    var redraw=false;
    if(rail&&(!event||event.pointerId===rail.id)){rail=null;redraw=true;}
    if(boss&&(!event||event.pointerId===boss.id)){
      var active=boss,delta=active.delta;
      if(delta){state.levelL=clampPumpLevel(active.baseL+delta,active.max);state.levelR=clampPumpLevel(active.baseR+delta,active.max);}
      active.el.dataset.drag='0';
      var toast=active.el.querySelector('.r43-boss-toast');if(toast)toast.classList.remove('visible');
      boss=null;redraw=true;
    }
    if(redraw){
      event?.preventDefault();
      event?.stopImmediatePropagation();
      updatePumpLevelCoachLevels();
      v4View();
    }
  }
  window.addEventListener('keydown', function(event) {
    const control = event.target.closest('#demo [role="slider"][data-v4-drag="level"], #demo [data-r43-boss]');
    if (!control) return;
    const max = limit(control);
    const delta = {ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1}[event.key];
    const end = event.key === 'Home' ? 0 : event.key === 'End' ? max : null;
    if (!delta && end === null) return;
    event.preventDefault();
    const side = control.dataset.side;
    for (const key of side === 'l' ? ['levelL'] : side === 'r' ? ['levelR'] : ['levelL','levelR']) {
      state[key] = clampPumpLevel(end ?? state[key] + delta, max);
    }
    updatePumpLevelCoachLevels();
    v4View();
    const selector = side ? `[data-v4-drag="level"][data-side="${side}"]` : '[data-r43-boss]';
    document.querySelector('#demo ' + selector)?.focus({preventScroll:true});
  });
  window.addEventListener('pointerup',release,true);
  window.addEventListener('pointercancel',release,true);
  window.addEventListener('lostpointercapture', event => {
    if (levelSwipe?.id === event.pointerId) levelSwipe = null;
  }, true);
  window.addEventListener('blur', () => { levelSwipe = null; });
})();
