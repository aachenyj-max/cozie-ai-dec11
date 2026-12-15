// Both pump models use these rails, with a model-specific level limit.
function clampPumpLevel(value, max) {
  return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
}

const pumpBothLevelLimit = 3;
const pumpBothDragStep = 18;

function pumpBothDragDelta(distance) {
  return Math.sign(distance) * Math.min(pumpBothLevelLimit, Math.floor(Math.abs(distance) / pumpBothDragStep));
}

function pumpLevelPosition(value, max) {
  const fraction = (max - value) / max;
  return max === 9 ? `calc(.75px + (100% - 1.5px) * ${fraction})` : Math.round(fraction * 134) + 'px';
}

function renderPumpRailValues(container = root) {
  for (const track of container.querySelectorAll('.v4-track[data-side]')) {
    const max = Number(track.getAttribute('aria-valuemax'));
    const value = clampPumpLevel(track.dataset.side === 'r' ? state.levelR : state.levelL, max);
    if (track.getAttribute('aria-valuenow') === String(value)) continue;
    const pill = track.querySelector('.v4-level-value');
    if (!pill) continue;
    pill.textContent = String(value);
    pill.style.top = pumpLevelPosition(value,max);
    track.setAttribute('aria-valuenow',value);
    track.querySelectorAll('.ticks i').forEach((tick,index) => {
      tick.classList.toggle('level-tick-active',index >= max-value);
    });
  }
}

v4Track = function (side, value, max = 15) {
  const label = side.toUpperCase();
  const ticks = Array.from({length: max + 1}, (_, index) =>
    index >= max - value ? '<i class="level-tick-active"></i>' : '<i></i>'
  ).join('');
  return `<section class="v4-level c12-level c12-${max}"><label>${label}${isAir2PresetProgram(state) ? ' Level' : ''}</label>
    <div class="v4-track" data-v4-drag="level" data-side="${side}" tabindex="0" role="slider"
      aria-label="${label} level" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}">
      <span class="ticks" aria-hidden="true">${ticks}</span>
      <span class="v4-level-value" style="top:${pumpLevelPosition(value, max)}">${value}</span>
    </div></section>`;
};

function air2SpeedCard() {
  if (isAir2PresetProgram(state)) {
    state.air2ManualSpeed ??= state.speed;
    state.speed = state.air2PresetSpeed ?? 5;
    return `<section class="v4-speed air2-speed-card air2-preset-speed">
      <h2>Speed</h2><div class="air2-speed-options" role="group" aria-label="Pumping speed">${[1, 2, 3, 4, 5].map(speed =>
        `<button type="button" data-v4="speed" data-speed="${speed}" aria-pressed="${state.speed === speed}">${speed}</button>`
      ).join('')}</div>
    </section>`;
  }
  if (!state.selectedProgram && state.air2ManualSpeed != null && window.Air2PumpModels?.supportsAutoSwitch()) {
    state.speed = state.air2ManualSpeed;
    state.air2ManualSpeed = null;
  }
  state.speed = Math.min(3, Math.max(1, Math.round(Number(state.speed) || 3)));
  return air2ManualSpeedCard(state.speed);
}

function air2ManualSpeedCard(selected, guided = false) {
  var speeds = ['Slow', 'Regular', 'Fast'];
  return `<section class="v4-speed air2-speed-card">
    <h2><img src="./assets/pdcp-speed-heading.svg" alt="">Speed</h2>
    <div class="air2-speed-options" role="group" aria-label="Pumping speed">
      ${speeds.map(function (label, index) {
        var speed = index + 1;
      return `<button type="button" ${guided ? `data-fp-speed="${speed}"` : 'data-v4="speed"'} data-speed="${speed}" aria-pressed="${selected === speed}">
          <span class="air2-speed-icon"><img src="./assets/pdcp-speed-${label.toLowerCase()}.svg" alt=""></span>
          <span class="air2-speed-label">${label}</span>
        </button>`;
      }).join('')}
    </div></section>`;
}

const pumpLevelRestRabbit = './assets/device-assistant/reminder-rabbit.png';

const pumpCoachLineDuration = 620;
const pumpCoachAdviceDelay = 1500;
const pumpCoachFollowUpDelay = pumpCoachAdviceDelay + pumpCoachLineDuration + 130;
const pumpCoachLetdownDelay = 3000;
const pumpCoachMaskDuration = 680;

function pendingPumpLevelCoach() {
  if (!state.running) state.pumpLevelCoach = null;
  return state.pumpLevelCoach;
}

function updatePumpLevelCoachLevels() {
  const coach = pendingPumpLevelCoach();
  if (!coach || (state.levelL === coach.left && state.levelR === coach.right)) return false;

  const nextStage = state.levelL < coach.left || state.levelR < coach.right ? 'lowered' : 'raised';
  if (coach.stage !== nextStage) {
    coach.stage = nextStage;
    coach.messageStartedAt = performance.now();
  }
  coach.left = state.levelL;
  coach.right = state.levelR;
  return true;
}

function pumpLevelCoach() {
  const coach = pendingPumpLevelCoach();
  return coach?.visible && !window.CozieComfortCheck?.active() &&
    !state.paused && !state.modal && !state.controlNotice ? coach : null;
}

function pumpLevelCoachMessage(coach, levelText) {
  const initial = coach.stage === 'initial';
  const lines = initial
    ? [`<strong>${levelText}</strong>`, 'Try one level up.']
    : ['How does it feel?', ...(coach.stage === 'lowered'
      ? ['<strong>Comfortable again?</strong>', 'Tap a blank area to confirm.']
      : ['<strong>Comfortable?</strong> Go up one level.', '<strong>Slight discomfort?</strong> Go down one level.'])];
  const delays = initial ? [0, 450] : [0, pumpCoachAdviceDelay, pumpCoachFollowUpDelay];
  const elapsed = performance.now() - coach.messageStartedAt;
  return `<p class="pump-level-coach-bubble" role="status" style="--pump-coach-elapsed:${elapsed.toFixed(0)}ms;--pump-coach-line-duration:${pumpCoachLineDuration}ms">
    ${lines.map((line, index) => `<span class="pump-level-coach-line" style="--pump-coach-line-start:${delays[index]}ms">${line}</span>`).join('')}
  </p>`;
}

function animatePumpCoachRabbit(phone, source, from, to, duration, returning = false) {
  const frame = phone.getBoundingClientRect();
  const scale = frame.width / phone.offsetWidth;
  if (!scale || !from.width || !to.width) return null;
  const hop = source.ownerDocument.createElement('span');
  hop.className = 'pump-level-coach-hop';
  hop.classList.toggle('is-returning', returning);
  hop.setAttribute('aria-hidden', 'true');
  const trail = source.ownerDocument.createElement('span');
  trail.className = 'pump-level-coach-trail';
  hop.append(trail, source.cloneNode());
  Object.assign(hop.style, {
    left: `${(from.left-frame.left)/scale}px`,
    top: `${(from.top-frame.top)/scale}px`,
    width: `${from.width/scale}px`,
    height: `${from.height/scale}px`
  });
  phone.append(hop);
  const deltaX = (to.left + to.width/2 - from.left - from.width/2) / scale;
  const deltaY = (to.top + to.height/2 - from.top - from.height/2) / scale;
  const landingScale = to.width / from.width;
  const flight = hop.animate([
    {transform: 'none'},
    {transform: `translate(${deltaX*.24-24}px,${deltaY*.2}px) scale(${1+(landingScale-1)*.28}) rotate(${returning ? 10 : -12}deg)`, offset:.3},
    {transform: `translate(${deltaX*.8-14}px,${deltaY*.74}px) scale(${1+(landingScale-1)*.78}) rotate(${returning ? 5 : -7}deg)`, offset:.77},
    {transform: `translate(${deltaX}px,${deltaY}px) scale(${landingScale})`}
  ], {duration,easing:'ease-in-out',fill:'both'});
  trail.animate([
    {opacity:0,scale:'.68 .65'},
    {opacity:1,scale:'1 1',offset:.31},
    {opacity:.9,scale:'1.05 1.1',offset:.72},
    {opacity:0,scale:'.82 .72'}
  ], {duration,easing:'ease-out',fill:'both'});
  flight.addEventListener('finish', () => hop.remove(), {once:true});
  return flight;
}

root.addEventListener('click', event => {
  const coach = pumpLevelCoach();
  const target = event.target;
  if (coach?.stage !== 'lowered' || !target.closest('.v4-control') ||
      target.closest('button, a, input, select, textarea, [tabindex], [contenteditable], .pump-level-coach, [role="dialog"]')) return;
  if (performance.now() - coach.messageStartedAt < pumpCoachFollowUpDelay + pumpCoachLineDuration) return;

  const phone = root.closest('#air2-phone-shell');
  const source = root.querySelector('.pump-level-coach-rabbit img');
  const from = source?.getBoundingClientRect();
  window.CozieComfortCheck?.finishCoaching();
  state.pumpLevelCoach = null;
  state.automaticLetdownDelayMs = pumpCoachLetdownDelay;
  state.automaticLetdownConfirmedAt = performance.now();
  v4View();

  const destination = root.querySelector('.pump-control-header .cozie-control-entry img');
  if (phone && from?.width && destination && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animatePumpCoachRabbit(phone, source, from, destination.getBoundingClientRect(), 820, true);
  }
});

function air2LevelCard(max = 15) {
  state.levelL = clampPumpLevel(state.levelL, max);
  state.levelR = clampPumpLevel(state.levelR, max);
  const coach = pumpLevelCoach();
  const levelText = state.levelL === state.levelR
    ? `Level ${state.levelL}`
    : `L ${state.levelL} · R ${state.levelR}`;
  const maskElapsed = coach ? performance.now() - coach.appearedAt : Infinity;
  const maskEntry = maskElapsed < pumpCoachMaskDuration
    ? ` data-coach-mask-entering style="--pump-coach-mask-duration:${pumpCoachMaskDuration}ms;--pump-coach-mask-delay:-${maskElapsed.toFixed(0)}ms"`
    : '';
  return `<section class="v4-levels c12-levels c12-${max} air2-level-card" data-level-max="${max}"${maskEntry}>
    ${coach ? `<aside class="pump-level-coach" data-coach-message="${coach.messageStartedAt}">
      ${pumpLevelCoachMessage(coach, levelText)}
      <button type="button" class="cozie-control-entry pump-level-coach-rabbit" data-cozie-sheet aria-label="Open Cozie AI" aria-haspopup="dialog" aria-controls="cozie-sheet">
        <img src="${pumpLevelRestRabbit}" alt="">
      </button>
    </aside>` : ''}
    <h2>Level <span>0~${max}</span></h2>
    ${state.running ? '<button type="button" class="cc-entry" data-cc="open">Uncomfortable?</button>' : ''}
    ${v4Track('l', state.levelL, max)}
    <section class="v4-both">
      <label><img src="./assets/pdcp-level-link.svg" alt=""> Both</label>
      <div class="v4-both-hit" data-r43-boss="true" role="group" tabindex="0" aria-label="Adjust both levels"><span class="r43-boss-toast" aria-live="polite">+0</span><div class="v4-both-box">
        <span class="v4-both-lines" aria-hidden="true">${'<i></i>'.repeat(7)}</span>
        ${coach?.stage === 'initial' ? '<span class="pump-level-up-hint" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></span>' : ''}
        <i class="v4-both-knob"><img src="./assets/pdcp-level-knob.svg" alt="Drag both levels"></i>
      </div></div>
    </section>
    ${v4Track('r', state.levelR, max)}
  </section>`;
}

v4Controls = function () {
  return air2LevelCard() + air2SpeedCard();
};
