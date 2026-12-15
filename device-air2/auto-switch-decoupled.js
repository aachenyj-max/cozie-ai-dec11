(function () {
  function syncSystemBarColor() {
    var theme = document.querySelector('meta[name="theme-color"]');
    if (!theme) return;
    var page = document.querySelector('#demo > .v4-home') ? 'home' :
      document.querySelector('#demo > .v4-control.expression') ? 'expression' : 'default';
    theme.content = page === 'home' ? '#ffd9e0' : page === 'expression' ? '#ffdadd' : '#f9f7f5';
    document.documentElement.classList.remove('air2-page-home', 'air2-page-expression', 'air2-page-default');
    document.documentElement.classList.add('air2-page-' + page);
  }
  new MutationObserver(syncSystemBarColor).observe(document.getElementById('demo'), {childList:true,subtree:false,attributes:true});

  document.addEventListener('click', function (event) {
    var finish = event.target.closest && event.target.closest('#demo [data-v4="finish"]');
    if (!finish) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  const sensingSparkle = './assets/report-upgrade/insight-sparkle.svg';
  const sensingFlowDuration = 9500;
  function sensingFlowStyle() {
    const elapsed = performance.now() % sensingFlowDuration;
    return `--air2-flow-duration:${sensingFlowDuration}ms;--air2-flow-delay:-${elapsed.toFixed(0)}ms`;
  }

  var modes = {stimulation: 'Stimulation', expression: 'Expression', mixed: 'Protection'};
  const modeOrder = Object.keys(modes);
  const modeSlideDuration = 520;
  let displayedMode = null;
  let previousPosition = 0;
  let changedAt = -Infinity;

  function resetModeFeedback() {
    displayedMode = null;
    changedAt = -Infinity;
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (target.closest('#demo [data-v4="start"], #demo [data-quick-start="start"]')) {
      if (!state.selectedProgram) state.auto = air2AutoSwitchEnabled();
      resetModeFeedback();
    }
  }, true);

  function deepExpressionState() {
    if (!window.Air2DemoTriggers?.isDeepExpression(state)) return '';
    return state.paused ? 'paused' : 'active';
  }

  function modeButton(mode, selected, guided) {
    var deep = mode === 'expression' && !guided ? deepExpressionState() : '';
    var action = guided ? 'data-fp-mode="' + mode + '"' : state.selectedProgram ? 'data-program-override' : 'data-v4="mode"';
    return '<button type="button" ' + action + ' data-mode="' + mode +
      '" aria-pressed="' + selected + '"' +
      (deep ? ' data-deep-expression="' + deep + '" aria-label="Expression, deep suction"' : '') +
      '><span class="auto-mode-label"><img src="./assets/pdcp-mode-' +
      mode + '.svg" alt="">' + modes[mode] + '</span></button>';
  }

  function renderModeCard({mode,manual,clock,headingId = 'auto-mode-title',slide = null,guided = false,pumping = false}) {
    const program = !guided && state.selectedProgram;
    var title = program ? program.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]) : manual ? 'Manual' : 'Mode switch';
    var methodAction = guided ? 'data-fp-action="method"' : 'data-v4="list"';
    const badge = manual ? '' : `<div class="auto-mode-ai"${pumping ? ' data-pumping' : ''}>
      <span class="auto-mode-badge"${pumping ? ` style="${sensingFlowStyle()}"` : ''}>
        <img src="${sensingSparkle}" alt="" width="15" height="15">Auto Switch
      </span>

    </div>`;
    const sweepLeft = slide && slide.from > modeOrder.indexOf(mode);
    const slideAttributes = slide
      ? ` data-mode-sliding style="--mode-from:${slide.from};--mode-delay:-${slide.elapsed.toFixed(1)}ms;--mode-duration:${modeSlideDuration}ms;--mode-sweep-start:${sweepLeft ? '0%' : '100%'};--mode-sweep-end:${sweepLeft ? '100%' : '0%'}"`
      : '';
    return '<section class="auto-mode-card"' + (program ? ' data-program-mode' : manual ? '' : ' data-auto-switch') + slideAttributes +
      ' aria-labelledby="' + headingId + '">' +
      '<div class="auto-mode-head">' + (manual && !program ? '<img src="./assets/pdcp-manual-header.svg" alt="">' : '') +
      '<div class="auto-mode-title-group"><h2 id="' + headingId + '" aria-live="polite">' + title + '</h2>' + (program ? '' : clock) + '</div>' +
      '<button type="button" ' + methodAction + ' aria-label="Change pumping method">' +
      '<img src="./assets/figma-r106-arrow.svg" alt=""></button></div>' +
      (program ? air2ProgramTimeline(state,true) : '') +
      '<div class="auto-mode-buttons" role="group" aria-label="Pumping mode">' +
      modeOrder.map(function (key) {
        return modeButton(key, key === mode, guided);
      }).join('') + '</div>' + badge + '</section>';
  }

  function autoModeCard() {
    var mode = Object.hasOwn(modes, state.mode) ? state.mode : 'stimulation';
    var now = performance.now();
    if (displayedMode && displayedMode !== mode) {
      const buttons = root.querySelector(':scope > .v4-control .auto-mode-buttons');
      const thumb = buttons && getComputedStyle(buttons, '::before');
      const width = Number.parseFloat(thumb?.width);
      previousPosition = width && thumb.transform !== 'none'
        ? new DOMMatrixReadOnly(thumb.transform).m41 / width
        : modeOrder.indexOf(displayedMode);
      changedAt = thumb ? now : -Infinity;
    }
    displayedMode = mode;
    const elapsed = now - changedAt;
    // Resume from the current thumb position if the card redraws or another mode is selected.
    const slide = elapsed < modeSlideDuration ? {from:previousPosition, elapsed} : null;
    var manual = !air2AutoSwitchEnabled();
    const showClock = state.running || state.paused;
    const clock = showClock || !manual
      ? '<em class="auto-mode-clock" aria-label="Elapsed pumping time"' + (showClock ? '' : ' aria-hidden="true"') +
        '>' + time(showClock ? state.timer : 0) + '</em>'
      : '';
    return renderModeCard({mode,manual,clock,slide,pumping:state.running});
  }

  window.air1GuidedManualCard = mode => renderModeCard({
    mode,manual:true,guided:true,headingId:'air1-guided-mode-title',
    clock:'<em class="auto-mode-clock" aria-label="Elapsed pumping time" hidden></em>'
  });

  window.v4ManualCard = v4ManualCard = autoModeCard;
  window.v4AutoCard = v4AutoCard = autoModeCard;
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-program-override]');
    if (!button || !state.selectedProgram || state.modal || state.endingPending ||
        state.severeLeak || state.leakAdjusting || state.air2CriticalBatteryActive || state.air2Offline) return;
    const mode = button.dataset.mode;
    if (!Object.hasOwn(modes,mode) || mode === state.mode) return;
    if (state.running) {
      advanceDemoClock();
      window.Air2Report?.sample(state,true);
      window.Air2Report?.endLetdown(state,'phase');
      state.riInterventionCount = (state.riInterventionCount || 0) + 1;
    }
    state.mode = mode;
    state.deepExpressionStartedAt = null;
    state.letdownPhase = 'baseline';
    if (state.controlNotice?.kind === 'letdown') state.controlNotice = null;
    window.Air2Report?.sample(state);
    v4View();
    if (!event.detail) root.querySelector(`[data-program-override][data-mode="${mode}"]`)?.focus({preventScroll:true});
  });

  var measurementsExpanded = false;

  function displayMeasurements() {
    var active = state.running;
    var details = window.Air2Report?.live(state);
    function displayedMilk(side, amount) {
      var ounces=Math.max(0,Number(amount)||0);
      var rounded=ounces.toFixed(2);
      if(!state.stoppedSides?.[side] && rounded===AIR2_BOWL_CAPACITY_OZ.toFixed(2)){
        return (AIR2_BOWL_CAPACITY_OZ-.01).toFixed(2);
      }
      return rounded;
    }
    return {
      left: active ? displayedMilk('l',state.milkL) : 'L',
      right: active ? displayedMilk('r',state.milkR) : 'R',
      leftFlow: (details?.leftFlow ?? 0).toFixed(2),
      rightFlow: (details?.rightFlow ?? 0).toFixed(2),
      letdowns: String(details?.letdowns ?? 0)
    };
  }

  window.animatePumpActivation = function (screen, idlePhotos) {
    const readout = screen?.querySelector('.air2-measurements[data-pumping]');
    if (!readout || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const motion = {duration: 820, easing: 'cubic-bezier(.22,.7,.28,1)'};
    const badges = [readout, screen.querySelector('.auto-mode-ai[data-pumping] .auto-mode-badge')].filter(Boolean);
    badges.forEach((badge, index) => {
      const delay = 85 * index;
      const shadow = getComputedStyle(badge).boxShadow;
      badge.animate([
        {scale: '.98 .88', boxShadow: shadow},
        {scale: '1.025 1.15', boxShadow: 'inset 0 0 12px #fff7fc, 0 0 0 2px #f8c1e189, 0 0 24px #c39ff8a6', offset: .36},
        {scale: '1 1.025', boxShadow: 'inset 0 0 6px #fff7fc, 0 0 12px #dcb5ee70', offset: .73},
        {scale: '1', boxShadow: shadow}
      ], {...motion, duration: 1050, delay, fill: 'backwards'});

      const cover = document.createElement('span');
      cover.className = 'air2-sensing-activation';
      cover.setAttribute('aria-hidden', 'true');
      badge.append(cover);
      const reveal = cover.animate([
        {clipPath: 'inset(0)', opacity: 1},
        {clipPath: 'inset(0 0 0 54%)', opacity: .92, offset: .5},
        {clipPath: 'inset(0 0 0 100%)', opacity: 0}
      ], {duration: 860, delay, easing: 'ease-in-out', fill: 'both'});
      reveal.onfinish = () => cover.remove();
    });
    screen.querySelectorAll('.c32-vessel').forEach((vessel, index) => {
      const timing = {...motion, delay: 65 * index, fill: 'backwards'};
      vessel.animate([
        {scale: '.93', translate: '0 4px'},
        {scale: '1.07', translate: '0 -4px', offset: .44},
        {scale: '1', translate: '0 0'}
      ], timing);
      vessel.querySelector('.c32-base')?.animate([
        {opacity: .25}, {opacity: 1, offset: .65}, {opacity: 1}
      ], timing);

      const photo = idlePhotos[index];
      if (!photo?.naturalWidth) return;
      const outgoing = photo.cloneNode();
      outgoing.className = 'air2-start-pump-photo';
      outgoing.alt = '';
      vessel.append(outgoing);
      const fade = outgoing.animate(
        [{opacity: 1}, {opacity: .8, offset: .25}, {opacity: 0}],
        {...timing, duration: 630}
      );
      fade.onfinish = () => outgoing.remove();
    });
  };

  function renderMeasurementStrip(data,{running,expanded,detailsId}) {
    var units = running ? '<small>oz</small>' : '';
    var label = expanded ? 'Collapse' : 'Expand';
    return `<section class="air2-measurements" aria-label="Session measurements"${running ? ` data-pumping style="${sensingFlowStyle()}"` : ''}>
      <button type="button" class="air2-measurements-toggle" aria-label="${label} session details"
              aria-expanded="${expanded}" aria-controls="${detailsId}">
        <img class="air2-measurements-sparkle" src="${sensingSparkle}" alt="" width="18" height="18">
        <span class="air2-milk-value" aria-label="Left milk"><strong data-measurement="left">${data.left}</strong>${units}</span>
        <span class="air2-milk-value" aria-label="Right milk"><strong data-measurement="right">${data.right}</strong>${units}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg>
      </button>
      <div class="air2-live-details" id="${detailsId}"${expanded ? '' : ' hidden'}>
        <span>Flow rate</span>
        <div><strong data-measurement="leftFlow">${data.leftFlow}</strong> <small>oz/min</small></div>
        <div><strong data-measurement="rightFlow">${data.rightFlow}</strong> <small>oz/min</small></div>
        <span>Let-downs</span>
        <div><strong data-measurement="letdowns">${data.letdowns}</strong></div>
        <div><strong data-measurement="letdowns">${data.letdowns}</strong></div>
      </div>

    </section>`;
  }

  function measurementStrip() {
    return renderMeasurementStrip(displayMeasurements(),{running:state.running,expanded:measurementsExpanded,detailsId:'air2-live-details'});
  }

  window.air1GuidedMeasurementStrip = (data,running,expanded) =>
    renderMeasurementStrip(data,{running,expanded,detailsId:'air1-guided-live-details'});

  var previousControl = window.v4Control;
  window.v4Control = v4Control = function () {
    var markup = previousControl.apply(this, arguments);
    if (window.M5Control?.active()) return markup;
    return markup.replace('<main class="v4-controls', measurementStrip() + '<main class="v4-controls');
  };

  window.air2UpdateMeasurements = function (screen) {
    var expression = screen?.querySelector('.auto-mode-buttons [data-mode="expression"]');
    if (expression) {
      var deep = deepExpressionState();
      if (deep && expression.dataset.deepExpression !== deep) {
        expression.dataset.deepExpression = deep;
        expression.setAttribute('aria-label', 'Expression, deep suction');
      } else if (!deep && expression.hasAttribute('data-deep-expression')) {
        delete expression.dataset.deepExpression;
        expression.removeAttribute('aria-label');
      }
    }
    var strip = screen?.querySelector('.air2-measurements');
    if (!strip) return;
    if (state.running && !strip.hasAttribute('data-pumping')) {
      strip.style.cssText = sensingFlowStyle();
    }
    strip.toggleAttribute('data-pumping', state.running);
    var values = displayMeasurements();
    strip.querySelectorAll('[data-measurement]').forEach(function (reading) {
      var value = values[reading.dataset.measurement];
      if (reading.textContent !== value) reading.textContent = value;
    });
  };

  document.getElementById('demo').addEventListener('click', function (event) {
    var toggle = event.target.closest('.air2-measurements-toggle');
    if (!toggle) return;
    measurementsExpanded = !measurementsExpanded;
    toggle.setAttribute('aria-expanded', String(measurementsExpanded));
    toggle.setAttribute('aria-label', (measurementsExpanded ? 'Collapse' : 'Expand') + ' session details');
    document.getElementById('air2-live-details').hidden = !measurementsExpanded;
  });

  if (typeof window.v4View === 'function') window.v4View();
  syncSystemBarColor();
}());
