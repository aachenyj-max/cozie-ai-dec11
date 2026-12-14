(() => {
  const shell = document.getElementById('air2-phone-shell');
  const demo = document.getElementById('demo');
  const page = globalThis['document'];
  const assistant = document.createElement('section');
  assistant.className = 'device-assistant';
  assistant.setAttribute('aria-label', 'Device setup demo');
  assistant.hidden = true;
  shell.append(assistant);

  const asset = name => './assets/device-assistant/' + name;
  const img = (name, className = '', alt = '') =>
    `<img src="${asset(name)}" class="${className}" alt="${alt}" draggable="false">`;
  const button = (action, copy, className = 'da-primary', label = '') =>
    `<button type="button" class="${className}" data-da="${action}"${label ? ` aria-label="${label}"` : ''}>${copy}</button>`;
  const actions = content => `<footer class="da-actions">${content}</footer>`;
  const switchStatus = '<p class="da-switch-status" role="status" hidden>Finish the current pumping session before switching devices.</p>';
  const phases = [
    ['unboxing.svg', 'Unboxing', 'Open the box and get to know your parts', '20s'],
    ['wash.svg', 'Clean &amp; Assemble', 'Wash, dry, and put your pump together', '1min20s'],
    ['calendar.svg', 'First Use', 'Wear it and start your first session', '2min10s']
  ];
  const deviceGroups = [
    ['Breast pump', [
      ['Mobile Flow', '../pump-models/m9.png'],
      ['Air 1', 'catalog/air-1.webp'],
      ['M5 Smart', '../pump-models/m5-smart.png'],
      ['V3', 'catalog/v3.webp'],
      ['W1', 'catalog/w1.webp'],
      ['Wellness Warm', 'catalog/wellness-warm.webp']
    ]],
    ['Baby monitor', [
      ['BM04/BM04S', 'catalog/bm04.webp'],
      ['BM08', 'catalog/bm08.webp']
    ]],
    ['Sound Machine', [['WN02', 'catalog/wn02.webp']]]
  ];
  const selectionIcon = path =>
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  let screen = '';
  let discoveryReturnScreen = null;
  let discoveryTimer;
  let deviceList = 'v3';
  let addedTimer;
  let selectionTimer;
  let pumpRecordsPreviousPage;
  const pumpRecordsBack = ':scope > .v4-home .v4-top [data-v4="device"]';
  const selectionNoticeKey = 'cozie-device-selection-notice-seen';
  let selectionNoticeSeen = false;

  function firstSelectionVisit() {
    const params = new URLSearchParams(location.search);
    if (params.get('cozie') === 'report-demo' && params.get('demo') === 'home-preview') return true;
    if (selectionNoticeSeen) return false;
    selectionNoticeSeen = true;
    try {
      if (localStorage.getItem(selectionNoticeKey)) return false;
      localStorage.setItem(selectionNoticeKey, '1');
    } catch { /* Keep the first-visit state in memory when storage is unavailable. */ }
    return true;
  }

  function discovery() {
    return `<div class="da-scrim" data-da="exit"></div>
      <section class="da-discovery" role="dialog" aria-modal="true" aria-labelledby="da-discovery-title"
        tabindex="-1" aria-describedby="da-discovery-status" data-discovery-phase="found">
        <h1 id="da-discovery-title">V3</h1>
        <p class="da-discovery-copy"><span id="da-discovery-status" role="status">Device Found</span><span class="da-discovery-dots" aria-hidden="true">…</span></p>
        <div class="da-discovery-visual">${img('pump.png', 'da-device-photo', 'V3 breast pump')}</div>
        <button class="da-primary da-neutral" type="button" data-da="exit" disabled>Done</button>
      </section>`;
  }

  function otherDevices() {
    return `<article class="da-monitor" aria-label="BM04 baby monitor">
        <header><span class="da-monitor-icon"><span>${img('monitor.png')}</span></span><h2>BM04</h2>${img('purple-chevron.svg')}</header>
        <div class="da-monitor-feed">${img('baby.png', '', 'Sleeping baby')}<time datetime="2025-01-08T11:50:55">2025-01-08 11:50:55</time></div>
      </article>
      <article class="da-white-noise" aria-label="WN02 white noise machine">
        <div class="da-noise-icon">${img('white-noise.png')}</div>
        <div><h2>WN02</h2><p>${img('rain-dot.svg')}${img('rain-lines.svg', 'da-rain-line')}${img('rain-lines.svg', 'da-rain-line')}Rain</p></div>
        ${img('gray-chevron.svg', 'da-noise-chevron')}
      </article>`;
  }

  function list() {
    const model = deviceList === 'v3'
      ? `<span class="da-device-pending">V3 ${img('connection-spinner.svg')}</span>`
      : `<span class="da-device-added">${deviceList === 'multiple' ? 'Mobile Flow Added' : 'V3 Added'}</span>`;
    return `${img('outline.svg', 'da-device-outline')}<header class="da-list-header">
        <h1 tabindex="-1">My Device</h1>
        ${button('add-device', img('plus.svg'), 'da-round', 'Add device')}
      </header>
      <div class="da-device-list">
        <article class="da-pump-card">
          ${img('card-glow.svg', 'da-card-glow')}
          <header><span class="da-pump-icon">${img('pump-icon.svg')}</span>
            <div><h2>Breast Pump</h2>${model}</div>
            ${button('exit', img('chevron.svg'), 'da-card-chevron', 'Back to connected devices')}
          </header>
          <div class="da-quick-guide">
            <p>Tap below for a quick<br>setup guide</p>
            <div class="da-quick-action">
              ${img('rabbit-face.png', 'da-rabbit-face')}
              ${button('welcome', 'Get Start', 'da-quick-button')}
              ${img('rabbit-ear.png', 'da-rabbit-ear')}
              ${img('rabbit-blush.svg', 'da-rabbit-blush da-rabbit-blush-left')}
              ${img('rabbit-blush.svg', 'da-rabbit-blush da-rabbit-blush-right')}
            </div>
          </div>
        </article>
        ${deviceList === 'multiple' ? otherDevices() : ''}
      </div>`;
  }

  function infoRow(icon, title, copy, extra = '') {
    return `${img(icon)}<span><strong>${title}</strong><small>${copy}</small>${extra}</span>`;
  }

  function welcome() {
    return `${img('welcome-glow.svg', 'da-welcome-glow')}
      <div class="da-welcome-scroll">
        <div class="da-skip-row">${button('skip', 'Skip', 'da-skip')}</div>
        ${img('welcome-hero.svg', 'da-welcome-hero')}
        <h1 tabindex="-1">Welcome to V3</h1>
        <p class="da-welcome-copy">Set up in 3 phases around 4min and pump right the first time.</p>
        <ul class="da-phases">${phases.map(([icon, title, copy, duration]) =>
          `<li>${infoRow(icon, title, copy, `<span class="da-duration">${duration}</span>`)}</li>`).join('')}</ul>
      </div>${actions(button('detail', 'Get started'))}
      ${switchStatus}`;
  }

  function detail(last) {
    const step = last ? 7 : 2;
    return `<header class="da-toolbar">
        ${button('skip', img('close.svg'), 'da-round', 'Close setup')}
        <p>${last ? 'V3' : 'Air One'} Setup</p>
      </header>
      <div class="da-detail-scroll">
        <div class="da-step"><p>Step ${step}</p><h1 tabindex="-1">Disassemble Parts</h1>
          <div class="da-progress" role="progressbar" aria-label="Setup progress" aria-valuemin="0" aria-valuemax="7" aria-valuenow="${step}">
            ${Array.from({ length: 7 }, (_, i) => `<span${i < step ? ' class="da-progress-filled"' : ''}></span>`).join('')}
          </div>
        </div>
        <div class="da-video${last ? ' da-video-last' : ''}">
          ${img('poster.png', 'da-poster', 'Breast pump parts laid out for cleaning')}
          ${button('preview', img('fullscreen.svg'), 'da-fullscreen', 'Open video preview')}
          ${button('play', '▶', 'da-play', 'Play how-to video')}
          <p class="da-video-caption">How-to video · 15s</p>
          <p class="da-video-status" role="status" hidden>Video unavailable in this prototype.</p>
        </div>
        <article class="da-tips">
          ${last ? `<span class="da-badge">${img('badge-tail.svg', 'da-badge-tail')}${img('badge-glow.svg', 'da-badge-glow')}${img('star.svg')}70% Moms Agree</span>` : ''}
          <p>${last ? 'Confirm all accessories are included' : 'Remove parts in the correct order'}</p>
          <details><summary>${img('question.svg')}How to do it${img('down.svg', 'da-tip-chevron')}</summary>
            <p>${last ? 'Confirm all accessories are included.' : 'Remove parts in the correct order.'}</p>
          </details>
          <details><summary>${img('warning.svg')}What to watch out for${img('down.svg', 'da-tip-chevron')}</summary>
            <p>See the instructions included with your pump.</p>
          </details>
        </article>
      </div>
      ${actions(last ? button('finish', 'Finish Setup') : button('welcome', 'Back', 'da-secondary') + button('last', 'Next'))}
      ${switchStatus}
      <div class="da-preview" role="dialog" aria-modal="true" aria-label="How-to video preview" hidden>
        ${button('close-preview', img('close.svg'), 'da-round', 'Close video preview')}
        ${img('poster.png', 'da-preview-image', 'Breast pump parts laid out for cleaning')}
      </div>`;
  }

  function finish() {
    return `${img('finish-glow.svg', 'da-finish-glow')}
      <div class="da-finish-scroll"><div class="da-finish-main">
        <div class="da-finish-illustration">${img('finish-hero.svg')}</div>
        <h1 tabindex="-1">You're all set!</h1>
        <p>Your <span>Air One</span> is set up and ready.<br>Start your first pumping session.</p>
        ${button('open-v3', 'Start using V3')}
        ${switchStatus}
      </div>
      <section class="da-help" aria-label="Help">
        <p>Help is always available when you need it</p>
        ${button('cozie', infoRow('chat.svg', 'Cozy Assistant', 'Device » Cozy Assistant entry'), 'da-help-link')}
        ${button('detail', infoRow('course.svg', 'Clean &amp; Assemble', 'Device page - How to use your Pump?'), 'da-help-link')}
        <a class="da-help-link" href="mailto:support@momcozy.com">${infoRow('support.svg', 'Contact support', 'support@momcozy.com')}</a>
      </section></div>`;
  }

  function selection() {
    const showNotice = firstSelectionVisit();
    const refresh = selectionIcon('M20 4v5h-5m-11 2a8 8 0 0 1 13.7-5.7L20 9M4 20v-5h5m11-2a8 8 0 0 1-13.7 5.7L4 15');
    const bluetooth = selectionIcon('M12 2l5.5 5-11 10M12 22l5.5-5-11-10M12 2v20');
    return `<div class="da-selection${showNotice ? ' da-selection-checking' : ''}" lang="zh-CN">
      <header class="da-toolbar da-selection-toolbar">
        ${button('exit', img('back.svg'), 'da-back', '返回我的设备')}
        <h1 tabindex="-1">选择设备类型</h1>
        <div class="da-selection-tools">
          ${button('selection-cozie', img('selection-rabbit.png', 'da-selection-rabbit-idle') + img('selection-rabbit-active.png', 'da-selection-rabbit-active'), 'da-selection-rabbit', '打开 Cozie AI')}
          ${button('scan-selection', img('selection-scan.png'), 'da-selection-scan', '扫描设备二维码')}
        </div>
        <div class="da-selection-notice" lang="en"${showNotice ? '' : ' hidden'}>
          <button type="button" class="da-selection-notice-link" data-da="selection-cozie" aria-label="Check Your Device" aria-describedby="da-selection-notice-copy">
            <span class="da-selection-notice-heading">${img('selection-warning.svg')}<span>Check Your Device</span>${img('selection-notice-chevron.svg', 'da-selection-notice-chevron')}</span>
            <span id="da-selection-notice-copy" role="status">Please turn on your device first.</span>
          </button>
          ${button('dismiss-selection-notice', img('selection-notice-close.svg'), 'da-selection-notice-close', 'Dismiss device reminder')}
        </div>
      </header>
      <div class="da-selection-scroll">
        <section class="da-selection-panel da-nearby" aria-labelledby="da-nearby-title">
          <header>
            <h2 id="da-nearby-title">附近设备</h2>
            ${button('refresh-selection', refresh, 'da-round da-selection-refresh', '重新搜索附近设备')}
          </header>
          <div class="da-nearby-search">
            <span class="da-bluetooth">${bluetooth}</span>
            <p>正在搜索附近设备</p>
          </div>
        </section>
        <section class="da-selection-panel da-manual" aria-labelledby="da-manual-title">
          <h2 id="da-manual-title">手动添加设备</h2>
          ${deviceGroups.map(([name, devices]) => `<section class="da-device-group" lang="en">
            <h3>${name}</h3>
            <ul>${devices.map(([model, photo]) => `<li class="da-catalog-device">
              ${img(photo, 'da-catalog-photo')}
              <span>${model}</span>
            </li>`).join('')}</ul>
          </section>`).join('')}
        </section>
      </div>
      <div class="da-selection-status" role="status" aria-live="polite"></div>
    </div>`;
  }

  const views = { discovery, list, welcome, detail: () => detail(false), last: () => detail(true), finish, selection };

  function show(next, { focus = true, navigate = true } = {}) {
    clearTimeout(selectionTimer);
    clearTimeout(discoveryTimer);
    screen = next;
    const atHome = next === 'discovery';
    if (!atHome) discoveryReturnScreen = null;
    const targetRoute = atHome ? '#v1/nudge' : '#device';
    if (navigate && next && location.hash !== targetRoute && !(atHome && !location.hash)) {
      location.hash = targetRoute.slice(1);
    }
    (atHome ? page.querySelector('.prototype-tab-shell') : shell).append(assistant);
    assistant.classList.toggle('da-on-home', atHome);
    assistant.hidden = !next;
    demo.inert = !!next && !atHome;
    if (next) shell.dataset.deviceAssistant = next;
    else delete shell.dataset.deviceAssistant;
    assistant.innerHTML = next ? views[next]() : '';
    window.dispatchEvent(new Event('device-assistant-view-change'));
    if (focus && next) focusView();
  }

  function focusView() {
    const target = screen === 'discovery'
      ? assistant.querySelector('.da-discovery button:not(:disabled)') || assistant.querySelector('.da-discovery')
      : assistant.querySelector('h1');
    target?.focus({ preventScroll: true });
  }

  function stop() {
    const atHome = screen === 'discovery';
    if (discoveryReturnScreen === null) {
      clearTimeout(addedTimer);
      show('');
    } else {
      show(discoveryReturnScreen, { focus: false, navigate: false });
    }
    const target = atHome ? page.querySelector('.demo-trigger-toggle') : demo.querySelector('.d4-add, [data-v4="device"]');
    target?.focus({ preventScroll: true });
  }

  function showDiscovery() {
    if (screen !== 'discovery') discoveryReturnScreen = screen;
    show('discovery');
    const dialog = assistant.querySelector('.da-discovery');
    const status = dialog.querySelector('#da-discovery-status');
    discoveryTimer = setTimeout(() => {
      dialog.dataset.discoveryPhase = 'connecting';
      status.textContent = 'Connecting';
      discoveryTimer = setTimeout(() => {
        dialog.dataset.discoveryPhase = 'connected';
        status.textContent = 'Connection Successful';
        dialog.querySelector('button').disabled = false;
        focusView();
      }, 1450);
    }, 850);
  }

  function start() {
    clearTimeout(addedTimer);
    deviceList = 'v3';
    show('list');
    addedTimer = setTimeout(() => {
      if (deviceList !== 'v3') return;
      deviceList = 'added';
      const pending = assistant.querySelector('.da-device-pending');
      if (pending) pending.outerHTML = '<span class="da-device-added" role="status">V3 Added</span>';
    }, 1400);
  }

  function setPreview(open) {
    const preview = assistant.querySelector('.da-preview');
    preview.hidden = !open;
    for (const sibling of assistant.children) {
      if (sibling !== preview) sibling.inert = open;
    }
    assistant.querySelector(open ? '[data-da="close-preview"]' : '[data-da="preview"]').focus();
  }

  function openV3(skipped) {
    if (!window.Air2PumpModels.select('v3-pro')) {
      assistant.querySelector('.da-switch-status').hidden = false;
      return;
    }
    state.page = 'control';
    state.modal = null;
    v4View();
    show('');
    if (skipped) window.PumpBeginnerGuide.showSkipNotice('device');
    demo.querySelector(skipped ? '[data-cozie-guide-notice="device"]' : '.v3-pro-mode-heading')?.focus({ preventScroll: true });
  }

  function notifySelection(message) {
    const status = assistant.querySelector('.da-selection-status');
    status.textContent = message;
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => { status.textContent = ''; }, 2200);
  }

  function dismissSelectionNotice() {
    assistant.querySelector('.da-selection').classList.remove('da-selection-checking');
    assistant.querySelector('.da-selection-notice').hidden = true;
  }

  const commands = {
    exit: stop,
    'refresh-selection'() {
      const search = assistant.querySelector('.da-nearby-search');
      search.getAnimations({ subtree: true }).forEach(animation => {
        animation.currentTime = 0;
      });
      notifySelection('正在重新搜索附近设备');
    },
    'scan-selection'() { notifySelection('当前原型暂不支持扫码'); },
    'selection-cozie'() {
      const rabbit = assistant.querySelector('.da-selection-rabbit');
      const fromNotice = assistant.querySelector('.da-selection-checking') !== null;
      rabbit.toggleAttribute('data-cozie-device-check', fromNotice);
      window.dispatchEvent(new CustomEvent('device-assistant-open-cozie', { detail: rabbit }));
      rabbit.removeAttribute('data-cozie-device-check');
      if (fromNotice) dismissSelectionNotice();
    },
    'dismiss-selection-notice'() {
      dismissSelectionNotice();
      assistant.querySelector('.da-selection-rabbit').focus({ preventScroll: true });
    },
    skip: () => openV3(true),
    'open-v3': () => openV3(false),
    'add-device'() {
      clearTimeout(addedTimer);
      if (deviceList === 'multiple') return;
      deviceList = 'multiple';
      show('list', { focus: false });
      assistant.querySelector('[data-da="add-device"]').focus();
    },
    play() {
      assistant.querySelector('.da-video-status').hidden = false;
    },
    preview: () => setPreview(true),
    'close-preview': () => setPreview(false),
    cozie() {
      show('list');
      page.querySelector('.prototype-rabbit')?.click();
    }
  };

  assistant.addEventListener('click', event => {
    const action = event.target.closest('[data-da]')?.dataset.da;
    if (Object.hasOwn(commands, action)) commands[action]();
    else if (Object.hasOwn(views, action)) show(action);
  });
  shell.addEventListener('click', event => {
    if (!history.state?.cozieHomePumpRecords || !demo.querySelector(pumpRecordsBack)?.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    history.back();
  }, true);
  window.addEventListener('hashchange', () => {
    if (location.hash === '#device' && history.state?.cozieHomePumpRecords) {
      pumpRecordsPreviousPage ??= state.page;
      if (!state.running) window.Air2PumpModels.select('air-1');
      state.page = 'home';
      state.modal = null;
      if (screen) show('', {navigate:false});
      v4View();
      requestAnimationFrame(() => demo.querySelector(pumpRecordsBack)?.focus({preventScroll:true}));
      return;
    }
    if (pumpRecordsPreviousPage !== undefined) {
      if (state.page === 'home') {
        state.page = pumpRecordsPreviousPage;
        v4View();
      }
      pumpRecordsPreviousPage = undefined;
      if (!location.hash || location.hash === '#v1/nudge') {
        requestAnimationFrame(() => page.querySelector('#cozie-v1')?.shadowRoot
          ?.querySelector('[data-home-action="milk-output-records"]')?.focus({preventScroll:true}));
      }
    }
    if (screen !== 'discovery') return;
    if (!location.hash || location.hash === '#v1/nudge') focusView();
    else stop();
  });
  page.addEventListener('keydown', event => {
    if (!screen || (screen !== 'discovery' && location.hash !== '#device') || shell.classList.contains('cozie-sheet-open')) return;
    const preview = assistant.querySelector('.da-preview:not([hidden])');
    if (event.key === 'Tab' && (preview || screen === 'discovery')) {
      event.preventDefault();
      event.stopPropagation();
      if (preview) preview.querySelector('button').focus();
      else focusView();
    }
    if (event.key === 'Escape') {
      if (page.querySelector('.demo-trigger-root.is-open')) return;
      event.preventDefault();
      event.stopPropagation();
      if (preview) setPreview(false);
      else if (screen === 'list' || screen === 'discovery' || screen === 'selection') stop();
      else if (screen === 'detail' || screen === 'last') commands.skip();
      else show('list');
    }
  }, true);
  window.addEventListener('device-assistant-demo', start);
  window.addEventListener('device-assistant-show-discovery', showDiscovery);
  window.addEventListener('device-assistant-select-device', () => show('selection'));
  window.addEventListener('device-assistant-open-quick-guide', () => show('welcome'));
  window.addEventListener('cozie-home-open-pump-records', () => {
    location.hash = 'device';
    history.replaceState({...history.state,cozieHomePumpRecords:true}, '');
  });
  function openAir1PumpControl(fromGuide = false) {
    if (!state.running) {
      window.Air2PumpModels.select('air-1');
      state.air1AfterPumpGuide = fromGuide;
      if (fromGuide) {
        state.mode = 'stimulation';
        state.auto = true;
        state.autoSwitchPreference = true;
        state.selectedProgram = null;
      }
    }
    state.pumpControlReturnPage = 'home';
    state.page = 'control';
    state.modal = null;
    location.hash = 'device';
    if (screen) show('');
    v4View();
    requestAnimationFrame(() => {
      demo.querySelector(':scope > .v4-control .pump-control-header [data-v4="home"]')?.focus({ preventScroll: true });
    });
  }
  window.addEventListener('cozie-home-open-pump-control', () => openAir1PumpControl());
  window.addEventListener('cozie-air1-open-pump-control', () => openAir1PumpControl(true));
})();
