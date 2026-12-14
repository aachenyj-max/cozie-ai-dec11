function v3ProControl(model, notice) {
  const title = (state.selectedProgram || 'Manual').replace(/[&<>]/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[char]);
  const timer = state.running ? `<time class="auto-mode-clock${state.selectedProgram ? '' : ' v3-pro-clock'}"${state.selectedProgram ? ' data-program-session-clock aria-label="Elapsed pumping time"' : ''}>${time(state.timer)}</time>` : '';
  const labels = {stimulation:'Stimulation', expression:'Expression'};
  const modes = state.selectedProgram ? air2ProgramTimeline(state) : `<div class="v3-pro-mode-options" role="group" aria-label="Pumping mode">${model.modes.map(mode => {
    return `<button type="button" data-v4="mode" data-mode="${mode}" aria-pressed="${state.mode === mode}">
      <img src="./assets/pump-models/m5-control/${mode}.svg" alt="">${labels[mode]}
    </button>`;
  }).join('')}</div>`;
  const speeds = [1, 2, 3, 4, 5].map(speed =>
    `<button type="button" data-v4="speed" data-speed="${speed}" aria-pressed="${state.speed === speed}">${speed}</button>`
  ).join('');
  return `<section class="v4 v4-control v3-pro-control${notice ? ' has-c36-notice' : ''}">
    ${pumpControlHeader()}
    <img class="v3-pro-console" src="${model.controlImage}" alt="V3 Pro pump">
    ${notice}
    <main class="v3-pro-controls v4-controls">
      <section class="v3-pro-mode-card${state.selectedProgram ? ' ri-program-card' : ''}">
        <button type="button" data-v4="list" class="v3-pro-mode-heading">
          <img src="./assets/pdcp-manual-header.svg" alt=""><span>${title}</span>${timer}
          <img class="v3-pro-mode-chevron" src="${h7Asset('dock-chevron.svg')}" alt="">
        </button>
        ${modes}
      </section>
      ${air2LevelCard(state.mode === 'stimulation' ? 5 : 15)}
      <section class="v4-speed air2-speed-card">
        <h2><img src="./assets/pdcp-speed-heading.svg" alt="">Speed</h2>
        <div class="v3-pro-speed-options" role="group" aria-label="Pumping speed">${speeds}</div>
      </section>
    </main>
    ${v4ControlActions()}
    <i class="v4-home-indicator" aria-hidden="true"></i>
  </section>`;
}
