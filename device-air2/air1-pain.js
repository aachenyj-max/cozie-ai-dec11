(() => {
  const sessions = new WeakMap();
  const pauseRabbit = 'assets/air1-pain-pause.webp';
  const questionRabbit = 'assets/air1-pain-question.webp';
  const followupRabbit = 'assets/air1-pain-followup.webp';
  const questions = [
    {lead:"Pumping should not hurt. If you feel pain, let's work together to find the cause and help you feel more comfortable.",
      prompt:'Do you feel any rubbing or friction?', options:['Yes','No']},
    {prompt:'Where do you feel the pain?', options:['Nipple tip','Base of the nipple','Areola'], stack:true},
    {prompt:'Select the option that most closely describes your pain.',
      options:['A single brief episode of pain','Continuous pain','Repeated brief episodes of pain'], stack:true}
  ];

  function begin(session) {
    sessions.set(session,{stage:'pause', answers:[]});
    session.feedback = null;
  }

  function seed(session) {
    Object.assign(session,{mode:'expression', levels:{l:4,r:4}, speed:3, running:true, paused:false,
      phase:'feedback', elapsed:300, fluidAt:222, waitForNewLevel:true});
    begin(session);
  }

  function paused(session) {
    const check = sessions.get(session);
    if (check?.stage !== 'pause') return;
    check.stage = 'question';
    check.index = 0;
  }

  function resumed(session) {
    const check = sessions.get(session);
    if (!check) return;
    if (check.stage === 'adjusted' || (check.stage === 'question' && check.index === questions.length)) {
      check.stage = 'followup';
    } else if (check.stage === 'question') check.stage = null;
  }

  function answer(session, action) {
    const check = sessions.get(session);
    if (check?.stage === 'followup') {
      if (action === 'pain-sore') begin(session);
      else if (action === 'pain-better') {
        check.stage = null;
        window.CozieAir1Notices?.begin(session);
      }
      else return false;
      return true;
    }
    if (check?.stage !== 'question' || !session.paused) return false;
    const option = action === 'pain-skip' ? null : Number(action.slice('pain-choice-'.length));
    if (option !== null && (!action.startsWith('pain-choice-') || !Number.isInteger(option))) return false;
    if (check.index < questions.length) {
      check.answers.push(option === null ? null : questions[check.index].options[option]);
      check.index++;
      if (check.index === questions.length) {
        check.suggestedSpeed = Math.max(1,session.speed-1);
      }
    } else {
      check.stage = 'adjusted';
      if (option === 0 && check.suggestedSpeed < session.speed) {
        session.speed = check.suggestedSpeed;
        session.paused = false;
        resumed(session);
      }
    }
    return true;
  }

  const blocksCheck = session => Boolean(sessions.get(session)?.stage);
  const choice = (action, label, cls = 'fp-pain-choice') =>
    `<button type="button" class="${cls}" data-fp-action="${action}">${label}</button>`;
  const speedLabel = (speed, value) =>
    speed.querySelector(`[data-fp-speed="${value}"] .air2-speed-label`)?.textContent.trim() || 'current speed';

  function drawQuestion(session, check, {screen, scroll, modes, speed}) {
    let card = scroll.querySelector('.fp-pain-question');
    if (!card) {
      card = document.createElement('section');
      card.className = 'fp-pain-question';
      card.setAttribute('aria-labelledby','fp-pain-prompt');
      scroll.append(card);
    }
    card.style.top = `${Math.max(0,modes.offsetTop-14)}px`;
    if (card.dataset.step === String(check.index)) return;
    const question = questions[check.index] ?? {
      prompt:check.suggestedSpeed < session.speed
        ? 'The pain may come from the speed setting. Try a lower speed until it feels comfortable.'
        : 'The pain may come from the speed setting.',
      options:check.suggestedSpeed < session.speed
        ? [`Try ${speedLabel(speed,check.suggestedSpeed)}`,`Keep ${speedLabel(speed,session.speed)}`]
        : [`Keep ${speedLabel(speed,session.speed)}`]
    };
    card.dataset.step = check.index;
    card.innerHTML = `<header><img src="${questionRabbit}" alt="" draggable="false"><span>${check.index+1} of 4</span></header>
      ${question.lead ? `<p class="fp-pain-lead">${question.lead}</p>` : ''}
      <p id="fp-pain-prompt" tabindex="-1">${question.prompt}</p>
      <div class="fp-pain-actions">
        <div class="fp-pain-options${question.stack ? ' is-stacked' : ''}">${question.options.map((label,i)=>choice(`pain-choice-${i}`,label)).join('')}</div>
        ${choice('pain-skip','Skip','fp-pain-skip')}
      </div>`;
    if (check.index === 0) scroll.scrollTop = 0;
    if (check.index === questions.length) {
      scroll.scrollTop = 0;
      speed.querySelector(`[data-fp-speed="${check.suggestedSpeed}"]`)?.classList.toggle('fp-pain-speed-hint',check.suggestedSpeed < session.speed);
    }
    card.querySelector('#fp-pain-prompt').focus({preventScroll:true});
  }

  function positionCoach(coach, host, screen, signature, markup) {
    if (coach.dataset.signature === signature) return;
    const previous = coach.querySelector('.fp-rabbit');
    const bounds = previous?.getBoundingClientRect();
    host.append(coach);
    coach.dataset.signature = signature;
    coach.innerHTML = markup;
    const rabbit = coach.querySelector('.fp-rabbit');
    if (!bounds?.width || !rabbit || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const destination = rabbit.getBoundingClientRect();
    const scale = screen.getBoundingClientRect().width / screen.offsetWidth;
    if (!scale || !destination.width) return;
    const x = (bounds.left+bounds.width/2-destination.left-destination.width/2)/scale;
    const y = (bounds.top+bounds.height/2-destination.top-destination.height/2)/scale;
    rabbit.animate([{transform:`translate(${x}px,${y}px)`,opacity:.75},{transform:'none',opacity:1}],
      {duration:380,easing:'cubic-bezier(.22,.72,.28,1)'});
  }

  function render(session, controls) {
    const {screen,scroll,coach,feet,speed} = controls;
    const check = sessions.get(session);
    let pausedTime = screen.querySelector('.fp-pain-time');
    if (check?.stage && session.paused) {
      if (!pausedTime) {
        pausedTime = document.createElement('p');
        pausedTime.className = 'fp-pain-time';
        screen.append(pausedTime);
      }
      const total = Math.floor(session.elapsed);
      const clock = [Math.floor(total/60),total%60].map(part=>String(part).padStart(2,'0')).join(':');
      pausedTime.innerHTML = `Paused <time>${clock}</time>`;
    } else pausedTime?.remove();
    if (check?.stage !== 'question') {
      scroll.querySelector('.fp-pain-question')?.remove();
      speed.querySelector('.fp-pain-speed-hint')?.classList.remove('fp-pain-speed-hint');
    }
    if (!check?.stage) {
      if (screen.hasAttribute('data-fp-pain')) {
        delete screen.dataset.fpPain;
        delete coach.dataset.signature;
        coach.hidden = false;
      }
      return false;
    }
    const old = screen.dataset.fpPain;
    const stage = check.stage === 'question' ? `question-${check.index+1}` : check.stage;
    screen.dataset.fpPain = stage;
    delete screen.dataset.fpComfort;
    const frame = check.stage === 'question' ? 12914+check.index : {pause:12913,adjusted:12917,followup:12918}[check.stage];
    screen.dataset.nodeId = `1980:${frame}`;
    coach.hidden = check.stage === 'question' || check.stage === 'adjusted';

    if (check.stage === 'question') drawQuestion(session, check, controls);
    else if (check.stage === 'pause') positionCoach(coach,feet,screen,'pain|pause',
      `<div class="fp-bubble"><span>Let's pause and check.</span></div><img class="fp-rabbit fp-pain-rabbit" src="${pauseRabbit}" alt="" draggable="false">`);
    else if (check.stage === 'adjusted' && old !== stage) feet.querySelector('.fp-pause').focus({preventScroll:true});
    else if (check.stage === 'followup') {
      positionCoach(coach,speed,screen,`pain|followup|${session.speed}`,`<div class="fp-bubble">
        <span>${speedLabel(speed,session.speed)} now. Better?</span>
        <div class="fp-response">${choice('pain-better','Yes','fp-choice')}${choice('pain-sore','Still sore','fp-choice')}</div>
      </div><img class="fp-rabbit fp-pain-rabbit" src="${followupRabbit}" alt="" draggable="false">`);
      if (old !== stage) {
        const bottom = Math.min(scroll.clientHeight,feet.offsetTop-scroll.offsetTop-15);
        scroll.scrollTop = Math.max(0,speed.offsetTop+speed.offsetHeight-bottom);
        coach.querySelector('[data-fp-action="pain-better"]').focus({preventScroll:true});
      }
    }
    return true;
  }

  window.CozieAir1Pain = {seed,begin,paused,resumed,answer,blocksCheck,render};
})();
