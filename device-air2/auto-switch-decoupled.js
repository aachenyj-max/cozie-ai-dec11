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

  function stripEmbeddedSwitch(markup) {
    return markup
      .replace(/<div class="v4-auto-toggle">Auto Switch[\s\S]*?<\/div>(?=<\/section>)/, '')
      .replace(/<div class="v4-auto-line">Auto Switch[\s\S]*?<\/div>(?=<\/section>)/, '')
      .replace(/<div class="r43-boost-switch">Auto Switch[\s\S]*?<\/div>(?=<\/section>)/, '')
      .replace(/<div class="r49-boost__switch"><span>Auto Switch<\/span>[\s\S]*?<\/div>(?=<\/section>)/, '');
  }

  var modes = {stimulation: 'Stimulation', expression: 'Expression', mixed: 'Mixed'};
  var displayedMode = null;
  var outgoingMode = null;
  var changedAt = 0;

  function resetModeFeedback() {
    displayedMode = outgoingMode = null;
    changedAt = 0;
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

  function modeButton(mode, selected, entering, guided) {
    var deep = mode === 'expression' && !guided ? deepExpressionState() : '';
    var action = guided ? 'data-fp-mode="' + mode + '"' : 'data-v4="mode"';
    return '<button type="button" ' + action + ' data-mode="' + mode +
      '" aria-pressed="' + selected + '"' +
      (deep ? ' data-deep-expression="' + deep + '" aria-label="Expression, deep suction"' : '') +
      '><span class="auto-mode-label' +
      (entering ? ' auto-mode-entering' : '') + '"><img src="./assets/pdcp-mode-' +
      mode + '.svg" alt="">' + modes[mode] + '</span></button>';
  }

  function renderModeCard({mode,manual,clock,headingId = 'auto-mode-title',moving = false,elapsed = 0,guided = false}) {
    var title = manual ? 'Manual' : 'Auto Switch';
    var methodAction = guided ? 'data-fp-action="method"' : 'data-v4="list"';
    return '<section class="auto-mode-card' + (manual ? '' : ' auto-mode-edge-sweep') +
      '" aria-labelledby="' + headingId + '" style="--mode-delay:-' + elapsed.toFixed(1) + 'ms">' +
      '<div class="auto-mode-head">' + (manual ? '<img src="./assets/pdcp-manual-header.svg" alt="">' : '') + '<h2 id="' + headingId + '" aria-live="polite">' + title + '</h2>' + clock +
      '<button type="button" ' + methodAction + ' aria-label="Change pumping method">' +
      '<img src="./assets/figma-r106-arrow.svg" alt=""></button></div>' +
      '<div class="auto-mode-buttons" role="group" aria-label="Pumping mode">' +
      Object.keys(modes).map(function (key) {
        return modeButton(key, key === mode, key === mode && moving, guided);
      }).join('') + '</div></section>';
  }

  function autoModeCard() {
    var mode = Object.hasOwn(modes, state.mode) ? state.mode : 'stimulation';
    var now = performance.now();
    if (displayedMode && displayedMode !== mode) {
      outgoingMode = displayedMode;
      changedAt = now;
    }
    displayedMode = mode;
    // If another control redraws the card, resume the same transition.
    var elapsed = now - changedAt;
    var moving = outgoingMode && elapsed < 360;
    var manual = !air2AutoSwitchEnabled();
    var clock = state.running || state.paused
      ? '<em class="auto-mode-clock" aria-label="Elapsed pumping time">' + time(state.timer) + '</em>'
      : '';
    return renderModeCard({mode,manual,clock,moving,elapsed});
  }

  window.air1GuidedManualCard = mode => renderModeCard({
    mode,manual:true,guided:true,headingId:'air1-guided-mode-title',
    clock:'<em class="auto-mode-clock" aria-label="Elapsed pumping time" hidden></em>'
  });

  var previousAutoCard = window.v4AutoCard;

  window.v4ManualCard = v4ManualCard = function () {
    return autoModeCard();
  };

  window.v4AutoCard = v4AutoCard = function () {
    if (!state.selectedProgram) {
      return autoModeCard();
    }
    resetModeFeedback();
    var programCard = typeof window.h7MilkBoostCard === 'function'
      ? window.h7MilkBoostCard() : previousAutoCard.apply(this, arguments);
    return stripEmbeddedSwitch(programCard);
  };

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

  function renderMeasurementStrip(data,{running,expanded,detailsId}) {
    var units = running ? '<small>oz</small>' : '';
    var label = expanded ? 'Collapse' : 'Expand';
    return `<section class="air2-measurements" aria-label="Session measurements">
      <button type="button" class="air2-measurements-toggle" aria-label="${label} session details"
              aria-expanded="${expanded}" aria-controls="${detailsId}">
        <span></span>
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
      </div></section>`;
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
