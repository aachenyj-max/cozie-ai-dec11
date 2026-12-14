(function () {
  if (window.Air2DemoTriggers && window.Air2DemoTriggers.version === 60) return;
  var CAP = 6.09;
  var BASE_FLOW = 0.002 * 28.3495;
  var DEMO_MILK_ACCEL = 14;
  var fitTimers = [];
  let levelCoachTimer;
  // Air 2 V2.0 sensor profile. Scale its two envelopes to the demo bowl capacity.
  var FLOW_TRACE = [[0,0],[40,0],[60,2],[85,20],[110,26],[135,30],[160,24],
    [190,26],[225,22],[265,25],[300,19],[340,17],[380,16],[410,15],
    [445,13],[480,10],[520,8],[560,6],[600,3],[640,1.2],
    [680,2],[710,9],[730,6],[760,3],[790,9],[810,5],[840,15],
    [865,10],[890,5],[920,8],[950,4],[990,2],[1040,1],[1120,.2],[1200,0]];
  const EXPRESSION_DURATION_MS = 7000;
  var DEEP_EXPRESSION_SECONDS = 180;
  var NATURAL_LETDOWNS = [[60,545],[600,945]];
  var NATURAL_FLOW_TIME_SCALE = 2;
  var fullAt = {l:1100,r:1113};
  var demoFlow = {};
  for (var side of ['l','r']) {
    var trace = Array.from({length:fullAt[side]}, (_, i) => profileFlow(side,i+1));
    var scale = (CAP+1e-9)/trace.reduce((sum, value) => sum+value,0);
    demoFlow[side] = trace.map(value => value*scale);
  }

  function profileFlow(side, second) {
    var elapsed=Math.max(0,second-(side==='r'?5:0));
    var x=elapsed<=60 ? elapsed : elapsed<=240 ? 60+(elapsed-60)*350/180
      : elapsed<=540 ? 410+(elapsed-240)*210/300 : elapsed+80;
    var i=1;
    while(i<FLOW_TRACE.length-1 && x>FLOW_TRACE[i][0])i++;
    var [a,b]=[FLOW_TRACE[i-1],FLOW_TRACE[i]];
    var u=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));
    var value=a[1]+(b[1]-a[1])*u*u*(3-2*u);
    return Math.min(30,value*(1+.025*Math.sin(x*.47)*Math.sin(x*.19))*(side==='r'?.98+.008*Math.sin(x/53):1));
  }

  function milkBetween(side, from, to) {
    let amount = 0;
    for (let step = Math.floor(from); step < to; step++) {
      const fraction = Math.min(to, step + 1) - Math.max(from, step);
      amount += (demoFlow[side][step] ?? .001) * fraction;
    }
    return amount;
  }

  function milkSinceLetdown(side, elapsed) {
    const start = NATURAL_LETDOWNS[0][0];
    const position = start + elapsed;
    // Use the same ounces and ounces-per-minute values as Air 2's vessels.
    return {
      amount: milkBetween(side, start, position),
      rate: milkBetween(side, position, position + 1) * 60
    };
  }

  function advanceAutoFlow(s, scale = 1, holdAt = Infinity) {
    var from=s.demoLetdownSampleAt||0;
    var progress=s.demoFlowElapsed||0;
    var flow=s.demoBowlFlow||(s.demoBowlFlow={l:0,r:0});
    for (var t=from+1;t<=s.timer;t++) {
      const next = Math.min(progress + 1 / scale, holdAt);
      for (var side of ['l','r']) {
        var key=side==='l'?'milkL':'milkR';
        const sample = milkBetween(side, progress, next);
        var added=s.stoppedSides?.[side] ? 0 : Math.min(CAP-s[key],sample);
        added=Math.max(0,added);
        s[key]+=added;
        flow[side]=added*60;
      }
      progress = next;
      window.Air2Report?.sample(s,true,t);
      if(s.milkL>=CAP && s.milkR>=CAP)break;
    }
    s.demoFlowElapsed=progress;
  }

  var triggers = [
    ['device-discovery','自发现弹窗',false,'connection'],
    ['fit-ok','Wearing OK',true,'fit'],
    ['minor-leak','Minor leak',false,'fit'],
    ['pump-pain','疼痛询问',false,'cozie'],
    ['start-low-battery','低电量提示',false,'start'],
    ['start-over-30-minutes','吸乳超过 30 分钟',false,'start']
  ];
  function st(){ return (typeof state !== 'undefined') ? state : (window.state || null); }
  function clearFit(){ for(var i=0;i<fitTimers.length;i++) clearTimeout(fitTimers[i]); fitTimers=[]; }
  function patchNotice(){
    var notice = pumpControlNotice();
    var screen = document.querySelector('#demo .v4-control');
    if (!screen) return;
    screen.classList.toggle('air2-warm-notice', !!notice && !['start-warning','pumping-start'].includes(notice.kind) && (notice.kind !== 'guide-skip' || !!notice.backdrop));
  }
  function paint(){ if(typeof window.v4View==='function') window.v4View(); else if(typeof window.view==='function') window.view(); patchNotice(); }
  function showTimedControlNotice(s, kind, text, variant) {
    var now = Date.now();
    var notice = {kind, text, variant, id:now, startedAt:now};
    s.controlNotice = notice;
    setTimeout(function () {
      if (s.controlNotice !== notice) return;
      s.controlNotice = null;
      if (s.page === 'control' && !s.modal) paint();
    }, 5000);
  }
  function detectsLetdown(s) {
    return !!(s.auto && !s.selectedProgram && window.Air2PumpModels.supportsAutoSwitch());
  }
  function isActive(s){ return !!(s && s.running && !s.modal); }
  function schedulePumpLevelCoach(s) {
    clearTimeout(levelCoachTimer);
    s.pumpLevelCoach = null;
    const maxLevel = Number(root.querySelector('.air2-level-card')?.dataset.levelMax) || 15;
    if (!window.Air2PumpModels.supportsAutoSwitch() || (s.levelL >= maxLevel && s.levelR >= maxLevel)) return;
    const pending = {left:s.levelL, right:s.levelR, visible:false, stage:'initial', messageStartedAt:0};
    s.pumpLevelCoach = pending;

    function showCoach() {
      if (pendingPumpLevelCoach() !== pending || s.endingPending) return;
      const phone = root.closest('#air2-phone-shell');
      const screen = root.querySelector(':scope > .v4-control');
      const source = screen?.querySelector('.pump-control-header .cozie-control-entry img');
      const otherNotice = s.controlNotice && s.controlNotice.kind !== 'pumping-start';
      if (s.paused || s.modal || s.page !== 'control' || !source || !phone ||
          otherNotice || phone.classList.contains('cozie-sheet-open')) {
        levelCoachTimer = setTimeout(showCoach, 250);
        return;
      }

      const from = source.getBoundingClientRect();
      const flightDuration = from.width && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 960 : 0;
      pending.visible = true;
      pending.appearedAt = performance.now();
      pending.messageStartedAt = pending.appearedAt + flightDuration;
      if (s.controlNotice?.kind === 'pumping-start') s.controlNotice = null;
      paint();
      const coach = root.querySelector('.pump-level-coach');
      const rabbit = coach?.querySelector('.pump-level-coach-rabbit img');
      if (!rabbit || !flightDuration) return;

      const flight = animatePumpCoachRabbit(phone, source, from, rabbit.getBoundingClientRect(), flightDuration);
      if (!flight) return;
      flight.onfinish = () => {
        const landing = root.querySelector('.pump-level-coach');
        if (!landing) return;
        landing.querySelector('.pump-level-coach-rabbit').animate(
          [{transform:'translateY(-5px) scale(1.04 .94)'},{transform:'none'}],
          {duration:210,easing:'ease-out'}
        );
        landing.querySelector('.pump-level-coach-bubble').animate(
          [{opacity:0,scale:'.94'},{opacity:1,scale:'1'}],
          {duration:260,easing:'ease-out'}
        );
      };
    }
    levelCoachTimer = setTimeout(showCoach, 2000);
  }

  function beginSession(s) {
    s.page = 'control';
    s.modal = null;
    s.running = true;
    s.paused = false;
    s.timer = 0;
    s.milkL = 0;
    s.milkR = 0;
    if (s.auto || s.selectedProgram) s.mode = 'stimulation';
    s.letdownPhase = 'baseline';
    s.automaticLetdownDelayMs = 0;
    s.automaticExpressionRemainingMs = 0;
    if (s.selectedProgram) s.programStartedAt = s.timer;
    s.deepExpressionStartedAt = null;
    s.endingPending = false;
    s.stoppedSides = {l:false,r:false};
    const waitingForLetdown = detectsLetdown(s);
    s.flowRate = waitingForLetdown ? 0 : BASE_FLOW;
    s.flowKind = waitingForLetdown ? 'none' : 'low';
    s.air2LastPhysicsAt = Date.now();
    s.air2SessionEnded = false;
    window.Air2Report?.start(s);
    showTimedControlNotice(s, 'pumping-start', 'I’m right here with you.');
    schedulePumpLevelCoach(s);
    if (window.air2DemoRun) window.air2DemoRun = {prompted:false,autoMoved:false,finishing:false,lastMilkTick:0};
  }
  function resetBasePlan(s){ s.mode='stimulation'; s.selectedProgram=null; s.reportRhythmStages=null; s.rhythmIndex=0; s.rhythmSequence=['stimulation','expression','stimulation','expression']; s.letdownPhase='baseline'; s.letdownEventAt=null; s.letdownStableSince=null; s.noMilkSince=null; s.letdownSuggestionShown=false; s.manualEndSuggestionShown=false; s.flowRate=BASE_FLOW; s.flowKind='low'; }
  function captureSession(s){ var total,id,existing,record; if(s.microLeakDuringSession) s.air2SessionSummaryKind='minor-leak'; else if(!s.air2SessionSummaryKind) s.air2SessionSummaryKind='stable'; s.hasLogged=true; s.lastSessionL=Number(s.milkL)||0; s.lastSessionR=Number(s.milkR)||0; total=Math.round((s.lastSessionL+s.lastSessionR)*100)/100; s.lastSessionTotal=total; if(!Array.isArray(s.air2SessionHistory)) s.air2SessionHistory=[]; id=s.air2ActiveSessionId||('session-'+Date.now()); record={id:id,left:s.lastSessionL,right:s.lastSessionR,total:total,model:window.Air2PumpModels.current().name}; existing=s.air2SessionHistory.find?s.air2SessionHistory.find(function(item){return item.id===id;}):null; if(existing){ existing.left=record.left; existing.right=record.right; existing.total=record.total; } else { record.recordedAt=Date.now(); s.air2SessionHistory.push(record); } s.air2ActiveSessionId=id; }
  function prepareSummaryLog(s){ s.air2AutoSubmitPending=true; s.air2AutoSubmitCancelled=false; s.microLeakDuringSession=false; }
  function settle(s){ captureSession(s); prepareSummaryLog(s); resetBasePlan(s); s.running=false; s.paused=false; s.modal='log'; s.air2SessionEnded=true; }
  function finishWhenFull(s) {
    if(s.endingPending)return;
    s.endingPending=true;s.paused=true;
    var id=s.air2ActiveSessionId;
    setTimeout(function(){
      if(s.air2ActiveSessionId!==id||!s.endingPending)return;
      s.endingPending=false;s.controlNotice=null;settle(s);paint();
    },5000);
  }
  function stopFullBowl(s, side) {
    var stopped = s.stoppedSides || (s.stoppedSides = {l:false,r:false});
    if (stopped[side]) return;
    s[side === 'l' ? 'milkL' : 'milkR'] = CAP;
    stopped[side] = true;
    (s.bowlStoppedAt || (s.bowlStoppedAt = {}))[side] = performance.now();
    if (s.demoBowlFlow) s.demoBowlFlow[side] = 0;
    if (stopped.l && stopped.r) finishWhenFull(s);
  }
  function flowNow(s) {
    if(!s || (!detectsLetdown(s) && !isAir2PresetProgram(s)))return BASE_FLOW;
    return Math.max(s.demoBowlFlow?.l||0,s.demoBowlFlow?.r||0)*28.3495/60;
  }
  function isDeepExpression(s) {
    return s.running && detectsLetdown(s) && s.mode === 'expression' &&
      s.letdownPhase === 'active' && s.deepExpressionStartedAt != null &&
      s.timer - s.deepExpressionStartedAt < DEEP_EXPRESSION_SECONDS;
  }
  window.addEventListener('click', function(event) {
    if (event.target.closest('#demo [data-v4="mode"], #demo [data-v4="manual"]')) {
      st().deepExpressionStartedAt = null;
    }
  }, true);
  function startLetdown(s) {
    if((s.demoLetdownRound||0)>=NATURAL_LETDOWNS.length || s.letdownPhase==='active')return false;
    s.demoLetdownRound=(s.demoLetdownRound||0)+1;
    s.letdownPhase='active';
    s.mode='expression';
    s.automaticExpressionRemainingMs = EXPRESSION_DURATION_MS;
    if (s.demoLetdownRound === 1) s.deepExpressionStartedAt = s.timer;
    window.Air2Report?.letdown(s);
    showTimedControlNotice(s, 'letdown', 'Let-down detected. Switched to Expression mode.');
    return true;
  }
  function finishLetdown(s) {
    if(s.letdownPhase!=='active')return false;
    s.letdownPhase='ended';
    s.automaticExpressionRemainingMs = 0;
    s.deepExpressionStartedAt=null;
    s.mode='stimulation';
    window.Air2Report?.endLetdown(s,'detected');
    showTimedControlNotice(s, 'letdown', 'Let-down has ended. Switched to Stimulation mode.');
    return true;
  }
  function advanceAutomaticPumping(elapsedMs) {
    const s = st();
    if (s?.automaticLetdownDelayMs > 0) {
      const msSinceConfirmation = performance.now() - s.automaticLetdownConfirmedAt;
      const activeSinceConfirmation = Math.min(elapsedMs, msSinceConfirmation);
      s.automaticLetdownDelayMs = Math.max(0, s.automaticLetdownDelayMs - activeSinceConfirmation);
      if (s.automaticLetdownDelayMs > 0 || !detectsLetdown(s)) return false;
      const phase = s.letdownPhase;
      physics();
      return s.letdownPhase !== phase;
    }
    if (!s?.automaticExpressionRemainingMs || s.letdownPhase !== 'active' || !detectsLetdown(s)) return false;
    if (s.mode !== 'expression') {
      s.automaticExpressionRemainingMs = 0;
      return false;
    }
    s.automaticExpressionRemainingMs = Math.max(0, s.automaticExpressionRemainingMs - elapsedMs);
    if (s.automaticExpressionRemainingMs > 0) return false;

    s.mode = 'mixed';
    s.deepExpressionStartedAt = null;
    window.Air2Report?.sample(s);
    showTimedControlNotice(s, 'letdown', 'Switched to Protection mode.');
    return true;
  }
  function physics(){ var s=st(), now=Date.now(); if(!s||!s.running||s.paused||s.endingPending) return;
    var autoLetdown = detectsLetdown(s);
    const presetProgram = isAir2PresetProgram(s);
    s.stoppedSides=s.stoppedSides||{l:false,r:false};
    if (s.selectedProgram) {
      const position = air2ProgramPosition(s);
      const {index, start, mode} = air2ProgramStageAt(s, position);
      if (index !== s.rhythmIndex) {
        s.rhythmIndex = index;
        s.mode = mode;
        s.rhythmStageStartedAt = s.timer - (position - start);
        window.Air2Report?.applyRhythmStage(s);
      }
    }
    if (presetProgram) {
      advanceAutoFlow(s, air2ProgramDuration(s) / 1200);
    } else if (autoLetdown) {
      const round = s.demoLetdownRound || 0;
      const nextLetdown = NATURAL_LETDOWNS[round]?.[0];
      const holdingLetdown = s.letdownPhase !== 'active' &&
        (Boolean(pendingPumpLevelCoach()) || s.automaticLetdownDelayMs > 0);
      // Keep sampling at the last pre-let-down point so releasing the hold cannot skip ahead.
      advanceAutoFlow(s, NATURAL_FLOW_TIME_SCALE, holdingLetdown ? nextLetdown : Infinity);
      const elapsedInDemo = s.demoFlowElapsed;
      if (s.letdownPhase === 'active') {
        if (elapsedInDemo >= NATURAL_LETDOWNS[round - 1][1]) finishLetdown(s);
      } else if (!holdingLetdown && elapsedInDemo >= nextLetdown) {
        startLetdown(s);
      }
    } else {
      s.demoBowlFlow=null;
      var elapsed=Math.max(.25,Math.min(2,(now-(s.air2LastPhysicsAt||now))/1000));
      var add=(BASE_FLOW/28.3495)*elapsed*DEMO_MILK_ACCEL;
      if(!window.M5Control?.active() && !s.stoppedSides.l)s.milkL=Math.min(CAP,Math.round(((Number(s.milkL)||0)+add*.98)*1000)/1000);
      if(!window.M5Control?.active() && !s.stoppedSides.r)s.milkR=Math.min(CAP,Math.round(((Number(s.milkR)||0)+add*1.02)*1000)/1000);
      window.Air2Report?.sample(s,true);
    }
    s.demoLetdownSampleAt=s.timer;
    s.air2LastPhysicsAt=now;
    var flow=flowNow(s);
    s.flowRate=Math.round(flow*1000)/1000;
    s.flowKind=flow<=0?'none':(flow<.003*28.3495?'low':(flow<.005*28.3495?'medium':'high'));
    if (s.selectedProgram && air2ProgramPosition(s) >= air2ProgramDuration(s)) {
      s.paused = true;
      return;
    }
    ['l','r'].forEach(function(side){
      var key=side==='l'?'milkL':'milkR';
      if(s[key]>=CAP)stopFullBowl(s,side);
    });
  }
  function install(){
    window.v4RunFit = v4RunFit = function(){ var s=st(); if(!s) return; clearFit(); s.fitAdjust=false; beginSession(s); paint(); };
    window.air2FlowAt=function(){ return flowNow(st()); };
    window.air2PaintRun=physics;
  }
  function fitOk(){ var s=st(); if(!s) return false; if(s.modal==='fit'){ clearFit(); s.fitAdjust=false; s.fitStage=3; paint(); fitTimers.push(setTimeout(function(){s.fitStage=4;paint();},650)); fitTimers.push(setTimeout(function(){s.fitStage=5;paint();},1300)); fitTimers.push(setTimeout(function(){s.fitStage=6;paint();},1900)); fitTimers.push(setTimeout(function(){beginSession(s);paint();},2500)); return true; } if(s.paused&&(s.severeLeak||s.leakAdjusting)){ s.severeLeak=false; s.leakAdjusting=false; s.leakSide=null; s.paused=false; s.air2LastPhysicsAt=Date.now(); s.controlNotice=null; paint(); setTimeout(function(){ var c=st(); if(!c) return; c.controlNotice={kind:'leak',phase:'recovered',text:'Suction pressure normal',id:Date.now()}; paint(); },160); setTimeout(function(){ var c=st(); if(c&&c.controlNotice&&c.controlNotice.kind==='leak'&&c.controlNotice.phase==='recovered'){ c.controlNotice={kind:'leak',phase:'closing-recovered',text:'Suction pressure normal',id:c.controlNotice.id}; paint(); } },2960); setTimeout(function(){ var c=st(); if(c&&c.controlNotice&&c.controlNotice.kind==='leak'){ c.controlNotice=null; paint(); } },3320); return true; } return false; }
  function trigger(id) {
    if (id === 'air1-after-pump') return window.CozieAir1AfterPump?.openDemo() === true;
    window.CozieAir1AfterPump?.close();
    if (id === 'air1-first-pump') return window.CozieAir1FirstPump?.open() === true;
    if (id === 'air1-comfort') return window.CozieAir1FirstPump?.open({comfort:true}) === true;
    if (id === 'air1-pain') return window.CozieAir1FirstPump?.open({pain:true}) === true;
    if (id === 'air1-pumping-home') return window.CozieAir1FirstPump?.openHomeDemo() === true;
    if (id === 'air1-exit' && window.CozieAir1FirstPump?.close()) return true;
    if (id.startsWith('air1-')) window.CozieAir1FirstPump?.close({restoreRoute:false});
    if (id === 'air1-welcome') return window.CozieAir1Welcome?.open() === true;
    if (id === 'air1-pairing') return window.CozieAir1Pairing?.open() === true;
    if (id === 'air1-before-pump') return window.CozieAir1BeforePump?.open() === true;
    if (id === 'air1-exit') return window.CozieAir1Pairing?.close() || window.CozieAir1Welcome?.close() === true;
    if (id === 'device-discovery') {
      window.dispatchEvent(new Event('device-assistant-show-discovery'));
      return true;
    }
    var s = st();
    if (!s) return false;
    if (id === 'pump-pain') return window.startV3ProPainInquiry?.() === true;
    if (id === 'fit-ok') return fitOk();
    if (id === 'start-low-battery' || id === 'start-over-30-minutes') {
      if (s.modal || s.air2Offline) return false;
      s.page = 'control';
      const overThirtyMinutes = id === 'start-over-30-minutes';
      const copy = overThirtyMinutes
        ? 'Pumping should not exceed 30 minutes. Please take a break.'
        : 'Low battery. Please charge immediately.';
      showTimedControlNotice(s, 'start-warning', copy, id);
      paint();
      return true;
    }
    if (id !== 'minor-leak' || !isActive(s) || s.endingPending) return false;
    s.microLeakDuringSession = true;
    return true;
  }
  document.addEventListener('click',function(e){
    var s=st(), target=e.target.closest&&e.target.closest('#demo [data-v4="pause"],#demo [data-v4="start"],#demo [data-ri="slider"],#demo [data-v4="finish"]');
    if(!s||!target)return;
    if(s.endingPending||s.air2CriticalBatteryActive||((s.leakAdjusting||s.severeLeak)&&s.paused&&target.matches('[data-v4="pause"],[data-ri="slider"]'))){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(target.matches('[data-v4="start"]')&&Math.min(...Object.values(window.Air2PumpModels.current().battery))<=3){
      e.preventDefault();e.stopImmediatePropagation();
      s.page='control';showTimedControlNotice(s, 'start-blocked', 'Battery too low to start. Please charge.');paint();
    }
    else if(target.matches('[data-v4="start"]')){
      s.letdownPhase='baseline';
      s.demoLetdownRound=0;
      s.demoFlowElapsed=0;
      s.demoBowlFlow=null;
      s.demoLetdownSampleAt=0;
      if(window.M5Control?.active()){
        e.preventDefault();e.stopImmediatePropagation();
        s.auto=false;window.M5Control.reset();beginSession(s);paint();
      }
    }
  },true);
  document.addEventListener('pointerdown',function(e){ var finish=e.target.closest&&e.target.closest('#demo [data-v4="finish"],#demo [data-action="finish"]'), s=st(); if(!finish||!s) return; if(s.microLeakDuringSession) s.air2SessionSummaryKind='minor-leak'; else s.air2SessionSummaryKind='stable'; s.air2ShowSessionSummary=true; },true);
  document.addEventListener('click',function(e){ var done=e.target.closest&&e.target.closest('#demo [data-air2-logged-done]'), s=st(); if(!done||!s) return; e.preventDefault(); e.stopImmediatePropagation(); s.air2ShowLoggedSummary=false; var offline=!!s.air2ShutdownAfterSave; s.modal=null; s.running=false; s.paused=false; s.controlNotice=null; if(offline){ s.page='control'; s.air2Offline=true; } else { s.page='home'; } paint(); },true);
  document.addEventListener('click',function(e){ var guide=e.target.closest&&e.target.closest('#demo [data-air2-wear-guide]'); if(!guide) return; e.preventDefault(); e.stopImmediatePropagation(); var card=guide.closest('.air2-logged-summary'); if(card) card.classList.add('is-guide-open'); },true);
  var air2GuideSwipe=null; document.addEventListener('pointerdown',function(e){ var card=e.target.closest&&e.target.closest('#demo .air2-logged-summary'); if(!card) return; air2GuideSwipe={id:e.pointerId,x:e.clientX,card:card}; },true); document.addEventListener('pointerup',function(e){ if(!air2GuideSwipe||e.pointerId!==air2GuideSwipe.id) return; var dx=e.clientX-air2GuideSwipe.x, card=air2GuideSwipe.card; if(dx<-28) card.classList.add('is-guide-open'); if(dx>28) card.classList.remove('is-guide-open'); air2GuideSwipe=null; },true); document.addEventListener('pointercancel',function(){ air2GuideSwipe=null; },true);
  document.addEventListener('click',function(e){ var save=e.target.closest&&e.target.closest('#demo [data-v4="save"]'), s=st(); if(!save||!s) return; captureSession(s); resetBasePlan(s); if(s.air2SessionSummaryKind==='minor-leak'||s.air2ShutdownAfterSave){ e.preventDefault(); e.stopImmediatePropagation(); s.hasLogged=true; s.modal='logged'; s.air2ShowLoggedSummary=true; s.running=false; s.paused=false; s.controlNotice=null; paint(); } },true);
  document.addEventListener('click',function(e){ var save=e.target.closest&&e.target.closest('#demo [data-v4="save"]'), s=st(); if(!save||!s||!s.air2ShutdownAfterSave) return; e.preventDefault(); e.stopImmediatePropagation(); captureSession(s); resetBasePlan(s); s.hasLogged=true; s.modal=null; s.page='control'; s.running=false; s.paused=false; s.controlNotice=null; s.air2Offline=true; paint(); },true);

  document.addEventListener('click',function(e){ var exit=e.target.closest&&e.target.closest('[data-air2-offline-exit]'), s=st(); if(!exit||!s) return; e.preventDefault(); e.stopImmediatePropagation(); s.air2Offline=false; s.air2ShutdownAfterSave=false; s.air2CriticalBatteryActive=false; s.controlNotice=null; s.modal=null; s.page='home'; s.running=false; s.paused=false; paint(); },true);

  function wrapLogged(){ if(window.__air2LoggedSummaryWrapped||typeof window.v4Logged!=='function') return; var old=window.v4Logged; window.v4Logged=v4Logged=function(){ var html=old.apply(this,arguments), s=st(), copy, summary; if(!s||!s.air2ShowLoggedSummary) return html; copy=s.air2SessionSummaryKind==='minor-leak'?'A slight air leak was detected during this session. Air 2 compensated automatically.':'Air 2 stayed stable throughout this session.'; summary='<div class="air2-logged-summary"><div class="air2-logged-summary-main"><b>Session summary</b><p>'+copy+'</p><button type="button" data-air2-wear-guide>How to get the best fit?</button></div><div class="air2-logged-guide"><b>Wear guide</b><p>Swipe through the fit guide here. This is the last page.</p></div></div><button class="air2-logged-done" type="button" data-air2-logged-done>Got it</button>'; return html.replace('v4-logged','v4-logged air2-abnormal-logged').replace('<i class="v4-home-indicator"></i>',summary+'<i class="v4-home-indicator"></i>'); }; window.__air2LoggedSummaryWrapped=true; }


  function wrapView(){
    if(window.__air2TriggerViewWrapped||typeof window.v4View!=='function')return;
    var old=window.v4View;
    window.v4View=v4View=function(){
      old.apply(this,arguments);
      patchNotice();
      var root=document.getElementById('demo');
      if(st()?.air2Offline && root)root.insertAdjacentHTML('beforeend','<div class="air2-offline-screen" role="status"><button class="air2-offline-exit" type="button" data-air2-offline-exit>×</button><div><b>Device Offline</b><span><i></i>Reconnecting</span></div></div>');
    };
    window.__air2TriggerViewWrapped=true;
  }
  var triggerHost = null;
  function mount(){
    if(triggerHost && triggerHost.isConnected) return;
    var host=document.createElement('aside'), html, i;
    function group(title,key,extra=''){
      var out='<section class="demo-trigger-group" data-trigger-group="'+key+'"><h3>'+title+'</h3><div class="demo-trigger-grid">';
      for(i=0;i<triggers.length;i++){
        if(triggers[i][3]!==key) continue;
        out+='<button class="demo-trigger-action '+(triggers[i][2]?'is-primary':'')+'" type="button" data-demo-trigger="'+triggers[i][0]+'"><b>'+triggers[i][1]+'</b></button>';
      }
      return out+extra+'</div></section>';
    }
    host.className='demo-trigger-root';
    html='<button class="demo-trigger-toggle" type="button" aria-expanded="false"><span>Triggers</span></button><section class="demo-trigger-panel" role="dialog"><header class="demo-trigger-head"><div><h2 class="demo-trigger-title">Event Triggers</h2></div><button class="demo-trigger-close" type="button">×</button></header><div class="demo-trigger-content">';
    if (window.CozieAir1Welcome) html+='<section class="demo-trigger-group" data-trigger-group="air1"><h3>Air 1</h3><div class="demo-trigger-grid"><button class="demo-trigger-action" type="button" data-demo-trigger="air1-welcome"><b>01 欢迎问答</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-pairing"><b>02 主页和连接设备</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-before-pump"><b>03 吸奶前教学</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-first-pump"><b>04 首次吸奶</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-comfort"><b>05 力度太强与反复调档</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-pain"><b>06 吸奶中疼痛排查</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-pumping-home"><b>07 吸奶中途回到主页</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-after-pump"><b>09 吸完教学和结算</b></button>'
      + '<button class="demo-trigger-action" type="button" data-demo-trigger="air1-exit"><b>退出 Air 1 演示</b></button></div></section>';
    html+=group('设备连接','connection');
    html+='<section class="demo-trigger-group"><h3>Guide</h3><div class="demo-trigger-grid"><button class="demo-trigger-action" type="button" data-demo-guide><b>Pump control guide</b></button><button class="demo-trigger-action" type="button" data-demo-device-assistant><b>设备助手</b></button></div></section>';
    html+=group('Cozie AI','cozie','<button class="demo-trigger-action" type="button" data-demo-chat-motion><b>Packing checklist animation</b></button>');
    html+=group('开始吸乳','start');
    html+=group('Fit','fit');
    html+='</div></section>';
    host.innerHTML=html;
    triggerHost=host;
    globalThis['document'].body.appendChild(host);
    var t=host.querySelector('.demo-trigger-toggle'), x=host.querySelector('.demo-trigger-close');
    function open(v){host.classList.toggle('is-open',v);t.setAttribute('aria-expanded',v?'true':'false');}
    window.addEventListener('cozie-pump-pain-trigger-availability', () => open(false));
    t.addEventListener('click',function(e){e.preventDefault();open(!host.classList.contains('is-open'));});
    x.addEventListener('click',function(e){e.preventDefault();open(false);});
    host.addEventListener('click', function(event) {
      if (!event.target.closest('[data-demo-chat-motion]')) return;
      open(false);
      window.dispatchEvent(new Event('cozie-chat-motion-demo'));
    });
    host.addEventListener('click',function(e){if(e.target.closest('[data-demo-guide]')){e.preventDefault();open(false);window.PumpBeginnerGuide.start();}});
    host.addEventListener('click', function(event) {
      if (!event.target.closest('[data-demo-device-assistant]')) return;
      open(false);
      window.dispatchEvent(new Event('device-assistant-demo'));
    });
    host.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-demo-trigger]'); if(!b) return; e.preventDefault(); if(trigger(b.getAttribute('data-demo-trigger'))) open(false);});
  }
  function boot(){ install(); wrapLogged(); wrapView(); mount(); window.Air2DemoTriggers={version:60,trigger:trigger,isDeepExpression:isDeepExpression,milkSinceLetdown,advanceAutomaticPumping,list:function(){return triggers;}}; }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot(); setTimeout(boot,700); setTimeout(boot,1800);
}());
