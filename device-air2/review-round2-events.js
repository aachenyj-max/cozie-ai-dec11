// The List cards select a pumping method. Manual mode selection continues
// through the existing click handler so the rhythm recorder sees it.
document.addEventListener('click', event => {
  if (state.page !== 'list' || document.body.classList.contains('review-static')) return;
  const choice = event.target.closest('.air2-list-mode-card');
  if (!choice) return;

  const enabled = choice.dataset.v4 === 'select-auto';
  if (state.running) {
    advanceDemoClock();
    window.Air2Report?.sample(state, true);
  }
  state.auto = enabled && window.Air2PumpModels?.supportsAutoSwitch() !== false;
  if (window.Air2PumpModels?.supportsAutoSwitch() !== false) state.autoSwitchPreference = enabled;
  state.selectedProgram = null;
  if (state.controlNotice?.kind === 'auto' || state.controlNotice?.kind === 'suggestion' ||
      (state.controlNotice?.kind === 'ending' && state.letdownPhase === 'ended')) {
    state.controlNotice = null;
  }
  if (!state.auto) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  state.mode = state.running && state.letdownPhase === 'active' ? 'expression' : 'stimulation';
  state.page = 'control';
  state.modal = null;
  v4View();
}, true);
