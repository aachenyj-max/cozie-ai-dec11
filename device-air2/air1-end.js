(() => {
  const artwork = {
    complete:'assets/air1-end-rabbit.webp', pump:'assets/air1-pairing-pump.webp',
    pain:'assets/air1-pain-question.webp'
  };
  const frame = {complete:12926,pain:12927,speed:12928};
  const speedIcon = './assets/pdcp-speed-heading.svg';
  const manualIcon = './assets/pdcp-manual-header.svg';
  const modeIcons = {stimulation:'./assets/pdcp-mode-stimulation.svg',expression:'./assets/pdcp-mode-expression.svg'};
  const modeNames = {stimulation:'Stimulation',expression:'Expression'};
  const lightIcon = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M7.5 15h5m-4 3h3m1-4c0-2 3-2.6 3-6a5.5 5.5 0 1 0-11 0c0 3.4 3 4 3 6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  let preferredSpeed;

  const img = (src,cls='') => `<img src="${src}" class="${cls}" alt="" draggable="false">`;
  const button = (action,label,cls='fp-end-link') => `<button type="button" class="${cls}" data-fp-end-action="${action}">${label}</button>`;
  const minutes = seconds => Math.floor(seconds/60);
  const dateClock = seconds => `${String(minutes(seconds)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
  function seed(session) {
    Object.assign(session,{
      mode:'expression',levels:{l:7,r:9},running:true,elapsed:954,phase:'expressionSettled',
      pumpingAt:514,fluidAt:915,waitForNewLevel:true,modeSeconds:{stimulation:120,expression:834,mixed:0},
      endingDemo:true,battery:{l:100,r:80},speed:preferredSpeed ?? 3
    });
  }

  function clear(screen) {
    screen.querySelector('.fp-end-view')?.remove();
    delete screen.dataset.fpEnd;
  }

  function updatePumps(host, {battery,milkMl,elapsed}, status) {
    if (!host.hasChildNodes()) {
      host.innerHTML = `<section class="fp-end-devices" aria-label="${status === 'Stopped' ? 'Stopped pumps' : 'Pumps'}">
        ${['L','R'].map(side=>`<div>
          ${img(artwork.pump,'fp-end-pump-art')}
          <span>${side} <b class="fp-end-battery"></b> <span class="fp-end-volume"></span></span>
          <time></time>
        </div>`).join('')}
      </section>`;
    }
    for (const [index,side] of ['l','r'].entries()) {
      const pump = host.firstElementChild.children[index];
      pump.querySelector('.fp-end-battery').textContent = battery[side];
      pump.querySelector('.fp-end-volume').textContent = `${milkMl[side]} ml`;
      pump.querySelector('time').textContent = [status,dateClock(elapsed)].filter(Boolean).join(' · ');
    }
  }

  function show(screen, snapshot) {
    clear(screen);
    const view = document.createElement('section');
    view.className = 'fp-end-view';
    view.setAttribute('aria-label','Session complete');
    screen.append(view);
    const check = snapshot.check;
    let index = check?.index ?? 0;
    let isChecking = Boolean(check);

    function totals() {
      const unit = snapshot.elapsed >= 60 ? 'min' : 'sec';
      const duration = unit === 'min' ? minutes(snapshot.elapsed) : Math.floor(snapshot.elapsed);
      return `<div class="fp-end-totals">
        <span><strong>${duration}</strong><small>${unit}</small><span>Total time</span></span>
        <span><strong>${snapshot.milkMl.l+snapshot.milkMl.r}</strong><small>ml</small><span>Milk · L ${snapshot.milkMl.l} · R ${snapshot.milkMl.r}</span></span>
      </div>`;
    }

    function manual() {
      return `<section class="fp-end-manual fp-end-card" aria-label="Manual">
        <p>${img(manualIcon)} Manual</p>
        <div>${Object.keys(modeIcons).map(mode=>`<span>${img(modeIcons[mode])}${modeNames[mode]}</span>`).join('')}</div>
      </section>`;
    }

    function completeCard() {
      return `<section class="fp-end-card fp-end-complete ${isChecking ? 'is-compact' : ''}">
        <h2 id="fp-end-title" tabindex="-1">Session complete</h2>
        ${isChecking ? `<p class="fp-end-learn">I'll learn your rhythm, then set it up for you.</p>` : `<div class="fp-end-message">
          ${img(artwork.complete)}
          <div><p>All done, lumi. Ready<br>to take the pump off?</p><small>I'll learn your rhythm,<br>then set it up for you.</small></div>
        </div>`}
        ${totals()}
      </section>`;
    }

    function painCard() {
      const final = index === check.questions.length;
      const item = check.questions[index];
      const suggested = Math.max(1,snapshot.speed-1);
      const options = final
        ? `${suggested < snapshot.speed ? button('lower-speed',`Speed ${suggested} next time`,'fp-end-choice') : ''}${button('keep-speed',`Keep Speed ${snapshot.speed}`,'fp-end-choice')}`
        : item.options.map((label,i)=>button(`answer-${i}`,label,'fp-end-choice')).join('');
      return `<section class="fp-end-card fp-end-pain" aria-labelledby="fp-end-pain-title">
        <header>${img(artwork.pain)}<span>${index+1} of 4</span></header>
        ${index === 0 ? '<p>Tell me more about the soreness?</p>' : ''}
        <h3 id="fp-end-pain-title" tabindex="-1">${final ? 'The pain may come from the speed setting.' : item.prompt}</h3>
        <div class="fp-end-replies"><div class="${item?.stack ? 'fp-end-reply-stack' : ''}">${options}</div>${button('skip-question','Skip')}</div>
      </section>`;
    }

    function speedCard() {
      const suggested = Math.max(1,snapshot.speed-1);
      return `<section class="fp-end-card fp-end-speed" aria-label="Stopped speed">
        <p>${img(speedIcon)} Speed</p>
        <div>${[1,2,3,4,5].map(n=>`<span data-speed-display="${n}" class="${n === snapshot.speed ? 'is-current' : n === suggested ? 'is-suggested' : ''}">${n}</span>`).join('')}</div>
      </section>
      <section class="fp-end-card fp-end-light"><p>${lightIcon} Light</p><span aria-label="Off"></span></section>`;
    }

    function complete(focus) {
      const showSpeed = isChecking && index === check.questions.length;
      const phase = showSpeed ? 'speed' : isChecking ? 'pain' : 'complete';
      screen.dataset.fpEnd = phase;
      screen.dataset.nodeId = `1980:${frame[phase]}`;
      view.innerHTML = `<main class="fp-end-scroll ${showSpeed ? 'is-speed' : ''}">
        <div class="fp-end-stopped-readings"></div>
        ${isChecking ? '' : manual()}
        ${completeCard()}
        ${isChecking ? painCard() : ''}
        ${showSpeed ? speedCard() : ''}
      </main><footer class="fp-end-footer">
        ${button('guide','How to remove and pour','fp-end-primary')}
        ${button('summary','Skip to summary')}
      </footer>`;
      updatePumps(view.querySelector('.fp-end-stopped-readings'),snapshot,'Stopped');
      if (focus) view.querySelector(isChecking ? '#fp-end-pain-title' : '#fp-end-title').focus({preventScroll:true});
    }

    view.addEventListener('click',event=>{
      const action = event.target.closest('[data-fp-end-action]')?.dataset.fpEndAction;
      if (action === 'guide') {
        const link = view.querySelector('[data-fp-end-action="guide"]');
        return window.CozieAir1AfterPump.open(snapshot,{preview:true,onDismiss:()=>link.focus({preventScroll:true})});
      }
      if (action === 'summary') return window.CozieAir1AfterPump.showReceipt(snapshot);
      if (!isChecking || !action) return;
      const last = index === check.questions.length;
      if (last && ['lower-speed','keep-speed','skip-question'].includes(action)) {
        if (action === 'lower-speed') preferredSpeed = Math.max(1,snapshot.speed-1);
        if (action === 'keep-speed') preferredSpeed = snapshot.speed;
        isChecking = false;
        return complete(true);
      }
      if (!last && (action === 'skip-question' || action.startsWith('answer-'))) {
        index++;
        return complete(true);
      }
    });
    complete(true);
  }

  window.CozieAir1End = {seed,show,clear,updatePumps,nextSpeed:()=>preferredSpeed};
})();
