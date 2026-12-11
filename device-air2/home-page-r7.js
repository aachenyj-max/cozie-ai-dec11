/* Home-empty reviewed directly against Figma nodes 7:9786, 13:10845, 7:9876 and 13:10849. */
function h7Asset(name) { return `./assets/figma-home-r7/${name}`; }
function h7ReviewedAsset(name) { return `./assets/figma-device-r3/${name}`; }

function h7Battery(side, value) {
  const level = Math.max(0, Math.min(100, Number(value) || 0));
  return `<span class="h7-battery r49-battery"><b>${side}</b><i style="--battery-level:${level}"><span class="r49-battery-track"><span class="r49-battery-fill"></span></span><img class="r49-battery-shell" src="./assets/figma-r49/battery-shell.svg" alt=""><strong class="r49-battery-label">${level}</strong></i></span>`;
}

function h7DockTime() {
  if (state.selectedProgram) {
    const programTime = air2ProgramClock(state);
    return state.running ? programTime : '00:00 / ' + programTime;
  }
  return state.running ? time(state.timer || 0) : '';
}

let h7LactationTab = 'record';

function h7DockMode() {
  const program = state.selectedProgram;
  const active = !!state.running;
  const playing = active && !state.paused;
  const modeNames = {stimulation: 'Stimulation', expression: 'Expression', mixed: 'Mixed'};
  const auto = air2AutoSwitchEnabled();
  const title = program || (auto ? 'Auto Switch' : modeNames[state.mode] || 'Stimulation');
  const safeTitle = String(title).replace(/[&<>]/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[char]);
  const timer = h7DockTime();
  const action = active ? 'pause' : 'start';
  const actionLabel = playing ? 'Pause pumping' : active ? 'Resume pumping' : 'Start pumping';
  const actionIcon = playing ? r2Asset('pause.svg') : h7Asset('dock-play.svg');
  return `<span class="r37-dock-label"><b>${safeTitle}</b><em>${timer}</em></span><button data-v4="${action}" aria-label="${actionLabel}"><img src="${actionIcon}" alt=""></button>`;
}

function h7Dock() {
  const model = window.Air2PumpModels.current();
  const pumps = model.dockImage || model.image || h7Asset('dock-pumps-13-10849.png');
  const artwork = model.singleBattery ? `<img class="h7-dock-console" src="${pumps}" alt="">` :
    `<span class="h7-pump-pair${model.image ? ' h7-model-pair' : ''}"><i><img src="${pumps}" alt=""></i><i><img src="${pumps}" alt=""></i></span>`;
  const charge = model.singleBattery ? h7Battery('', model.battery.left) :
    h7Battery('L', model.battery.left) + h7Battery('R', model.battery.right);
  return `<section class="v4-home-dock h7-home-dock${model.singleBattery ? ' h7-v3-pro-dock' : ''}">
    <div class="h7-dock-device">${artwork}<div class="h7-dock-copy">${window.Air2PumpModels.picker()}<small>${charge}</small></div>
    <button class="h7-dock-chevron" data-v4="control" aria-label="Open pump control"><img src="${h7Asset('dock-chevron.svg')}" alt=""></button></div>
    <img class="h7-dock-divider" src="${h7Asset('dock-divider.svg')}" alt="">
    <div class="h7-dock-mode">${h7DockMode()}</div>
  </section>`;
}

function h7LactationPlan() {
  return `<img class="h7-plan-experts" src="./assets/lactation-plan-experts.png" alt="Lactation expert team" width="276" height="92">
    <ol class="h7-plan-benefits">
      <li><strong>Personalized postpartum profile</strong><p>Habits, lactation stage, health &amp; goals.</p></li>
      <li><strong>Expert guidance</strong><p>Designed and reviewed by IBCLCs and lactation experts.</p></li>
      <li><strong>Smart adjustments</strong><p>Cozie.ai’s medical model adapts with you</p></li>
    </ol>
    <button type="button" class="h7-plan-create" data-cozie-sheet data-cozie-lactation-plan aria-haspopup="dialog" aria-controls="cozie-sheet">Create</button>`;
}

v4Home = function () {
  const data = state.hasLogged || !state.reviewFrozen;
  const running = state.running && !state.paused;
  const trend = data ? r2TrendResult() : r2EmptyTrend();
  const lactation = data ? r2LactationResult() : `<img class="mother" src="./assets/figma-v2/home-group-b.svg" alt=""><div class="v4-lactation-record">No breast feeding record available</div><button class="v4-record-pill">Record</button>`;
  const records = state.r2RecordsOpen ? `<div class="r2-records"><button data-r2="close-records">×</button><h2>Pumping Records</h2><p>Apr 1 · 14.2 oz · 20 min</p><p>Mar 31 · 12.6 oz · 18 min</p></div>` : '';
  return `<section class="v4 v4-home h7-home ${data ? 'r2-home-result' : 'r2-home-empty'}">${v4Status()}<header class="v4-top">${v4Back('device')}<h1>Breast Pump</h1>${v4CozieEntry({ glass: true })}</header><main class="v4-home-cards"><section class="v4-home-card v4-trend"><div class="v4-card-title"><button class="r2-title-link" data-r2="records"><span><img src="${r2Asset('trend-icon.svg')}" alt="">Pumping Trend</span></button><button type="button" class="h7-trend-open" data-pump-record-latest aria-label="Open pumping trend"><img src="${h7ReviewedAsset('home-empty-trend-chevron.svg')}" alt=""></button></div>${trend}</section><section class="v4-home-card v4-lactation"><div class="v4-card-title"><div class="h7-lactation-tabs" role="tablist" aria-label="Lactation"><button type="button" role="tab" data-lactation-tab="record" aria-selected="${h7LactationTab === 'record'}" aria-controls="h7-record-panel"><img src="./assets/lactation-record-notebook.svg" alt="">Record</button><button type="button" role="tab" data-lactation-tab="plan" aria-selected="${h7LactationTab === 'plan'}" aria-controls="h7-plan-panel"><img src="./assets/report-sparkle-figma.svg" alt="">Lactation Plan</button></div></div><div id="h7-record-panel" class="h7-lactation-panel" role="tabpanel" ${h7LactationTab !== 'record' ? 'hidden' : ''}>${lactation}</div><div id="h7-plan-panel" class="h7-lactation-panel h7-plan-panel" role="tabpanel" ${h7LactationTab !== 'plan' ? 'hidden' : ''}>${h7LactationPlan()}</div></section></main>${h7Dock(running)}${records}</section>`;
};

// Keep the selected segment when the home view is repainted.
document.getElementById('demo').addEventListener('click', function (event) {
  const tab = event.target.closest('[data-lactation-tab]');
  if (!tab) return;
  h7LactationTab = tab.dataset.lactationTab;
  const card = tab.closest('.v4-lactation');
  card.querySelectorAll('[data-lactation-tab]').forEach(button => button.setAttribute('aria-selected', String(button === tab)));
  card.querySelector('#h7-record-panel').hidden = h7LactationTab !== 'record';
  card.querySelector('#h7-plan-panel').hidden = h7LactationTab !== 'plan';
});
