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
  const productImage = model.dockImage || model.image;
  const pumps = productImage || h7Asset('dock-pumps-13-10849.png');
  const frontView = model.dockImage && model.dockImage === model.controlImage;
  const artwork = model.singleBattery ? `<img class="h7-dock-console" src="${pumps}" alt="">` :
    `<span class="h7-pump-pair${productImage ? ' h7-model-pair' : ''}${frontView ? ' h7-air2-front' : ''}"><i><img src="${pumps}" alt=""></i><i><img src="${pumps}" alt=""></i></span>`;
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

let h7BalanceMode = 'day';

function h7NewAsset(name, alt = '') {
  return `<img src="./assets/pump-home/${name}" alt="${alt}">`;
}

// The sample records use December 2026 as the opening month.
const h7SampleMonth = 2026 * 12 + 11;
const h7DefaultDemandMl = 350;
const h7MonthName = new Intl.DateTimeFormat('en-US', {month:'short', timeZone:'UTC'});
const h7MonthTitle = new Intl.DateTimeFormat('en-US', {month:'short', year:'numeric', timeZone:'UTC'});
const h7MonthDate = (month, day = 1) => new Date(Date.UTC(Math.floor(month / 12), month % 12, day));
const h7HistoryCoverage = ['supply','supply','supply','demand','demand','','',
  'both','','supply','both','','demand','both'];
const h7BalanceKinds = ['supply', 'demand'];
const h7RecordDate = new Intl.DateTimeFormat('en-US', {year:'numeric', month:'numeric', day:'numeric', timeZone:'Asia/Shanghai'});
let h7VisibleMonth = h7SampleMonth;

function h7BalanceRecords(month) {
  const recordedSupply = new Map();
  for (const record of state.air2SessionHistory || []) {
    if (!Number.isFinite(record.recordedAt) || !Number.isFinite(record.total)) continue;
    const parts = h7RecordDate.formatToParts(record.recordedAt);
    const year = Number(parts.find(part => part.type === 'year').value);
    const monthIndex = Number(parts.find(part => part.type === 'month').value) - 1;
    if (year * 12 + monthIndex !== month) continue;
    const day = Number(parts.find(part => part.type === 'day').value);
    recordedSupply.set(day, (recordedSupply.get(day) || 0) + record.total);
  }
  const dayCount = h7MonthDate(month + 1, 0).getUTCDate();
  return Array.from({length:dayCount}, (_, i) => {
    const day = i + 1;
    let coverage = '';
    if (month < h7SampleMonth) coverage = h7HistoryCoverage[(h7SampleMonth - month + day - 2) % h7HistoryCoverage.length];
    if ((month === h7SampleMonth && day <= 12 && day !== 6 && day !== 7) ||
        (month === h7SampleMonth - 1 && day === 30)) coverage = 'both';
    // Sample neighboring days along gradual trends before applying the demo recording gaps.
    const elapsed = (h7MonthDate(month, day) - h7MonthDate(h7SampleMonth)) / 86400000;
    const supply = Math.round(575 + 26 * Math.sin((elapsed - 3) / 3.4) + 10 * Math.sin(elapsed / 8));
    const demand = Math.round(559 + 16 * Math.sin((elapsed - 5) / 3.9) + 7 * Math.sin(elapsed / 9));
    const hasRecordedSupply = recordedSupply.has(day);
    const hasSampleDemand = coverage === 'both' || coverage === 'demand';
    const usesDefaultDemand = hasRecordedSupply && !hasSampleDemand;
    return {
      day,
      hasRecordedSupply,
      supply: hasRecordedSupply ? Math.round(recordedSupply.get(day) * 29.5735) : coverage === 'both' || coverage === 'supply' ? supply : null,
      demand: hasSampleDemand ? demand : usesDefaultDemand ? h7DefaultDemandMl : null,
      usesDefaultDemand
    };
  });
}

function h7BalanceRingLabel(record) {
  return h7BalanceKinds.map(kind => `${kind}: ${h7BalanceValueLabel(record, kind)}`).join(', ');
}

function h7BalanceRing(record) {
  const {supply, demand} = record;
  const radius = 12.7;
  const stroke = 4.8;
  const size = 2 * (radius + stroke / 2 + .65);
  const center = size / 2;
  const gap = (stroke + 1.3) / (2 * Math.PI * radius);
  const supplyShare = supply !== null && demand !== null && supply + demand ? supply / (supply + demand) : .5;
  const circle = `cx="${center}" cy="${center}" r="${radius}" stroke-width="${stroke}" fill="none"`;
  const colors = ['#a91640', '#ff83a5'];
  const segments = h7BalanceKinds.map((kind, i) => {
    if (record[kind] === null) return '';
    const share = i ? 1 - supplyShare : supplyShare;
    const start = i ? supplyShare : 0;
    return `<circle ${circle} pathLength="1" stroke="${colors[i]}" stroke-linecap="round" stroke-dasharray="${Math.max(.001, share - gap)} 1" stroke-dashoffset="${-start - gap / 2}" transform="rotate(90 ${center} ${center})"/>`;
  }).join('');
  return `<svg class="h7-volume-ring" viewBox="0 0 ${size} ${size}" role="img" aria-label="${h7BalanceRingLabel(record)}">
    <circle ${circle} stroke="#eadadd"/>${segments}</svg>`;
}

function h7BalanceValueLabel(record, kind) {
  if (record[kind] === null) return 'no record';
  const note = kind === 'demand' && record.usesDefaultDemand ? ' (demo default)' : '';
  return `${record[kind]} ml${note}`;
}

function h7CalendarMonth(month) {
  const first = h7MonthDate(month);
  const firstWeekdayColumn = (first.getUTCDay() + 6) % 7 + 1;
  const cells = h7BalanceRecords(month).map(record => {
    const {day} = record;
    const date = h7MonthDate(month, day);
    const selected = month === h7SampleMonth && day === 12;
    const marked = month === h7SampleMonth && [3, 5, 6, 10, 12].includes(day);
    return `<time class="h7-month-date${selected ? ' is-selected' : ''}" datetime="${date.toISOString().slice(0, 10)}">
      <small>${day}</small>${selected ? h7NewAsset('month-selected-day.svg') : ''}${h7BalanceRing(record)}${marked ? '<i class="h7-month-marker" aria-hidden="true"></i>' : ''}
    </time>`;
  });
  return `<section class="h7-calendar-month" data-calendar-month="${month}" aria-label="${h7MonthTitle.format(first)}" style="--first-weekday:${firstWeekdayColumn}">
    <div class="h7-calendar-month-heading"><strong>${h7MonthName.format(first)}</strong></div>
    <div class="h7-calendar-grid">${cells.join('')}</div>
  </section>`;
}

function h7SmoothTrendPath(points) {
  const segments = points.slice(1).map(([x, y], i) => {
    const [previousX, previousY] = points[i];
    const width = x - previousX;
    return {width, slope:(y - previousY) / width};
  });
  const tangents = points.map((_, i) => {
    const before = segments[i - 1];
    const after = segments[i];
    if (!before || !after) return (before || after)?.slope ?? 0;
    if (before.slope * after.slope <= 0) return 0;

    // Monotone cubic interpolation accounts for gaps without overshooting the recorded values.
    const beforeWeight = before.width + 2 * after.width;
    const afterWeight = 2 * before.width + after.width;
    return (beforeWeight + afterWeight) / (beforeWeight / before.slope + afterWeight / after.slope);
  });
  return points.map(([x, y], i) => {
    if (!i) return `M ${x} ${y}`;
    const [previousX, previousY] = points[i - 1];
    const width = segments[i - 1].width;
    const startSlope = tangents[i - 1];
    const endSlope = tangents[i];
    // Give flat tangents longer handles to round out crests and troughs.
    const startHandle = startSlope === 0 ? width * .45 : width / 3;
    const endHandle = endSlope === 0 ? width * .45 : width / 3;
    return `C ${previousX + startHandle} ${previousY + startHandle * startSlope}, ${x - endHandle} ${y - endHandle * endSlope}, ${x} ${y}`;
  }).join(' ');
}

function h7BalanceTrend(month) {
  const records = h7BalanceRecords(month);
  const values = records.flatMap(({supply, demand}) => [supply, demand]).filter(value => value !== null);
  const min = Math.min(500, ...values);
  const max = Math.max(700, ...values);
  const step = Math.ceil((max - min) / 400) * 100;
  const low = Math.floor(min / step) * step;
  const high = Math.max(low + 2 * step, Math.ceil(max / step) * step);
  const levels = Array.from({length:(high - low) / step + 1}, (_, i) => low + i * step);
  const plot = {left:29.1453, right:312.137, top:27.8604, bottom:86.9789};
  const x = day => plot.left + (day - 1) * (plot.right - plot.left) / (records.length - 1);
  const y = amount => plot.bottom - (amount - low) * (plot.bottom - plot.top) / (high - low);
  const days = [1, 5, 10, 15, 20, 25, records.length];
  const label = h7MonthName.format(h7MonthDate(month));
  const series = h7BalanceKinds.map(kind => {
    const points = records.filter(record => record[kind] !== null).map(record => [x(record.day), y(record[kind]), record]);
    const path = h7SmoothTrendPath(points);
    return `<g class="h7-trend-${kind}"><path d="${path}"/>${points.map(([px, py, record]) =>
      `<circle cx="${px}" cy="${py}" r="${points.length === 1 ? 2 : 3}" ${points.length === 1 ? '' : 'class="h7-trend-hit"'} data-day="${record.day}"><title>${label} ${record.day} · ${kind}: ${h7BalanceValueLabel(record, kind)}</title></circle>`).join('')}</g>`;
  }).join('');
  return `<svg class="h7-trend-plot" viewBox="0 0 330 109.403" role="img" aria-label="${h7MonthTitle.format(h7MonthDate(month))} supply and demand in milliliters">
    <g class="h7-trend-grid">${levels.map(level => `<line x1="${plot.left}" x2="${plot.right}" y1="${y(level)}" y2="${y(level)}"/>`).join('')}
    ${days.map(day => `<line x1="${x(day)}" x2="${x(day)}" y1="${plot.top}" y2="${plot.bottom}"/>`).join('')}</g>
    <g class="h7-trend-labels"><text x="15" y="16.1">ml</text>${levels.map(level => `<text x="9.85" y="${y(level) + 2.65}">${level}</text>`).join('')}
    ${days.map(day => `<text x="${x(day)}" y="100.5" text-anchor="middle">${day === 1 ? label + ' 1' : day}</text>`).join('')}</g>
    ${series}${values.length ? '' : '<text class="h7-trend-labels" x="171" y="60" text-anchor="middle">No records</text>'}</svg>`;
}

function h7BalanceCalendar() {
  const months = Array.from({length:5}, (_, i) => h7CalendarMonth(h7VisibleMonth + i - 2));
  return `<section class="h7-balance-calendar" aria-labelledby="h7-calendar-title">
    <h2 id="h7-calendar-title" aria-live="polite">${h7MonthTitle.format(h7MonthDate(h7VisibleMonth))}</h2>
    <div class="h7-calendar-weekdays">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => `<small>${day}</small>`).join('')}</div>
    <div class="h7-calendar-scroll" tabindex="0" role="region" aria-label="Scroll calendar by month">${months.join('')}</div>
  </section>`;
}

function h7InitializeCalendar() {
  const scroller = document.querySelector('#demo .h7-calendar-scroll:not([data-ready])');
  if (!scroller) return;

  scroller.dataset.ready = '';
  const previousMonth = scroller.children[1];
  scroller.scrollTop = previousMonth.offsetTop + previousMonth.querySelector('time:last-child').offsetTop;
  const title = scroller.closest('.h7-balance-calendar').querySelector('h2');
  scroller.addEventListener('scroll', () => {
    const top = scroller.scrollTop;
    const first = scroller.firstElementChild;
    const last = scroller.lastElementChild;
    const center = top + scroller.clientHeight / 2;
    const page = Array.from(scroller.children).findLast(child => child.offsetTop <= center) || first;
    const month = Number(page.dataset.calendarMonth);
    if (month !== h7VisibleMonth) {
      h7VisibleMonth = month;
      title.textContent = page.getAttribute('aria-label');
      scroller.closest('.h7-balance').querySelector('.h7-trend-plot').outerHTML = h7BalanceTrend(month);
    }
    if (top < scroller.clientHeight / 2) {
      scroller.insertAdjacentHTML('afterbegin', h7CalendarMonth(Number(first.dataset.calendarMonth) - 1));
      scroller.scrollTop = top + first.offsetTop;
    } else if (scroller.scrollHeight - top - scroller.clientHeight < scroller.clientHeight / 2) {
      scroller.insertAdjacentHTML('beforeend', h7CalendarMonth(Number(last.dataset.calendarMonth) + 1));
    }
  }, {passive:true});
}

let h7InsightText;
let h7StopInsightSweep;
new MutationObserver(() => {
  h7InitializeCalendar();
  const text = document.querySelector('#demo .h7-personalized-intro p');
  if (text === h7InsightText) return;
  h7StopInsightSweep?.();
  h7InsightText = text;
  h7StopInsightSweep = text ? observeCozieTextSweep(text, text.closest('.v4-home-cards')) : null;
}).observe(document.getElementById('demo'), {childList:true, subtree:true});

function h7MilkBalance() {
  const month = h7BalanceMode === 'month';
  const records = h7BalanceRecords(h7SampleMonth);
  const summary = records.findLast(({supply, demand}) => supply !== null || demand !== null);
  const {supply, demand} = summary;
  const difference = supply - demand;
  const balanceLabel = difference > 0 ? `↗ &nbsp;Surplus +${difference} ml` :
    difference < 0 ? `↘ &nbsp;Shortfall ${Math.abs(difference)} ml` : 'Balanced';
  const amount = value => value === null ? '–' : `${value} <small>ml</small>`;
  return `<section class="h7-balance${month ? ' h7-balance-month' : ''}" aria-label="Milk balance">
    <div class="h7-balance-tabs" role="group" aria-label="Milk balance period">
      <button type="button" data-balance-mode="day" aria-label="Day" aria-pressed="${!month}">D</button>
      <button type="button" data-balance-mode="month" aria-label="Month" aria-pressed="${month}">M</button>
    </div>
    ${month ? h7BalanceCalendar() : `
      <div class="h7-balance-weeks">${records.slice(0, 7).map(record => {
        const {day} = record;
        const art = day <= 5 ? `day-${day}.svg` : 'day-empty.svg';
        const ring = record.hasRecordedSupply ? h7BalanceRing(record) : h7NewAsset(art, h7BalanceRingLabel(record));
        return `<span${day === 3 ? ' class="is-selected"' : ''}><small>${day}</small>${ring}</span>`;
      }).join('')}</div>
      <div class="h7-balance-ring">
        ${h7NewAsset('balance.svg', h7BalanceRingLabel(summary))}
        <div class="h7-balance-figures"><span>Mom<br>Supply<b>${amount(supply)}</b></span><span>Baby<br>Need<b>${amount(demand)}</b></span></div>
        ${supply !== null && demand !== null ? `<span class="h7-balance-surplus">${balanceLabel}</span>` : ''}
      </div>`}
    <section class="h7-balance-trend" aria-label="Supply vs. Demand Trend">
      <span class="h7-balance-key">${h7NewAsset('dot-supply.svg')}<span>Supply</span>${h7NewAsset('dot-demand.svg')}<span>Demand</span></span>
      ${h7BalanceTrend(month ? h7VisibleMonth : h7SampleMonth)}
    </section>
  </section>`;
}

function h7Personalized() {
  const milestones = [
    ['Initialization','initialization',32], ['Month 1','month-one',117],
    ['Month 2','month-three',208], ['Month 3','month-three',299]
  ];
  const modes = [['Stimulation','stimulation','L3-5','R4-6'],['Expression','expression','L4-7','R2-3'],['Mixed','mixed','L5-6','R3-6']];
  return `<section class="h7-personalized">
    <h2>Pumping Preference</h2>
    <div class="h7-personalized-intro"><h3>${h7NewAsset('sparkle.svg')} Insights</h3>
      <p>Even within the same mode, your preferred suction level may change during a pumping session. As you continue pumping, you may need to lower it by one or two levels.</p></div>
    <div class="h7-preference">
      <span class="h7-preference-silk" aria-hidden="true"><i></i><span>${h7NewAsset('silk.svg')}</span></span>
      <div class="h7-preference-learning">
        <ol class="h7-milestones">
          ${milestones.map(([name,art,center],i)=>`<li style="--milestone-center:${center / 338 * 100}%"${i===1 ? ' aria-current="step"' : ''}>
            <span class="h7-milestone-icon" aria-hidden="true">
              ${h7NewAsset(art+'.svg')}
              ${i===0 ? '<b class="h7-milestone-check">✓</b>' : ''}
              ${i>1 ? `<span class="h7-milestone-lock">${h7NewAsset('padlock.svg')}</span>` : ''}
              ${i===1 ? `<span class="h7-milestone-pointer">${h7NewAsset('marker.svg')}</span>` : ''}
            </span>
            <span class="h7-milestone-label">${name}</span>
            ${i===1 ? '<span class="h7-milestone-shine" aria-hidden="true"></span>' : ''}
          </li>`).join('')}
        </ol>
        <span class="h7-learning-chevron">${h7NewAsset('milestone-chevron.svg')}</span>
      </div>
      <div class="h7-preference-settings">
        <ul class="h7-preference-modes">${modes.map(([label,mode,left,right])=>`<li><span class="h7-preference-mode">${h7NewAsset(mode+'.svg')}${label}</span><span class="h7-preference-levels"><span>${left}</span><span>${right}</span></span></li>`).join('')}</ul>
        <div class="h7-preference-duration"><span>Pumping duration</span><strong>15–18 min</strong></div>
        <div class="h7-preference-footer">Updated at 6:15</div>
      </div>
    </div>
  </section>`;
}

function h7Accessories() {
  const items = [
    ['Insert', 'insert.png', 15, 30, 'Nipple shape may change over time. Check fit monthly.'],
    ['Duckbill Valve', 'valve.png', 12, 90, 'Lasts about 3 months. With each wash, check for warping or damage.']
  ];
  return `<section class="h7-accessories"><header><h2>Accessory Status</h2><button type="button" class="h7-accessory-view" data-accessory-view>View all ${h7NewAsset('view-all.svg')}</button></header>
    <div class="h7-accessory-grid">${items.map(([name, art, days, max, copy])=>`<article>
      ${h7NewAsset(art)}<h3>${name}</h3><strong><b>${days}</b> days left <small>/ ${max}</small></strong><p>${copy}</p>
    </article>`).join('')}</div>
  </section>`;
}

v4Home = function () {
  const data = state.hasLogged || !state.reviewFrozen;
  const lactation = data ? r2LactationResult(true) : `<img class="mother" src="./assets/figma-v2/home-group-b.svg" alt=""><div class="v4-lactation-record">No breast feeding record available</div><button class="v4-record-pill">Record</button>`;
  const records = state.r2RecordsOpen ? `<div class="r2-records"><button data-r2="close-records">×</button><h2>Pumping Records</h2><p>Apr 1 · 14.2 oz · 20 min</p><p>Mar 31 · 12.6 oz · 18 min</p></div>` : '';
  return `<section class="v4 v4-home h7-home h7-home-upgrade ${data ? 'r2-home-result' : 'r2-home-empty'}">${v4Status()}<header class="v4-top">${v4Back('device')}<h1>Breast Pump</h1>${v4CozieEntry({ glass: true })}</header><main class="v4-home-cards">${h7MilkBalance()}<section class="v4-home-card v4-lactation"><div class="v4-card-title"><div class="h7-lactation-tabs" role="tablist" aria-label="Lactation"><button type="button" role="tab" data-lactation-tab="record" aria-selected="${h7LactationTab === 'record'}" aria-controls="h7-record-panel"><img src="./assets/pump-home/record.svg" alt="">Record</button><button type="button" role="tab" data-lactation-tab="plan" aria-selected="${h7LactationTab === 'plan'}" aria-controls="h7-plan-panel"><img src="./assets/report-sparkle-figma.svg" alt="">Lactation Plan</button></div></div><div id="h7-record-panel" class="h7-lactation-panel" role="tabpanel" ${h7LactationTab !== 'record' ? 'hidden' : ''}>${lactation}</div><div id="h7-plan-panel" class="h7-lactation-panel h7-plan-panel" role="tabpanel" ${h7LactationTab !== 'plan' ? 'hidden' : ''}>${h7LactationPlan()}</div></section>${h7Personalized()}${h7Accessories()}</main>${h7Dock()}<i class="h7-home-indicator" aria-hidden="true"></i>${records}</section>`;
};

// Keep the selected segment when the home view is repainted.
document.getElementById('demo').addEventListener('click', function (event) {
  const period = event.target.closest('[data-balance-mode]');
  if (period) {
    const mode = period.dataset.balanceMode;
    if (mode === h7BalanceMode) return;
    const oldBalance = period.closest('.h7-balance');
    const cards = oldBalance.parentElement;
    const oldScroll = cards.scrollTop;
    const oldHeight = parseFloat(getComputedStyle(oldBalance).height);
    const oldTrend = oldBalance.querySelector('.h7-balance-trend');
    const oldTrendTop = parseFloat(getComputedStyle(oldTrend).top);
    const oldTrendShift = new DOMMatrixReadOnly(getComputedStyle(oldTrend).transform).m42;
    h7BalanceMode = mode;
    oldBalance.outerHTML = h7MilkBalance();
    const balance = cards.querySelector('.h7-balance');
    const selected = balance.querySelector('[aria-pressed="true"]');
    cards.scrollTop = oldScroll;
    selected.focus({preventScroll:true});
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const motion = {duration:380, easing:'cubic-bezier(.22,.74,.22,1)'};
      const trend = balance.querySelector('.h7-balance-trend');
      const shift = oldTrendTop + oldTrendShift - parseFloat(getComputedStyle(trend).top);
      balance.animate({height:[oldHeight + 'px', getComputedStyle(balance).height]}, motion);
      trend.animate({transform:[`translateY(${shift}px)`, 'translateY(0)']}, motion);
      const calendar = balance.querySelector('.h7-balance-calendar');
      if (calendar) {
        const clipped = Math.max(0, calendar.offsetHeight - (oldTrendTop + oldTrendShift - calendar.offsetTop));
        calendar.animate({transform:['translateY(-26px)', 'translateY(0)'], clipPath:[`inset(0 0 ${clipped}px)`, 'inset(0)'], opacity:[0,1]}, motion);
      } else {
        for (const panel of balance.querySelectorAll('.h7-balance-weeks, .h7-balance-ring')) {
          panel.animate({transform:['translateY(18px)', 'translateY(0)'], opacity:[0,1]}, motion);
        }
      }
    }
    return;
  }
  const accessories = event.target.closest('[data-accessory-view]');
  if (accessories) {
    const modal = document.createElement('dialog');
    modal.className = 'h7-accessory-dialog';
    modal.innerHTML = '<header><h2>Accessory Status</h2><button type="button" aria-label="Close accessory status">×</button></header>' +
      accessories.closest('section').querySelector('.h7-accessory-grid').outerHTML;
    modal.querySelector('button').addEventListener('click', () => modal.close());
    modal.addEventListener('close', () => {modal.remove(); accessories.focus({preventScroll:true});});
    document.getElementById('demo').append(modal);
    modal.showModal();
    return;
  }
  const tab = event.target.closest('[data-lactation-tab]');
  if (!tab) return;
  h7LactationTab = tab.dataset.lactationTab;
  const card = tab.closest('.v4-lactation');
  card.querySelectorAll('[data-lactation-tab]').forEach(button => button.setAttribute('aria-selected', String(button === tab)));
  card.querySelector('#h7-record-panel').hidden = h7LactationTab !== 'record';
  card.querySelector('#h7-plan-panel').hidden = h7LactationTab !== 'plan';
});
