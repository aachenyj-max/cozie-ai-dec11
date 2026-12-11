/* M5 control frames 8:9906, 8:10159, 8:16052, 8:20596 and 8:20841. */
window.M5Control = (function () {
  'use strict';
  const names = {stimulation:'Stimulation', expression:'Expression', mixed:'Mixed'};
  const asset = name => './assets/pump-models/m5-control/' + name;
  const icon = name => `<img src="${asset(name + '.svg')}" alt="">`;
  const active = () => window.Air2PumpModels.current().name === 'M5 Smart';
  const synced = () => state.m5Synced !== false;
  const selected = () => state.m5Side || 'l';
  const sideActive = side => !state.stoppedSides?.[side] && (synced() || selected() === side);
  let elapsed = {l:0, r:0}, lastTick = 0;
  let manualPhases = [], recordingFrame = 0;
  let recordingRevealAt = 0;
  const recordingRevealDuration = 340;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function reset() {
    elapsed = {l:0, r:0};
    lastTick = 0;
    manualPhases = [];
  }

  function updateElapsed() {
    if (!state.running) return;
    const now = state.timer || 0;
    if (now < lastTick) reset();
    const duration = now - lastTick;
    for (const side of ['l','r']) if (sideActive(side)) elapsed[side] += duration;
    if (state.selectedProgram) {
      manualPhases = [];
    } else {
      const last = manualPhases[manualPhases.length - 1];
      if (!last) {
        manualPhases.push({mode:state.mode, start:0});
        recordingRevealAt = performance.now();
      } else if (last.mode !== state.mode) {
        const start = recordingClock();
        if (start > last.start) manualPhases.push({mode:state.mode, start});
        else last.mode = state.mode;
      }
    }
    lastTick = now;
  }

  function recordingClock() {
    if (state.timer !== demoClockValue) return state.timer;
    const fraction = state.running && !state.paused && demoClockWasRunning
      ? Math.max(0, performance.now() - demoClockAt) * 2 / 1000 : 0;
    return state.timer + demoClockRemainder + fraction;
  }

  function drawRecording(track, seconds) {
    const current = track.lastElementChild;
    if (!current) return;
    track.style.setProperty('--recording-seconds', seconds || 1);
    current.style.setProperty('--phase-seconds', seconds
      ? Math.max(0, seconds - manualPhases[manualPhases.length - 1].start) : 1);
  }

  function animateRecording() {
    recordingFrame = 0;
    const track = document.querySelector('#demo [data-m5-recording-track]');
    if (!track || !state.running || state.paused || reducedMotion.matches) return;
    drawRecording(track, recordingClock());
    recordingFrame = requestAnimationFrame(animateRecording);
  }

  function recordingTimeline() {
    if (!state.running) return '';
    const seconds = recordingClock();
    const segments = manualPhases.map(({mode, start}, index) => {
      const duration = Math.max(0, (manualPhases[index + 1]?.start ?? seconds) - start);
      return `<span class="m5-phase-${mode}" style="--phase-seconds:${seconds ? duration : 1}" title="${names[mode]} · ${time(Math.floor(duration))}"></span>`;
    }).join('');
    if (!recordingFrame && !state.paused && !reducedMotion.matches) {
      recordingFrame = requestAnimationFrame(animateRecording);
    }
    const revealElapsed = performance.now() - recordingRevealAt;
    const revealing = revealElapsed < recordingRevealDuration && !reducedMotion.matches;
    const revealStyle = revealing
      ? ` style="--reveal-duration:${recordingRevealDuration}ms;--reveal-delay:-${revealElapsed}ms"` : '';
    return `<div class="m5-recording${revealing ? ' m5-recording-entering' : ''}" role="group" aria-label="Rhythm recording"${revealStyle}>
      <div class="m5-recording-reveal">
        <div class="m5-recording-content">
          <div class="m5-recording-track m5-phase-${manualPhases[0].mode}" data-m5-recording-track style="--recording-seconds:${seconds || 1}">${segments}</div>
        </div>
      </div>
    </div>`;
  }

  function pump(side, charge) {
    const pressed = !synced() && selected() === side;
    const label = side === 'l' ? 'Left' : 'Right';
    return `<div class="m5-device">
      <button type="button" class="m5-pump" data-m5-side="${side}" aria-label="${label} pump" aria-pressed="${pressed}">
        <span class="m5-pump-reflection"><img src="${asset('pump.png')}" alt=""></span>
        <span class="m5-pump-photo">${pressed ? `<img class="m5-pump-selected" src="${asset('pump-selected.png')}" alt="">` : `<img class="m5-pump-crop" src="${asset('pump.png')}" alt="">`}</span>
        ${pressed ? `<img class="m5-pump-outline" src="${asset('pump-selected-outline.svg')}" alt="">` : ''}
      </button>
      <span class="m5-device-battery">${side.toUpperCase()} <span class="m5-battery-value" aria-label="${charge}% charged">${icon(charge === 80 ? 'battery-80' : 'battery-full')}<span>${charge}</span></span></span>
      <span class="m5-device-clock" data-m5-clock="${side}">${time(elapsed[side])}</span>
    </div>`;
  }

  function modeCard() {
    return `<section class="m5-mode">
      <div class="m5-mode-head"><span><img src="./assets/pdcp-manual-header.svg" alt="">Manual${state.running ? `<time class="auto-mode-clock" data-m5-recording-time>${time(state.timer)}</time>` : ''}</span></div>
      ${recordingTimeline()}
      <div class="m5-mode-tabs" role="group" aria-label="Pumping mode">
        ${Object.entries(names).map(([id,label]) => `<button type="button" data-v4="mode" data-mode="${id}" aria-pressed="${state.mode === id}">${icon(id)}${label}</button>`).join('')}
      </div>
    </section>`;
  }

  function render(notice) {
    updateElapsed();
    const {battery} = window.Air2PumpModels.current();
    return `<section class="v4 v4-control m5-control${notice ? ' has-c36-notice' : ''}">
      ${pumpControlHeader()}
      ${notice}
      <section class="m5-hardware" aria-label="Pumps">
        ${pump('l', battery.left)}
        <button type="button" class="m5-sync" data-m5-sync aria-pressed="${synced()}"><span>${icon(synced() ? 'sync-on' : 'sync-off')}</span>Sync</button>
        ${pump('r', battery.right)}
      </section>
      <main class="m5-controls">
        ${modeCard()}
        ${air2LevelCard(9)}
        <button type="button" class="m5-light" role="switch" aria-checked="${!!state.m5Light}" data-m5-light><span>${icon('light')}Light</span><i></i></button>
      </main>
      ${v4ControlActions()}
      <i class="m5-home-indicator" aria-hidden="true"></i>
    </section>`;
  }

  function update(screen) {
    updateElapsed();
    for (const clock of screen.querySelectorAll('[data-m5-clock]')) {
      const value = time(elapsed[clock.dataset.m5Clock]);
      if (clock.textContent !== value) clock.textContent = value;
    }
    const recordingTime = screen.querySelector('[data-m5-recording-time]');
    if (recordingTime && recordingTime.textContent !== time(state.timer)) {
      recordingTime.textContent = time(state.timer);
      const track = screen.querySelector('[data-m5-recording-track]');
      const seconds = recordingClock();
      const {mode, start} = manualPhases[manualPhases.length - 1];
      track.lastElementChild.title = names[mode] + ' · ' + time(Math.max(0, Math.floor(seconds - start)));
      if (reducedMotion.matches) drawRecording(track, seconds);
    }
  }

  window.addEventListener('click', event => {
    const action = event.target.closest('#demo :is([data-v4="mode"], [data-v4="manual"], [data-v4="pause"])');
    if (!action || !active() || !state.running) return;
    advanceDemoClock();
    updateElapsed();
  }, true);

  document.addEventListener('click', event => {
    const action = event.target.closest('.m5-control :is([data-m5-side], [data-m5-sync], [data-m5-light])');
    if (!action) return;
    advanceDemoClock();
    updateElapsed();
    if (action.hasAttribute('data-m5-light')) {
      state.m5Light = !state.m5Light;
      action.setAttribute('aria-checked', String(state.m5Light));
      return;
    }
    if (action.hasAttribute('data-m5-sync')) state.m5Synced = !synced();
    else {
      state.m5Side = action.dataset.m5Side;
      state.m5Synced = false;
    }
    const selector = action.hasAttribute('data-m5-sync') ? '[data-m5-sync]' : `[data-m5-side="${selected()}"]`;
    v4View();
    if (event.detail === 0) document.querySelector('.m5-control ' + selector)?.focus();
  });

  return {active, render, update, reset, sideActive};
}());
