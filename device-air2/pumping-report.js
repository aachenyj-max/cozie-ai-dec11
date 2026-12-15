/* The V2 report uses the current demo's clock and measured milk totals. */
(function () {
  'use strict';
  const root = document.getElementById('demo');
  const names = {stimulation:'Stimulation', expression:'Expression', mixed:'Protection'};
  const methods = {auto:'Auto Switch', manual:'Manual', preset:'Program'};
  const sides = ['l','r'];
  const singleSide = r => r.pumpedSides.length === 1 ? r.pumpedSides[0] : null;
  const reportSides = r => singleSide(r) ? r.pumpedSides : sides;
  const colors = {l:'#97002d', r:'#f2a9bb'};
  const sideLabel = k => k === 'l' ? 'Left' : 'Right';
  const amount = n => Number(n).toFixed(2);
  const clock = n => time(Math.floor(Math.max(0, n)));
  const comfortFeelings = [
    'Very painful', 'Painful', 'Very uncomfortable', 'Uncomfortable', 'Slight discomfort',
    'No sensation', 'Barely noticeable', 'Gentle', 'Comfortable', 'Very comfortable', 'Optimal'
  ];
  const comfortPosition = score => `${(score + .5) / comfortFeelings.length * 100}%`;
  let trace, pending, report, overlay, exporting = false;
  const reportStorageKey = 'cozie-pumping-report-v1';
  const feedingServiceKey = 'cozie-milk-supply-feeding-subscription';
  const reportDemo = new URLSearchParams(location.search).get('cozie') === 'report-demo';
  let feedingServiceSubscribed = false;
  try {
    feedingServiceSubscribed = localStorage.getItem(feedingServiceKey) === 'true';
  } catch {
    // The prototype can still remember the selection while the page is open.
  }
  let reportHistory = [];

  function savedMilkRecords() {
    if (reportDemo) return [];
    try {
      const saved = JSON.parse(localStorage.getItem(reportStorageKey));
      return Array.isArray(saved?.history) ? saved.history : [];
    } catch {
      return [];
    }
  }

  function milkHistoryRecord({id, recordedAt, left, right, total, comfort}) {
    const volume = Number.isFinite(left) && Number.isFinite(right) ? ml(left) + ml(right) : ml(Number(total) || 0);
    return {id, recordedAt, volume, comfort};
  }

  function rememberMilkRecord(record) {
    if (reportDemo) return;
    const history = savedMilkRecords().filter(item => item.id !== record.id);
    history.push(milkHistoryRecord(record));
    try {
      localStorage.setItem(reportStorageKey, JSON.stringify({history}));
    } catch {
      // The current page can still use the in-memory session history.
    }
  }

  function collectReportHistory(currentId) {
    const history = new Map();
    for (const record of savedMilkRecords()) {
      if (record?.id && Number.isFinite(record.recordedAt) && Number.isFinite(record.volume)) history.set(record.id, record);
    }
    for (const record of state.air2SessionHistory || []) {
      if (record.id && Number.isFinite(record.recordedAt)) history.set(record.id, milkHistoryRecord(record));
    }
    history.delete(currentId);
    return [...history.values()].sort((a,b) => a.recordedAt - b.recordedAt);
  }

  function readings(s) {
    return {l:Math.max(0, Number(s.milkL)||0), r:Math.max(0, Number(s.milkR)||0)};
  }
  function stageAt(s, t, milk) {
    return {
      mode:names[s.mode] ? s.mode : 'stimulation',
      method:s.selectedProgram ? 'preset' : s.auto ? 'auto' : 'manual',
      program:s.selectedProgram || '', index:s.selectedProgram ? s.rhythmIndex : null, start:t, duration:0, l:0, r:0,
      baseline:{...milk}, levels:{l:s.levelL,r:s.levelR}, speed:s.speed
    };
  }
  function start(s) {
    pending = null;
    trace = createTrace(s,window.Air2PumpModels.current());
  }
  function createTrace(s, model) {
    const milk = readings(s);
    return {
      startedAt:Date.now(), model:model.name, supportsPrograms:model.programs===true,
      measuresMilkFlow:model.measuresMilkFlow===true, elapsed:0, milk,
      samples:[{t:0,l:0,r:0}], segments:[], levelChanges:[], events:[], activeEvent:null,
      pumpedSides:new Set(),
      current:stageAt(s, 0, milk)
    };
  }
  function sample(s, measured = false, sampleTime = s.timer) {
    if (!s.running || s.modal === 'fit') return;
    if (!trace || s.timer < trace.elapsed) start(s);
    recordSample(trace,s,measured,sampleTime);
  }
  function recordSample(trace, s, measured, sampleTime) {
    if (!s.paused) {
      for (const side of sides) {
        if (trace.model === 'M5 Smart' ? window.M5Control.sideActive(side) : !s.stoppedSides?.[side]) {
          trace.pumpedSides.add(side);
        }
      }
    }
    const t = Math.max(0, Number(sampleTime)||0);
    const milk = readings(s);
    if (measured && t > trace.elapsed) {
      const d = t-trace.elapsed;
      const point = {t,l:Math.max(0,milk.l-trace.milk.l)*60/d,r:Math.max(0,milk.r-trace.milk.r)*60/d};
      trace.samples.push(point);
      trace.elapsed=t;
      trace.milk=milk;
      if (trace.activeEvent) for (const k of sides) {
        if (point[k] > trace.activeEvent[k].peak) trace.activeEvent[k]={peakAt:t,peak:point[k]};
      }
    }
    const current=trace.current;
    current.duration=t-current.start;
    for (const k of sides) current[k]=Math.max(0,milk[k]-current.baseline[k]);
    const next=stageAt(s,t,milk);
    for (const side of sides) {
      if (current.levels[side] !== next.levels[side]) {
        trace.levelChanges.push({side, t, from:current.levels[side], to:next.levels[side]});
      }
    }
    if (next.mode !== current.mode || next.method !== current.method || next.program !== current.program || next.index !== current.index) {
      if (current.duration) trace.segments.push(current);
      trace.current=next;
    } else {
      current.levels=next.levels;
      current.speed=next.speed;
    }
  }
  function letdown(s) {
    sample(s, true);
    if (!trace || trace.activeEvent) return;
    recordLetdown(trace,Math.max(0,Number(s.timer)||0),readings(s));
  }
  function recordLetdown(trace, start, baseline) {
    const event={
      start, baseline,
      l:{peakAt:null,peak:0}, r:{peakAt:null,peak:0}
    };
    trace.activeEvent=event;
    trace.events.push(event);
  }
  function endLetdown(s, reason) {
    const event=trace?.activeEvent;
    if (!event) return;
    sample(s, true);
    event.end=Math.max(event.start,Number(s.timer)||0);
    event.endMilk=readings(s);
    event.reason=reason;
    trace.activeEvent=null;
  }
  function eventSummary(event, elapsed, milk) {
    const end=event.end??elapsed;
    const duration=Math.max(0,end-event.start);
    const endMilk=event.endMilk??milk;
    return {
      start:event.start, end, reason:event.reason??'session',
      sides:Object.fromEntries(sides.map(k=>{
        const volume=Math.max(0,endMilk[k]-event.baseline[k]);
        return [k,{...event[k],volume,average:duration?volume*60/duration:null,
          peak:duration?event[k].peak:null}];
      }))
    };
  }
  function snapshot(trace, s) {
    const milk=trace.measuresMilkFlow ? readings(s) : {l:0,r:0};
    const pumpedSides=[...trace.pumpedSides];
    if (pumpedSides.length===1) milk[pumpedSides[0]==='l'?'r':'l']=0;
    const elapsed=Math.max(trace.elapsed, Number(s.timer)||0);
    const segments=[...trace.segments];
    if (trace.current) {
      const current={...trace.current, duration:elapsed-trace.current.start};
      for (const k of sides) current[k]=Math.max(0, milk[k]-current.baseline[k]);
      if (current.duration) segments.push(current);
    }
    const letdowns=trace.events.map(event=>eventSummary(event,elapsed,milk));
    const metrics=Object.fromEntries(sides.map(k=>[k,{
      volume:milk[k], peak:trace.samples.reduce((max,p)=>Math.max(max,p[k]),0)
    }]));
    return {startedAt:trace.startedAt, model:trace.model, supportsPrograms:trace.supportsPrograms, measuresMilkFlow:trace.measuresMilkFlow, elapsed, duration:elapsed, segments, samples:trace.samples,
      sides:metrics, pumpedSides, letdowns, levelChanges:trace.levelChanges, original:milk};
  }

  function createAir1Trace(firstReading) {
    const zeroMilk = {...firstReading,milkL:0,milkR:0};
    const guidedTrace = createTrace(zeroMilk,window.Air2PumpModels.get('air-1'));
    guidedTrace.startedAt -= firstReading.timer * 1000;
    return {
      sample(s, letdown) {
        if (letdown && !guidedTrace.events.length) recordLetdown(guidedTrace,letdown.start,letdown.baseline);
        recordSample(guidedTrace,s,true,s.timer);
      },
      snapshot:s => snapshot(guidedTrace,s),
      continueSession() {
        pending = null;
        trace = guidedTrace;
      }
    };
  }
  function total(r) { return r.sides.l.volume+r.sides.r.volume; }
  const chartPadding={l:34,r:12,t:18,b:26};
  const eventStatus=event=>event.reason==='session'?'Session ended':event.reason==='phase'?'Phase changed':'';
  const eventRange=event=>clock(event.start)+'–'+clock(event.end);
  function svgChart(r, width=336, plotHeight=172) {
    const pad=chartPadding, end=Math.max(1,r.elapsed);
    const visibleSides=reportSides(r);
    const max=Math.ceil(Math.max(.1,...visibleSides.map(k=>r.sides[k].peak))*10)/10;
    const x=t=>pad.l+t/end*(width-pad.l-pad.r);
    const y=v=>plotHeight-pad.b-v/max*(plotHeight-pad.t-pad.b);
    const plot=[0,.5,1].map(f=>`<line x1="${pad.l}" y1="${y(max*f)}" x2="${width-pad.r}" y2="${y(max*f)}" stroke="#eae2df" stroke-dasharray="3 4"/>
      <text x="${pad.l-7}" y="${y(max*f)+3}" text-anchor="end">${amount(max*f)}</text>`).join('');
    const curves=visibleSides.map(k=>{
      const points=r.samples.map((p,i)=>`${i?'L':'M'}${x(p.t).toFixed(2)},${y(p[k]).toFixed(2)}`).join(' ');
      const peaks=r.letdowns.map(event=>event.sides[k]).filter(e=>e.peak>0).map(e=>`<line x1="${x(e.peakAt)}" y1="${y(e.peak)}" x2="${x(e.peakAt)}" y2="${y(0)}" stroke="${colors[k]}" opacity=".45" stroke-dasharray="3 3"/>
        <circle cx="${x(e.peakAt)}" cy="${y(e.peak)}" r="3" fill="${colors[k]}" stroke="white"/>`).join('');
      return `<path d="${points}" fill="none" stroke="${colors[k]}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${peaks}`;
    }).join('');
    const axis=[0,.25,.5,.75,1].map(f=>`<text x="${x(end*f)}" y="${plotHeight-9}" text-anchor="${f===0?'start':f===1?'end':'middle'}">${clock(r.elapsed*f)}</text>`).join('');
    const height=plotHeight;
    const markup=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="#96838a" font-family="Arial,sans-serif" font-size="9" role="img" aria-label="${visibleSides.map(sideLabel).join(' and ')} milk flow in ounces per minute"><text x="${pad.l}" y="10">oz/min</text>${plot}${curves}${axis}</svg>`;
    return {markup,height,plotHeight};
  }

  const eventRows=[
    ['Average flow','oz/min','average'], ['Peak flow','oz/min','peak'], ['Milk','oz','volume']
  ];
  function eventValue(event, side, key) {
    const value=event.sides[side][key];
    return value===null?'—':amount(value);
  }
  function reportDate(r) {
    return new Date(r.startedAt).toLocaleString('en-US', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  }
  const reportArt = name => `<img src="./assets/report-upgrade/${name}.svg" alt="">`;
  const ml = ounces => Math.round(ounces * 29.5735);
  const reportVolumeMl = report => reportSides(report).reduce((sum, side) => sum + ml(report.sides[side].volume), 0);
  const milkChartDate = new Intl.DateTimeFormat('en-US', {month:'numeric', day:'numeric'});
  const milkChartTime = new Intl.DateTimeFormat('en-GB', {hour:'2-digit', minute:'2-digit'});

  function milkChartRecords(r) {
    if (reportHistory.length) return reportHistory;
    return [[2,30,136],[6,0,92],[9,15,19],[12,30,96],[15,45,193],[18,0,20]].map(([hour, minute, volume]) => {
      const date = new Date(r.startedAt);
      date.setDate(date.getDate() - 1);
      return {recordedAt:date.setHours(hour, minute, 0, 0), volume};
    });
  }

  function milkChartScale(volumes) {
    const peak = volumes.reduce((max, volume) => Math.max(max, volume), 0);
    const pixelsPerMl = 142 / (peak + 120);
    return {pixelsPerMl, plotHeight:Math.max(24, peak * pixelsPerMl + 7)};
  }

  function milkChart(r) {
    const records = [...milkChartRecords(r), {recordedAt:r.startedAt, volume:reportVolumeMl(r)}];
    const {pixelsPerMl, plotHeight} = milkChartScale(records.map(record => record.volume));
    return `<div class="report-milk-chart" role="group" aria-label="Milk volume by pumping session" style="--milk-plot-height:${plotHeight}px">
      ${reportHistory.length ? '' : '<p class="report-milk-sample-note">Sample history</p>'}
      <div class="report-milk-chart-scroll">
        <ol class="report-milk-bars">
          ${records.map(({recordedAt, volume}, index) => {
            const isCurrent = index === records.length - 1;
            const date = milkChartDate.format(recordedAt);
            const time = milkChartTime.format(recordedAt);
            return `<li${isCurrent ? ' class="report-milk-current"' : ''}>
              <div class="report-milk-plot">
                <div class="report-milk-column" style="height:${volume * pixelsPerMl}px">
                  <span class="report-milk-fill" aria-hidden="true"></span>
                  <span class="report-milk-label">${isCurrent ? '<b>This Session</b>' : ''}<span data-milk-chart-volume>${volume}</span> ml</span>
                </div>
              </div>
              <span class="report-milk-date">${date}<br>${time}</span>
            </li>`;
          }).join('')}
        </ol>
      </div>
    </div>`;
  }

  function updateMilkChart() {
    const chart = overlay.querySelector('.report-milk-chart');
    const labels = [...chart.querySelectorAll('[data-milk-chart-volume]')];
    const current = labels.at(-1);
    const volume = reportVolumeMl(report);
    if (Number(current.textContent) === volume) return;
    current.textContent = volume;

    const volumes = labels.map(label => Number(label.textContent));
    const {pixelsPerMl, plotHeight} = milkChartScale(volumes);
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resize = (element, from, height) => {
      if (motion && Math.abs(parseFloat(from) - height) > .1) {
        element.animate([{height:from}, {height:`${height}px`}], {duration:460, easing:'cubic-bezier(.2,.8,.23,1)'});
      }
    };
    const plots = [...chart.querySelectorAll('.report-milk-plot')];
    const columns = [...chart.querySelectorAll('.report-milk-column')];
    const from = new Map([...plots, ...columns].map(element => [element, getComputedStyle(element).height]));
    for (const animation of chart.getAnimations({subtree:true})) animation.cancel();
    chart.style.setProperty('--milk-plot-height', `${plotHeight}px`);
    plots.forEach(plot => resize(plot, from.get(plot), plotHeight));
    columns.forEach((column, index) => {
      const height = volumes[index] * pixelsPerMl;
      column.style.height = `${height}px`;
      resize(column, from.get(column), height);
    });

    if (!motion) return;
    const fill = columns.at(-1).querySelector('.report-milk-fill');
    fill.animate([
      {boxShadow:'0 0 0 0 #7abffa00', filter:'brightness(1)'},
      {boxShadow:'0 0 0 4px #7abffa55, 0 0 16px #72b7fbad', filter:'brightness(1.12)', offset:.25},
      {boxShadow:'0 0 0 0 #7abffa00', filter:'brightness(1)'}
    ], {duration:540, easing:'ease-out'});
  }

  function pumpingSignatureChart() {
    const milkPerMinute = [.3,.6,.5,.7,3.9,7.6,7,5.8,4.3,2.1,1.3,1.1,3.7,6.9,6.1,4.7,2.9,1.7,1.2,.7];
    const letdownStarts = [4,12];
    const levels = [[0,1],[1,2],[2,3],[3,2],[4,4],[7,5],[11,4],[12,5],[15,4],[18,3]];
    const minutes = milkPerMinute.length;
    const position = minute => minute / minutes * 100;
    const height = level => 8 + level * 16;
    const levelDescription = levels.map(([minute,level]) => `${minute} min: level ${level}`).join('; ');

    return `<figure class="report-signature" aria-label="20-minute example of milk flow, mode and suction level">
      <ul class="report-signature-legend" aria-label="Milk flow legend">
        <li class="letdown">Let-down start</li><li class="high">High flow</li><li class="low">Low flow</li>
      </ul>
      <div class="report-signature-tracks">
        <span class="report-signature-label">Milk<br><small>ml/min</small></span>
        <div class="report-bars" role="group" aria-label="Milk produced each minute" style="--minute-count:${minutes}">
          ${milkPerMinute.map((volume, minute) => {
            const startsLetdown = letdownStarts.includes(minute);
            const flow = startsLetdown ? 'letdown' : volume >= 4 ? 'high' : 'low';
            const reading = `${minute}:00–${minute + 1}:00 · ${volume.toFixed(1)} ml`;
            return `<button type="button" class="${flow}" data-bar="${minute}" aria-pressed="false"
              aria-label="${reading}${startsLetdown ? ', let-down starts' : ''}" style="--bar-height:${volume / 8 * 100}%">
              <i aria-hidden="true"></i><span aria-hidden="true">${reading}</span>
            </button>`;
          }).join('')}
        </div>
        <span class="report-signature-label">Mode</span>
        <div class="report-signature-modes" aria-label="Stimulation for 4 minutes, then Expression until the end">
          <span class="stimulation" style="width:${position(letdownStarts[0])}%">Stimulation</span>
          <span class="expression">Expression</span>
        </div>
        <span class="report-signature-label">Level</span>
        <div class="report-signature-wave" role="img" aria-label="Suction level changes. ${levelDescription}">
          ${levels.map(([minute, level], index) => {
            const previous = levels[index - 1]?.[1] ?? level;
            const end = levels[index + 1]?.[0] ?? minutes;
            return `<span aria-hidden="true" title="Level ${level}" style="left:${position(minute)}%;width:${position(end - minute)}%;--step-level:${height(level)}%;--step-join:${height(Math.min(previous, level))}%;--step-rise:${Math.abs(height(level) - height(previous))}%"></span>`;
          }).join('')}
        </div>
        <div class="report-signature-time" aria-label="Elapsed minutes">
          ${[0,5,10,15,20].map(minute => `<span style="left:${position(minute)}%">${minute}${minute === minutes ? ' min' : ''}</span>`).join('')}
        </div>
      </div>
    </figure>`;
  }

  function pumpingInsights(r) {
    const letdownCount = r.letdowns.length;
    const firstLetdown = r.letdowns[0];
    const changes = r.levelChanges.filter(change => reportSides(r).includes(change.side));
    const adjustmentCount = new Set(changes.map(change => change.t)).size;
    const levels = changes.flatMap(change => [change.from, change.to]);
    const adjustment = adjustmentCount
      ? `You adjusted suction <strong>${adjustmentCount} time${adjustmentCount === 1 ? '' : 's'}</strong>, between <strong>levels ${Math.min(...levels)} and ${Math.max(...levels)}</strong>.`
      : 'Your suction level <strong>stayed steady</strong>.';

    return `<div class="report-insight">
      <h3>${reportArt('insight-sparkle')} <span>Insights</span></h3>
      <ol>
        <li>We detected <strong>${letdownCount} let-down${letdownCount === 1 ? '' : 's'}</strong> this session.</li>
        <li>${firstLetdown ? `Your first let-down started at <strong>${clock(firstLetdown.start)}</strong>.` : 'First let-down time <strong>unavailable</strong>.'}</li>
        <li>You collected <strong data-report-insight-total>${reportVolumeMl(r)} ml</strong> in total.</li>
        <li>${adjustment}</li>
      </ol>
    </div>`;
  }

  function preferences(r) {
    const sessions = reportDemo && state.reportDemoLearningSessions != null
      ? state.reportDemoLearningSessions
      : Math.min(10, reportHistory.length + 3);
    const remaining = 10 - sessions;
    const learningMessage = remaining
      ? `${remaining} more session${remaining === 1 ? '' : 's'} to go`
      : 'Unlocked';
    return `<section class="report-section report-preferences" aria-labelledby="report-preferences-title">
      <h2 id="report-preferences-title">Your Pumping Signature</h2>
      ${pumpingSignatureChart()}
      ${pumpingInsights(r)}
      <p class="report-learning-title">${remaining ? 'Unlock your personalized pumping rhythm' : 'Your personalized pumping rhythm'}</p>
      <div class="report-learning" style="--learning-progress:${sessions * 10}%">
        <span class="report-learning-art" aria-hidden="true"></span>
        <span>${learningMessage}</span><b>${sessions}/10</b><details class="report-heading-info"><summary aria-label="About learning progress">${reportArt('learning-info')}</summary><div role="note">This progress is based on the sessions recorded in this demo.</div></details>
      </div>
      <section class="report-comfort" aria-label="Session comfort">
        <p>Record how each session feels so Cozie AI can learn what you prefer.</p>
        <div class="report-comfort-scale" role="group" aria-label="Comfort from 0, Painful, to 10, Optimal">
          <span class="report-comfort-feeling" role="status" ${r.comfort == null ? 'hidden ' : ''}style="--feeling-position:${comfortPosition(r.comfort ?? 5)}">${comfortFeelings[r.comfort] ?? ''}</span>
          ${comfortFeelings.map((feeling, score) =>
            `<button type="button" data-comfort="${score}" style="--comfort-hue:${score * 13}"
              aria-label="${score}, ${feeling}" aria-pressed="${r.comfort === score}">${score}</button>`).join('')}
        </div>
        <div class="report-comfort-anchors"><span><i>${reportArt('pain-eyes')}${reportArt('pain-mouth')}</i>Painful</span>
          <span><i>${reportArt('low')}</i>No sensation</span>
          <span><i>${reportArt('optimal')}</i>Optimal</span></div>
      </section>
    </section>`;
  }

  function feedingServiceCard() {
    return `<section class="report-section report-service" aria-labelledby="report-service-title">
      <h2 id="report-service-title">Recommended Services</h2>
      <article class="report-service-card" aria-labelledby="report-feeding-service">
        <header>
          <h3 id="report-feeding-service">Milk Supply &amp; Feeding Service</h3>
          <p class="report-service-intro">Plan tomorrow&rsquo;s feeds with the milk you have.</p>
        </header>
        <div class="report-service-price">
          <strong>$0</strong><span class="report-service-badge">Free</span>
        </div>
        <button type="button" data-report="subscribe-feeding" class="report-service-button"
          aria-label="Free subscription to Milk Supply &amp; Feeding Service" aria-pressed="${feedingServiceSubscribed}">${feedingServiceSubscribed ? 'Subscribed' : 'Subscribe for free'}</button>
        <div class="report-service-benefits">
          <h4>How Cozie can help</h4>
          <ul role="list">
            <li><span aria-hidden="true">&#10003;</span>How much milk should I prepare for tomorrow?</li>
            <li><span aria-hidden="true">&#10003;</span>I pumped less today. Is my baby getting enough?</li>
            <li><span aria-hidden="true">&#10003;</span>Which stored milk should I use first?</li>
          </ul>
          <p>Cozie brings together your baby&rsquo;s feeding and growth records, your pumping output, and your stored milk. You can spot changes, plan how much milk to prepare, and see which stored milk to use first.</p>
        </div>
      </article>
    </section>`;
  }

  function render() {
    const previous = overlay.querySelector('.report-scroll')?.scrollTop || 0;
    const r = report;
    overlay.innerHTML = `<section class="air2-report" role="dialog" aria-modal="true" aria-label="Pumping report">
      <header class="report-header">
        <button type="button" data-report="done" aria-label="Close report">${reportArt('close')}</button>
        <span class="report-date">${r.preview ? 'Sample session &middot; ' : ''}${reportDate(r)}</span>
        <button type="button" data-report="export" aria-label="Export report image">${reportArt('share')}</button>
      </header>
      <div class="report-scroll">
        <section class="report-record" aria-labelledby="report-milk-title"><h2 id="report-milk-title">Pumping Record</h2>
          <div class="report-entry r47-log">
            ${window.air2LogAmounts(state.milkL || 0, state.milkR || 0, false, singleSide(r), true)}
            ${milkChart(r)}
          </div>
        </section>
        ${preferences(r)}${feedingServiceCard()}
      </div><footer class="report-actions"><button type="button" data-report="done" class="report-primary">Done</button></footer>
      <div class="report-message" role="status"></div></section>`;
    overlay.querySelector('.report-scroll').scrollTop = previous;
  }

  function rhythmPhases() {
    return report.segments.map(s=>({name:names[s.mode], kind:{stimulation:'stim',expression:'expr',mixed:'mix'}[s.mode],
      duration:clock(s.duration), seconds:s.duration, suction:String(s.levels.l), speed:String(s.speed), levels:{...s.levels}}));
  }
  function clearReport() {
    report=trace=pending=null;
    overlay?.remove();
    overlay=null;
    for(const child of root.children) child.inert=false;
  }

  function done() {
    const milk=readings(state);
    if (report) {
      for (const k of reportSides(report)) report.sides[k].volume=milk[k];
    }
    if (report && !report.preview && (total(report)>0 || report.duration>300)) {
      state.rrConclusionPhases=rhythmPhases();
      state.rrConclusionDuration=clock(report.duration);
      state.hasLogged=true;
      state.lastSessionL=milk.l; state.lastSessionR=milk.r;
      state.lastSessionTotal=Math.round((milk.l+milk.r)*100)/100;
      if (!Array.isArray(state.air2SessionHistory)) state.air2SessionHistory=[];
      const id=state.air2ActiveSessionId || ('session-'+Date.now());
      let record=state.air2SessionHistory.find(item=>item.id===id);
      if (!record) { record={id,recordedAt:report.startedAt}; state.air2SessionHistory.push(record); }
      Object.assign(record,{comfort:report.comfort ?? null,left:milk.l,right:milk.r,total:state.lastSessionTotal,duration:report.duration,pumpedSides:report.pumpedSides,model:report.model});
      state.air2ActiveSessionId=id;
      rememberMilkRecord(record);
    }
    const destination=state.logOriginPage || 'home';
    state.logOriginPage=null; state.modal=null; state.page=destination;
    state.running=false; state.paused=false;
    clearReport();
    v4View();
  }

  async function exportImage() {
    if (exporting) return;
    exporting=true;
    const r=report;
    try {
      const chart=r.measuresMilkFlow ? svgChart(r,728,256) : null;
      const chartTop=360;
      const detailsTop=chart ? chartTop+chart.height+30 : 0;
      const stagesTop=chart ? detailsTop+Math.max(54,r.letdowns.length*158)+36 : 333;
      const canvas=document.createElement('canvas');
      canvas.width=840;
      canvas.height=stagesTop+85+50*r.segments.length;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#f9f7f5';ctx.fillRect(0,0,canvas.width,canvas.height);
      function text(value,x,y,size=24,color='#240f1b') {
        ctx.fillStyle=color;ctx.font=size+'px Arial';ctx.fillText(value,x,y);
      }
      text((r.model || 'Air 2')+' · Pumping report',56,65,36);
      text(new Date(r.startedAt).toLocaleString(),56,106,20,'#68525d');
      text(ml(total(r))+' ml',56,180,56,'#97002d');
      text('Session duration '+clock(r.duration),56,225);
      const visibleSides=reportSides(r);
      for (const [i,k] of visibleSides.entries()) {
        const x=56+i*370;
        text(sideLabel(k)+' · '+ml(r.sides[k].volume)+' ml',x,280,26,colors[k]);
      }
      if (chart) {
      text('Pumping pattern',56,333,28);
      const url=URL.createObjectURL(new Blob([chart.markup],{type:'image/svg+xml;charset=utf-8'}));
      try {
        const img=new Image();
        await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
        ctx.drawImage(img,56,chartTop,728,chart.height);
      } finally { URL.revokeObjectURL(url); }
      if (!r.letdowns.length) text('No let-downs recorded',56,detailsTop+18,21,'#68525d');
      r.letdowns.forEach((event,i)=>{
        const y=detailsTop+i*158;
        const status=eventStatus(event);
        text('Let-down '+(i+1)+' · '+eventRange(event)+(status?' · '+status:''),56,y+22,24);
        visibleSides.forEach((k,j)=>text(sideLabel(k),440+j*183,y+48,19,k==='l'?colors.l:'#845066'));
        eventRows.forEach(([label,unit,key],j)=>{
          const row=y+74+j*24;
          text(label+' · '+unit,56,row,19,'#68525d');
          visibleSides.forEach((k,column)=>text(eventValue(event,k,key),440+column*183,row,20));
        });
      });
      }
      text('Session stages',56,stagesTop,28);
      r.segments.forEach((s,i)=>{
        const levels=visibleSides.map(k=>k.toUpperCase()+' '+s.levels[k]).join(' / ');
        const milk=visibleSides.reduce((sum,k)=>sum+s[k],0);
        text(names[s.mode]+' · '+methods[s.method]+' · '+levels+' · '+clock(s.duration)+(r.measuresMilkFlow?' · '+amount(milk)+' oz':''),56,stagesTop+45+i*50,20);
      });
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('PNG unavailable');
      const download=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=download;a.download='Air2-session-'+new Date(r.startedAt).toISOString().slice(0,10)+'.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(download),1000);
    } catch (_) {
      const status=overlay?.querySelector('.report-message');
      if(status)status.textContent='Image export is unavailable.';
    } finally { exporting=false; }
  }
  function attach() {
    for(const child of root.children) child.inert=true;
    root.append(overlay);
  }
  function show(session) {
    report=session;
    if (report) {
      if (!reportDemo) window.rememberCozieSignature?.(report);
      state.air2ActiveSessionId ??= 'session-'+report.startedAt;
      reportHistory = collectReportHistory(state.air2ActiveSessionId);
    }
    if (report && !report.measuresMilkFlow) {
      state.milkL=report.sides.l.volume;
      state.milkR=report.sides.r.volume;
    }
    state.air2AutoSubmitPending=false;
    overlay=document.createElement('div');overlay.className='air2-report-overlay';
    overlay.addEventListener('click',e=>{
      const reportButton = e.target.closest('[data-report]');
      const action = reportButton?.dataset.report;
      if(action==='done') done();
      if(action==='export') exportImage();
      if (action === 'subscribe-feeding') {
        feedingServiceSubscribed = !feedingServiceSubscribed;
        reportButton.setAttribute('aria-pressed', String(feedingServiceSubscribed));
        reportButton.textContent = feedingServiceSubscribed ? 'Subscribed' : 'Subscribe for free';
        try {
          localStorage.setItem(feedingServiceKey, String(feedingServiceSubscribed));
        } catch {
          // Keep the selection available until the page is closed.
        }
      }
      const bar = e.target.closest('[data-bar]');
      if (bar) {
        const selected = bar.classList.contains('is-selected');
        const previous = bar.closest('.report-bars').querySelector('.is-selected');
        previous?.classList.remove('is-selected');
        previous?.setAttribute('aria-pressed','false');
        bar.classList.toggle('is-selected', !selected);
        bar.setAttribute('aria-pressed',String(!selected));
      }
      const comfort = e.target.closest('[data-comfort]');
      if (comfort) {
        report.comfort = Number(comfort.dataset.comfort);
        comfort.parentElement.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        comfort.setAttribute('aria-pressed','true');
        const feeling = comfort.parentElement.querySelector('.report-comfort-feeling');
        feeling.hidden = false;
        feeling.style.setProperty('--feeling-position', comfortPosition(report.comfort));
        feeling.textContent = comfortFeelings[report.comfort];
      }
    });
    overlay.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      e.stopPropagation();
      done();
    });
    render();attach();
    if (report) {
      const chartScroll = overlay.querySelector('.report-milk-chart-scroll');
      chartScroll.scrollLeft = chartScroll.scrollWidth;
    }
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      overlay.querySelector('.air2-report').animate(
        [{transform:'translateY(100%)'},{transform:'translateY(0)'}],
        {duration:300,easing:'ease-out'}
      );
    }
    overlay.querySelector('.report-header [data-report="done"]').focus({preventScroll:true});
  }

  function openAir1(session) {
    if (report) clearReport();
    window.CozieAir1Pairing?.completePumping();
    state.running = false;
    window.Air2PumpModels.select('air-1');
    const last = session.segments.at(-1);
    Object.assign(state,{
      page:'control',modal:'log',logOriginPage:null,paused:false,
      timer:session.elapsed,milkL:session.original.l,milkR:session.original.r,
      mode:last?.mode ?? 'stimulation',levelL:last?.levels.l ?? 1,levelR:last?.levels.r ?? 1,speed:last?.speed ?? 2,
      controlNotice:null,selectedProgram:null,endingPending:false,air2SessionEnded:true,
      air2ActiveSessionId:`air1-${session.startedAt}`
    });
    v4View();
    show(session);
  }
  document.addEventListener('air2-amount-change', () => {
    if (!report || !overlay) return;
    const milk=readings(state);
    for (const k of reportSides(report)) report.sides[k].volume=milk[k];
    updateMilkChart();
    overlay.querySelector('[data-report-insight-total]').textContent = reportVolumeMl(report) + ' ml';
  });
  function pendingLog() {
    if (pending) return {date:reportDate(pending),duration:pending.duration,
      singleSide:singleSide(pending)};
  }
  window.addEventListener('change',e=>{
    if (pending && e.target.matches('#demo [data-session-log-duration]')) {
      pending.duration=Number(e.target.value);
    }
  },true);
  window.addEventListener('click',e=>{
    const button=e.target.closest('#demo > .v4-overlay > .r47-log [data-v4]');
    if (!button || !pending || state.modal!=='log') return;
    if (button.dataset.v4==='control') {
      state.milkL=pending.original.l;
      state.milkR=pending.original.r;
      state.air2AutoSubmitPending=false;
      pending=trace=null;
      return;
    }
    if (button.dataset.v4!=='save') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const milk=readings(state);
    for (const k of reportSides(pending)) pending.sides[k].volume=milk[k];
    pending.edited=pending.duration!==pending.elapsed || reportSides(pending).some(k=>milk[k]!==pending.original[k]);
    const session=pending;
    pending=null;
    show(session);
  },true);
  new MutationObserver(()=>{
    if(state.running) sample(state);
    if(state.modal==='log' && !pending && !overlay) {
      if (!trace) {
        start(state);
        trace.pumpedSides=new Set(['l','r']);
        trace.elapsed=state.logOriginPage ? 1200 : Math.max(0,Number(state.timer)||0);
        if (state.logOriginPage) { trace.current=null; trace.supportsPrograms=false; }
      }
      const session=snapshot(trace,state);
      const completedPumping = state.air2SessionEnded && !state.logOriginPage;
      if (completedPumping && session.model === 'Air 1') window.CozieAir1Pairing?.completePumping();
      if (state.air1AfterPumpGuide && completedPumping) {
        state.air1AfterPumpGuide = false;
        if (session.model === 'Air 1' && window.CozieAir1AfterPump?.open(session)) {
          state.modal = null;
          v4View();
          return;
        }
      }
      show(session);
    }
    else if(overlay && !overlay.isConnected) attach();
  }).observe(root,{childList:true,subtree:true});
  function applyRhythmStage(s) {
    const phase=s.reportRhythmStages?.[s.rhythmIndex];
    if(!phase || !s.selectedProgram)return;
    for (const side of sides) {
      const level = Number(phase.levels?.[side] ?? phase.suction);
      if (Number.isFinite(level)) s[side === 'l' ? 'levelL' : 'levelR'] = level;
    }
    const speed = Number(phase.speed);
    if (Number.isFinite(speed)) s.speed = speed;
  }
  function setDemoLearningSessions(sessions) {
    if (!reportDemo) return;
    state.reportDemoLearningSessions = sessions;
    if (overlay) render();
  }
  function live(s) {
    const latest = trace?.samples[trace.samples.length - 1];
    return {
      leftFlow: s.running && !s.paused && !s.stoppedSides?.l ? s.demoBowlFlow?.l ?? latest?.l ?? 0 : 0,
      rightFlow: s.running && !s.paused && !s.stoppedSides?.r ? s.demoBowlFlow?.r ?? latest?.r ?? 0 : 0,
      letdowns: s.running ? trace?.events.length || 0 : 0
    };
  }
  window.Air2Report={start,sample,letdown,endLetdown,applyRhythmStage,live,pendingLog,createAir1Trace,openAir1,rememberMilkRecord,setDemoLearningSessions};
}());
