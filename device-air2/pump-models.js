/* Demo device catalog and product artwork. */
window.Air2PumpModels = (function () {
  const asset = name => './assets/pump-models/' + name;
  const air1Front = 'assets/air1-pairing-pump.webp';
  const air1VesselOutline = './assets/figma-control-r32/vessel-air1-outline.svg';
  const air2Front = './assets/pump-models/air-2-front.png';
  const airDemo = {demoUsualLevel: 6, autoSwitch: true, programs: true, measuresMilkFlow: true};
  const catalog = {
    'air-1': {...airDemo, name: 'Air 1', dockImage: air1Front, controlImage: air1Front, vesselOutline: air1VesselOutline, flowStyle: 'drops', battery: {left: 80, right: 75}, levels: [state.levelL, state.levelR]},
    'air-2': {...airDemo, name: 'Air 2', dockImage: air2Front, controlImage: air2Front, battery: {left: 80, right: 75}, levels: [state.levelL, state.levelR]},
    'm5-smart': {name: 'M5 Smart', demoUsualLevel: 3, image: asset('m5-smart.png'), battery: {left: 100, right: 100}, levels: [5, 6]},
    'v3-pro': {
      name: 'V3 Pro', demoUsualLevel: 4, image: asset('v3-pro.png'), dockImage: asset('v3-pro-dock-white.png'), controlImage: asset('v3-pro-control.png'),
      singleBattery: true, modes: ['stimulation', 'expression'], demoClockRate: 2,
      programs: true, battery: {left: 80, right: 80}, levels: [1, 1], mode: 'expression', speed: 3
    }
  };
  // This HTML prototype supplies demo connections in place of a device service.
  state.connectedPumpIds = Object.keys(catalog);
  let expanded = false;

  function connected() {
    return state.connectedPumpIds.filter(id => Object.hasOwn(catalog, id));
  }

  function selected() {
    const ids = connected();
    return ids.includes(state.selectedPumpId) ? state.selectedPumpId : ids[0];
  }

  function current() {
    return catalog[selected()] || catalog['air-1'];
  }

  function supportsAutoSwitch() {
    return current().autoSwitch === true;
  }

  function setBattery(left, right) {
    const model = current();
    model.battery = model.singleBattery ? {left: Math.min(left, right), right: Math.min(left, right)} : {left, right};
  }

  function picker() {
    const ids = connected().filter(id => id === 'air-1' || id === 'v3-pro');
    const active = selected();
    const options = ids.map(id => {
      const checked = id === active;
      const check = checked ? '<img src="' + asset('selected.svg') + '" alt="">' : '';
      return '<button type="button" role="menuitemradio" aria-checked="' + checked +
        '" data-pump-model="' + id + '"><span class="pump-model-check">' + check +
        '</span><span>' + catalog[id].name + '</span></button>';
    }).join('');
    if (ids.length < 2 || state.running) return '<b>' + current().name + '</b>';
    return '<button type="button" class="pump-model-toggle" data-pump-model-toggle aria-label="Switch device, ' +
      current().name + '" aria-haspopup="menu" aria-controls="pump-model-menu" aria-expanded="' + expanded + '">' +
      current().name + '<img src="' + h7Asset('dock-switch.svg') + '" alt=""></button>' +
      '<div class="pump-model-menu" id="pump-model-menu" role="menu" aria-label="Connected devices"' +
      (expanded ? '' : ' hidden') + '>' + options + '</div>';
  }

  function setExpanded(value, restoreFocus) {
    expanded = value;
    const toggle = document.querySelector('#demo [data-pump-model-toggle]');
    const menu = document.getElementById('pump-model-menu');
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(value));
    menu.hidden = !value;
    if (value) (menu.querySelector('[aria-checked="true"]') || menu.firstElementChild)?.focus();
    else if (restoreFocus) toggle.focus();
  }

  function select(id) {
    if (state.running || !connected().includes(id)) return false;
    if (id === selected()) return true;
    Object.assign(current(), {levels: [state.levelL, state.levelR], mode: state.mode, speed: state.speed});
    state.selectedPumpId = id;
    const model = current();
    [state.levelL, state.levelR] = model.levels;
    state.mode = model.mode || 'stimulation';
    state.speed = model.speed || 3;
    state.auto = supportsAutoSwitch() && state.autoSwitchPreference !== false;
    state.selectedProgram = null;
    state.rhythmSequence = null;
    state.rhythmDurations = null;
    state.reportRhythmStages = null;
    return true;
  }

  window.addEventListener('click', event => {
    if (event.target.closest('#demo [data-pump-model-toggle]')) {
      setExpanded(!expanded, true);
      return;
    }
    const option = event.target.closest('#demo [data-pump-model]');
    if (option && expanded && select(option.dataset.pumpModel)) {
      setExpanded(false, false);
      v4View();
      document.querySelector('#demo [data-pump-model-toggle]')?.focus();
      return;
    }
    if (expanded && !event.target.closest('#pump-model-menu')) setExpanded(false, false);
  }, true);

  window.addEventListener('keydown', event => {
    if (!expanded || !event.target.closest('#demo :is([data-pump-model-toggle], #pump-model-menu)')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setExpanded(false, true);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const options = [...document.querySelectorAll('#pump-model-menu [role="menuitemradio"]')];
    const index = Math.max(0, options.indexOf(document.activeElement));
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 :
      (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options[next]?.focus();
  }, true);

  return {current, get:id=>catalog[id], picker, select, supportsAutoSwitch, setBattery};
}());
