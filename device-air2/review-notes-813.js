/* Review notes 2026-08-13: list state and running-vessel presentation. */
(function () {
  /* Session analytics live only for this HTML lifetime. A refresh/new open
     starts from an empty chart; each completed pumping run appends one item. */
  state.air2SessionHistory = [];
  state.air2ActiveSessionId = null;
  state.lastSessionL = 0;
  state.lastSessionR = 0;
  state.lastSessionTotal = 0;
  /* Fit Check: preserve every check, remove only 3/2/1, then keep Start. */
  var r56FitTimers = [];
  window.v4RunFit = function () {
    r56FitTimers.forEach(clearTimeout);
    r56FitTimers = [];
    state.modal = 'fit';
    state.fitAdjust = true;
    state.fitStage = 0;
    air2DemoRun.leakTriggered = false;
    v4View();
    [[1,360],[2,720],[3,1420],[4,1760],[5,2100],[6,2440],[7,2820]].forEach(function (entry) {
      r56FitTimers.push(setTimeout(function () {
        state.fitStage = entry[0];
        v4View();
      }, entry[1]));
    });
    r56FitTimers.push(setTimeout(function () {
      state.modal = null;
      state.fitAdjust = false;
      state.running = true;
      state.paused = false;
      v4View();
    }, 3900));
  };

  var r56Fit = window.v4Fit;
  window.v4Fit = function () {
    if ((state.fitStage || 0) >= 7) {
      return '<div class="v4-overlay"><section class="v4-fit r2-fit f21-fit f22-fit"><h2>Fit Check</h2><div class="v4-countdown">Start!<small>Pumping begins now</small></div></section></div>';
    }
    var html = r56Fit();
    if ((state.fitStage || 0) === 6) {
      html = html.replace(/\s*f22-counting/g, '')
        .replace(/<p class="v4-fit-copy"><span class="f22-count-copy">[\s\S]*?<\/span><\/p>/, '<p class="v4-fit-copy">Everything is ok !</p>');
    }
    return html;
  };

  var FULL_OZ = 6.09;
  function air2CaptureSession(left, right, recordedAt = Date.now()) {
    state.lastSessionL = Math.max(0, Number(left) || 0);
    state.lastSessionR = Math.max(0, Number(right) || 0);
    state.lastSessionTotal = air2Round(state.lastSessionL + state.lastSessionR);
    if (!Array.isArray(state.air2SessionHistory)) state.air2SessionHistory = [];
    var id = state.air2ActiveSessionId || ('session-' + Date.now());
    var existing = state.air2SessionHistory.find(function (item) { return item.id === id; });
    var record = { id: id, left: state.lastSessionL, right: state.lastSessionR, total: state.lastSessionTotal, recordedAt: existing?.recordedAt ?? recordedAt, model: window.Air2PumpModels.current().name };
    if (existing) Object.assign(existing, record);
    else state.air2SessionHistory.push(record);
    state.air2ActiveSessionId = id;
  }
  function air2LastSessionTotal() {
    if (isFinite(Number(state.lastSessionTotal)) && Number(state.lastSessionTotal) > 0) return Number(state.lastSessionTotal);
    return Math.max(0, (Number(state.milkL) || 0) + (Number(state.milkR) || 0));
  }
  function air2ResetSelectionAfterEnd() {
    /* Manual runs always return to manual Stimulation. Program runs retain
       the chosen program but rewind its internal phase to Stimulation. */
    state.mode = 'stimulation';
    if (!state.selectedProgram && !state.air2SettlementProgram) state.selectedProgram = null;
    else state.selectedProgram = state.selectedProgram || state.air2SettlementProgram;
  }

  /* Final authority for automatic settlement. Milk Boost is a sensor-led
     demo: the bowls do not need to be full. The curve reaches roughly 4.2 oz
     per side, drops into the no-milk band, then settles after the notice. */
  function milkSignalAt(second) {
    var t = Math.max(0, Number(second) || 0);
    if (t < 10) return 0;                         // stimulation: no milk
    if (t < 14) return .008;                      // one slow droplet, held long enough to read
    if (t < 16) return .035;                      // small pre-let-down rise, still one droplet
    if (t < 30) return .145;                      // let-down surge; mode remains for 2 s
    if (t < 80) return Math.max(.025, .145 - (t - 30) * .00245); // gradual fade; about 4.2 oz at the end
    return .025;                                  // end signal (<= .03 g/s)
  }
  window.air2FlowAt = milkSignalAt;
  window.air2IntegratedMilk = function (second, side) {
    var grams = 0, t = Math.max(0, Math.floor(Number(second) || 0));
    for (var s = 0; s < t; s += 1) grams += milkSignalAt(s);
    var acceleratedOz = grams * 18 / 28.3495;
    return Math.min(FULL_OZ, acceleratedOz * (side === 'r' ? 1.018 : 1.015));
  };
  window.air2FinishFullBowl = function () {
    var left = Number(state.milkL) || 0, right = Number(state.milkR) || 0;
    if (left < FULL_OZ - .005 || right < FULL_OZ - .005 || air2DemoRun.finishing) return false;
    state.milkL = FULL_OZ;
    state.milkR = FULL_OZ;
    air2CaptureSession(state.milkL, state.milkR);
    state.air2SettlementProgram = state.selectedProgram || '';
    air2ResetSelectionAfterEnd();
    air2DemoRun.finishing = true;
    state.air2SessionEnded = true;
    state.running = false;
    state.paused = false;
    air2ShowNotice('complete', 'Both bowls are full. Pumping has finished.');
    setTimeout(function () {
      state.controlNotice = null;
      state.modal = 'log';
      air2DemoRun.finishing = false;
      v4View();
    }, 4000);
    return true;
  };
  window.air2PaintRun = function () {
    if (!state.running || state.paused) return;
    var t = Number(state.timer) || 0, flow = window.air2FlowAt(t);
    /* Legacy timers may still attempt to force Expression. Until this state
       machine has observed two real seconds of sustained high flow, keep the
       visible mode locked to Stimulation. */
    if (state.auto && !air2DemoRun.autoMoved && state.mode === 'expression') state.mode = 'stimulation';
    var extracting = state.mode === 'expression' || state.mode === 'mixed';
    var visualFlow = flow >= .05 && !extracting ? .012 : flow;
    var displayedFlow = state.auto && state.mode === 'stimulation' ? flow : visualFlow;
    state.flowKind = air2FlowKind(displayedFlow);
    state.flowRate = displayedFlow;
    var previousTick = Number(air2DemoRun.lastMilkTick);
    if (!isFinite(previousTick) || previousTick > t) previousTick = Math.max(0, t - 1);
    var elapsedTicks = Math.max(0, Math.min(2, t - previousTick));
    if (elapsedTicks > 0) {
      state.milkL = air2Round(Math.min(FULL_OZ, (Number(state.milkL) || 0) + visualFlow * 18 / 28.3495 * 1.015 * elapsedTicks));
      state.milkR = air2Round(Math.min(FULL_OZ, (Number(state.milkR) || 0) + visualFlow * 18 / 28.3495 * 1.018 * elapsedTicks));
    }
    air2DemoRun.lastMilkTick = t;
    var startSignal = flow >= .05;
    var endSignal = flow <= .03 && extracting;
    /* Use the session clock instead of render-call counts. v4View can render
       several times inside one second, which previously consumed the delay
       instantly and made Auto Switch appear simultaneous with let-down. */
    if (startSignal) {
      if (air2DemoRun.letdownDetectedAtMs == null || !isFinite(Number(air2DemoRun.letdownDetectedAtMs))) air2DemoRun.letdownDetectedAtMs = Date.now();
    } else {
      air2DemoRun.letdownDetectedAtMs = null;
    }
    var letdownVisibleMs = startSignal && air2DemoRun.letdownDetectedAtMs != null && isFinite(Number(air2DemoRun.letdownDetectedAtMs))
      ? Math.max(0, Date.now() - Number(air2DemoRun.letdownDetectedAtMs)) : 0;
    /* Use the session clock here too. Re-renders must not accelerate the
       low-flow confirmation. Two real demo seconds confirm the end. */
    if (endSignal) {
      if (!isFinite(Number(air2DemoRun.endSignalStartedAt))) air2DemoRun.endSignalStartedAt = t;
    } else {
      air2DemoRun.endSignalStartedAt = null;
    }
    var endSignalSeconds = endSignal && isFinite(Number(air2DemoRun.endSignalStartedAt))
      ? Math.max(0, t - Number(air2DemoRun.endSignalStartedAt)) : 0;
    /* Mock a transient seal loss after expression has been running long
       enough to feel realistic. The alert owns its lifecycle so the normal
       3.3 s let-down notification timer cannot cut the recovery state off. */
    if (!air2DemoRun.leakTriggered && t >= 42 && extracting) {
      air2DemoRun.leakTriggered = true;
      air2ShowLeakSequence();
    }
    /* Keep the high-flow readout and denser droplets visible for two complete
       seconds before switching: let-down -> sensor confirmation -> mode. */
    if (!air2DemoRun.autoMoved && letdownVisibleMs >= 2000 && state.auto && state.mode === 'stimulation') {
      air2DemoRun.autoMoved = true;
      state.mode = 'expression';
      air2ShowNotice('auto', 'Let-down detected. Switched to Expression mode.');
    }
    if (letdownVisibleMs >= 2000 && !state.auto && state.mode === 'stimulation' && !air2DemoRun.prompted) {
      air2DemoRun.prompted = true;
      air2ShowNotice('suggestion', 'Let-down detected. Switch to Expression mode for stronger milk flow.');
    }
    if (endSignalSeconds >= 2 && !air2DemoRun.endNotified) {
      air2DemoRun.endNotified = true;
      if (state.auto) {
        air2ShowNotice('ending', 'Let-down has ended. This pumping session is complete.');
        air2DemoRun.autoEndAt = t + 4;
      } else {
        air2ShowNotice('suggestion', 'Let-down has ended. You can finish pumping now.');
      }
    }
    if (state.auto && air2DemoRun.autoEndAt && t >= air2DemoRun.autoEndAt) {
      air2DemoRun.autoEndAt = 0;
      air2DemoRun.finishing = true;
      /* This is the sensor-led no-milk settlement path. Only this automatic
         ending is eligible for the five-second unattended log submission. */
      state.air2AutoSubmitPending = true;
      state.air2AutoSubmitCancelled = false;
      state.air2SessionEnded = true;
      state.running = false;
      state.paused = false;
      state.air2SettlementProgram = state.selectedProgram || '';
      air2CaptureSession(state.milkL, state.milkR);
      air2ResetSelectionAfterEnd();
      state.controlNotice = null;
      state.modal = 'log';
      air2DemoRun.finishing = false;
      v4View();
      return;
    }
    if (state.milkL >= FULL_OZ - .005 && state.milkR >= FULL_OZ - .005) window.air2FinishFullBowl();
  };

  var r72LeakTimers = [];
  function r72ClearLeakTimers() {
    r72LeakTimers.forEach(clearTimeout);
    r72LeakTimers = [];
  }
  function r72SetLeakPhase(phase) {
    state.controlNotice = {
      kind: 'leak',
      phase: phase,
      id: Date.now() + Math.random(),
      text: phase === 'warning' ? 'Air leak detected' : 'Suction pressure normal'
    };
    v4View();
  }
  function air2ShowLeakSequence() {
    r72ClearLeakTimers();
    /* A seal loss pauses pumping, rather than merely painting an alert. Keep
       the user's prior pause state so recovery only resumes an active run. */
    air2DemoRun.leakWasPaused = !!state.paused;
    state.leakSide = 'r';
    state.leakAdjusting = true;
    state.paused = true;
    state.flowRate = 0;
    state.flowKind = 'paused';
    r72SetLeakPhase('warning');
    r72LeakTimers.push(setTimeout(function () { r72SetLeakPhase('closing'); }, 3800));
    r72LeakTimers.push(setTimeout(function () {
      if (state.controlNotice && state.controlNotice.kind === 'leak') {
        state.controlNotice = null;
        v4View();
      }
    }, 4140));
    r72LeakTimers.push(setTimeout(function () {
      state.leakAdjusting = false;
      state.paused = !!air2DemoRun.leakWasPaused;
      r72SetLeakPhase('recovered');
    }, 4480));
    r72LeakTimers.push(setTimeout(function () { r72SetLeakPhase('closing-recovered'); }, 7680));
    r72LeakTimers.push(setTimeout(function () {
      if (state.controlNotice && state.controlNotice.kind === 'leak') {
        state.controlNotice = null;
        state.leakSide = null;
        v4View();
      }
    }, 8020));
  }
  window.air2ShowLeakSequence = air2ShowLeakSequence;

  /* Live flow readouts sit above each running bowl. They are rendered with the
     bowl once, then refreshed in-place by updateRunningControl below. */
  var r60Hardware = window.v4Hardware;
  function sideFlow(side) {
    if (state.paused || state.stoppedSides?.[side]) return 0;
    if (state.demoBowlFlow) return state.demoBowlFlow[side] * 28.3495 / 60;
    var rate = Math.max(0, Number(state.flowRate) || 0);
    return rate * (side === 'r' ? 1.018 : 1.015);
  }
  function sideFlowOz(side) { return sideFlow(side) / 28.3495; }
  window.v4Hardware = function (side, amount) {
    var html = r60Hardware.apply(this, arguments);
    if (!state.running) return html;
    var readout = '<span class="r60-flow-readout" data-flow-side="' + side + '"><b>' + sideFlowOz(side).toFixed(3) + '</b><em>oz/s</em></span>';
    return html.replace(/(<span class="c32-vessel[^>]*>)/, '$1' + readout);
  };

  function smoothPath(points) {
    if (!points.length) return '';
    var path = 'M ' + points[0][0] + ' ' + points[0][1];
    for (var i = 0; i < points.length - 1; i += 1) {
      var p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      path += ' C ' + c1x.toFixed(2) + ' ' + c1y.toFixed(2) + ', ' + c2x.toFixed(2) + ' ' + c2y.toFixed(2) + ', ' + p2[0] + ' ' + p2[1];
    }
    return path;
  }

  const sampleVolumes = [6.8, 8.2, 9];
  const sampleMinutesAgo = [360, 225, 165];
  const clockLabel = new Intl.DateTimeFormat('en-GB', {hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  const nextSessionLabel = new Intl.DateTimeFormat('en-US', {hour:'numeric', minute:'2-digit', hour12:true});
  const dayLabel = new Intl.DateTimeFormat('en-US', {month:'short', day:'numeric'});
  const localDay = date => new Date(date).toDateString();

  function homeSessions() {
    return (state.air2SessionHistory || []).map(item => ({
      total:Number(item.total) || 0, left:item.left, right:item.right, duration:item.duration, pumpedSides:item.pumpedSides,
      recordedAt:item.recordedAt ?? (Number(item.id?.slice(8)) || Date.now())
    })).sort((a,b) => a.recordedAt - b.recordedAt);
  }

  function trendDays() {
    const today = new Date();
    const history = homeSessions();
    const sampleDays = [
      15.8, 16.4, 14.9, 18.3, 17.0, 14.6, 15.2,
      12.1, 13.1, 11.3, 13.5, 16.8, 20.1, sampleVolumes.reduce((sum, value) => sum + value, 0)
    ];
    const sampleCounts = [3, 4, 3, 4, 4, 3, 3, 3, 3, 2, 3, 3, 4, sampleVolumes.length];
    return sampleDays.map((sample, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (sampleDays.length - 1 - index));
      const records = history.filter(record => localDay(record.recordedAt) === localDay(date));
      const value = records.length ? records.reduce((sum, record) => sum + record.total, 0) : sample;
      const sampleAmounts = index === sampleDays.length-1 ? sampleVolumes : null;
      return {date, value, count:records.length || sampleCounts[index], sample:!records.length, records, sampleAmounts};
    });
  }

  window.r2TrendResult = function () {
    const days = trendDays();
    const width = 50 * days.length, chartHeight = 125;
    const interval = Math.max(10, Math.ceil(Math.max(...days.map(day => day.value)) / 30) * 10);
    const max = interval * 3;
    const points = days.map(({value}, index) => [(index + .5) * width / days.length, chartHeight * (1 - value / max)]);
    const [firstX] = points[0];
    const [lastX] = points.at(-1);
    const path = smoothPath(points);
    const fill = path + ' L ' + lastX + ' 125 H ' + firstX + ' Z';
    const labels = days.map(({date}) => `<span class="r53-trend-label">${['S','M','T','W','T','F','S'][date.getDay()]}<small>${date.getMonth()+1}/${date.getDate()}</small></span>`).join('');
    return `<div class="r2-trend-wrap r53-smooth-trend r53-trend-week">
      <div class="r2-y-axis"><span>${max} oz</span><span>${2*interval}</span><span>${interval}</span><span>0</span></div>
      <div class="r2-trend-scroll" data-trend-drag data-r2-scroll="latest" tabindex="0" role="region" aria-label="Pumping trend history">
        <div class="r53-trend-track" style="--trend-days:${days.length}">
        <svg viewBox="0 0 ${width} ${chartHeight}" preserveAspectRatio="none" role="img" aria-label="Daily pumped amounts: ${days.map(day => dayLabel.format(day.date) + ' ' + day.value.toFixed(1) + ' ounces' + (day.sample ? ' (sample)' : '')).join(', ')}">
          <defs><linearGradient id="air2-week-fill" x2="0" y2="1"><stop stop-color="#ffacba" stop-opacity=".25"/><stop offset="1" stop-color="#ffacba" stop-opacity=".02"/></linearGradient></defs>
          <path class="r53-trend-fill" d="${fill}"></path><path d="${path}"></path>
          ${points.map(([x,y],index) => `<circle class="${index === points.length-1 ? 'r102-current-point' : ''}" cx="${x}" cy="${y}" r="2.8" data-trend-value="${days[index].value.toFixed(1)}" data-trend-count="${days[index].count}" data-trend-date="${days[index].date.getTime()}"></circle>`).join('')}
        </svg><div class="r53-trend-labels">${labels}</div>
      </div></div>
      <div class="r53-trend-readout" aria-hidden="true" hidden><b class="r2-latest"></b></div>
      <div class="r53-trend-selection" hidden>
        <img src="./assets/trend-selection-guide.svg" alt="">
        <button class="r53-trend-tooltip" type="button"><span></span><span></span></button>
      </div>
    </div>`;
  };

  function trendPoint(scroller, offset) {
    const track = scroller.firstElementChild;
    const points = track.querySelectorAll('[data-trend-value]');
    const index = Math.floor((scroller.scrollLeft + offset) * points.length / track.clientWidth);
    return points[Math.max(0, Math.min(points.length - 1, index))];
  }

  function paintTrendReadout(scroller) {
    const readout = scroller.nextElementSibling;
    if (!scroller.parentElement.querySelector('.r53-trend-selection').hidden) return;
    // Choose the last point whose center is inside the plot viewport.
    const halfDay = scroller.clientWidth / 14;
    const point = trendPoint(scroller, scroller.clientWidth - halfDay);
    readout.style.setProperty('--trend-point-y', point.cy.baseVal.value + 'px');
    readout.firstElementChild.textContent = point.dataset.trendValue + ' oz';
    readout.hidden = false;
  }

  function clearTrendSelection(scroller) {
    const chart = scroller.parentElement;
    chart.querySelector('.r53-trend-selection').hidden = true;
    chart.querySelector('.r53-trend-label.is-selected')?.classList.remove('is-selected');
  }

  function selectTrendPoint(scroller, point) {
    clearTrendSelection(scroller);
    const track = scroller.firstElementChild;
    const svg = point.ownerSVGElement;
    const x = point.cx.baseVal.value / svg.viewBox.baseVal.width * track.clientWidth - scroller.scrollLeft;
    const selection = scroller.parentElement.querySelector('.r53-trend-selection');
    const trigger = selection.querySelector('.r53-trend-tooltip');
    trigger.dataset.pumpRecordDate = point.dataset.trendDate;
    trigger.title = 'Open Breast Pump Record';
    const [output, count] = trigger.children;
    output.textContent = 'Milk Output: ' + point.dataset.trendValue + ' oz';
    count.textContent = 'Record Times: ' + point.dataset.trendCount;
    selection.style.setProperty('--trend-selected-x', x + 'px');
    selection.classList.toggle('is-before', x > scroller.clientWidth - 140);
    const index = [...svg.querySelectorAll('[data-trend-value]')].indexOf(point);
    track.querySelectorAll('.r53-trend-label')[index].classList.add('is-selected');
    scroller.nextElementSibling.hidden = true;
    selection.hidden = false;
  }

  let trendDrag;
  let draggedTrend = false;
  root.addEventListener('pointerover', event => {
    const plot = event.target.closest('.r53-trend-week');
    if (event.pointerType === 'mouse' && plot && !plot.contains(event.relatedTarget)) {
      paintTrendReadout(plot.querySelector('[data-trend-drag]'));
    }
  });
  root.addEventListener('pointerout', event => {
    const plot = event.target.closest('.r53-trend-week');
    if (plot && !plot.contains(event.relatedTarget) && !trendDrag?.moving) {
      plot.querySelector('.r53-trend-readout').hidden = true;
    }
  });

  root.addEventListener('pointerdown', event => {
    const scroller = event.target.closest('[data-trend-drag]');
    if (!scroller || trendDrag?.scroller.isConnected || !event.isPrimary || event.button !== 0) return;
    draggedTrend = false;
    trendDrag = {
      scroller, id:event.pointerId, x:event.clientX, y:event.clientY, start:scroller.scrollLeft,
      scale:scroller.getBoundingClientRect().width / scroller.clientWidth, moving:false
    };
    scroller.setPointerCapture(event.pointerId);
  });

  root.addEventListener('pointermove', event => {
    if (event.pointerId !== trendDrag?.id) return;
    const {scroller, x, y, start, scale} = trendDrag;
    const distance = event.clientX - x;
    if (!trendDrag.moving) {
      if (Math.abs(distance) < 4 || Math.abs(distance) <= Math.abs(event.clientY - y)) return;
      trendDrag.moving = true;
      draggedTrend = true;
      clearTrendSelection(scroller);
      scroller.classList.add('is-dragging');
    }
    scroller.scrollLeft = start - distance / scale;
    paintTrendReadout(scroller);
  });

  function endTrendDrag(event) {
    if (event.pointerId !== trendDrag?.id) return;
    const {scroller} = trendDrag;
    trendDrag = undefined;
    scroller.classList.remove('is-dragging');
    if (event.pointerType !== 'mouse' || !scroller.parentElement.contains(document.elementFromPoint(event.clientX,event.clientY))) {
      scroller.nextElementSibling.hidden = true;
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) document.addEventListener(type,endTrendDrag);

  document.addEventListener('click', event => {
    const record = event.target.closest('[data-pump-record-date], [data-pump-record-latest]');
    if (record) {
      const days = trendDays();
      const latest = record.hasAttribute('data-pump-record-latest');
      const date = latest ? days.at(-1).date.getTime() : Number(record.dataset.pumpRecordDate);
      window.Air2PumpingRecords.open(days, date, record, { showFirstReading: latest });
      return;
    }
    const scroller = event.target.closest('[data-trend-drag]');
    if (!scroller) {
      if (event.composedPath().some(node=>node.classList?.contains('pump-record-screen'))) return;
      const selected = root.querySelector('.r53-trend-selection:not([hidden])');
      if (selected && !event.target.closest('.r53-trend-week')) {
        clearTrendSelection(selected.parentElement.querySelector('[data-trend-drag]'));
      }
      return;
    }
    if (draggedTrend) return;
    const box = scroller.getBoundingClientRect();
    const x = (event.clientX - box.left) * scroller.clientWidth / box.width;
    selectTrendPoint(scroller, trendPoint(scroller, x));
  });

  root.addEventListener('keydown', event => {
    const scroller = event.target.closest('[data-trend-drag]');
    if (!scroller) return;
    if (event.key === 'Escape') clearTrendSelection(scroller);
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectTrendPoint(scroller, trendPoint(scroller, scroller.clientWidth - scroller.clientWidth / 14));
    }
  });

  root.addEventListener('scroll', event => {
    const scroller = event.target;
    if (!scroller.matches?.('[data-trend-drag]')) return;
    clearTrendSelection(scroller);
    if (scroller.nextElementSibling.hidden) return;
    paintTrendReadout(scroller);
  }, true);

  window.r2LactationResult = function (metric = false) {
    const now = Date.now();
    const history = homeSessions();
    const isSample = !history.length;
    const sampleAt = hour => new Date(now).setHours(hour, 0, 0, 0);
    const records = isSample ? (metric ?
      [12, 15, 17].map(hour => ({total:20, recordedAt:sampleAt(hour)})) :
      sampleVolumes.map((total, i) => ({total, recordedAt:now - sampleMinutesAgo[i]*60000}))) : history;
    const today = records.filter(record => isSample || localDay(record.recordedAt) === localDay(now));
    const upcoming = isSample && metric ? [sampleAt(21), sampleAt(22)] :
      Array.from({length:Math.max(2,5-today.length)}, (_,i) => now + (75+i*60)*60000);
    const minutesAgo = isSample && metric ? 165 : Math.max(0, Math.floor((now - records.at(-1).recordedAt) / 60000));
    const age = minutesAgo < 1 ? 'Just now' : (minutesAgo >= 60 ? Math.floor(minutesAgo/60) + '<em>h</em> ' : '') + minutesAgo%60 + '<em>m ago</em>';
    const nextSession = nextSessionLabel.formatToParts(upcoming[0]).map(({type, value}) =>
      type === 'dayPeriod' ? `<em>${value}</em>` : value).join('');
    const disabled = state.running ? ' disabled' : '';
    const bars = today.map(({total,recordedAt}, index) => {
      const time = clockLabel.format(recordedAt);
      if (isSample && index === 1) {
        return `<div class="r2-session r53-planned-session">
          <button type="button" data-r55-add-milk data-session-time="${recordedAt}" aria-label="Log pumping amount for ${time}"${disabled}><img src="./assets/lactation-session-edit.svg" alt=""></button>
          <span>${time}</span></div>`;
      }
      const amount = metric ? Math.round(total * 29.5735) : Number(total.toFixed(1));
      return `<button type="button" class="r2-session done r53-real-session" data-pump-record-date="${new Date(recordedAt).setHours(0,0,0,0)}"
        aria-label="${time}, ${amount} ${metric ? 'ml' : 'ounces'}">
        <small>${amount}</small><i style="height:${total ? Math.max(4,Math.min(134,total/30*134)) : 0}px"></i><span>${time}</span></button>`;
    }).join('');
    const plans = upcoming.map(date => `<div class="r2-session r53-planned-session" aria-label="Sample planned session at ${clockLabel.format(date)}">
      <span>${clockLabel.format(date)}</span></div>`).join('');
    const initialScroll = today.length > 5 ? ' data-r2-scroll="latest"' : '';
    return `<div class="r2-lactation-summary r53-lactation-summary">
      <span><small>Last Pump</small><b>${age}</b></span><span><small>Next session</small><b>${nextSession}</b></span><span><small>Sessions</small><b>${today.length}</b></span>
    </div><div class="r2-session-chart"><div class="r2-session-scroll r53-real-sessions"${initialScroll} tabindex="0" role="region" aria-label="Pumping sessions">
      ${bars}${plans}<button type="button" class="r55-add-session" data-r55-add-milk aria-label="Log pumping amount"${disabled}><img src="./assets/lactation-session-add.svg" alt=""></button>
    </div><img class="r53-session-fade" src="./assets/lactation-session-fade.png" alt=""><div class="r2-session-y"><span>${metric ? 'ml' : 'OZ'}</span><span>${metric ? 887 : 30}</span><span>${metric ? 591 : 20}</span><span>${metric ? 296 : 10}</span><span>0</span></div></div>`;
  };

  var r53AutoCard = window.v4AutoCard;
  function r61CloudField(expression) {
    var base = './assets/figma-r61/';
    if (expression) {
      var exact = './assets/figma-r80/';
      return '<span class="r54-flow-field r61-cloud-field r80-figma-cloud" aria-hidden="true">' +
        '<img class="r80-cloud r80-cloud-base" src="' + exact + 'cloud-base.png" alt="">' +
        '<img class="r80-cloud r80-cloud-pink" src="' + exact + 'cloud-pink.svg" alt="">' +
        '<img class="r80-cloud r80-cloud-indigo" src="' + exact + 'cloud-indigo.svg" alt="">' +
        '<img class="r80-cloud r80-cloud-purple" src="' + exact + 'cloud-purple.svg" alt="">' +
        '</span>';
    }
    return '<span class="r54-flow-field r61-cloud-field" aria-hidden="true">' +
      '<img class="r61-cloud r61-cloud-a" src="' + base + 'stim-a.svg" alt="">' +
      '<img class="r61-cloud r61-cloud-b" src="' + base + 'stim-b.svg" alt="">' +
      '<img class="r61-cloud r61-cloud-c" src="' + base + 'stim-c.svg" alt="">' +
      '</span>';
  }
  window.v4AutoCard = function (kind, title, tag) {
    var expression = kind === 'expression';
    var displayTime = tag || (state.running ? time(state.timer || 0) : '');
    var root = './assets/figma-r54/';
    var icon = expression ? root + 'expression-drop.svg' : r2Asset('auto-heart.svg');
    if (state.selectedProgram) {
      var program = r53AutoCard.apply(this, arguments);
      /* A program may still be internally parked on Expression when the user
         turns Auto Switch off. In that manual state the base Milk Boost card
         is authoritative: keep its warm neutral background and progress bar,
         and do not inject either mode's animated cloud layer. */
      if (!state.auto) return program;
      return program
        .replace(/<section class="([^"]+)">/, '<section class="$1 r54-auto-card r55-program-flow ' + (expression ? 'r54-expression' : 'r54-stimulation') + '">' + r61CloudField(expression))
        .replace(/(<button class="r43-boost-arrow"[^>]*>)[\s\S]*?(<\/button>)/, '$1<img class="r106-boost-chevron" src="./assets/figma-r106-arrow.svg" alt="Open list">$2');
    }
    return '<section class="v4-auto-card r54-auto-card ' + (expression ? 'r54-expression' : 'r54-stimulation') + '">' +
      r61CloudField(expression) +
      '<div class="v4-auto-content"><span class="v4-auto-title"><img class="r54-mode-icon" src="' + icon + '" alt="">' + title + (displayTime ? '<em class="v4-time">' + displayTime + '</em>' : '') + '</span><button class="r2-card-arrow" data-v4="list"><img src="' + r2Asset('auto-chevron.svg') + '" alt="Open list"></button></div>' +
      '<div class="v4-auto-line">Auto Switch ' + v4Switch() + '</div></section>';
  };

  /* Keep the running control DOM alive. Replacing innerHTML every second
     restarted the composited gradient animation and produced a visible
     one-second hitch. Only rebuild when the structural state changes. */
  var r54View = window.v4View;
  var r54Signature = '';
  function controlSignature() {
    /* flowKind changes are paint-only. Including them here rebuilt both flow
       labels and restarted their entrance animation during ordinary ticks. */
    return [state.page, state.modal || '', state.mode, !!state.auto, state.selectedProgram || '', Number(state.rhythmIndex) || 0, !!state.running, !!state.paused, state.levelL, state.levelR, state.speed, state.m5Side, state.m5Synced, pumpControlNotice()?.id].join('|');
  }
  function updateRunningControl() {
    var host = document.querySelector('#demo > .v4-control');
    if (!host) return false;
    if (host.classList.contains('m5-control')) { window.M5Control.update(host); return true; }
    window.air2UpdateMeasurements?.(host);
    var timerText = time(state.timer || 0);
    var timer = host.querySelector('.auto-mode-clock,.v4-time,.r49-boost__timer,.r43-boost-time');
    if (timer) timer.textContent = state.selectedProgram && !timer.hasAttribute('data-program-session-clock') ? air2ProgramClock(state) : timerText;
    window.paintAir2PresetScrub?.();
    var pumps = host.querySelectorAll('.c32-pump');
    [Number(state.milkL) || 0, Number(state.milkR) || 0].forEach(function (amount, index) {
      var pump = pumps[index];
      if (!pump) return;
      var label = pump.querySelector('.amount');
      if (label) label.textContent = (amount <= .02 ? '0' : amount.toFixed(1)) + ' oz';
      var liquid = pump.querySelector('.c32-liquid');
      if (liquid) {
        var level = Math.max(0, Math.min(94, Math.round(amount / FULL_OZ * 94)));
        liquid.style.setProperty('--liquid-height', level + 'px');
        liquid.style.height = level + 'px';
        liquid.style.display = level === 0 ? 'none' : '';
      }
      /* Flow changes are deliberately patched in place. Previously the DOM
         stayed in its initial `none` state until the mode card rebuilt, so
         the first visible frame jumped straight from no drops to many. */
      var vessel = pump.querySelector('.c32-vessel');
      var nextFlow = c32FlowKind(index === 0 ? 'l' : 'r');
      if (vessel) {
        if (nextFlow === 'full' && !vessel.classList.contains('c32-flow-full')) {
          vessel.style.setProperty('--full-settle-delay', c32FullSettleDelay(index === 0 ? 'l' : 'r'));
        }
        ['none','low','medium','high','paused','full'].forEach(function (kind) {
          vessel.classList.remove('c32-flow-' + kind);
        });
        vessel.classList.add('c32-flow-' + nextFlow);
        var oldDrops = vessel.querySelector('.c32-drops');
        var oldFlow = oldDrops ? (oldDrops.getAttribute('data-flow-kind') || '') : '';
        if (oldDrops && oldFlow !== nextFlow) oldDrops.remove();
        if (['low','medium','high'].includes(nextFlow) && (!oldDrops || oldFlow !== nextFlow)) {
          var count = nextFlow === 'low' ? 1 : nextFlow === 'medium' ? 3 : 6;
          var drops = document.createElement('span');
          drops.className = 'c32-drops c32-drops-' + nextFlow;
          drops.setAttribute('data-flow-kind', nextFlow);
          for (var dropIndex = 0; dropIndex < count; dropIndex += 1) {
            var drop = document.createElement('img');
            drop.src = './assets/figma-control-r15/milk-drop.svg';
            drop.alt = '';
            drop.style.setProperty('--drop', dropIndex);
            drops.appendChild(drop);
          }
          var clip = vessel.querySelector('.c32-liquid-clip');
          if (clip) clip.appendChild(drops);
        }
      }
    });
    host.querySelectorAll('.r60-flow-readout').forEach(function (readout) {
      var value = readout.querySelector('b');
      var nextValue = sideFlowOz(readout.getAttribute('data-flow-side')).toFixed(3);
      if (value && value.textContent !== nextValue) value.textContent = nextValue;
    });
    return true;
  }
  window.v4View = function () {
    var signature = controlSignature();
    if (state.page === 'control' && !state.modal) {
      // Keep the finish button and its progress animation alive during a hold.
      if (v4Hold && state.running) {
        v4HoldNeedsRender = signature !== r54Signature;
        updateRunningControl();
        return;
      }
      if (signature === r54Signature && updateRunningControl()) return;
    }
    var result = r54View.apply(this, arguments);
    r54Signature = controlSignature();
    return result;
  };
  view = window.v4View;

  function listCard(name, detail, icon, selected, duration, action) {
    var runningTime = state.running && selected && duration ? ' <em>' + duration + '</em>' : '';
    return '<button class="r2-list-card ' + (selected ? 'selected' : '') + '" ' + (action || '') + '>' +
      '<img class="mode-icon" src="' + r2Asset(icon) + '" alt=""><span><b>' + name + runningTime + '</b>' +
      (detail ? '<small>' + detail + '</small>' : '') + '</span>' +
      (selected ? '<img class="wave" src="' + r2Asset('list-wave.svg') + '" alt="">' : '<img class="play" src="' + r2Asset('list-play.svg') + '" alt="Play">') + '</button>';
  }

  window.v4List = function () {
    var expanded = state.listExpanded === 'Milk Boost';
    var programs = ['Cozy Flow|21:30', 'Milk Boost|20:00', 'Power Pumping|45:00'].map(function (item) {
      var parts = item.split('|'), name = parts[0], duration = parts[1];
      if (name === 'Milk Boost' && expanded) return '<section class="r2-program-expanded" data-v4="toggle-program"><div><b>' + name + ' <em>' + duration + '</em></b><button data-v4="choose-program"><img src="' + r2Asset('list-play.svg') + '" alt="Play"></button></div><small>Most suitable for daily use after successful lactation</small><i class="r2-program-timeline"><b></b></i><footer><span>● Stimulate</span><span>● Expression</span></footer></section>';
      return '<button class="r2-program-row" ' + (name === 'Milk Boost' ? 'data-v4="toggle-program"' : '') + '><b>' + name + ' <em>' + duration + '</em></b><img src="' + r2Asset('list-play.svg') + '" alt="Play"></button>';
    }).join('');
    return '<section class="v4 v4-list r2-list">' + v4Status() + '<header class="v4-top">' + v4Back('control') + '</header><h1>List</h1><main class="r2-list-content">' + v4ListModeCards() +
      '<header><span>Programs</span><button><img src="' + r2Asset('list-create.svg') + '" alt=""> Create</button></header>' + programs + '</main></section>';
  };

  window.addEventListener('click', function (event) {
    if (!event.target.closest || !event.target.closest('[data-v4="list"]')) return;
    state.listExpanded = null;
    if (!state.running && state.selectedProgram === 'Milk Boost') state.selectedProgram = null;
  }, true);
  /* The card visibly selected on List is the source of truth when returning.
     This prevents a stale Milk Boost program from overriding a selected
     manual Stimulation/Expression rhythm. Auto Switch remains independent. */
  window.addEventListener('click', function (event) {
    if (!event.target.closest || !event.target.closest('[data-v4="control"]') || state.page !== 'list') return;
    var selectedManual = document.querySelector('#demo .r2-list-card.selected[data-v4="manual"]');
    if (!selectedManual) return;
    state.mode = selectedManual.getAttribute('data-mode') || 'stimulation';
    state.selectedProgram = null;
  }, true);
  window.addEventListener('click', function (event) {
    var add = event.target.closest && event.target.closest('[data-r55-add-milk]');
    if (!add || state.running) return;
    event.preventDefault();
    state.logOriginPage = state.page;
    state.logSessionTime = Number(add.dataset.sessionTime) || undefined;
    state.air2SessionEnded = true;
    state.running = false;
    state.paused = false;
    state.modal = 'log';
    state.milkL = 0;
    state.milkR = 0;
    v4View();
  }, true);

  /* A manually opened amount sheet belongs to its source page. Close and
     Save dismiss it in place instead of reusing the control-page close route. */
  window.addEventListener('click', function (event) {
    var target = event.target.closest && event.target.closest('[data-v4="save"],[data-v4="control"]');
    if (!target || state.modal !== 'log' || !state.logOriginPage) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var saved = target.getAttribute('data-v4') === 'save';
    state.page = state.logOriginPage;
    state.logOriginPage = null;
    const recordedAt = state.logSessionTime;
    state.logSessionTime = undefined;
    state.modal = null;
    state.running = false;
    state.paused = false;
    if (saved) {
      const previousId = state.air2ActiveSessionId;
      state.air2ActiveSessionId = 'manual-' + Date.now();
      air2CaptureSession(state.milkL, state.milkR, recordedAt);
      state.air2SessionHistory.at(-1).duration = Number(target.closest('.v4-log')?.querySelector('[data-session-log-duration]')?.value) || undefined;
      state.air2ActiveSessionId = previousId;
      state.hasLogged = true;
    }
    v4View();
  }, true);
  document.addEventListener('click', function (event) {
    if (!event.target.closest || !event.target.closest('[data-v4="save"],[data-v4="control"]')) return;
    if (state.modal === 'log' || state.air2ManualFinish || state.air2SettlementProgram != null || state.air2SessionEnded) {
      state.air2SessionEnded = true;
      state.running = false;
      state.paused = false;
      state.timer = 0;
      state.controlNotice = null;
    }
    if (!state.air2ManualFinish && state.air2SettlementProgram == null) return;
    state.mode = 'stimulation';
    state.selectedProgram = state.air2SettlementProgram || null;
    state.air2ManualFinish = false;
    state.air2SettlementProgram = null;
  }, true);

  /* Global session invariant: once a session has ended, returning to Control
     can never resurrect a stale running snapshot. Only the Start action may
     open a new run and clear this terminal flag. */
  document.addEventListener('click', function (event) {
    if (!event.target.closest) return;
    if (event.target.closest('[data-v4="start"],[data-v4="confirm"]')) {
      state.air2SessionEnded = false;
      state.air2ActiveSessionId = 'session-' + Date.now();
      return;
    }
    if (event.target.closest('[data-v4="control"]') && state.air2SessionEnded) {
      state.running = false;
      state.paused = false;
      state.timer = 0;
    }
  }, true);

  if (!state.reviewFrozen && state.page === 'list' && state.modal == null) state.listExpanded = null;
  if (state.page === 'list' && typeof window.v4View === 'function') window.v4View();
}());

/* R112: five-second auto-submit for sensor-led automatic settlement. */
(function () {
  var countdownTimer = null;
  var remaining = 0;

  function saveButton() {
    return document.querySelector('#demo .v4-overlay .v4-save[data-v4="save"]');
  }

  function paintCountdown() {
    var button = saveButton();
    if (!button) return;
    if (state.air2AutoSubmitPending && !state.air2AutoSubmitCancelled && remaining > 0) {
      button.textContent = 'Save automatically in ' + remaining + 's';
      button.setAttribute('aria-label', 'Save automatically in ' + remaining + ' seconds');
      button.classList.add('air2-auto-submit');
    } else {
      button.textContent = 'Save';
      button.setAttribute('aria-label', 'Save pumping record');
      button.classList.remove('air2-auto-submit');
    }
  }

  function stopCountdown(cancelled) {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
    remaining = 0;
    if (cancelled) {
      state.air2AutoSubmitPending = false;
      state.air2AutoSubmitCancelled = true;
    }
    paintCountdown();
  }

  function submitAutomatically() {
    var button = saveButton();
    stopCountdown(false);
    state.air2AutoSubmitPending = false;
    state.air2AutoSubmitCancelled = false;
    if (button) button.click();
  }

  function startCountdownIfNeeded() {
    var eligible = state.modal === 'log' && state.air2AutoSubmitPending && !state.air2AutoSubmitCancelled;
    if (!eligible) {
      if (countdownTimer) stopCountdown(false);
      return;
    }
    if (countdownTimer) {
      paintCountdown();
      return;
    }
    remaining = 5;
    paintCountdown();
    countdownTimer = setInterval(function () {
      if (state.modal !== 'log' || !state.air2AutoSubmitPending || state.air2AutoSubmitCancelled) {
        stopCountdown(false);
        return;
      }
      remaining -= 1;
      if (remaining <= 0) submitAutomatically();
      else paintCountdown();
    }, 1000);
  }

  /* A real user gesture cancels this settlement's automation permanently.
     Synthetic button.click() used at zero is not trusted and does not cancel. */
  function cancelOnInteraction(event) {
    if (!event.isTrusted || !countdownTimer || state.modal !== 'log') return;
    stopCountdown(true);
  }
  document.addEventListener('pointerdown', cancelOnInteraction, true);
  document.addEventListener('keydown', cancelOnInteraction, true);

  var countdownView = window.v4View;
  window.v4View = function () {
    var result = countdownView.apply(this, arguments);
    startCountdownIfNeeded();
    return result;
  };
  view = window.v4View;
  startCountdownIfNeeded();
}());
