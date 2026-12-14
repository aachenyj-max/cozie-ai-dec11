/* The V2 report uses the current demo's clock and measured milk totals. */
(function () {
  'use strict';
  const root = document.getElementById('demo');
  const names = {stimulation:'Stimulation', expression:'Expression', mixed:'Mixed'};
  const methods = {auto:'Auto Switch', manual:'Manual', preset:'Program'};
  const sides = ['l','r'];
  const singleSide = r => r.pumpedSides.length === 1 ? r.pumpedSides[0] : null;
  const reportSides = r => singleSide(r) ? r.pumpedSides : sides;
  const colors = {l:'#97002d', r:'#f2a9bb'};
  const sideLabel = k => k === 'l' ? 'Left' : 'Right';
  const amount = n => Number(n).toFixed(2);
  const clock = n => time(Math.floor(Math.max(0, n)));
  const sparkle = '<img class="report-ai-sparkle" src="./assets/report-sparkle-figma.svg" alt="">';
  const info = (label, description) => `<details class="report-heading-info"><summary aria-label="About ${label}"><img src="./assets/report-info-figma.svg" alt=""></summary><div role="note">${description}</div></details>`;
  const rhythmHoldMs = 2000;
  let trace, pending, report, overlay, exporting = false;
  let rhythmHold;
  let stopReportMotion;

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
    const trace = createTrace(zeroMilk,window.Air2PumpModels.get('air-1'));
    trace.startedAt -= firstReading.timer * 1000;
    return {
      sample(s, letdown) {
        if (letdown && !trace.events.length) recordLetdown(trace,letdown.start,letdown.baseline);
        recordSample(trace,s,true,s.timer);
      },
      snapshot:s => snapshot(trace,s)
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
  function letdownDetails(r) {
    if (!r.letdowns.length) return '<p class="report-no-letdowns">No let-downs recorded</p>';
    return r.letdowns.map((event,index)=>`<details class="report-letdown" aria-label="Let-down ${index+1}">
      <summary><span class="report-letdown-number">${index+1}</span><h3>Let-down ${index+1} <span>${eventRange(event)}</span></h3>
        ${eventStatus(event)?'<small>'+eventStatus(event)+'</small>':''}<span class="report-letdown-chevron" aria-hidden="true"></span></summary>
      <table><thead><tr><td></td>${reportSides(r).map(k=>`<th scope="col">${sideLabel(k)}</th>`).join('')}</tr></thead>
        <tbody>${eventRows.map(([label,unit,key])=>`<tr><th scope="row">${label} <small>${unit}</small></th>
          ${reportSides(r).map(k=>`<td>${eventValue(event,k,key)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </details>`).join('');
  }
  function stages(r) {
    const visibleSides=reportSides(r);
    const columns=r.measuresMilkFlow?'':' report-stage-no-milk';
    return `<section class="report-section report-stages">
      <div class="report-stage report-stage-head${columns}"><span>Mode / method</span><span>Level</span><span>Duration</span>${r.measuresMilkFlow?'<span>Milk · oz</span>':''}</div>
      ${r.segments.map(s=>`<div class="report-stage${columns}"><div><b><i class="${s.mode}"></i>${names[s.mode]}</b><small>${methods[s.method]} · ${clock(s.start)}</small></div>
        <div class="report-stage-levels">${visibleSides.map(k=>`<span>${k.toUpperCase()} ${s.levels[k]}</span>`).join('')}</div><b>${clock(s.duration)}</b>${r.measuresMilkFlow?'<b>'+amount(visibleSides.reduce((sum,k)=>sum+s[k],0))+'</b>':''}</div>`).join('')||'<p class="report-muted">No pumping time recorded.</p>'}
      ${r.edited && r.measuresMilkFlow?'<p class="report-muted">The curve and stage milk reflect the original measurements.</p>':''}
    </section>`;
  }
  function reportDate(r) {
    return new Date(r.startedAt).toLocaleString('en-US', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  }
  function reportDuration(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return minutes ? minutes + ' min' + (remainder ? ' ' + remainder + ' sec' : '') : remainder + ' sec';
  }
  const reportArt = name => `<img src="./assets/report-upgrade/${name}.svg" alt="">`;
  const ml = ounces => Math.round(ounces * 29.5735);
  const feedingSamples = [
    ['02:30', 136, 65.58, 90.08], ['06:00', 92, 109.78, 79.40], ['09:15', 19, 150.83, 77.20],
    ['12:30', 96, 191.88, 66.06], ['15:45', 193, 232.93, 43.55], ['18:00', 20, 261.35, 41.19]
  ];
  const feedingTicks = [[600,7.86],[450,8.35],[300,8.09],[150,11.1],[0,19.89]];
  const feedingHours = [20.5,71.02,121.54,174.07,224.09,273.61,324.13];

  function feedingChart() {
    return `<div class="report-feeding" aria-label="Daily feeding">
      ${reportArt('feeding-chart')}
      <div class="report-feeding-axis" aria-hidden="true">
        <span style="left:15.49px;top:6.5px">ml</span>
        ${feedingTicks.map(([label,x],i)=>`<span style="left:${x}px;top:${29.5 + i * 17.5}px">${label}</span>`).join('')}
        ${feedingHours.map((x,i)=>`<span style="top:113.5px;left:${x}px">${String(i * 4).padStart(2, '0')}:00</span>`).join('')}
      </div>
      <div class="report-feeding-selection" aria-hidden="true" hidden>
        <div class="report-feeding-tip"><b></b><span></span></div>
        <i>${reportArt('feeding-pin')}</i><span>${reportArt('feeding-dot')}</span>
      </div>
      ${feedingSamples.map(([label, intake, pointX, pointY], index) => `<button type="button" data-feed="${index}" aria-label="${label}, Milk Intake: ${intake} ml"
        style="left:${pointX / 356.132 * 100}%;top:${pointY / 134 * 100}%"></button>`).join('')}
    </div>`;
  }

  function showFeedingPoint(chart, index) {
    const selection = chart.querySelector('.report-feeding-selection');
    const point = feedingSamples[index];
    selection.hidden = !point;
    if (!point || selection.dataset.index === String(index)) return;
    selection.dataset.index = index;
    selection.classList.toggle('is-callout-left', point[2] > 222);
    selection.style.setProperty('--feed-x', `${point[2] / 356.132 * 100}%`);
    selection.style.setProperty('--feed-y', `${point[3] / 134 * 100}%`);
    selection.querySelector('b').textContent = point[0];
    selection.querySelector('.report-feeding-tip span').textContent = `Milk Intake: ${point[1]} ml`;
  }

  function preferenceBars(r) {
    const seconds = 60 * Math.max(1, Math.ceil(r.elapsed / 1800));
    const count = Math.max(1, Math.ceil(r.elapsed / seconds));
    const bins = Array(count).fill(0);
    for (let i = 1; i < r.samples.length; i++) {
      const current = r.samples[i];
      const previous = r.samples[i - 1];
      const rate = current.l + current.r;
      for (let j = 0; j < count; j++) {
        const overlap = Math.min(current.t, (j + 1) * seconds) - Math.max(previous.t, j * seconds);
        if (overlap > 0) bins[j] += overlap * rate * 29.5735 / 60;
      }
    }
    const peak = Math.max(...bins);
    const max = Math.max(4.5, Math.ceil(peak / 1.5) * 1.5);
    const minutes = Math.ceil(r.elapsed / 60);
    const tickStep = minutes >= 10 ? Math.ceil(minutes / 30) * 5 : Math.max(1, Math.ceil(minutes / 3));
    const ticks = Array.from({length:Math.ceil(minutes / tickStep)}, (_, i) => i * tickStep);
    return `<div class="report-preference-chart" aria-label="Milk per time interval">
      <small>Milk (ml)</small>
      <div class="report-preference-plot">
        <div class="report-bar-axis">${[max,max * 2 / 3,max / 3,0].map(value=>`<span>${Number(value.toFixed(1))}</span>`).join('')}</div>
        <div class="report-bars">${bins.map((value, index) => {
          const end = Math.min(r.elapsed, (index + 1) * seconds);
          return `<button type="button" aria-label="${clock(index * seconds)} to ${clock(end)}: ${value.toFixed(1)} ml" data-bar="${index}"
          style="--bar-height:${value / max * 100}%"><i></i>${reportArt('minute-marker')}<span>${Math.ceil(end / 60)} min · ${value.toFixed(1)} ml</span></button>`;
        }).join('')}</div>
      </div>
      <div class="report-bar-times">${ticks.map(tick=>`<span style="left:${tick / minutes * 100}%">${tick}</span>`).join('')}<span>${minutes} min</span></div>
    </div>`;
  }

  function preferenceTimeline(r) {
    const visibleSides = reportSides(r);
    const changesByTime = new Map();
    for (const change of r.levelChanges.filter(change => visibleSides.includes(change.side))) {
      const labels = changesByTime.get(change.t) || [];
      labels.push(`${change.side.toUpperCase()} ${change.from} → ${change.to}`);
      changesByTime.set(change.t, labels);
    }
    return `<div class="report-preference-timeline">
      <div class="report-mode-rail"><span>Mode</span><div class="report-stages-track">${r.segments.map(s=>`<i class="${s.mode}" style="flex:${s.duration}"></i>`).join('')}</div></div>
      <div class="report-level-rail"><span>Level<br>change</span><div>${Array.from(changesByTime, ([t, labels]) =>
        `<small style="--level-position:${Math.max(0,Math.min(100,t / (r.elapsed || 1) * 100))}%">${labels.join('<br>')}</small>`).join('')}</div></div>
    </div>`;
  }

  function preferences(r) {
    const sessions = Math.min(10, (state.air2SessionHistory || []).filter(item => item.id !== state.air2ActiveSessionId).length + 3);
    const average = r.duration ? (total(r) * 29.5735 * 60 / r.duration).toFixed(2) : '0.00';
    return `<section class="report-section report-preferences" aria-labelledby="report-preferences-title">
      <h2 id="report-preferences-title">Pumping Preference</h2>
      <div class="report-insight"><h3>${reportArt('insight-sparkle')} <span>Insights</span></h3><p>Your last three sessions show strong milk flow by 1.5 minutes. Try shortening stimulation from 3 to 1.5 minutes, then switch to expression mode once milk starts flowing.</p></div>
      <div class="report-learning" style="--learning-progress:${sessions * 10}%">
        <span class="report-learning-art" aria-hidden="true"><span><i></i><b>${reportArt('learning-highlights')}</b></span></span>
        <span>Initialize learning...</span><b>${sessions}/10</b><details class="report-heading-info"><summary aria-label="About learning progress">${reportArt('learning-info')}</summary><div role="note">This progress is based on the sessions recorded in this demo.</div></details>
      </div>
      <div class="report-preference-card">
        <div class="report-metrics">
          <div><small>Total Milk</small><b data-report-total>${ml(total(r))} <span>ml</span></b></div>
          <div><small>Duration</small><b>${clock(r.duration)}</b></div>
          <div><small>Avg. per min</small><b data-report-average>${average} <span>ml</span></b></div>
        </div>
        ${r.measuresMilkFlow ? preferenceBars(r) : ''}
        ${preferenceTimeline(r)}
        <details class="report-preference-detail"><summary>Detail ${reportArt('detail')}</summary>
          ${stages(r)}${r.letdowns.length ? letdownDetails(r) : ''}
        </details>
      </div>
      <section class="report-comfort" aria-label="Session comfort">
        <p>Record how each session feels so Cozie AI can learn what you prefer.</p>
        <div role="group" aria-label="Comfort from 0 to 10">${Array.from({length:11}, (_, score) =>
          `<button type="button" data-comfort="${score}" aria-pressed="${r.comfort === score}">${score}</button>`).join('')}</div>
        <div class="report-comfort-anchors"><span><i>${reportArt('low')}</i>No sensation</span>
          <span><i>${reportArt('optimal')}</i>Optimal</span><span><i>${reportArt('pain-eyes')}${reportArt('pain-mouth')}</i>Painful</span></div>
      </section>
    </section>`;
  }

  function aiService() {
    const rows = [
      ['insights', 'Insights', '✓', '✓'],
      ['records', 'Records', 'Manual log', 'Smart log'],
      ['calendar', 'Lactation Plan', '–', '✓'],
      ['personalized', 'Personalized', '✓', '✓'],
      ['expert', 'Expert guidance', '–', 'IBCLCs']
    ];
    return `<details class="report-section report-service" open>
      <summary>AI Service ${reportArt('chevron')}</summary>
      <table><thead><tr><td></td><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
        <tbody>${rows.map(([icon, name, free, pro])=>`<tr><th scope="row"><span>${reportArt(icon)}${name}</span></th><td>${free}</td><td>${pro}</td></tr>`).join('')}</tbody>
      </table>
    </details>`;
  }

  function render() {
    const previous = overlay.querySelector('.report-scroll')?.scrollTop || 0;
    const r = report;
    overlay.innerHTML = `<section class="air2-report" role="dialog" aria-modal="true" aria-label="Pumping report">
      <header class="report-header">
        <button type="button" data-report="done" aria-label="Close report">${reportArt('close')}</button>
        <span class="report-date">${reportDate(r)}</span>
        <button type="button" data-report="export" aria-label="Export report image">${reportArt('share')}</button>
      </header>
      <div class="report-scroll">
        <section class="report-record" aria-labelledby="report-milk-title"><h2 id="report-milk-title">Pumping Record</h2>
          <div class="report-entry r47-log">
            ${window.air2LogAmounts(state.milkL || 0, state.milkR || 0, false, singleSide(r), true)}
            ${feedingChart()}
          </div>
        </section>
        ${preferences(r)}${aiService()}
      </div><footer class="report-actions"><button type="button" data-report="done" class="report-primary">Done</button></footer>
      <div class="report-message" role="status"></div></section>`;
    overlay.querySelector('.report-scroll').scrollTop = previous;
  }

  function rhythmPhases() {
    return report.segments.map(s=>({name:names[s.mode], kind:{stimulation:'stim',expression:'expr',mixed:'mix'}[s.mode],
      duration:clock(s.duration), seconds:s.duration, suction:String(s.levels.l), speed:String(s.speed), levels:{...s.levels}}));
  }
  function saveRhythm() {
    if (!report?.supportsPrograms || report.saved || !report.segments.length || !Array.isArray(state.rrCreatedRecords)) return;
    const records=state.rrCreatedRecords;
    let index=1;
    while (records.some(r=>r.name==='My rhythm '+index)) index++;
    const phases=rhythmPhases();
    records.unshift({id:'report-rhythm-'+report.startedAt,name:'My rhythm '+index,duration:clock(report.elapsed),
      description:'Recorded from a pumping session',source:'',parts:phases.map(p=>[p.kind,p.seconds]),phases});
    report.saved=true;
    const button=overlay.querySelector('[data-report="rhythm"]');
    button.firstElementChild.textContent='Saved';
    button.disabled=true;
  }

  function cancelRhythmHold() {
    if (!rhythmHold) return;
    clearTimeout(rhythmHold.timer);
    rhythmHold.button.classList.remove('is-holding');
    rhythmHold=null;
  }

  function beginRhythmHold(button, input) {
    if (!button || button.disabled || rhythmHold) return false;
    button.classList.add('is-holding');
    const timer=setTimeout(()=>{
      cancelRhythmHold();
      saveRhythm();
    },rhythmHoldMs);
    rhythmHold={button,input,timer};
    return true;
  }

  function clearReport() {
    cancelRhythmHold();
    stopReportMotion?.();
    stopReportMotion = null;
    report=trace=pending=null;
    overlay?.remove();
    overlay=null;
    for(const child of root.children) child.inert=false;
  }

  function done() {
    const milk=readings(state);
    for (const k of reportSides(report)) report.sides[k].volume=milk[k];
    if (total(report)>0 || report.duration>300) {
      state.rrConclusionPhases=rhythmPhases();
      state.rrConclusionDuration=clock(report.duration);
      state.hasLogged=true;
      state.lastSessionL=milk.l; state.lastSessionR=milk.r;
      state.lastSessionTotal=Math.round((milk.l+milk.r)*100)/100;
      if (!Array.isArray(state.air2SessionHistory)) state.air2SessionHistory=[];
      const id=state.air2ActiveSessionId || ('session-'+Date.now());
      let record=state.air2SessionHistory.find(item=>item.id===id);
      if (!record) { record={id,recordedAt:Date.now()}; state.air2SessionHistory.push(record); }
      Object.assign(record,{comfort:report.comfort ?? null,left:milk.l,right:milk.r,total:state.lastSessionTotal,duration:report.duration,pumpedSides:report.pumpedSides,model:report.model});
      state.air2ActiveSessionId=id;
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
    report.comfort ??= 5;
    if (!report.measuresMilkFlow) {
      state.milkL=report.sides.l.volume;
      state.milkR=report.sides.r.volume;
    }
    state.air2AutoSubmitPending=false;
    overlay=document.createElement('div');overlay.className='air2-report-overlay';
    const holdButton=event=>event.target.closest('[data-report="rhythm"]');
    overlay.addEventListener('pointerdown',event=>{
      if (!event.isPrimary || event.button!==0) return;
      const button=holdButton(event);
      if (beginRhythmHold(button,event.pointerId)) button.setPointerCapture(event.pointerId);
    });
    overlay.addEventListener('pointermove',event=>{
      const chart = event.target.closest('.report-feeding');
      if (chart && event.pointerType === 'mouse') {
        const bounds = chart.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width * 356.132;
        const nearest = feedingSamples.reduce((best, point, index) =>
          Math.abs(point[2] - x) < Math.abs(feedingSamples[best][2] - x) ? index : best, 0);
        showFeedingPoint(chart, nearest);
      }
      if (rhythmHold?.input!==event.pointerId) return;
      const bounds=rhythmHold.button.getBoundingClientRect();
      if (event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) cancelRhythmHold();
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) overlay.addEventListener(type,event=>{
      if (rhythmHold?.input===event.pointerId) cancelRhythmHold();
    });
    overlay.addEventListener('contextmenu',event=>{if(holdButton(event))event.preventDefault();});
    overlay.addEventListener('pointerout', event => {
      const chart = event.target.closest('.report-feeding');
      if (chart && event.pointerType === 'mouse' && !chart.contains(event.relatedTarget)) showFeedingPoint(chart, null);
    });
    overlay.addEventListener('focusin', event => {
      if (event.target.matches('[data-feed]:focus-visible')) showFeedingPoint(event.target.closest('.report-feeding'), Number(event.target.dataset.feed));
    });
    overlay.addEventListener('focusout',event=>{
      if (event.target === rhythmHold?.button) cancelRhythmHold();
      const chart = event.target.closest('.report-feeding');
      if (chart && !chart.contains(event.relatedTarget)) showFeedingPoint(chart, null);
    });
    overlay.addEventListener('keyup',event=>{if(event.key===rhythmHold?.input)cancelRhythmHold();});
    overlay.addEventListener('click',e=>{
      const action=e.target.closest('[data-report]')?.dataset.report;
      if(action==='done') done();
      if(action==='export') exportImage();
      const feed = e.target.closest('[data-feed]');
      if (feed && e.pointerType !== 'mouse') {
        const index = Number(feed.dataset.feed);
        const chart = feed.closest('.report-feeding');
        const selection = chart.querySelector('.report-feeding-selection');
        showFeedingPoint(chart, e.detail && !selection.hidden && selection.dataset.index === String(index) ? null : index);
      }
      const bar = e.target.closest('[data-bar]');
      if (bar && (e.pointerType === 'touch' || e.pointerType === 'pen')) {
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
      }
    });
    overlay.addEventListener('keydown',e=>{
      const button=holdButton(e);
      if(button && (e.key===' ' || e.key==='Enter')){
        e.preventDefault();
        if(!e.repeat)beginRhythmHold(button,e.key);
        return;
      }
      if(e.key!=='Escape')return;
      e.stopPropagation();
      done();
    });
    render();attach();
    const scroll = overlay.querySelector('.report-scroll');
    const stopInsight = observeCozieTextSweep(scroll.querySelector('.report-insight p'), scroll);
    const stopLearning = observeCozieTextSweep(scroll.querySelector('.report-learning'), scroll);
    stopReportMotion = () => { stopInsight(); stopLearning(); };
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
    const shownTotal = overlay.querySelector('[data-report-total]');
    const average = overlay.querySelector('[data-report-average]');
    if (shownTotal) shownTotal.firstChild.textContent = ml(total(report)) + ' ';
    if (average) average.firstChild.textContent = (report.duration ? (total(report) * 29.5735 * 60 / report.duration).toFixed(2) : '0.00') + ' ';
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
    if(state.modal==='log' && !pending && !report) {
      if (!trace) {
        start(state);
        trace.pumpedSides=new Set(['l','r']);
        trace.elapsed=state.logOriginPage ? 1200 : Math.max(0,Number(state.timer)||0);
        if (state.logOriginPage) { trace.current=null; trace.supportsPrograms=false; }
      }
      const session=snapshot(trace,state);
      show(session);
    }
    else if(report && overlay && !overlay.isConnected) attach();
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
  function live(s) {
    const latest = trace?.samples[trace.samples.length - 1];
    return {
      leftFlow: s.running && !s.paused && !s.stoppedSides?.l ? s.demoBowlFlow?.l ?? latest?.l ?? 0 : 0,
      rightFlow: s.running && !s.paused && !s.stoppedSides?.r ? s.demoBowlFlow?.r ?? latest?.r ?? 0 : 0,
      letdowns: s.running ? trace?.events.length || 0 : 0
    };
  }
  window.Air2Report={start,sample,letdown,endLetdown,applyRhythmStage,live,pendingLog,createAir1Trace,openAir1};
}());
