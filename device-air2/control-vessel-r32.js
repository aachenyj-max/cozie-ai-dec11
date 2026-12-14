/* Running-vessel renderer.  The base, milk stream and liquid surface are separate layers. */
function c32FlowKind(side, source = state) {
  if (source.stoppedSides?.[side]) return 'full';
  if (source.paused) return 'paused';
  const rate = source.demoBowlFlow?.[side];
  if (rate == null) return source.flowKind || 'none';
  if (rate <= .02) return 'none';
  if (rate < .35) return 'low';
  return rate < .75 ? 'medium' : 'high';
}
function c32FullSettleDelay(side, source = state) {
  const stoppedAt = source.stoppedSides?.[side] ? source.bowlStoppedAt?.[side] : null;
  return stoppedAt == null ? '-420ms' : `-${Math.min(420, performance.now() - stoppedAt)}ms`;
}
function c32Vessel(side,amount,source = state,model = window.Air2PumpModels.current()){
  var right=side==='r',raw=Math.max(0,Number(amount)||0);
  var level=Math.max(0,Math.min(94,Math.round(raw/AIR2_BOWL_CAPACITY_OZ*94)));
  var flow=c32FlowKind(side,source);
  var label=raw<=.02?'0 oz':raw.toFixed(1)+' oz';
  const photoOutline = model.vesselOutline;
  const front = photoOutline || (!model.singleBattery && model.controlImage ? './assets/figma-control-r32/vessel-front.svg' : '');
  const base = front || `./assets/figma-control-r32/vessel-${right?'r':'l'}.svg`;
  const shell = photoOutline ? '<span class="c32-base" role="img" aria-label="Milk container"></span>' :
    `<img class="c32-base" src="${base}" alt="Milk container">`;
  const vesselStyle = photoOutline ? ' c32-front-view c32-photo-outline' : front ? ' c32-front-view' : '';
  const mask = front ? `--pump-front:url('${front}');` : '';
  const settle = flow === 'full' ? `--full-settle-delay:${c32FullSettleDelay(side,source)};` : '';
  const flowArtwork = (source.flowStyle ?? model.flowStyle) === 'drops' ? c32DropMarkup(flow,source) : c32StreamMarkup(flow,source);
  return `<div class="v4-pump c32-pump ${right?'right':''}"><span class="c32-vessel ${right?'c32-right':'c32-left'} c32-flow-${flow}${vesselStyle}" style="${mask}${settle}">${shell}<span class="c32-liquid-clip">${flowArtwork}<span class="c32-liquid" style="--liquid-height:${level}px;height:${level}px"><svg viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden="true"><path d="M0 9 Q12 3 25 9 T50 9 T75 9 T100 9 V18 H0Z"/></svg><i></i></span></span></span><span class="amount">${label}</span></div>`;
}
function c32StreamMode(flow, source) {
  if (flow === 'paused' || flow === 'full') return 'off';
  if (source.letdownPhase === 'active' && source.mode === 'expression') return 'spray';
  return flow === 'none' ? 'off' : 'trickle';
}

function c32DropDensity(flow, source) {
  const stream = c32StreamMode(flow,source);
  return stream === 'spray' ? 'high' : stream === 'off' ? 'off' : flow;
}

function c32DropMarkup(flow, source) {
  const density = c32DropDensity(flow,source);
  const drops = [0,-4,5,-10,12,2].map((offset,index) =>
    `<img src="./assets/figma-control-r15/milk-drop.svg" style="--drop:${index};--drop-offset:${offset}px" alt="">`).join('');
  return `<span class="c32-drops c32-drops-${density}" aria-hidden="true">${drops}</span>`;
}

function c32StreamMarkup(flow, source) {
  const core = 'M50 5 C47 28 52 55 49 99';
  const fan = 'M50 5 Q37 21 27 67 M50 5 Q61 21 73 59';
  return `<svg class="c32-milk-stream" data-stream="${c32StreamMode(flow, source)}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="c32-stream-core" d="${core}"/>
    <path class="c32-stream-pulses" d="${core}" pathLength="100"/>
    <g class="c32-stream-fan">
      <path class="c32-stream-fan-base" d="${fan}"/>
      <path class="c32-stream-fan-pulses" d="${fan}" pathLength="100"/>
    </g>
  </svg>`;
}
function c32UpdateVessel(pump, side, amount, source = state) {
  if (!pump) return;
  const label = pump.querySelector('.amount');
  if (label) label.textContent = `${amount <= .02 ? '0' : amount.toFixed(1)} oz`;
  const liquid = pump.querySelector('.c32-liquid');
  if (liquid) {
    const height = Math.max(0, Math.min(94, Math.round(amount / AIR2_BOWL_CAPACITY_OZ * 94)));
    liquid.style.setProperty('--liquid-height', height + 'px');
    liquid.style.height = height + 'px';
    liquid.style.display = height === 0 ? 'none' : '';
  }
  const vessel = pump.querySelector('.c32-vessel');
  if (!vessel) return;
  const flow = c32FlowKind(side, source);
  const drops = vessel.querySelector('.c32-drops');
  if (drops) {
    const classes = `c32-drops c32-drops-${c32DropDensity(flow,source)}`;
    if (drops.className !== classes) drops.className = classes;
  }
  const stream = vessel.querySelector('.c32-milk-stream');
  const streamMode = c32StreamMode(flow, source);
  if (stream && stream.dataset.stream !== streamMode) stream.dataset.stream = streamMode;
  if (vessel.classList.contains('c32-flow-' + flow)) return;
  if (flow === 'full') vessel.style.setProperty('--full-settle-delay', c32FullSettleDelay(side, source));
  for (const kind of ['none','low','medium','high','paused','full']) vessel.classList.remove('c32-flow-' + kind);
  vessel.classList.add('c32-flow-' + flow);
}
v4Hardware=function(side,amount,source = state,model = window.Air2PumpModels.current()){
  return source.running ? c32Vessel(side,amount,source,model) : c15Hardware(side,amount,model);
};
if(state.reviewFrozen&&String(state.reviewScreenId||'').startsWith('control-')){document.body.classList.remove('review-static');state.reviewFrozen=false;v4View=function(){root.innerHTML=v4Control();};view=v4View;}
if(String(state.reviewScreenId||'').startsWith('control-'))v4View();
