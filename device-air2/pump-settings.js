const pumpSettingsValues = new Map();

function currentPumpSettingsValues() {
  const model = window.Air2PumpModels.current();
  if (!pumpSettingsValues.has(model.name)) {
    pumpSettingsValues.set(model.name, {brightness:50, adaptive:true, nightLight:true});
  }
  return pumpSettingsValues.get(model.name);
}

function v4PumpSettings() {
  const model = window.Air2PumpModels.current();
  const values = currentPumpSettingsValues();
  const asset = name => './assets/device-settings/' + name;
  const icon = name => `<img src="${asset(name)}" alt="">`;
  const divider = (name = 'divider.svg') => `<div class="pump-settings-divider" aria-hidden="true">${icon(name)}</div>`;
  const battery = value => `<span class="pump-settings-battery" aria-label="Battery ${value}%">${icon('battery.svg')}<b>${value}</b></span>`;
  const toggle = (key, label) => `<button type="button" class="pump-settings-row" role="switch" aria-label="${label}" aria-checked="${values[key]}" data-pump-setting="${key}">
    <span>${label}${key === 'adaptive' ? '<small class="pump-settings-auto">Auto</small>' : ''}</span>
    <span class="pump-settings-switch" aria-hidden="true"></span>
  </button>`;
  const photo = model.singleBattery ? asset('v3-pro.png') : model.image;
  return `<section class="v4 pump-settings-page" aria-labelledby="pump-settings-title">
    <header class="pump-settings-header">
      <button type="button" data-close-pump-settings aria-label="Back to Pump Control">${icon('back.svg')}</button>
      <h1 id="pump-settings-title" tabindex="-1">Setting</h1>
    </header>
    <main class="pump-settings-content">
      <section class="pump-settings-card pump-settings-device" aria-label="Current device">
        <div class="pump-settings-row">
          <span class="pump-settings-model">
            ${photo ? `<span class="pump-settings-photo${model.singleBattery ? ' v3-photo' : ''}"><img src="${photo}" alt=""></span>` : `<span class="pump-settings-device-badge">${d4DeviceIcon()}</span>`}
            <span><strong>${model.name}</strong><span class="pump-settings-charges">${battery(model.battery.left)}${model.singleBattery ? '' : battery(model.battery.right)}</span></span>
          </span>
          ${icon('chevron.svg')}
        </div>
        ${divider()}
        <button type="button" class="pump-settings-row" data-pump-settings-guide>
          <span class="pump-settings-guide-label">${icon('sparkle.svg')}Quick setup guide</span>${icon('chevron.svg')}
        </button>
      </section>
      <section class="pump-settings-group" aria-labelledby="pump-settings-behavior">
        <h2 id="pump-settings-behavior">Behavior Detection</h2>
        <div class="pump-settings-card">
          <div class="pump-settings-brightness">
            <label for="pump-settings-brightness">Screen/Button Brightness</label>
            <div class="pump-settings-range" data-reference="${values.brightness === 50}" style="--brightness:${values.brightness}%">
              ${icon('brightness.svg')}
              <input id="pump-settings-brightness" type="range" min="0" max="100" value="${values.brightness}">
            </div>
          </div>
          ${divider()}${toggle('adaptive', 'Adaptive Brightness')}
          ${divider()}${toggle('nightLight', 'Night Light Auto-on')}
        </div>
      </section>
      <section class="pump-settings-group" aria-labelledby="pump-settings-general">
        <h2 id="pump-settings-general">General Settings</h2>
        <div class="pump-settings-card">
          <div class="pump-settings-row">Firmware Upgrade<span class="pump-settings-trailing">New${icon('upgrade-badge.svg')}</span></div>
          ${divider('general-divider.svg')}
          <div class="pump-settings-row">Restore Factory${icon('restore-chevron.svg')}</div>
        </div>
      </section>
      <button type="button" class="pump-settings-delete" disabled>Delete</button>
    </main>
    <i class="pump-settings-home" aria-hidden="true"></i>
  </section>`;
}

root.addEventListener('click', event => {
  if (event.target.closest('[data-open-pump-settings]')) {
    state.page = 'settings';
    v4View();
    root.querySelector('#pump-settings-title')?.focus({preventScroll:true});
  } else if (event.target.closest('[data-close-pump-settings]')) {
    state.page = 'control';
    v4View();
    root.querySelector('[data-open-pump-settings], .pump-alert-rabbit')?.focus({preventScroll:true});
  } else if (event.target.closest('[data-pump-settings-guide]')) {
    window.dispatchEvent(new Event('device-assistant-open-quick-guide'));
  } else {
    const button = event.target.closest('[data-pump-setting]');
    if (!button) return;
    const values = currentPumpSettingsValues();
    const key = button.dataset.pumpSetting;
    values[key] = !values[key];
    button.setAttribute('aria-checked', String(values[key]));
  }
});

root.addEventListener('input', event => {
  if (event.target.id !== 'pump-settings-brightness') return;
  const brightness = event.target.valueAsNumber;
  currentPumpSettingsValues().brightness = brightness;
  const range = event.target.parentElement;
  range.dataset.reference = String(brightness === 50);
  range.style.setProperty('--brightness', brightness + '%');
});
