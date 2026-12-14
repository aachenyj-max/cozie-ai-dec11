function pumpControlNotice() {
  const notice = state.controlNotice;
  if (notice?.kind === 'pumping-start' || notice?.kind === 'letdown') return state.running && !state.modal ? notice : null;
  if (notice?.kind === 'start-warning') return !state.modal ? notice : null;
  return notice?.kind === 'guide-skip' || notice?.kind === 'start-blocked' ? notice : null;
}

const pumpStartRabbit = './assets/device-assistant/reminder-rabbit.png';
const pumpRabbitEnterMs = 760;
const pumpRabbitReturnMs = 600;

function animatePumpStartPopupReturn(previous, header) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const popup = previous.querySelector('.pump-start-popup');
  const rabbit = previous.querySelector('.pump-control-active-rabbit > img');
  const popupBounds = popup.getBoundingClientRect();
  const opacity = Number(getComputedStyle(popup).opacity);
  const from = rabbit.getBoundingClientRect();
  const ghost = popup.cloneNode(true);
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.querySelector('[id]').removeAttribute('id');
  header.classList.add('pump-start-popup-returning');
  previous.replaceWith(header);

  const bounds = header.getBoundingClientRect();
  const scale = bounds.width / header.offsetWidth;
  const image = header.querySelector('.cozie-control-entry > img');
  const to = image.getBoundingClientRect();
  if (!scale || !to.width) return true;
  Object.assign(ghost.style, {
    position:'absolute', left:`${(popupBounds.left - bounds.left) / scale}px`,
    top:`${(popupBounds.top - bounds.top) / scale}px`, width:`${popupBounds.width / scale}px`,
    height:`${popupBounds.height / scale}px`, pointerEvents:'none',
  });
  header.append(ghost);
  const fade = ghost.animate([{opacity}, {opacity:0, transform:'translateY(-4px)'}],
    {duration:240, easing:'ease-out'});
  fade.onfinish = () => ghost.remove();
  header.querySelector('h1').animate([{opacity:0}, {opacity:1}], {delay:170, duration:230, fill:'backwards'});
  const x = (from.left + from.width / 2 - to.left - to.width / 2) / scale;
  const y = (from.top + from.height / 2 - to.top - to.height / 2) / scale;
  const move = image.animate([{transform:`translate(${x}px,${y}px) scale(${from.width / to.width})`}, {transform:'none'}],
    {duration:pumpRabbitReturnMs, easing:'cubic-bezier(.22,.72,.28,1)'});
  move.onfinish = () => {
    header.classList.remove('pump-start-popup-returning', 'pump-alert-returning');
    header.removeAttribute('data-pump-rabbit-return-at');
  };
  return true;
}

function pumpControlHeader() {
  const activeNotice = pumpControlNotice();
  const notice = activeNotice?.kind === 'letdown' ? null : activeNotice;
  const startWarning = notice?.kind === 'start-warning';
  const guideNotice = notice?.kind === 'guide-skip';
  const pumpingStart = notice?.kind === 'pumping-start';
  const deviceGuide = guideNotice && notice.entry === 'device';
  const now = Date.now();
  const age = notice ? Math.max(0, now - (notice.startedAt ?? notice.id)) : 0;
  const previousHeader = document.querySelector('#demo .pump-control-header');
  const wasExpanded = previousHeader?.hasAttribute('data-pump-rabbit-notice');
  const animate = notice && age < pumpRabbitEnterMs && (!wasExpanded || (
    previousHeader.dataset.pumpRabbitNotice === String(notice.id) &&
    previousHeader.classList.contains('pump-alert-entering')
  ));
  const returnStartedAt = wasExpanded
    ? now : Number(previousHeader?.dataset.pumpRabbitReturnAt || 0);
  const returnAge = now - returnStartedAt;
  const returning = !notice && !pumpLevelCoach() && returnAge < pumpRabbitReturnMs;
  const chatEntry = `data-cozie-sheet aria-haspopup="dialog" aria-controls="cozie-sheet"`;
  const settingsIcon = '<img class="pump-header-settings-icon" src="./assets/pump-header-settings.svg" alt="">';
  const actions = notice ? `<button type="button" class="cozie-control-entry pump-control-active-rabbit pump-alert-rabbit"
      ${chatEntry}${pumpingStart || startWarning ? ' data-pump-start-notice' : ''}${guideNotice ? ` data-cozie-guide-notice="${deviceGuide ? 'device' : 'pump'}"` : ' aria-describedby="pump-reminder-copy"'} aria-label="${guideNotice ? 'Open Cozie AI and find the Getting Started Guide' : 'Open Cozie AI'}">
      <img src="${deviceGuide || startWarning || pumpingStart ? pumpStartRabbit : pumpControlRabbit}" alt="">
    </button>` : `<div class="pump-control-header-actions">
      ${v4CozieEntry({glass:true})}
      <button type="button" data-open-pump-settings aria-label="Settings">${settingsIcon}</button>
    </div>`;
  const layout = startWarning ? ' pump-control-header-start-warning' : guideNotice ? ' pump-control-header-guide-notice' : notice ? ' pump-control-header-start-notice' : state.running && !state.paused ? ' pump-control-header-running' : '';
  const title = startWarning ? `<div class="pump-start-warning" data-variant="${notice.variant}">
    <img src="./assets/pump-start-warning.svg" alt="" width="14" height="14">
    <p id="pump-reminder-copy" role="status">${notice.text}</p>
    <button type="button" data-dismiss-pump-start-warning aria-label="Dismiss pumping warning">
      <img src="./assets/pump-start-warning-close.svg" alt="" width="18" height="18">
    </button>
  </div>` : pumpingStart ? `<div class="pump-start-popup">
    <button type="button" class="pump-start-popup-chat" ${chatEntry} data-pump-start-notice>
      <span id="pump-reminder-copy" role="status">${notice.text}</span>
    </button>
    <button type="button" data-dismiss-pump-start-popup aria-label="Dismiss pumping reminder">
      <img src="./assets/pump-start-warning-close.svg" alt="" width="18" height="18">
    </button>
  </div>` : '<h1>Pump Control</h1>';
  const motion = notice
    ? ` data-pump-rabbit-notice="${notice.id}" style="--pump-alert-age:${age}ms;--pump-rabbit-enter-duration:${pumpRabbitEnterMs}ms"`
    : returning ? ` data-pump-rabbit-return-at="${returnStartedAt}" style="--pump-rabbit-return-age:${returnAge}ms;--pump-rabbit-return-duration:${pumpRabbitReturnMs}ms"` : '';
  return `<header class="v4-top pump-control-header${layout}${animate ? ' pump-alert-entering' : ''}${returning ? ' pump-alert-returning' : ''}"${motion}>
    ${v4Back(state.pumpControlReturnPage ?? 'home')}${title}${actions}
    ${animate ? `<span class="pump-settings-exit" aria-hidden="true">${settingsIcon}</span>` : ''}
  </header>`;
}

document.querySelector('#demo').addEventListener('click', event => {
  const button = event.target.closest('[data-dismiss-pump-start-warning], [data-dismiss-pump-start-popup]');
  if (!button) return;
  const kind = button.hasAttribute('data-dismiss-pump-start-popup') ? 'pumping-start' : 'start-warning';
  if (state.controlNotice?.kind !== kind) return;
  state.controlNotice = null;
  v4View();
  document.querySelector('#demo .pump-control-header [data-cozie-sheet]')?.focus({preventScroll:true});
});
