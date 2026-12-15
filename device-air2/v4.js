// Embed the Pump Control image so it also loads in local HTML previews.
const pumpControlRabbit = './assets/cozie-ip-neutral.png';
function v4CozieEntry({ inDock = false, glass = false } = {}) {
  const placement = inDock ? 'cozie-dock-entry' : 'cozie-control-entry';
  const rabbit = glass ? pumpControlRabbit : './assets/cozie-ip-rabbit.svg?v=blush-1';
  return `<button type="button" class="${placement}" data-cozie-sheet
    aria-label="Open Cozie AI" aria-haspopup="dialog" aria-controls="cozie-sheet">
    <img src="${rabbit}" alt="">
  </button>`;
}

function v4ControlActions() {
  if (!state.running) return '<button type="button" class="v4-start" data-v4="start">Start Pumping</button>';
  return `<div class="v4-actions">
    <button type="button" class="v4-finish" data-v4="finish"><i></i>Hold to Finish</button>
    <button type="button" class="v4-pause${state.paused ? ' play' : ''}" data-v4="pause" aria-label="${state.paused ? 'Resume pumping' : 'Pause pumping'}">${state.paused ? '▶' : '<img src="./assets/figma-review-r2/pause.svg" alt="">'}</button>
  </div>`;
}

var v4Drag = null;
var v4Hold = null;
var v4HoldNeedsRender = false;
var v4FitTimers = [];

state.hasLogged = false;
state.listExpanded = 'Milk Boost';
state.fitStage = 0;
state.fitAdjust = false;

function v4Status() {
  return `<div class="v4-status"><span>9:41</span><span class="levels"><img class="cell" src="./assets/figma-v2/status-cellular.svg" alt=""><img class="wifi" src="./assets/figma-v2/status-wifi.svg" alt=""><img class="battery" src="./assets/figma-v2/status-battery.svg" alt=""></span></div>`;
}
function v4Back(target) { return `<button class="v4-circle" data-v4="${target}" aria-label="Back"><img src="./assets/figma/back.svg" alt=""></button>`; }
function v4Hardware(side, amount, pod) {
  const droplets = pod === 'expression' ? '<span class="drops"><i></i><i></i><i></i><i></i></span>' : '';
  const podMarkup = pod ? `<span class="v4-pod">${pod === 'expression' || pod === 'boost-stimulation' ? '<i class="milk-band"></i>' : ''}${droplets}</span>` : `<span class="hardware"><img src="./assets/figma-v2/home-pumps.png" alt="Air2 pump"></span>`;
  return `<div class="v4-pump ${side === 'r' ? 'right' : ''}">${podMarkup}<span class="amount">${amount.toFixed(1)} oz</span></div>`;
}
function v4Nav(active) {
  return `<nav class="v4-nav"><button data-v4="home" class="${active === 'home' ? 'active' : ''}"><span>⌂</span>Home</button><button data-v4="device" class="${active === 'device' ? 'active' : ''}"><span>⬡</span>Device</button><button><span>◔</span>Community</button><button><span>♙</span>Me</button></nav>`;
}
function v4Device() {
  return `<section class="v4 v4-device">${v4Status()}<header class="v4-top v4-device-title"><h1>My Device</h1><button class="v4-circle" aria-label="Add device">+</button></header><button class="v4-device-card" data-v4="home"><span class="head"><i class="dev-dot">◉</i><span><strong>Breast Pump</strong><small>Air 2 <b>L 80</b><b>R 75</b></small></span></span><i class="chev">›</i><h2>No breast feeding<br>record available</h2><img class="art" src="./assets/figma-v2/device-group-a.svg" alt=""></button><img class="v4-device-line" src="./assets/figma-v2/device-card-illustration.svg" alt="">${v4Nav('device')}</section>`;
}
function v4Home() {
  const data = state.hasLogged;
  const trend = data ? `<div class="v4-trend-data"><div class="v4-bars"><i style="height:45%" data-time="9:41"></i><i style="height:65%" data-time="10:20"></i><i style="height:83%" data-time="11:04"></i><i style="height:58%" data-time="12:14"></i><i style="height:72%" data-time="1:05"></i></div><p class="v4-trend-total">${(state.milkL + state.milkR).toFixed(1)} oz recorded today</p></div>` : `<div class="v4-empty-trend">No pumping volume trend available<small>Start record to generate chart.</small></div>`;
  const lactation = data ? `<div class="v4-lactation-record">Latest session&nbsp; ${time(state.timer || 1200)}<br>${state.milkL.toFixed(1)} oz L　${state.milkR.toFixed(1)} oz R</div>` : `<img class="mother" src="./assets/figma-v2/home-group-b.svg" alt=""><div class="v4-lactation-record">No breast feeding record available</div><button class="v4-record-pill">Record</button>`;
  return `<section class="v4 v4-home">${v4Status()}<header class="v4-top">${v4Back('device')}<h1>Breast Pump</h1></header><main class="v4-home-cards"><section class="v4-home-card v4-trend"><div class="v4-card-title"><span><img src="./assets/figma-v2/icon-trend.svg" alt="">Pumping Trend</span><button>›</button></div>${trend}</section><section class="v4-home-card v4-lactation"><div class="v4-card-title"><span><img src="./assets/figma-v2/icon-stimulation.svg" alt="">Lactation</span><button class="v4-add">＋ Add Plan</button></div><small>Free AI-based plan from data and needs.</small>${lactation}</section></main><section class="v4-home-dock"><div class="v4-dock-head"><span class="v4-dock-pumps"><i class="v4-dock-pump"><img src="./assets/figma-v2/home-pumps.png" alt=""></i><i class="v4-dock-pump right"><img src="./assets/figma-v2/home-pumps.png" alt=""></i></span><span><b>Air 2</b><small>L　80　R　75</small></span><button class="go" data-v4="control">›</button></div><div class="v4-dock-rule"></div><div class="v4-dock-mode">♡　Stimulation <button class="v4-dock-play" data-v4="control">▶</button></div></section></section>`;
}
function v4Switch() { return `<button class="v4-switch ${state.auto ? 'on' : ''}" data-v4="auto" role="switch"><i></i></button>`; }
function air2AutoSwitchEnabled() {
  if (window.Air2PumpModels?.supportsAutoSwitch() === false) return false;
  return state.running ? !!state.auto : state.autoSwitchPreference !== false;
}
function v4ListModeCards(sheet = false) {
  const auto = !state.selectedProgram && air2AutoSwitchEnabled();
  const running = state.running && !state.paused;
  const options = [
    ['stimulation', 'Stimulation', 'Gentle and comfortable'],
    ['expression', 'Expression', 'Fast-paced and intense'],
    ['mixed', 'Mixed', 'Stimulation and Expression loop running']
  ];
  const autoIndicator = auto && running ? 'pdcp-running-wave.svg' : 'pdcp-manual-play.svg';
  const supportedModes = window.Air2PumpModels?.current().modes;
  const manual = options.filter(([mode]) => !supportedModes || supportedModes.includes(mode)).map(([mode, title, description]) => {
    const selected = !state.selectedProgram && (sheet || !auto) && state.mode === mode;
    const active = selected && running;
    return `<button type="button" class="air2-list-mode-card" data-v4="manual" data-mode="${mode}" aria-pressed="${selected}">
      <img class="air2-list-mode-icon" src="./assets/${sheet && mode !== 'mixed' ? 'program-list' : 'pdcp-manual'}-${mode}.svg" alt="">
      <span class="air2-list-mode-copy"><b>${title}</b><small>${description}</small></span>
      <span class="air2-list-mode-indicator${active ? ' is-running' : ''}">
        <img src="./assets/${sheet ? 'program-list' : 'pdcp-manual'}-${active ? 'wave' : 'play'}.svg" alt="">
      </span>
    </button>`;
  }).join('');
  if (sheet) return '<p class="air2-list-manual-label">Manual</p>' + manual;
  if (window.Air2PumpModels?.supportsAutoSwitch() === false) return manual;
  return `<button type="button" class="air2-list-mode-card air2-list-auto-card" data-v4="select-auto" aria-pressed="${auto}">
    <span class="air2-list-mode-copy"><b>Auto Switch</b><small>Modes adapt to your milk flow</small></span>
    <span class="air2-list-mode-indicator${auto && running ? ' is-running' : ''}"><img src="./assets/${autoIndicator}" alt=""></span>
  </button><p class="air2-list-manual-label">Manual</p>${manual}`;
}
function v4ModeTab(mode, title, icon) { return `<button data-v4="mode" data-mode="${mode}" class="${state.mode === mode ? 'active' : ''}"><img src="${icon}" alt="">${title}</button>`; }
function v4Track(side, value) { const top = 134 - (value - 1) * 20; return `<section class="v4-level"><label>${side.toUpperCase()} Level</label><div class="v4-track" data-v4-drag="level" data-side="${side}"><span class="ticks">${'<i></i>'.repeat(6)}</span><span class="v4-level-value" style="top:${top}px">${value}</span></div></section>`; }
function v4AutoCard(kind, title, tag) {
  // Milk Boost has three mutually exclusive layouts. Resolve the dedicated
  // card here so an older post-render override cannot stack the layouts.
  if (state.selectedProgram === 'Milk Boost' && typeof window.h7MilkBoostCard === 'function') {
    return window.h7MilkBoostCard();
  }
  const expr = kind === 'expression';
  const icon = expr ? './assets/figma-v2/icon-expression.svg' : './assets/figma-v2/icon-stimulation.svg';
  return `<section class="v4-auto-card ${expr ? 'expression' : ''} ${state.selectedProgram ? 'program' : ''}"><div class="v4-auto-content"><span class="v4-auto-title"><img src="${icon}" alt="">${title}${tag ? `<em class="v4-time">${tag}</em>` : ''}</span><img class="v4-card-arrow" src="./assets/figma-v2/icon-arrow.svg" alt=""></div><p class="v4-auto-center">${expr ? 'Expression' : 'Stimulation'}</p><div class="v4-auto-line">Auto Switch ${v4Switch()}</div></section>`;
}
function v4ManualCard() {
  return `<section class="v4-manual-card"><div class="v4-manual-head"><span>Stimulation</span><img class="v4-card-arrow" src="./assets/figma-v2/icon-arrow.svg" alt=""></div><div class="v4-mode-tabs">${v4ModeTab('stimulation','Stimulation','./assets/figma-v2/icon-stimulation.svg')}${v4ModeTab('expression','Expression','./assets/figma-v2/icon-expression.svg')}${v4ModeTab('mixed','Mixed','./assets/figma-v2/icon-mixed.svg')}</div><div class="v4-auto-toggle">Auto Switch ${v4Switch()}</div></section>`;
}
function v4Controls() {
  return `<section class="v4-levels">${v4Track('l',state.levelL)}<section class="v4-both"><label>↔　Both</label><div class="v4-both-box" data-v4-drag="both"><span class="v4-both-lines">${'<i></i>'.repeat(7)}</span><i class="v4-both-knob">⌃<br>⌄</i></div></section>${v4Track('r',state.levelR)}</section><section class="v4-speed"><h2>Speed</h2><div class="v4-speed-list">${[1,2,3,4,5].map(n => `<button data-v4="speed" data-speed="${n}" class="${state.speed===n?'active':''}">${n}</button>`).join('')}</div></section>`;
}
function v4Control() {
  const expr = state.mode === 'expression';
  const running = state.running;
  const usePod = state.auto || state.selectedProgram;
  const podType = expr ? 'expression' : state.selectedProgram ? 'boost-stimulation' : usePod ? 'stimulation' : null;
  const title = state.selectedProgram || (expr ? 'Expression' : 'Stimulation');
  const tag = state.selectedProgram ? `${time(state.timer)} / 20:00` : expr ? time(state.timer) : '';
  const card = state.selectedProgram || state.auto ? v4AutoCard(expr?'expression':'stimulation',title,tag) : v4ManualCard();
  const topNotice = expr && state.auto ? `<p class="v4-switch-note">“ Looks like let-down has started. I’ve switched to<br>Expression mode for you. ”</p>` : '';
  const actions = running ? `<div class="v4-actions"><button class="v4-finish" data-v4="finish">■　Hold to Finish</button><button class="v4-pause ${state.paused?'play':''}" data-v4="pause">${state.paused?'▶':'<img src="./assets/figma-v2/icon-pause.svg" alt="Pause">'}</button></div>` : `<button class="v4-start" data-v4="start">Start Pumping</button>`;
  return `<section class="v4 v4-control ${expr?'expression':''}"><img class="v4-bg" src="./assets/figma-v2/control-bg.svg" alt="">${v4Status()}<header class="v4-top">${v4Back('home')}<h1>Pump Control</h1><button class="v4-circle"><img src="./assets/figma/settings.svg" alt="Settings"></button></header>${topNotice}<div class="v4-pump-row">${v4Hardware('l',state.milkL,podType)}${v4Hardware('r',state.milkR,podType)}</div><main class="v4-controls">${card}${v4Controls()}</main>${actions}<i class="v4-home-indicator"></i></section>`;
}
function v4ListCard(name, info, icon, selected, duration) { return `<button class="v4-list-card ${selected?'selected':''}" data-v4="manual" data-mode="${name.toLowerCase()}"><span class="icon">${icon}</span><span class="copy"><b>${name}${duration?` <em class="v4-time">${duration}</em>`:''}</b><small>${info}</small></span><i>›</i></button>`; }
function v4List() {
  const expanded = state.listExpanded === 'Milk Boost';
  return `<section class="v4 v4-list">${v4Status()}<header class="v4-top">${v4Back('control')}</header><h1>List</h1><main class="v4-list-main">${v4ListModeCards()}<button class="v4-create">＋ Create</button></main><main class="v4-list-main programs"><p class="v4-section-label">Programs</p><button class="v4-list-card"><span class="copy"><b>Cozy Flow <em class="v4-time">21:30</em></b></span><i class="play">▶</i></button><section class="v4-list-card ${expanded?'expanded':''}" data-v4="toggle-program">${expanded?`<div class="row"><span class="copy"><b>Milk Boost <em class="v4-time">20:00</em></b><small>Most suitable for daily use after successful<br>lactation</small></span><button class="play" data-v4="choose-program">▶</button></div><p> </p><span class="v4-program-bar"><i></i></span><span class="v4-legend"><span>Stimulate</span><span>Expression</span><b>?</b></span>`:`<div class="row"><span class="copy"><b>Milk Boost <em class="v4-time">20:00</em></b></span><button class="play" data-v4="choose-program">▶</button></div>`}</section><button class="v4-list-card"><span class="copy"><b>Power Pumping <em class="v4-time">45:00</em></b></span><i class="play">▶</i></button></main></section>`;
}
function v4Fit() {
  const stage=state.fitStage, checks=['posture','alignment','suction','Battery'];
  if(stage>=7) return `<div class="v4-overlay"><section class="v4-fit"><h2>Fit Check</h2><div class="v4-countdown">${stage===7?'3':stage===8?'2':stage===9?'1':'Start!'}<small>${stage===10?'Pumping begins now':''}</small></div></section></div>`;
  const done = i => stage > i+1 || stage===6;
  const active = i => stage===i+1;
  const lrL = stage>=3, lrR=stage>=4;
  return `<div class="v4-overlay"><section class="v4-fit"><h2>Fit Check</h2><div class="v4-fit-chips">${checks.map((c,i)=>`<span class="v4-fit-chip ${active(i)?'wait':''}"><i>${done(i)?'✓':active(i)?'•':''}</i>${c}</span>`).join('')}</div><p class="v4-fit-copy">${stage===6?'Everything is ok !':state.fitAdjust&&stage===2?'Almost there. Follow the on-screen guide to make a small adjustment.':'Checking your fit…'}</p><div class="v4-fit-pumps"><div class="v4-fit-unit"><span class="hardware"><img src="./assets/figma-v2/home-pumps.png" alt=""></span><p>L ${lrL?'<i>✓</i>':''}</p></div><div class="v4-fit-unit right"><span class="hardware"><img src="./assets/figma-v2/home-pumps.png" alt=""></span>${state.fitAdjust&&stage===2?'<i class="v4-fit-guide"></i>':''}<p>R ${lrR?'<i>✓</i>':''}</p></div></div></section></div>`;
}
function v4Confirm(){return `<div class="v4-overlay v4-centered-overlay"><section class="v4-confirm"><h2>Switch to Program?</h2><p>The timer will reset.</p><button data-v4="confirm">Confirm Switch</button><button data-v4="cancel">Not Now</button></section></div>`;}
function v4Log(){const l=state.milkL||7.1,r=state.milkR||7.1;return `<div class="v4-overlay"><section class="v4-log"><button class="v4-circle close" data-v4="control">×</button><h1>Log Pumping Amount</h1><p class="v4-log-date">Apr 1, 9:41 AM</p><div class="v4-amounts"><div class="v4-vessel-wrap"><div class="v4-vessel"><i class="fill"></i><button data-v4="milk" data-side="l">⌃<br>⌄</button></div><p class="v4-amount-number">${l.toFixed(1)}<small>oz</small></p></div><div class="v4-measure"><b>10 oz</b>${'<i></i>'.repeat(10)}<b>0</b></div><div class="v4-vessel-wrap"><div class="v4-vessel"><i class="fill"></i><button data-v4="milk" data-side="r">⌃<br>⌄</button></div><p class="v4-amount-number">${r.toFixed(1)}<small>oz</small></p></div></div><button class="v4-duration"><span>Duration</span><b>20 min　⌄</b></button><button class="v4-start v4-save" data-v4="save">Save</button></section></div>`;}
function v4Logged(){return `<div class="v4-overlay"><section class="v4-logged"><img src="./assets/figma-v2/bunny-a.png" alt=""><h1>Logged</h1><p>Today's data has been updated.<br>Every little change means the baby is quietly growing.</p><i class="v4-home-indicator"></i></section></div>`;}
function patchPumpNotice(page, modal) {
  if (state.page !== 'control' || modal) return false;
  const screen = root.querySelector(':scope > .v4-control');
  if (!screen || root.querySelector(':scope > .v4-overlay')) return false;
  const animatedNotice = ':scope > :is(.pump-control-header-start-notice, .pump-start-popup-returning, .c36-guide-skip)';
  if (!page.includes('pump-control-header-start-notice') && !page.includes('c36-guide-skip') && !screen.querySelector(animatedNotice)) return false;
  const template = document.createElement('template');
  template.innerHTML = page;
  const next = template.content.firstElementChild;
  if (!next?.matches('.v4-control') ||
      ['v3-pro-control', 'm5-control'].some(model => screen.classList.contains(model) !== next.classList.contains(model))) return false;

  const controls = screen.querySelector(':scope > main');
  const nextControls = next.querySelector(':scope > main');
  const actions = ':scope > :is(.v4-start, .v4-actions)';
  const header = ':scope > .pump-control-header';
  if (!controls || !nextControls || !screen.querySelector(actions) || !next.querySelector(actions)) return false;
  const currentCards = [...controls.children];
  const nextCards = [...nextControls.children];
  if (currentCards.length !== nextCards.length) return false;

  if (!screen.classList.contains('pump-notice-transition')) {
    screen.classList.add('pump-notice-transition');
    // Resolve the resting layout before changing the notice on a newly mounted screen.
    screen.getBoundingClientRect();
  }
  screen.classList.toggle('expression', next.classList.contains('expression'));
  // Keep the notice transition mounted while switching between idle pump photos and live vessels.
  const pumpRow = screen.querySelector(':scope > .v4-pump-row');
  const nextPumpRow = next.querySelector(':scope > .v4-pump-row');
  if (pumpRow && nextPumpRow && Boolean(pumpRow.querySelector('.c32-pump')) !== Boolean(nextPumpRow.querySelector('.c32-pump'))) {
    pumpRow.replaceWith(nextPumpRow);
    const measurements = screen.querySelector(':scope > .air2-measurements');
    const nextMeasurements = next.querySelector(':scope > .air2-measurements');
    if (measurements && nextMeasurements) measurements.replaceWith(nextMeasurements);
  }
  for (const selector of [header, actions]) {
    const current = screen.querySelector(selector);
    const replacement = next.querySelector(selector);
    if (!current || !replacement || current.isEqualNode(replacement)) continue;
    if (current.matches('.pump-control-header-start-notice') && replacement.matches('.pump-alert-returning') &&
        animatePumpStartPopupReturn(current, replacement)) continue;
    if (current.matches('.pump-start-popup-returning') && replacement.matches('.pump-alert-returning')) continue;
    current.replaceWith(replacement);
  }
  const currentNotice = screen.querySelector(':scope > .c36-notice');
  const nextNotice = next.querySelector(':scope > .c36-notice');
  if (currentNotice && nextNotice) {
    if (currentNotice.dataset.notice !== nextNotice.dataset.notice) currentNotice.replaceWith(nextNotice);
  } else if (currentNotice) {
    currentNotice.remove();
  } else if (nextNotice) {
    (screen.querySelector(':scope > .v3-pro-console') || screen.querySelector(header)).after(nextNotice);
  }
  if (nextNotice) screen.classList.toggle('pump-device-guide-backdrop', nextNotice.classList.contains('c36-device-guide-skip'));
  screen.classList.toggle('has-c36-notice', !!nextNotice);
  // Keep the scroll container and unchanged cards mounted while the notice changes.
  currentCards.forEach((card, index) => {
    if (!card.isEqualNode(nextCards[index])) card.replaceWith(nextCards[index]);
  });
  window.air2UpdateMeasurements?.(screen);
  return true;
}

function v4View(){
  if (state.page === 'home') state.pumpControlReturnPage = 'home';
  if (state.page === 'settings' && !state.modal && root.querySelector(':scope > .pump-settings-page')) return;
  const starting = state.page === 'control' && state.running &&
    root.querySelector(':scope > .v4-control > .air2-measurements:not([data-pumping])');
  const idlePhotos = starting ? root.querySelectorAll('.v4-front-view-pump .r2-hardware > img') : [];
  const previousList = root.querySelector(':scope > .rr-list-layer:not(.rr-list-leaving)');
  const listUnderlay = previousList?.querySelector('.rr-list-underlay > :first-child') ||
    root.querySelector(':scope > .v4-control, :scope > .v4-home');
  const controlScrollTop = listUnderlay?.matches('.v4-control') ? listUnderlay.scrollTop : 0;
  const previousScroll = previousList?.querySelector('.rr-list-content');
  const listScroll = previousScroll?.scrollTop ?? Number(previousList?.dataset.listScroll || 0);
  const page=state.page==='device'?v4Device():state.page==='home'?v4Home():state.page==='list'?v4List():state.page==='settings'?v4PumpSettings():v4Control();
  const modal=state.modal==='fit'?v4Fit():state.modal==='confirm'?v4Confirm():state.modal==='log'?v4Log():state.modal==='logged'?v4Logged():'';
  const patched = patchPumpNotice(page, modal);
  if (!patched) {
    root.innerHTML=page+modal;
    const control = root.querySelector(':scope > .v4-control');
    if (control && controlScrollTop) control.scrollTop = controlScrollTop;
  }
  window.CozieComfortCheck?.sync();
  if (starting) window.animatePumpActivation?.(root.querySelector(':scope > .v4-control'), idlePhotos);
  if (patched) return;
  const listLayer = root.querySelector(':scope > .rr-list-layer');
  if (listLayer) {
    if (listUnderlay) listLayer.querySelector('.rr-list-underlay').append(listUnderlay);
    const list = listLayer.querySelector('.rr-list-content');
    if (list) list.scrollTop = listScroll;
    else listLayer.dataset.listScroll = listScroll;
    if (list && !previousScroll) {
      const focusTarget = previousList ? '[role="tab"][aria-selected="true"]' : '.rr-sheet-nav';
      listLayer.querySelector(focusTarget)?.focus({preventScroll:true});
    }
  } else if (previousList && state.page !== 'list') {
    previousList.querySelector('.rr-list-underlay').replaceChildren();
    previousList.querySelector(':scope > .v4-centered-overlay')?.remove();
    previousList.inert = true;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previousList.classList.remove('rr-list-entering');
      previousList.classList.add('rr-list-leaving');
      root.append(previousList);
      previousList.querySelector('.rr-list-sheet').addEventListener('animationend', event => {
        if (event.target === event.currentTarget) previousList.remove();
      });
    }
    if (!state.modal) root.querySelector(':scope > .v4-control [data-v4="list"]')?.focus({preventScroll:true});
  }
}

view=v4View;
function v4RunFit(){v4FitTimers.forEach(clearTimeout);v4FitTimers=[];state.modal='fit';state.fitStage=0;v4View();[1,2,3,4,5,6,7,8,9,10].forEach((stage,index)=>v4FitTimers.push(setTimeout(()=>{state.fitStage=stage;v4View();if(stage===10)setTimeout(()=>{state.modal=null;state.running=true;state.paused=false;v4View();},450)},(index+1)*650)));}
function v4StartHold(button, event) {
  if (v4Hold || event.button !== 0 || !state.running || state.modal ||
      state.endingPending || state.air2CriticalBatteryActive ||
      document.body.classList.contains('review-static')) return;
  root.setPointerCapture(event.pointerId);
  button.classList.add('holding');
  const timer = setTimeout(() => {
    v4Hold = null;
    v4HoldNeedsRender = false;
    button.classList.remove('holding');
    if (state.page !== 'control' || !state.running || state.modal) return;
    window.Air2Report?.sample(state);
    if (state.selectedProgram) {
      state.riConclusionLevel = state.riInterventionCount > 0 ? 'L1' : 'L0';
      state.riConclusionSource = 'rhythm-record';
      state.rrConclusionProgram = state.selectedProgram;
      state.rrConclusionPhases = null;
      state.rrConclusionDuration = time(state.timer);
    }
    state.air2SessionEnded = true;
    state.running = false;
    state.paused = false;
    state.modal = 'log';
    v4View();
  }, 2000);
  v4Hold = {timer, pointerId: event.pointerId, button};
}
function v4CancelHold(event) {
  if (!v4Hold || ('pointerId' in event && event.pointerId !== v4Hold.pointerId)) return;
  clearTimeout(v4Hold.timer);
  v4Hold.button.classList.remove('holding');
  v4Hold = null;
  if (v4HoldNeedsRender) {
    v4HoldNeedsRender = false;
    v4View();
  }
}
root.addEventListener('pointerdown',event=>{const drag=event.target.closest('[data-v4-drag]');const finish=event.target.closest('[data-v4="finish"]');if(finish){event.preventDefault();v4StartHold(finish,event);return}if(!drag)return;event.preventDefault();v4Drag={kind:drag.dataset.v4Drag,side:drag.dataset.side,startY:event.clientY,l:state.levelL,r:state.levelR};drag.setPointerCapture?.(event.pointerId)},true);
root.addEventListener('pointermove',event=>{if(!v4Drag)return;const delta=clamp(Math.round((v4Drag.startY-event.clientY)/28),-3,3);if(v4Drag.kind==='level'){const key=v4Drag.side==='l'?'levelL':'levelR';state[key]=clamp((v4Drag.side==='l'?v4Drag.l:v4Drag.r)+delta,1,9)}else{state.levelL=clamp(v4Drag.l+delta,1,9);state.levelR=clamp(v4Drag.r+delta,1,9)}},true);
root.addEventListener('pointerup',event=>{if(v4Drag){v4Drag=null;v4View()}v4CancelHold(event)},true);
root.addEventListener('pointercancel',event=>{v4Drag=null;v4CancelHold(event)},true);
root.addEventListener('lostpointercapture',v4CancelHold);
window.addEventListener('blur',v4CancelHold);
root.addEventListener('click',event=>{const el=event.target.closest('[data-v4]');if(!el)return;event.preventDefault();event.stopImmediatePropagation();const action=el.dataset.v4;if(action==='device'){state.page='device';state.modal=null}if(action==='home'){state.page='home';state.modal=null}if (action === 'control') {
  if (state.page === 'device' || state.page === 'home') state.pumpControlReturnPage = state.page;
  state.page = 'control';
  state.modal = null;
}
if(action==='start'){v4RunFit();return}if(action==='mode'){state.mode=el.dataset.mode;state.selectedProgram=null}if(action==='auto'&&window.Air2PumpModels?.supportsAutoSwitch()!==false){state.auto=!state.auto}if(action==='speed'){state.speed=Number(el.dataset.speed);if(isAir2PresetProgram(state))state.air2PresetSpeed=state.speed}if(action==='pause'){if(state.paused&&state.selectedProgram&&air2ProgramPosition(state)>=air2ProgramDuration(state))return;state.paused=!state.paused}if(action==='list'){state.page='list'}if(action==='manual'){state.mode=el.dataset.mode;state.selectedProgram=null;state.page='control'}if(action==='toggle-program'){state.listExpanded=state.listExpanded==='Milk Boost'?null:'Milk Boost'}if(action==='choose-program'){state.modal='confirm'}if(action==='confirm'){state.modal=null;state.page='control';state.selectedProgram='Milk Boost';state.rhythmSequence=null;state.rhythmDurations=null;state.reportRhythmStages=null;state.rhythmIndex=0;state.rhythmStageStartedAt=0;state.programStartedAt=0;state.mode='stimulation';state.auto=window.Air2PumpModels?.supportsAutoSwitch()!==false;state.timer=0;state.running=true;state.paused=false}if(action==='cancel'){state.modal=null}if(action==='milk'){const key=el.dataset.side==='l'?'milkL':'milkR';state[key]=+(Math.max(7.1,state[key])+.1).toFixed(1)}if(action==='save'){state.modal='logged';state.hasLogged=true;setTimeout(()=>{if(state.modal==='logged'){state.modal=null;state.page='home';v4View()}},3300)}v4View()},true);
v4View();
