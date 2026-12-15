(function () {
  var assetRoot = "./assets/figma-r49/";
  function getState() { return typeof state !== "undefined" ? state : {}; }
  const sliderSelector = '#demo > .v4-control .ri-scrub';
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
  let gesture = null;
  const blocked = () => state.modal || state.endingPending || state.severeLeak || state.leakAdjusting ||
    state.air2CriticalBatteryActive || state.air2Offline;
  const active = () => state.selectedProgram && state.page === 'control' && state.running && !blocked();

  function paintScrub() {
    const slider = document.querySelector(sliderSelector);
    if (!slider || !state.selectedProgram) return;
    const total = air2ProgramDuration(state);
    const value = gesture?.preview ?? air2ProgramPosition(state);
    const origin = gesture?.origin ?? value;
    const delta = value - origin;
    const width = slider.clientWidth || 370;
    const compact = !!slider.closest('[data-program-mode]');
    const point = seconds => compact ? width * seconds / total : 38 + (width - 76) * seconds / total;
    const x = point(value);
    const size = delta ? 116 : 62;
    const tip = clamp(x - size / 2, 8, width - 8 - size);
    for (const [name, number] of Object.entries({
      x, origin: point(origin), fill: compact ? x : value === 0 ? 0 : value === total ? width - 40 : x - 20,
      size, tip, arrow: x - tip
    })) slider.style.setProperty('--ri-' + name, number + 'px');
    slider.classList.toggle('is-held', !!gesture);
    slider.classList.toggle('has-change', !!delta);
    slider.classList.toggle('is-high', !!gesture?.high);
    slider.setAttribute('aria-disabled', String(!active()));
    slider.tabIndex = active() ? 0 : -1;
    slider.setAttribute('aria-valuenow', value);
    slider.setAttribute('aria-valuetext', time(value) + ' / ' + time(total));
    slider.querySelector('.ri-elapsed b').textContent = time(origin);
    slider.querySelector('.ri-readout b').textContent = time(value);
    slider.querySelector('.ri-readout span').textContent = delta ? (delta > 0 ? '+' : '−') + time(Math.abs(delta)) : '';
  }

  function settleScrub(commit) {
    if (!gesture) return;
    const {id, program, origin, preview} = gesture;
    const changed = commit && active() && program === state.selectedProgram && preview !== origin;
    const focus = document.activeElement?.matches(sliderSelector);
    gesture = null;
    if (id != null && root.hasPointerCapture(id)) root.releasePointerCapture(id);
    if (changed) {
      advanceDemoClock();
      window.Air2Report?.endLetdown(state, 'phase');
      const {index, start, mode} = air2ProgramStageAt(state, preview);
      state.programStartedAt = state.timer - preview;
      state.rhythmStageStartedAt = state.timer - (preview - start);
      state.rhythmIndex = index;
      state.mode = mode;
      state.letdownPhase = 'baseline';
      window.Air2Report?.applyRhythmStage(state);
      if (state.controlNotice?.kind === 'letdown') state.controlNotice = null;
      state.riInterventionCount = (Number(state.riInterventionCount) || 0) + 1;
      state.riLastInterventionDirection = preview < origin ? 'previous' : 'next';
      if (preview === air2ProgramDuration(state)) state.paused = true;
      window.Air2Report?.sample(state, true);
      v4View();
      if (focus && id == null) document.querySelector(sliderSelector)?.focus({preventScroll:true});
    }
    paintScrub();
  }

  function moveScrub(event) {
    const slider = document.querySelector(sliderSelector);
    if (!slider || !gesture) return;
    const bounds = slider.getBoundingClientRect();
    const width = slider.clientWidth;
    const x = (event.clientX - bounds.left) * width / bounds.width;
    const y = (event.clientY - bounds.top) * slider.clientHeight / bounds.height;
    const total = air2ProgramDuration(state);
    const pad = slider.closest('[data-program-mode]') ? 0 : 38;
    const point = x <= 0 ? pad : x >= width ? width - pad : x - gesture.offset;
    gesture.preview = clamp(Math.round((point - pad) * total / (width - 2*pad)), 0, total);
    gesture.high = event.pointerType !== 'mouse' && y < 96;
    paintScrub();
  }

  document.addEventListener('pointerdown', event => {
    const slider = event.target.closest(sliderSelector);
    if (!slider || !active() || gesture || event.button !== 0 || !event.isPrimary) return;
    const bounds = slider.getBoundingClientRect();
    const y = (event.clientY - bounds.top) * slider.clientHeight / bounds.height;
    const compact = !!slider.closest('[data-program-mode]');
    if (!compact && (y < 50 || y > 170)) return;
    event.preventDefault();
    const origin = air2ProgramPosition(state);
    const x = (event.clientX - bounds.left) * slider.clientWidth / bounds.width;
    const pad = compact ? 0 : 38;
    const offset = x - (pad + (slider.clientWidth - 2*pad) * origin / air2ProgramDuration(state));
    gesture = {id: event.pointerId, program: state.selectedProgram, origin, preview: origin,
      offset: Math.abs(offset) <= (compact ? 12 : 31) ? offset : 0};
    if (!compact) slider.focus({preventScroll:true});
    root.setPointerCapture(event.pointerId);
    moveScrub(event);
  }, true);
  document.addEventListener('pointermove', event => {
    if (gesture?.id === event.pointerId) moveScrub(event);
  }, true);
  document.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    moveScrub(event);
    settleScrub(true);
  }, true);
  root.addEventListener('lostpointercapture', event => {
    if (gesture?.id === event.pointerId) settleScrub(false);
  });
  window.addEventListener('blur', () => settleScrub(false));
  document.addEventListener('keydown', event => {
    if (!gesture && !event.target.closest(sliderSelector)) return;
    if (event.key === 'Escape' && gesture) {
      event.preventDefault();
      settleScrub(false);
      return;
    }
    if (!active() || !keys.includes(event.key) || gesture?.id != null || !event.target.closest(sliderSelector)) return;
    event.preventDefault();
    const origin = air2ProgramPosition(state);
    gesture ??= {program: state.selectedProgram, origin, preview: origin};
    const total = air2ProgramDuration(state);
    const step = event.shiftKey ? 15 : 1;
    const by = {ArrowLeft:-step, ArrowRight:step, ArrowDown:-step, ArrowUp:step, PageDown:-60, PageUp:60};
    gesture.preview = event.key === 'Home' ? 0 : event.key === 'End' ? total : clamp(gesture.preview + by[event.key], 0, total);
    paintScrub();
  }, true);
  document.addEventListener('keyup', event => {
    if (gesture && gesture.id == null && keys.includes(event.key)) settleScrub(true);
  }, true);
  root.addEventListener('focusout', event => {
    if (event.target.matches(sliderSelector) && gesture && gesture.id == null) settleScrub(true);
  });
  window.paintAir2PresetScrub = paintScrub;
  new MutationObserver(() => {
    if (gesture && (!active() || gesture.program !== state.selectedProgram)) settleScrub(false);
    else paintScrub();
  }).observe(root, {childList:true});
  function card() {
    var s = getState();
    if (s.selectedProgram) {
      const title = s.selectedProgram.replace(/[&<>]/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[char]);
      return `<section class="r49-boost-card${isAir2PresetProgram(s) ? ' air2-preset-control' : ''} ri-program-card" data-r49-boost-state="program">
        <div class="r49-boost__header"><span class="r49-boost__title" title="${title.replace(/"/g,'&quot;')}">${title}</span>
          ${s.running ? `<em class="auto-mode-clock" data-program-session-clock aria-label="Elapsed pumping time">${time(s.timer)}</em>` : ''}</div>
        <button type="button" class="r49-boost__arrow" data-v4="list" aria-label="Open list"><img src="./assets/figma-r106-arrow.svg" alt=""></button>
        ${air2ProgramTimeline(s)}
      </section>`;
    }
    var autoControl = typeof v4Switch === "function" ? v4Switch() : "";
    var layout = s.selectedProgram ? "program" : "manual";
    var head = "<div class=\"r49-boost__header\"><span class=\"r49-boost__title\">" + (s.selectedProgram || "Milk Boost") + "</span><em class=\"r49-boost__timer\">" + air2ProgramClock(s) + "</em></div><button class=\"r49-boost__arrow\" data-v4=\"list\" aria-label=\"Open list\"><img src=\"./assets/figma-r106-arrow.svg\" alt=\"\"></button>";
    var switcher = "<div class=\"r49-boost__switch\"><span>Auto Switch</span>" + autoControl + "</div>";
    var body = air2ProgramTimeline(s);
    return "<section class=\"r49-boost-card\" data-r49-boost-state=\"" + layout + "\">" + head + body + switcher + "</section>";
  }
  // v4AutoCard calls this hook at render time. Do not monkey-patch the base
  // renderer: late overrides were allowing multiple card layouts to coexist.
  window.h7MilkBoostCard = card;
  window.h7Battery = function (side, value) {
    var level = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    return "<span class=\"h7-battery r49-battery\"><b>" + side + "</b><i style=\"--battery-level:" + level + "\"><span class=\"r49-battery-track\"><span class=\"r49-battery-fill\"></span></span><img class=\"r49-battery-shell\" src=\"" + assetRoot + "battery-shell.svg\" alt=\"\"><strong class=\"r49-battery-label\">" + level + "</strong></i></span>";
  };
  function repaintFrozenReview() {
    var s = getState(), host = document.getElementById("demo");
    if (!s.reviewFrozen || !host) return;
    var screen = host.firstElementChild;
    if ((screen && screen.classList.contains("v4-home")) || (s.reviewScreenId && s.reviewScreenId.indexOf("home") !== -1)) { if (typeof window.v4Home === "function") host.innerHTML = window.v4Home(); }
    else if ((screen && screen.classList.contains("v4-control")) || (s.reviewScreenId && s.reviewScreenId.indexOf("control") !== -1)) { if (typeof window.v4Control === "function") host.innerHTML = window.v4Control(); }
  }
  repaintFrozenReview();
  if (typeof window.v4View === "function" && !getState().reviewFrozen) window.v4View();
}());
