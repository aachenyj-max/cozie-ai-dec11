/* r42: keep a notice from rebuilding the control DOM, then isolate the BOSS. */
(function(){
  var originalView=window.v4View;
  window.v4View=function(){
    var selectedMode=document.querySelector('#demo .auto-mode-buttons [aria-pressed="true"]')?.dataset.mode;
    var selectedPhase=document.querySelector('#demo .r49-program-segment.is-current')?.dataset.phaseIndex;
    if(state.page==='control'&&!state.modal&&state.controlNotice&&
       (!selectedMode||selectedMode===state.mode)&&
       (!state.selectedProgram||selectedPhase===String(air2RhythmPlan(state).index))&&document.querySelector('#demo .c36-notice')?.dataset.notice===String(state.controlNotice.id)&&document.querySelector('#demo .v4-control.has-c36-notice')){
      window.air2UpdateMeasurements?.(document.querySelector('#demo .v4-control'));
      var timer=document.querySelector('#demo .auto-mode-clock, #demo .r49-boost__timer, #demo .v4-time');
      if(timer)timer.textContent=state.selectedProgram?air2ProgramClock(state):time(state.timer||0);
      var amounts=document.querySelectorAll('#demo .c32-pump .amount');
      if(amounts[0])amounts[0].textContent=(Number(state.milkL)||0).toFixed(1)+' oz';
      if(amounts[1])amounts[1].textContent=(Number(state.milkR)||0).toFixed(1)+' oz';
      return;
    }
    return originalView.apply(this,arguments);
  };
  view=window.v4View;
})();
