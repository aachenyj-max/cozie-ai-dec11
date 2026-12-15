/* Rhythm recording review flow layered onto the existing Air 2 demo. */
(function () {
  'use strict';

  var host = document.getElementById('demo');
  var originalLogged = window.v4Logged;
  var reportParams = new URLSearchParams(location.search);
  var personalRhythmDemo = reportParams.get('cozie') === 'report-demo' && reportParams.get('demo') === 'personal-rhythm';

  state.rrListTab = state.rrListTab || 'created';
  state.rrPanel = state.rrPanel || null;
  state.rrHabitInviteOpen = false;
  state.rrCreatedRecords = state.rrCreatedRecords || [
    {
      id:'my-own-program', name:'My own program', duration:'20:00', description:'Edited by myself', source:'',
      parts:[['stim',2],['expr',8],['stim',2],['expr',8]],
      phases:[
        {name:'Stimulation', duration:'02:00', suction:'3', speed:'2', kind:'stim'},
        {name:'Expression', duration:'08:00', suction:'5', speed:'3', kind:'expr'},
        {name:'Stimulation', duration:'02:00', suction:'3', speed:'2', kind:'stim'},
        {name:'Expression', duration:'08:00', suction:'5', speed:'3', kind:'expr'}
      ]
    }
  ];
  var insightPhases = [
    { name:'Stimulation', duration:'05:00', seconds:300, suction:'3', speed:'2', kind:'stim' },
    { name:'Expression', duration:'20:00', seconds:1200, suction:'5', speed:'3', kind:'expr' }
  ];
  var insights = [
    { id:'milk-flow', name:'Cozie | Milk Flow', duration:'25:00', sessions:8,
      description:'Recommended arrangement + 8 similar sessions · Dec 8', phases:insightPhases },
    { id:'manual-01', name:'Cozie | Manual 01', duration:'25:00', sessions:9,
      description:'Based on 9 similar manual sessions · Nov 1', phases:insightPhases }
  ];
  var savedInsights = new Map();
  var reviewedInsights = new Set();
  if (personalRhythmDemo) {
    window.addEventListener('report-rhythm-reset', function () {
      var savedId = savedInsights.get('milk-flow');
      state.rrCreatedRecords = state.rrCreatedRecords.filter(function (record) { return record.id !== savedId; });
      savedInsights.delete('milk-flow');
      state.rrSaveOpen = false;
      state.rrPendingProgram = null;
    });
  }
  var returnFromList = 'control';
  var featuredParts = [['stim',2],['expr',8],['stim',2],['expr',8]];
  state.rrSessionLogs = state.rrSessionLogs || [
    {
      id: 'log-sep-9', date: 'Sep 9', time: '10:32 PM', duration: '18:20', device: 'Mobile Flow', note: 'Manual', source: '',
      summary: 'Stimulation · Expression · 3 more',
      parts: [['stim', 160], ['expr', 260], ['stim', 110], ['mix', 190], ['expr', 380]],
      phases: [
        { name: 'Stimulation', duration: '02:40', seconds: 160, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '04:20', seconds: 260, suction: '5', speed: '3', kind: 'expr' },
        { name: 'Stimulation', duration: '01:50', seconds: 110, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Mixed', duration: '03:10', seconds: 190, suction: '4', speed: '2', kind: 'mix' },
        { name: 'Expression', duration: '06:20', seconds: 380, suction: '5', speed: '3', kind: 'expr' }
      ]
    },
    {
      id: 'log-sep-8', date: 'Sep 8', time: '9:15 PM', duration: '20:05', device: 'Mobile Flow', note: 'Program', source: 'Milk Boost',
      summary: 'Milk Boost', parts: [['stim', 180], ['expr', 480], ['stim', 120], ['expr', 425]],
      phases: [
        { name: 'Stimulation', duration: '03:00', seconds: 180, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '08:00', seconds: 480, suction: '5', speed: '3', kind: 'expr' },
        { name: 'Stimulation', duration: '02:00', seconds: 120, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '07:05', seconds: 425, suction: '5', speed: '3', kind: 'expr' }
      ]
    },
    {
      id: 'log-sep-6', date: 'Sep 6', time: '8:47 PM', duration: '16:40', device: 'Mobile Flow', note: 'Manual', source: '',
      summary: 'Stimulation · Expression', parts: [['stim', 220], ['expr', 780]],
      phases: [
        { name: 'Stimulation', duration: '03:40', seconds: 220, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '13:00', seconds: 780, suction: '5', speed: '3', kind: 'expr' }
      ]
    },
    {
      id: 'log-sep-4', date: 'Sep 4', time: '7:28 AM', duration: '19:10', device: 'Mobile Flow', note: 'Program', source: 'Cozy Flow',
      summary: 'Cozy Flow', parts: [['stim', 210], ['expr', 620], ['mix', 320]],
      phases: [
        { name: 'Stimulation', duration: '03:30', seconds: 210, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '10:20', seconds: 620, suction: '5', speed: '3', kind: 'expr' },
        { name: 'Mixed', duration: '05:20', seconds: 320, suction: '4', speed: '2', kind: 'mix' }
      ]
    }
  ];
  var manualFinishTimer = null;
  var manualFinishPointer = null;

  var manualPhasePresets = [
    { duration: '02:40', seconds: 160, suction: '3', speed: '2' },
    { duration: '04:20', seconds: 260, suction: '5', speed: '3' },
    { duration: '01:50', seconds: 110, suction: '3', speed: '2' },
    { duration: '03:10', seconds: 190, suction: '4', speed: '2' },
    { duration: '06:20', seconds: 380, suction: '5', speed: '3' }
  ];

  function icon(name, alt) {
    return '<img src="' + r2Asset(name) + '" alt="' + (alt || '') + '">';
  }

  function escapeHTML(value) {
    return String(value || '').replace(/[&<>"']/g, function (character) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character];
    });
  }

  function pageHeader(title, action) {
    return '<header class="v4-top rr-page-header"><button class="v4-circle" type="button" data-rr="' + action + '" aria-label="Back">' + icon('control-back.svg') + '</button><h1>' + title + '</h1><span></span></header>';
  }

  function listArt(name) {
    return '<img src="./assets/program-list-' + name + '.svg" alt="">';
  }

  function timeline(parts) {
    return '<span class="rr-timeline" aria-hidden="true">' + parts.map(function (part) {
      return '<i class="' + part[0] + '" style="flex:' + part[1] + '"></i>';
    }).join('') + '</span>';
  }

  const presets = [
    {name:'Cozy Flow', description:'A simple rhythm for one let-down.', parts:[['stim',2],['expr',18]]},
    {name:'Milk Boost', description:'Encourages a second let-down to help shorten your session.', parts:featuredParts},
    {name:'Power Pumping', description:'Repeats stimulation to encourage more let-downs and support milk supply.', parts:[['stim',2],['expr',13],['stim',2],['expr',13],['stim',2],['expr',13]]}
  ];

  function programCard(record) {
    const custom = !!record.id;
    const name = escapeHTML(record.name);
    const duration = custom ? record.duration : air2PresetDurations[record.name];
    const id = custom ? ' data-created-id="' + escapeHTML(record.id) + '"' : '';
    const start = ' data-rr="start-program" data-program="' + name + '" data-duration="' + escapeHTML(duration) + '"' + id;
    const current = state.running && state.selectedProgram === record.name &&
      (custom ? state.rrActiveCreatedId === record.id : !state.rrActiveCreatedId);
    return '<article class="rr-program-card ' + (custom ? 'rr-created-card' : 'rr-official-program') + '"' + id +
      (current ? ' aria-current="true"' : '') + '><div class="rr-preset-heading">' +
      '<button class="rr-preset-title" type="button"' + start + '>' + name + ' <em>' + escapeHTML(duration) + '</em></button>' +
      (current ? '<span class="rr-in-use">In use</span>' : '') + '</div>' +
      '<p>' + escapeHTML(record.description) + '</p>' + (custom ? sourceLine(record.source) : '') + timeline(record.parts) + '</article>';
  }

  function sourceLine(source) {
    if (!source) return '';
    var safeSource = escapeHTML(source);
    return '<button type="button" class="rr-source" data-rr="open-source" data-program="' + safeSource + '" aria-label="View source rhythm ' + safeSource + '"><span>Adapted from</span><strong>' + safeSource + '</strong><b aria-hidden="true">›</b></button>';
  }

  function conclusionSourceProgram() {
    if (state.riConclusionSource !== 'rhythm-record') return '';
    return state.rrConclusionProgram || '';
  }

  function silk(name) {
    return '<span class="rr-silk" aria-hidden="true"><i></i><span>' + listArt(name + '-silk') + '</span></span>';
  }

  // A compact local history. Each slot describes a minute of the recorded session.
  const smartKey = 'cozie-smart-signatures-v1';
  const smartId = 'cozie-smart-program';
  const modeNames = {stimulation:'Stimulation',expression:'Expression',mixed:'Protection'};
  const modeKinds = {stimulation:'stim',expression:'expr',mixed:'mix'};
  let recent = [];
  try {
    recent = (JSON.parse(localStorage.getItem(smartKey)) || []).filter(row =>
      Number.isFinite(row.at) && Array.isArray(row.slots) && row.slots.length >= 2 && row.slots.length <= 120 &&
      row.slots.every(x=>x && Object.hasOwn(modeNames,x.mode) && [x.l,x.r,x.flow].every(Number.isFinite))).slice(0,8);
  } catch { recent = []; }

  function rememberSignature(r) {
    if (!r?.measuresMilkFlow || r.preview || !r.segments?.length || !r.samples?.length ||
        !Number.isFinite(r.startedAt) || !(r.elapsed >= 120 && r.elapsed <= 7200) ||
        recent.some(row=>row.at===r.startedAt)) return;
    const changes = r.levelChanges || [];
    const levels = {...r.segments[0].levels};
    for (const k of ['l','r']) levels[k] = changes.find(c=>c.side===k)?.from ?? levels[k];
    const slots = [];
    let sample = 1, change = 0, stage = 0;
    for (let t=0; t<r.elapsed; t+=60) {
      const end = Math.min(t+60,r.elapsed), mid = (t+end)/2;
      while (stage+1<r.segments.length && r.segments[stage+1].start<=mid) stage++;
      while (change<changes.length && changes[change].t<=mid) {
        const item = changes[change++];
        levels[item.side] = item.to;
      }
      let volume=0;
      while (sample<r.samples.length) {
        const point=r.samples[sample], start=Math.max(t,r.samples[sample-1].t);
        volume += Math.max(0, Math.min(end,point.t)-start)*(point.l+point.r)*29.5735/60;
        if (point.t>end) break;
        sample++;
      }
      const flow = Math.round(volume*600/(end-t))/10;
      slots.push({mode:r.segments[stage].mode,l:levels.l,r:levels.r,flow,
        start:r.letdowns?.some(e=>e.start>=t && e.start<end)});
    }
    if (!slots.some(x=>x.flow>0)) return;
    recent = [{at:r.startedAt,slots},...recent].sort((a,b)=>b.at-a.at).slice(0,8);
    try { localStorage.setItem(smartKey,JSON.stringify(recent)); } catch {}
  }
  window.rememberCozieSignature = rememberSignature;

  function exampleSessions() {
    return [5,4,5,6,5,4,5,6].map((first,i)=>{
      const second=first+9+i%3;
      const slots=Array.from({length:25},(_,t)=>{
        const peak=t>=second ? second : first;
        const flow=t<first ? .3+t*.14 : [3.8,7.8,7.1,5.8,4.5,3,2,1.4,1][t-peak] ?? .7;
        const level=t<first ? [1,2,2,3,2,3][t] : [4,4,5,5,5,4,4,4,3,3,3,3][t-peak] ?? 3;
        const adjusted=level+(t>=first && i%3===1 && t%4===0 ? 1 : 0);
        return {mode:t<first?'stimulation':'expression',l:adjusted,r:adjusted,
          flow:Math.round(flow*(1-.04*i)*(peak===second ? .88 : 1)*10)/10,start:t===first||t===second};
      });
      return {slots};
    });
  }
  const median = numbers => numbers.sort((a,b)=>a-b)[Math.floor(numbers.length/2)];
  const typical = values => {
    const counts=new Map();
    for(const value of values) counts.set(value,(counts.get(value)||0)+1);
    return [...counts].sort((a,b)=>b[1]-a[1])[0][0];
  };
  function smartProfile() {
    const example=recent.length<2;
    const sessions=example ? exampleSessions() : recent;
    const minutes=median(sessions.map(s=>s.slots.length));
    const phases=[];
    for(let i=0;i<minutes;i++){
      const rows=sessions.map(s=>s.slots[i]).filter(Boolean);
      const mode=typical(rows.map(x=>x.mode));
      const l=median(rows.map(x=>x.l)), r=median(rows.map(x=>x.r));
      const last=phases.at(-1);
      if(last && last.kind===modeKinds[mode] && last.levels.l===l && last.levels.r===r) last.seconds+=60;
      else phases.push({name:mode==='mixed'?'Mixed':modeNames[mode],kind:modeKinds[mode],seconds:60,levels:{l,r}});
    }
    const parts=[];
    for(const phase of phases){
      phase.duration=formatDuration(phase.seconds);
      if(parts.at(-1)?.[0]===phase.kind) parts.at(-1)[1]+=phase.seconds;
      else parts.push([phase.kind,phase.seconds]);
    }
    return {id:smartId,name:'My Smart Program',duration:formatDuration(minutes*60),phases,parts,example,sessions};
  }

  function smartCard() {
    const p=smartProfile();
    const current=state.running && state.selectedProgram===p.name && state.rrActiveCreatedId===smartId;
    return `<article class="rr-program-card rr-smart-card"${current?' aria-current="true"':''}>
      <div class="rr-preset-heading"><button type="button" class="rr-preset-title" data-rr="start-program" data-created-id="${smartId}" data-program="${p.name}" data-duration="${p.duration}">${p.name} <em>${p.duration}</em></button>
      <button type="button" data-rr="smart-review">Review</button></div>
      <div class="rr-smart-caption"><span>✦ &nbsp;${p.sessions.length} ${p.example?'sample ':''}sessions</span>${current?'<span class="rr-in-use">In use</span>':''}</div>
      ${timeline(p.parts)}</article>`;
  }

  function smartSignature(row,index,count) {
    const slots=row.slots,n=slots.length;
    const peak=Math.max(8,...slots.map(x=>x.flow));
    const maxLevel=Math.max(6,...slots.flatMap(x=>[x.l,x.r]));
    const label=row.at ? new Date(row.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : 'Sample session '+(count-index);
    const runs=[];
    const bars=slots.map((x,i)=>{
      if(runs.at(-1)?.mode===x.mode) runs.at(-1).length++;
      else runs.push({mode:x.mode,length:1});
      const tone=x.start?'letdown':x.flow>=4?'high':'low';
      const text=`Min ${i+1} · ${x.flow.toFixed(1)} ml/min · ${modeNames[x.mode]} · L ${x.l} / R ${x.r}`;
      return `<button type="button" class="${tone}" aria-label="${text}" aria-pressed="false" data-smart-reading style="--bar-height:${x.flow/peak*100}%"><i></i></button>`;
    }).join('');
    const modes=runs.map(x=>{
      const name=modeNames[x.mode], width=x.length/n*100;
      return `<span class="${x.mode}" style="flex:0 0 ${width}%" title="${name}">${width>=19?name:width>=9?name.slice(0,4)+'.':''}</span>`;
    }).join('');
    const wave=slots.map((x,i)=>{
      const h=(x.l+x.r)/2*92/maxLevel,prev=slots[i-1] || x,ph=(prev.l+prev.r)/2*92/maxLevel;
      return `<span style="left:${i/n*100}%;width:${100/n}%;--step-level:${h}%;--step-join:${Math.min(h,ph)}%;--step-rise:${Math.abs(h-ph)}%"></span>`;
    }).join('');
    const ticks=Array.from({length:Math.min(5,n)+1},(_,i)=>Math.round(n*i/Math.min(5,n)));
    const grid=ticks.slice(0,-1).map((t,i)=>`#eee7ed ${t/n*100}%,#eee7ed calc(${t/n*100}% + 1px),transparent calc(${t/n*100}% + 1px),transparent ${ticks[i+1]/n*100}%`).join(',');
    return `<figure class="report-signature" style="--smart-grid:linear-gradient(90deg,${grid})"><figcaption>${label}<small>${n} min</small></figcaption>
      <ul class="report-signature-legend"><li class="letdown">Let-down start</li><li class="high">High flow</li><li class="low">Low flow</li></ul>
      <div class="report-signature-tracks"><span class="report-signature-label">Milk<br><small>ml/min</small></span>
      <div class="report-bars" style="--minute-count:${n}">${bars}</div>
      <span class="report-signature-label">Mode</span><div class="report-signature-modes">${modes}</div>
      <span class="report-signature-label">Level</span><div class="report-signature-wave" aria-label="Average left and right suction level">${wave}</div>
      <div class="report-signature-time">${ticks.map(t=>`<span style="left:${t/n*100}%">${t}${t===n?' min':''}</span>`).join('')}</div></div>
      <output aria-live="polite"></output></figure>`;
  }

  function smartReview() {
    const p=smartProfile(), rows=p.sessions.flatMap(s=>s.slots);
    const main=typical(rows.map(x=>x.mode));
    const share=Math.round(rows.filter(x=>x.mode===main).length/rows.length*100);
    const switches=p.sessions.map(s=>s.slots.findIndex(x=>x.mode==='expression')).filter(i=>i>=0);
    const first=median(switches);
    const start=typical(p.sessions.map(s=>s.slots[0].mode));
    const levels=rows.filter(x=>x.mode===main).flatMap(x=>[x.l,x.r]).sort((a,b)=>a-b);
    const low=levels[Math.floor(levels.length*.25)],high=levels[Math.floor(levels.length*.75)];
    const level=low===high?'level '+low:'levels '+low+'–'+high;
    const pattern=share<55?'A varied rhythm':main==='expression'?'Expression-focused':main==='stimulation'?'Stimulation-focused':'Protection-focused';
    const timing=start==='stimulation' && first>0 && switches.length>p.sessions.length/2 ?
      `You typically switch from Stimulation to Expression around <b>minute ${first}</b>.` :
      `You most often start in <b>${modeNames[start]}</b> mode.`;
    return `<section class="v4 rr-page rr-smart-review">${pageHeader(p.name,'back-created')}<main>
      <section class="rr-smart-analysis"><h2>✦ &nbsp;Insights</h2>
      <small>Based on ${p.sessions.length} ${p.example?'sample ':''}sessions</small>
      <h3>${pattern}</h3>
      <p>${timing} You spend <b>${share}%</b> of your pumping time in <b>${modeNames[main]}</b>, usually at <b>${level}</b>.</p>
      <p>Cozie uses your usual mode and suction level for each minute to build this program.</p></section>
      <h2>Your Pumping Signatures</h2>
      <p class="rr-smart-hint">Tap a bar to see flow, mode and levels for that minute.</p>
      ${p.sessions.map((s,i)=>smartSignature(s,i,p.sessions.length)).join('')}
      </main></section>`;
  }

  function createdPrograms() {
    return smartCard() +
      state.rrCreatedRecords.map(programCard).join('') + presets.map(programCard).join('');
  }

  function insightCard(insight) {
    var savedId = savedInsights.get(insight.id);
    return '<article class="rr-insight-card"><div class="rr-insight-heading"><h3>' + escapeHTML(insight.name) +
      (insight.id === 'milk-flow' && !reviewedInsights.has(insight.id) ? '<i class="rr-new-indicator" aria-label="New insight"></i>' : '') +
      ' <em>' + insight.duration + '</em></h3><button type="button" data-rr="' + (savedId ? 'view-saved-insight' : 'review-habit') +
      '" data-insight="' + insight.id + '" aria-label="' + (savedId ? 'View saved ' : 'Review ') + escapeHTML(insight.name) + '">' +
      (savedId ? 'Saved' : 'Review') + '</button></div><p>' + insight.description + '</p>' +
      timeline(insight.phases.map(function (phase) { return [phase.kind, phase.seconds]; })) + '</article>';
  }

  function recordDurationLabel(duration) {
    return Math.max(1, Math.round(durationSeconds(duration) / 60)) + ' min';
  }

  function logRow(record) {
    var device = record.device || 'Mobile Flow';
    var kind = record.source ? 'Program' : 'Manual';
    var title = 'Pumping with ' + device + ' for ' + recordDurationLabel(record.duration) + '.';
    return '<button class="rr-log-row" type="button" data-rr="open-log" data-log-id="' + escapeHTML(record.id) + '"><span class="rr-log-date"><b>' + escapeHTML(record.date) + '</b><small>' + escapeHTML(record.time) + '</small></span><span class="rr-log-main"><b>' + escapeHTML(title) + '</b><small>' + kind + '</small>' + timeline(record.parts) + '</span><i aria-hidden="true">›</i></button>';
  }

  function personalProgramProgress() {
    return `<section class="rr-personal-program">
      <h3><span class="rr-personal-program-icon" aria-hidden="true"></span>Personal Program</h3>
      <div class="rr-personal-program-track" role="progressbar" aria-label="Personal Program" aria-valuenow="60">
        <span class="rr-personal-program-liquid" aria-hidden="true"></span>
        <span class="rr-personal-program-value" aria-hidden="true">60%</span>
      </div>
      <details class="rr-personal-program-details">
        <summary aria-label="About Personal Program"><span aria-hidden="true"></span></summary>
        <p>As you adjust, Cozie saves your go-to settings. Reuse a favorite hands-free next time, so you can focus on what matters.</p>
      </details>
    </section>`;
  }

  function logPrograms() {
    return personalProgramProgress() +
      insights.map(insightCard).join('') +
      '<details class="rr-log-history"><summary>Sessions</summary><div class="rr-log-list" aria-label="Pumping session logs">' +
      state.rrSessionLogs.map(logRow).join('') + '</div></details>';
  }

  function programList() {
    var record = state.rrListTab === 'log';
    var programs = record ? logPrograms() : createdPrograms();
    var nav = '<button class="rr-sheet-nav v4-circle" type="button" data-rr="close-list" aria-label="Close List">' + listArt('close') + '</button>';
    var auto = air2AutoSwitchEnabled();
    var autoCard = window.Air2PumpModels.supportsAutoSwitch() ?
      '<header class="rr-program-head rr-match-head"><span>Milk Flow Matching Method</span></header>' +
      '<section class="rr-auto-card"><button type="button" role="switch" aria-checked="' + auto + '" data-rr="toggle-auto"><b>Auto Match</b><i aria-hidden="true">' +
      listArt('auto-track') + '</i></button><p>Let Air1 detect your let-down and switch modes automatically.</p></section>' : '';
    return '<section class="v4 v4-list r2-list rr-list"><header class="rr-sheet-heading">' + nav + '<h1 id="rr-list-title">List</h1></header>' +
      '<main class="rr-list-content">' + autoCard +
      '<header class="rr-program-head"><span>Program</span>' + (record ? '' : '<button type="button" data-rr="create">' + listArt('create') + ' Create</button>') +
      '</header>' + (record ? '<button class="rr-session-back" type="button" data-rr="back-created">Back to programs</button>' : '') +
      '<section class="rr-program-list rr-program-list-' + state.rrListTab + '">' + programs + '</section></main></section>';

  }

  function confirmProgram() {
    const continuing = state.running || window.CozieAir1FirstPump?.homeSession();
    return '<div class="v4-overlay v4-centered-overlay rr-confirm-overlay"><section class="v4-confirm rr-confirm" role="alertdialog" aria-modal="true" aria-labelledby="rr-confirm-title" aria-describedby="rr-confirm-description"><h2 id="rr-confirm-title">Switch to ' + escapeHTML(state.rrPendingProgram) + '?</h2><p id="rr-confirm-description">' + (continuing ? 'Your session time and milk totals will carry over.' : 'Start this rhythm.') + '</p><button type="button" data-rr="confirm-program">Confirm Switch</button><button type="button" data-rr="cancel-program">Not Now</button></section></div>';
  }

  function phaseRow(name, duration, suction, speed, kind) {
    return '<div class="rr-phase-row"><i class="' + kind + '"></i><span><b>' + name + '</b><small>Suction ' + suction + ' · Speed ' + speed + '</small></span><em>' + duration + '</em></div>';
  }

  function modeName(mode) {
    return mode === 'expression' ? 'Expression' : mode === 'mixed' ? 'Mixed' : 'Stimulation';
  }

  function modeKind(mode) {
    return mode === 'expression' ? 'expr' : mode === 'mixed' ? 'mix' : 'stim';
  }

  function formatDuration(seconds) {
    var value = Math.max(0, Math.round(Number(seconds) || 0));
    return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
  }

  function mockManualPhases(trace) {
    return trace.map(function (mode, phaseIndex) {
      var preset = manualPhasePresets[Math.min(phaseIndex, manualPhasePresets.length - 1)];
      return { name: modeName(mode), duration: preset.duration, seconds: preset.seconds, suction: preset.suction, speed: preset.speed, kind: modeKind(mode) };
    });
  }

  function beginManualRecording(initialMode) {
    state.rrManualRecording = true;
    state.rrManualTrace = [initialMode || state.mode || 'stimulation'];
    state.rrCurrentLogCaptured = false;
    state.rrConclusionPhases = null;
    state.rrConclusionProgram = null;
    state.rrConclusionMeta = null;
    state.riConclusionLevel = null;
    state.riConclusionSource = 'manual-record';
  }

  function recordManualMode(mode) {
    if (!state.running || state.selectedProgram) return;
    if (!state.rrManualRecording || !Array.isArray(state.rrManualTrace)) beginManualRecording(state.mode || 'stimulation');
    if (state.rrManualTrace[state.rrManualTrace.length - 1] !== mode) state.rrManualTrace.push(mode);
  }

  function finalizeManualRecording() {
    if (!state.rrManualRecording || !Array.isArray(state.rrManualTrace)) return;
    var phases = mockManualPhases(state.rrManualTrace);
    state.rrConclusionPhases = phases;
    state.rrConclusionDuration = phases.length >= 5 ? '18:20' : formatDuration(phases.reduce(function (total, phase) { return total + phase.seconds; }, 0));
    state.rrConclusionProgram = null;
    state.riConclusionSource = 'manual-record';
    state.riConclusionLevel = phases.length >= 3 ? 'L1' : 'L0';
    state.rrManualRecording = false;
  }

  function saveSheet() {
    if (!state.rrSaveOpen) return '';
    return '<div class="v4-overlay"><section class="rr-save-sheet"><h2>Save as a Personal Rhythm</h2><label for="rr-rhythm-name">Rhythm name</label><input id="rr-rhythm-name" value="My Refined Rhythm" maxlength="32"><button class="rr-save-primary" type="button" data-rr="confirm-save">Save Rhythm</button><button type="button" data-rr="cancel-save">Cancel</button></section></div>';
  }

  function clonePhases(phases) {
    return (phases || []).map(function (phase) { return Object.assign({}, phase); });
  }

  function loadInsightConclusion(id) {
    var insight = insights.find(function (item) { return item.id === id; });
    if (!insight) return false;
    state.rrActiveInsight = id;
    reviewedInsights.add(id);
    state.rrConclusionPhases = clonePhases(insight.phases);
    state.rrConclusionDuration = insight.duration;
    state.rrConclusionMeta = personalRhythmDemo && id === 'milk-flow'
      ? 'Built from 10 qualifying sessions'
      : 'Built from ' + insight.sessions + ' similar sessions';
    state.rrConclusionProgram = insight.source || null;
    state.riConclusionSource = insight.source ? 'rhythm-record' : 'manual-record';
    return true;
  }

  function loadLogConclusion(record) {
    state.rrConclusionPhases = clonePhases(record.phases);
    state.rrConclusionDuration = record.duration;
    state.rrConclusionMeta = record.date + ' · ' + record.time + ' · ' + record.duration;
    state.rrConclusionProgram = record.source || null;
    state.riConclusionSource = record.source ? 'rhythm-record' : 'manual-record';
  }

  function detailPage(kind) {
    var multi = kind === 'multi';
    var title = multi ? 'Your Rhythm Insight' : "This Session's Rhythm";
    var meta = state.rrConclusionMeta || (multi ? 'Built from 8 similar sessions' : 'Sep 8 · ' + (state.rrConclusionDuration || '18:20'));
    var source = conclusionSourceProgram();
    var phases = state.rrConclusionPhases || [
      { name: 'Stimulation', duration: '03:20', suction: '3', speed: '2', kind: 'stim' },
      { name: 'Expression', duration: '09:10', suction: '5', speed: '3', kind: 'expr' },
      { name: 'Mixed', duration: '05:50', suction: '4', speed: '2', kind: 'mix' }
    ];
    var back = state.rrReturn === 'logged' ? 'back-logged' : (state.rrReturn === 'log' ? 'back-log' : 'back-created');
    return '<section class="v4 rr-page rr-detail">' + v4Status() + pageHeader(title, back) + '<main><div class="rr-detail-meta ' + (source ? '' : 'no-source') + '">' + sourceLine(source) + '<small>' + meta + '</small></div><h2>Stable rhythm</h2><section class="rr-phase-list">' + phases.map(function (phase) {
      return phaseRow(phase.name, phase.duration, phase.suction, phase.speed, phase.kind);
    }).join('') + '</section><p class="rr-clean-note">Brief adjustments, pauses, and interruptions were excluded.</p><div class="rr-detail-actions"><button class="rr-detail-save" type="button" data-rr="open-save">Save to Customize</button><button class="rr-detail-run" type="button" data-rr="start-recorded" aria-label="Run this rhythm">' + icon('list-play.svg', 'Run') + '</button></div></main>' + saveSheet() + '</section>';
  }

  function sourceDetailPage() {
    var program = state.rrSourceProgram || 'Milk Boost';
    var duration = program === 'Power Pumping' ? '45:00' : '20:00';
    return '<section class="v4 rr-page rr-source-detail">' + v4Status() + pageHeader(program, 'back-source') + '<main><div class="rr-source-heading"><i class="rr-source-tag momcozy">Momcozy Original</i><small>Original rhythm · ' + duration + '</small></div><h2>' + escapeHTML(program) + '</h2><p class="rr-page-intro">Designed by Momcozy for a steady, guided pumping session.</p><section class="rr-phase-list">' +
      phaseRow('Stimulation','03:00','3','2','stim') +
      phaseRow('Expression','08:00','5','3','expr') +
      phaseRow('Stimulation','02:00','3','2','stim') +
      phaseRow('Expression', '07:00','5','3','expr') +
      '</section></main></section>';
  }

  function editPhaseRow(phase, index) {
    var supported = window.Air2PumpModels.current().modes;
    var modes = ['Stimulation', 'Expression', 'Mixed'];
    var options = modes.filter(function (name) {
      return !supported || supported.includes(name.toLowerCase());
    }).map(function (name) {
      return '<option value="' + name + '" ' + (phase.name === name ? 'selected' : '') + '>' + name + '</option>';
    }).join('');
    return '<div class="rr-edit-phase" data-phase-index="' + index + '"><i class="' + phase.kind + '"></i><span class="rr-edit-index">' + String(index + 1).padStart(2, '0') + '</span><select aria-label="Phase ' + (index + 1) + ' mode">' + options + '</select><input type="text" inputmode="numeric" value="' + escapeHTML(phase.duration) + '" aria-label="Phase ' + (index + 1) + ' duration"></div>';
  }

  function deleteSheet() {
    if (!state.rrDeleteOpen) return '';
    return '<div class="v4-overlay v4-centered-overlay rr-delete-overlay"><section class="rr-delete-sheet" role="alertdialog" aria-modal="true" aria-labelledby="rr-delete-title"><h2 id="rr-delete-title">Delete this rhythm?</h2><p>This action can\'t be undone.</p><button class="rr-delete-primary" type="button" data-rr="confirm-delete">Delete</button><button type="button" data-rr="cancel-delete">Cancel</button></section></div>';
  }

  function editPage() {
    var record = state.rrEditingId ? state.rrCreatedRecords.find(function (item) { return item.id === state.rrEditingId; }) : null;
    var name = record ? record.name : state.rrDraftName;
    var title = record ? 'Edit' : 'Create';
    return '<section class="v4 rr-page rr-edit-page"><header class="v4-top rr-page-header">' +
      '<button class="v4-circle" type="button" data-rr="back-edit" aria-label="Back">' + icon('control-back.svg') + '</button><h1>' + title + '</h1>' +
      (record ? '<button class="rr-delete-action" type="button" data-rr="open-delete" aria-label="Delete ' + escapeHTML(name) +
        '"><span aria-hidden="true">Delete</span></button>' : '<span></span>') + '</header>' +
      '<main>' + (record ? '' : '<label class="rr-draft-name">Rhythm name<input value="' + escapeHTML(name) + '" maxlength="32"></label>') +
      '<p class="rr-edit-label">Run in Sequence</p><section class="rr-edit-phases">' + state.rrEditDraft.map(editPhaseRow).join('') +
      '</section><button class="rr-add-phase" type="button" data-rr="add-phase"><b aria-hidden="true">+</b> Add Section</button>' +
      '<button class="rr-edit-save" type="button" data-rr="save-edit">Save</button></main>' + '</section>';
  }

  window.v4List = v4List = function () {
    var pages = {
      'smart-review': smartReview,
      'session-detail': function () { return detailPage('session'); },
      'habit-detail': function () { return detailPage('multi'); },
      'source-detail': sourceDetailPage,
      'edit-rhythm': editPage
    };
    var render = pages[state.rrPanel] || programList;
    var modal = state.rrPendingProgram ? confirmProgram() : deleteSheet();
    var entering = !host.querySelector('.rr-list-layer:not(.rr-list-leaving)');
    return '<div class="rr-list-layer' + (entering ? ' rr-list-entering' : '') + '">' +
      '<div class="rr-list-underlay" inert></div><div class="rr-list-scrim" data-rr="close-list" aria-hidden="true"></div>' +
      '<div class="rr-list-sheet" role="dialog" aria-modal="true" aria-label="Pumping mode and programs"' +
      (modal ? ' inert' : '') + '>' + render() + '</div>' + modal + '</div>';
  };

  function phaseKind(name) {
    return name === 'Expression' ? 'expr' : name === 'Mixed' ? 'mix' : 'stim';
  }

  function durationSeconds(value) {
    var match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return 300;
    return Number(match[1]) * 60 + Math.min(59, Number(match[2]));
  }

  function collectEditPhases() {
    return Array.prototype.map.call(host.querySelectorAll('.rr-edit-phase'), function (row) {
      var name = row.querySelector('select').value;
      var duration = row.querySelector('input').value;
      var seconds = durationSeconds(duration);
      return { name: name, duration: formatDuration(seconds), seconds: seconds, suction: name === 'Expression' ? '5' : (name === 'Mixed' ? '4' : '3'), speed: name === 'Expression' ? '3' : '2', kind: phaseKind(name) };
    });
  }

  function currentSessionSummary(phases, source) {
    if (source) return source;
    var names = phases.map(function (phase) { return phase.name; });
    if (names.length <= 2) return names.join(' · ');
    return names.slice(0, 2).join(' · ') + ' · ' + (names.length - 2) + ' more';
  }

  function captureCurrentSessionLog() {
    if (state.rrCurrentLogCaptured) return;
    var source = state.riConclusionSource === 'rhythm-record' ? (state.rrConclusionProgram || state.selectedProgram || '') : '';
    var phases = clonePhases(state.rrConclusionPhases);
    if (!phases.length) {
      phases = [
        { name: 'Stimulation', duration: '03:20', seconds: 200, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '09:10', seconds: 550, suction: '5', speed: '3', kind: 'expr' },
        { name: 'Mixed', duration: '05:50', seconds: 350, suction: '4', speed: '2', kind: 'mix' }
      ];
    }
    state.rrSessionLogs.unshift({
      id: 'log-' + Date.now(),
      date: 'Today',
      time: 'Just now',
      duration: state.rrConclusionDuration || '18:20',
      device: 'Mobile Flow',
      note: source ? 'Program' : 'Manual',
      source: source,
      summary: currentSessionSummary(phases, source),
      parts: phases.map(function (phase) { return [phase.kind, phase.seconds || 1]; }),
      phases: phases
    });
    state.rrCurrentLogCaptured = true;
  }

  window.v4Logged = v4Logged = function () {
    var html = originalLogged.apply(this, arguments);
    if (!state.rrLoggedConclusion || state.riConclusionLevel !== 'L1') return html;
    var conclusion = '<button class="rr-logged-entry" type="button" data-rr="open-log-tab"><span>Session added to Record</span><b>View Record&nbsp; ›</b></button><button class="rr-logged-done" type="button" data-rr="done-logged">Done</button>';
    return html.replace('v4-logged', 'v4-logged rr-logged').replace('<i class="v4-home-indicator"></i>', conclusion + '<i class="v4-home-indicator"></i>');
  };

  function repaint() {
    if (typeof window.v4View === 'function') window.v4View();
  }

  function finishLogged() {
    state.modal = null;
    state.page = 'home';
    state.running = false;
    state.paused = false;
    state.selectedProgram = null;
    state.rrLoggedConclusion = false;
    state.rrReturn = null;
    repaint();
  }

  window.addEventListener('click', function (event) {
    var start = event.target.closest && event.target.closest('#demo [data-v4="start"]');
    if (start && !state.selectedProgram) beginManualRecording(state.mode || 'stimulation');

    var manualMode = event.target.closest && event.target.closest('#demo [data-v4="mode"],#demo [data-v4="manual"]');
    if (manualMode && !state.selectedProgram) recordManualMode(manualMode.dataset.mode || 'stimulation');

    var save = event.target.closest && event.target.closest('#demo [data-v4="save"]');
    if (save) captureCurrentSessionLog();
    if (save && state.riConclusionLevel === 'L1') {
      event.preventDefault();
      event.stopImmediatePropagation();
      state.hasLogged = true;
      state.running = false;
      state.paused = false;
      state.modal = 'logged';
      state.rrLoggedConclusion = true;
      repaint();
      return;
    }

    var openList = event.target.closest && event.target.closest('#demo [data-v4="list"]');
    if (openList) {
      returnFromList = state.page;
      state.rrPanel = null;
      state.rrListTab = 'created';
      state.rrPendingProgram = null;
    }

    const reading = event.target.closest?.('.rr-smart-review [data-smart-reading]');
    if (reading) {
      const chart = reading.closest('figure');
      const pressed = reading.getAttribute('aria-pressed') === 'true';
      chart.querySelectorAll('[data-smart-reading]').forEach(bar=>bar.setAttribute('aria-pressed','false'));
      reading.setAttribute('aria-pressed',String(!pressed));
      chart.querySelector('output').textContent = pressed ? '' : reading.getAttribute('aria-label');
      return;
    }
    var action = event.target.closest && event.target.closest('#demo [data-rr]');
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    var name = action.dataset.rr;
    if (name === 'close-list') {
      if (state.rrPendingProgram || state.rrSaveOpen || state.rrDeleteOpen) return;
      state.rrPanel = null;
      state.page = returnFromList;
      state.modal = null;
    }
    if (name === 'toggle-auto') {
      if (state.running) {
        advanceDemoClock();
        window.Air2Report?.sample(state, true);
      }
      state.auto = !air2AutoSwitchEnabled();
      state.autoSwitchPreference = state.auto;
      if (state.controlNotice?.kind === 'auto' || state.controlNotice?.kind === 'suggestion') state.controlNotice = null;
    }
    if (name === 'create' || name === 'edit-preset') {
      var source = name === 'edit-preset' ? 'Milk Boost' : '';
      state.rrEditingId = null;
      state.rrDraftName = source ? 'My Milk Boost' : 'My Rhythm';
      state.rrDraftSource = source;
      state.rrEditDraft = source ? featuredParts.map(function (part) {
        return {name:part[0] === 'expr' ? 'Expression' : 'Stimulation', duration:formatDuration(part[1] * 60), kind:part[0]};
      }) : [{name:'Stimulation', duration:'05:00', kind:'stim'}];
      state.rrPanel = 'edit-rhythm';
    }
    if (name === 'edit-created') {
      var editRecord = state.rrCreatedRecords.find(function (item) { return item.id === action.dataset.createdId; });
      if (editRecord) {
        state.rrEditingId = editRecord.id;
        state.rrEditDraft = editRecord.phases.map(function (phase) { return Object.assign({}, phase); });
        state.rrDeleteOpen = false;
        state.rrPanel = 'edit-rhythm';
      }
    }
    if (name === 'back-edit') {
      state.rrPanel = null;
      state.rrDeleteOpen = false;
      state.rrEditDraft = null;
    }
    if (name === 'add-phase') {
      state.rrDraftName = host.querySelector('.rr-draft-name input')?.value ?? state.rrDraftName;
      state.rrEditDraft = collectEditPhases();
      state.rrEditDraft.push({ name: 'Stimulation', duration: '05:00', seconds: 300, suction: '3', speed: '2', kind: 'stim' });
    }
    if (name === 'save-edit') {
      var updatedPhases = collectEditPhases();
      var updatedRecord = state.rrCreatedRecords.find(function (item) { return item.id === state.rrEditingId; });
      if (updatedPhases.length) {
        if (!updatedRecord) {
          var input = host.querySelector('.rr-draft-name input');
          updatedRecord = {
            id:'custom-' + Date.now(), name:input.value.trim() || state.rrDraftName || 'My Rhythm',
            description:state.rrDraftSource ? 'Adapted from ' + state.rrDraftSource : 'Created from scratch',
            source:state.rrDraftSource
          };
          state.rrCreatedRecords.unshift(updatedRecord);
        }
        updatedRecord.phases = updatedPhases;
        updatedRecord.duration = formatDuration(updatedPhases.reduce(function (total, phase) { return total + phase.seconds; }, 0));
        updatedRecord.parts = updatedPhases.map(function (phase) { return [phase.kind, phase.seconds]; });
      }
      state.rrPanel = null;
      state.rrEditDraft = null;
      state.rrListTab = 'created';
    }
    if (name === 'open-delete') state.rrDeleteOpen = true;
    if (name === 'cancel-delete') state.rrDeleteOpen = false;
    if (name === 'confirm-delete') {
      state.rrCreatedRecords = state.rrCreatedRecords.filter(function (item) { return item.id !== state.rrEditingId; });
      state.rrEditingId = null;
      state.rrEditDraft = null;
      state.rrDeleteOpen = false;
      state.rrPanel = null;
      state.rrListTab = 'created';
    }
    if (name === 'open-source') {
      state.rrSourceProgram = action.dataset.program;
      state.rrSourceReturn = state.rrPanel || 'created';
      state.rrPanel = 'source-detail';
    }
    if (name === 'smart-review') state.rrPanel = 'smart-review';
    if (name === 'review-habit') {
      if (loadInsightConclusion(action.dataset.insight)) {
        state.rrPanel = 'habit-detail';
        state.rrReturn = state.rrListTab;
      }
    }
    if (name === 'open-log') {
      var logRecord = state.rrSessionLogs.find(function (item) { return item.id === action.dataset.logId; });
      if (logRecord) {
        loadLogConclusion(logRecord);
        state.rrActiveLogId = logRecord.id;
        state.rrPanel = 'session-detail';
        state.rrListTab = 'log';
        state.rrReturn = 'log';
      }
    }
    if (name === 'view-saved-insight') {
      state.rrPanel = null;
      state.rrListTab = 'created';
    }
    if (name === 'open-log-tab') {
      returnFromList = 'home';
      state.modal = null;
      state.page = 'list';
      state.rrPanel = null;
      state.rrListTab = 'log';
      state.rrReturn = null;
    }
    if (name === 'back-created') {
      state.rrPanel = null;
      state.rrListTab = 'created';
      state.rrReturn = null;
    }
    if (name === 'back-log') {
      state.rrPanel = null;
      state.rrListTab = 'log';
      state.rrReturn = null;
    }
    if (name === 'back-source') {
      state.rrPanel = state.rrSourceReturn === 'session-detail' || state.rrSourceReturn === 'habit-detail' ? state.rrSourceReturn : null;
      if (!state.rrPanel) state.rrListTab = 'created';
      state.rrSourceReturn = null;
    }
    if (name === 'back-logged') {
      state.page = 'control';
      state.modal = 'logged';
      state.rrPanel = null;
    }
    if (name === 'done-logged') {
      finishLogged();
      return;
    }
    if (name === 'start-program') {
      state.rrPendingProgram = action.dataset.program;
      var recorded = action.dataset.createdId === smartId ? smartProfile() : state.rrCreatedRecords.find(function (record) {
        return record.id === action.dataset.createdId;
      });
      state.rrPendingCreatedId = recorded?.id || null;
      state.rrPendingReportRhythm = !!recorded;
      state.rrPendingPhases = recorded ? clonePhases(recorded.phases) : null;
      state.rrPendingDuration = recorded ? recorded.duration : action.dataset.duration || null;
    }
    if (name === 'start-recorded') {
      state.rrPendingCreatedId = null;
      state.rrPendingProgram = 'Recorded Rhythm';
      state.rrPendingPhases = clonePhases(state.rrConclusionPhases);
      state.rrPendingReportRhythm = state.rrPendingPhases.length > 0;
      state.rrPendingDuration = state.rrConclusionDuration || '18:20';
    }
    if (name === 'cancel-program') {
      state.rrPendingProgram = null;
      state.rrPendingCreatedId = null;
      state.rrPendingPhases = null;
      state.rrPendingDuration = null;
    }
    if (name === 'confirm-program') {
      window.CozieAir1FirstPump?.handoffProgram();
      var continuing = state.running;
      if (continuing) {
        advanceDemoClock();
        window.Air2Report?.sample(state, true);
        window.Air2Report?.endLetdown(state, 'phase');
      } else {
        state.timer = 0;
        state.milkL = state.milkR = 0;
        state.stoppedSides = {l:false, r:false};
        state.demoLetdownRound = 0;
        state.demoFlowElapsed = 0;
        state.air2ActiveSessionId = 'session-' + Date.now();
      }
      state.demoLetdownSampleAt = state.timer;
      state.letdownPhase = 'baseline';
      state.deepExpressionStartedAt = null;
      state.controlNotice = null;
      state.air2SessionEnded = false;
      var pendingPhases = clonePhases(state.rrPendingPhases);
      var supported = window.Air2PumpModels.current().modes;
      if (supported) {
        pendingPhases.forEach(function (phase) {
          if (supported.includes(phase.name.toLowerCase())) return;
          phase.name = 'Expression';
          phase.kind = 'expr';
        });
      }
      var pendingDuration = state.rrPendingDuration;
      state.reportRhythmStages = state.rrPendingReportRhythm ? pendingPhases : null;
      state.rrPendingReportRhythm = false;
      state.selectedProgram = state.rrPendingProgram;
      state.rrActiveCreatedId = state.rrPendingCreatedId;
      state.rrPendingCreatedId = null;
      const preset = !state.rrActiveCreatedId && presets.find(item => item.name === state.selectedProgram);
      if (preset) {
        pendingPhases = preset.parts.map(([kind,minutes]) => ({kind,seconds:minutes * 60}));
      }
      state.rrPendingProgram = null;
      state.rrPendingPhases = null;
      state.rrPendingDuration = null;
      state.page = 'control';
      state.modal = null;
      state.auto = air2AutoSwitchEnabled();
      state.running = true;
      state.paused = false;
      state.mode = 'stimulation';
      state.rhythmIndex = 0;
      state.rhythmStageStartedAt = state.timer;
      state.programStartedAt = state.timer;
      state.rhythmSequence = pendingPhases.length ? pendingPhases.map(function (phase) { return phase.kind === 'expr' ? 'expression' : (phase.kind === 'mix' ? 'mixed' : 'stimulation'); }) : ['stimulation','expression','stimulation','expression'];
      state.mode = state.rhythmSequence[0];
      if (state.reportRhythmStages) window.Air2Report?.applyRhythmStage(state);
      if (continuing) window.Air2Report?.sample(state);
      else window.Air2Report?.start(state);
      state.rhythmDurations = pendingPhases.length ? pendingPhases.map(function (phase) { return phase.seconds || durationSeconds(phase.duration); }) : null;
      if (isAir2PresetProgram(state)) {
        state.demoLetdownRound = 0;
        state.demoFlowElapsed = 0;
        state.demoBowlFlow = null;
      }
      state.programTotal = pendingDuration || '20:00';
      state.riInterventionCount = 0;
      state.riConclusionLevel = null;
      state.rrConclusionProgram = state.selectedProgram;
      state.rrConclusionMeta = null;
      state.rrCurrentLogCaptured = false;
      state.rrManualRecording = false;
      state.rrManualTrace = [];
    }
    if (name === 'open-save') {
      state.rrSaveOpen = true;
      state.rrSaveKind = state.rrPanel;
      state.rrSaveSource = conclusionSourceProgram();
      state.rrSavePhases = state.rrConclusionPhases;
    }
    if (name === 'cancel-save') state.rrSaveOpen = false;
    if (name === 'confirm-save') {
      var savingInsight = state.rrSaveKind === 'habit-detail';
      var input = host.querySelector('#rr-rhythm-name');
      state.rrSavedName = input && input.value.trim() ? input.value.trim() : 'My Refined Rhythm';
      state.rrSavedSource = state.rrSaveSource || '';
      state.rrSavedDuration = state.rrConclusionDuration || '18:20';
      state.rrSavedParts = Array.isArray(state.rrSavePhases) ? state.rrSavePhases.map(function (phase) { return [phase.kind, phase.seconds || 1]; }) : [['stim',2],['expr',6],['mix',3]];
      var savedPhases = Array.isArray(state.rrSavePhases) && state.rrSavePhases.length ? state.rrSavePhases.map(function (phase) { return Object.assign({}, phase); }) : [
        { name: 'Stimulation', duration: '03:20', seconds: 200, suction: '3', speed: '2', kind: 'stim' },
        { name: 'Expression', duration: '09:10', seconds: 550, suction: '5', speed: '3', kind: 'expr' },
        { name: 'Mixed', duration: '05:50', seconds: 350, suction: '4', speed: '2', kind: 'mix' }
      ];
      var savedId = 'saved-' + Date.now();
      state.rrCreatedRecords.unshift({
        id: savedId, name: state.rrSavedName, duration: state.rrSavedDuration, description: state.rrSavedSource ? 'Shaped by your rhythm adjustments' : (savingInsight ? 'Created from your recurring sessions' : 'Recorded from a manual session'), source: state.rrSavedSource, parts: state.rrSavedParts, phases: savedPhases
      });
      if (savingInsight) {
        savedInsights.set(state.rrActiveInsight, savedId);
      }
      state.rrSaveOpen = false;
      state.rrSaveKind = null;
      state.rrPanel = null;
      state.rrListTab = 'created';
      state.rrReturn = null;
      state.page = 'list';
      state.modal = null;
    }
    repaint();
    if (name === 'open-log-tab') host.querySelector('.rr-program-head')?.scrollIntoView({block:'start'});
    if (name === 'toggle-auto') host.querySelector('[data-rr="toggle-auto"]')?.focus({preventScroll:true});
    if (name === 'start-program' || name === 'start-recorded') host.querySelector('[data-rr="confirm-program"]')?.focus();
    if (name === 'open-save') host.querySelector('#rr-rhythm-name')?.focus();
    if (name === 'open-delete') host.querySelector('[data-rr="cancel-delete"]')?.focus();
    if (name === 'smart-review' || name === 'review-habit' || name === 'open-log' || name === 'create' || name.startsWith('edit-')) {
      host.querySelector('.rr-list-sheet .rr-page-header button')?.focus({preventScroll:true});
    }
  }, true);

  host.addEventListener('keydown', function (event) {
    var layer = event.target.closest('.rr-list-layer:not(.rr-list-leaving)');
    if (!layer) return;
    var sheet = layer.querySelector('.rr-list-sheet');
    var scope = layer.querySelector(':scope > .v4-centered-overlay') || sheet.querySelector('.v4-overlay') || sheet;
    if (event.key === 'Escape') {
      event.preventDefault();
      (scope.querySelector('[data-rr="cancel-program"], [data-rr="cancel-save"], [data-rr="cancel-delete"]') ||
        sheet.querySelector('.rr-sheet-nav, .rr-page-header > button'))?.click();
    }
    if (event.key === 'Tab') {
      var controls = Array.from(scope.querySelectorAll('button, select, input, summary'))
        .filter(function (control) { return !control.disabled && control.getClientRects().length; });
      var first = controls[0], last = controls[controls.length - 1];
      if (!first) return;
      if (event.shiftKey && (event.target === first || !scope.contains(event.target))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (event.target === last || !scope.contains(event.target))) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('pointerdown', function (event) {
    var finish = event.target.closest && event.target.closest('#demo [data-v4="finish"]');
    if (!finish || state.selectedProgram || !state.rrManualRecording) return;
    clearTimeout(manualFinishTimer);
    manualFinishPointer = event.pointerId;
    manualFinishTimer = setTimeout(function () {
      manualFinishTimer = null;
      manualFinishPointer = null;
      finalizeManualRecording();
    }, 2000);
  }, true);

  function cancelManualFinish(event) {
    if (manualFinishPointer == null || event.pointerId !== manualFinishPointer) return;
    clearTimeout(manualFinishTimer);
    manualFinishTimer = null;
    manualFinishPointer = null;
  }

  window.addEventListener('pointerup', cancelManualFinish, true);
  window.addEventListener('pointercancel', cancelManualFinish, true);

  repaint();
}());
