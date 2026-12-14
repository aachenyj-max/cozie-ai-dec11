/* Device page only: rebuilt directly from Figma node 1:13028. */
function d4Asset(name) { return `./assets/figma-device-r3/${name}`; }

v4Status = function () {
  return `<div class="v4-status d4-status"><span>9:41</span><span class="levels"><img class="cell" src="${d4Asset('status-cell.svg')}" alt=""><img class="wifi" src="${d4Asset('status-wifi.svg')}" alt=""><img class="battery" src="${d4Asset('status-battery.svg')}" alt=""></span></div>`;
};

function d4DeviceIcon() {
  return `<span class="d4-device-icon"><img src="${d4Asset('device-icon.svg')}" alt=""></span>`;
}

function d4Battery(side, value) {
  return `<span class="d4-battery"><b>${side}</b><i><img src="${d4Asset('battery-outline.svg')}" alt=""><em style="width:${18 * value / 100}px"></em><strong>${value}</strong></i></span>`;
}

function d4LastPump(model) {
  return (state.air2SessionHistory || []).reduce((latest, record) => {
    if ((record.model || 'Air 2') !== model || !Number.isFinite(record.recordedAt)) return latest;
    if (!(record.total > 0 || record.duration > 300)) return latest;
    return !latest || record.recordedAt >= latest.recordedAt ? record : latest;
  }, null);
}

function d4PumpAge(recordedAt, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - recordedAt) / 60000));
  const hours = Math.floor(minutes / 60);
  if (!minutes) return '<strong>Just now</strong>';
  return `${hours ? `<span><strong>${hours}</strong> h</span>` : ''}<span><strong>${minutes % 60}</strong> m ago</span>`;
}

function d4RecordCopy(record) {
  if (!record) return '<div class="d4-card-copy"><h2>No breast feeding<br>record available</h2></div>';
  const clock = new Intl.DateTimeFormat('en-US', {hour:'numeric', minute:'2-digit'}).format(record.recordedAt);
  const volume = (Number(record.total) || 0).toFixed(1);
  return `<div class="d4-last-pump">
      <span>Last Pump</span>
      <div class="d4-pump-age" data-d4-last-pump="${record.recordedAt}">${d4PumpAge(record.recordedAt)}</div>
    </div>
    <dl class="d4-pump-details">
      <div><dt>Last Time</dt><dd>${clock}</dd></div>
      <div><dt>Last Volume</dt><dd>${volume} oz</dd></div>
    </dl>`;
}

function d4TabIcon(id) {
  const icons = {
    home:`<img class="d4-home-outline" src="${d4Asset('nav-v4-home-outline.svg')}" alt=""><img class="d4-home-smile" src="${d4Asset('nav-v4-home-smile.svg')}" alt="">`,
    device:`<img src="${d4Asset('nav-v4-device.svg')}" alt="">`,
    community:`<img src="${d4Asset('nav-v4-community-planet.svg')}" alt=""><img src="${d4Asset('nav-v4-community-ring.svg')}" alt="">`,
    me:`<img src="${d4Asset('nav-v4-me-head.svg')}" alt=""><img src="${d4Asset('nav-v4-me-body.svg')}" alt="">`
  };
  return `<span class="d4-tab-icon ${id}">${icons[id]}</span>`;
}

v4Nav = function (active) {
  const tabs = [['home','Home'],['device','Device'],['community','Community'],['me','Me']];
  return `<nav class="v4-nav d4-nav">${tabs.map(([id,label]) => `<button ${id === 'home' ? 'data-app-home' : id === 'device' ? 'data-v4="device"' : ''} class="${id === active ? 'active' : ''}">${d4TabIcon(id)}<small>${label}</small></button>`).join('')}</nav>`;
};

v4Device = function () {
  const model = window.Air2PumpModels?.current();
  const modelName = model?.name ?? 'Air 2';
  const {left, right} = model?.battery ?? {left:80, right:75};
  const charge = model?.singleBattery ? d4Battery('', left) : d4Battery('L', left) + d4Battery('R', right);
  return `<section class="v4 v4-device d4-device"><img class="d4-page-bg" src="${d4Asset('page-bg.svg')}" alt="">${v4Status()}<header class="v4-top v4-device-title"><h1>My Device</h1><button class="v4-circle d4-add" aria-label="Add device" aria-haspopup="menu" aria-expanded="false"><img src="${d4Asset('plus-h.svg')}" alt=""><img src="${d4Asset('plus-v.svg')}" alt=""></button></header><div class="d4-add-menu" role="menu" hidden><button type="button" role="menuitem" data-d4-menu="add"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/></svg><span>Add device</span></button><button type="button" role="menuitem" data-d4-menu="scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V7a3 3 0 0 1 3-3h2M15 4h2a3 3 0 0 1 3 3v2M20 15v2a3 3 0 0 1-3 3h-2M9 20H7a3 3 0 0 1-3-3v-2M4 12h16"/></svg><span>Scan</span></button></div><button class="v4-device-card d4-card" data-v4="control"><img class="d4-card-glow" src="${d4Asset('card-glow.svg')}" alt=""><div class="d4-card-info">${d4DeviceIcon()}<span><strong>Breast Pump</strong><small><b>${modelName}</b>${charge}</small></span></div><img class="d4-chevron" src="${d4Asset('chevron.svg')}" alt=""><div class="d4-art"><div class="d4-mother"><img src="${d4Asset('mother.svg')}" alt=""></div><img class="d4-bottle-a" src="${d4Asset('bottle-a.svg')}" alt=""><img class="d4-bottle-b" src="${d4Asset('bottle-b.svg')}" alt=""><img class="d4-bottle-c" src="${d4Asset('bottle-c.svg')}" alt=""></div>${d4RecordCopy(d4LastPump(modelName))}</button>${v4Nav('device')}${v4CozieEntry({ inDock: true })}</section>`;
};


document.addEventListener('click', function(event) {
  const page = document.querySelector('#demo .d4-device');
  if (!page) return;
  const menu = page.querySelector('.d4-add-menu');
  const trigger = page.querySelector('.d4-add');
  if (event.target.closest('.d4-add')) {
    menu.hidden = !menu.hidden;
    trigger.setAttribute('aria-expanded', String(!menu.hidden));
    return;
  }
  const item = event.target.closest('[data-d4-menu]');
  if (item || !event.target.closest('.d4-add-menu')) {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }
  if (item?.dataset.d4Menu === 'add') window.dispatchEvent(new Event('device-assistant-select-device'));
  if (item?.dataset.d4Menu === 'scan') window.alert('Scanning is not available in this prototype.');
});
document.addEventListener('keydown', function(event) {
  if (event.key !== 'Escape') return;
  const menu = document.querySelector('#demo .d4-add-menu:not([hidden])');
  if (!menu) return;
  menu.hidden = true;
  const trigger = document.querySelector('#demo .d4-add');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.focus();
});
