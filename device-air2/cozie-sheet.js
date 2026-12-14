(() => {
  const shell = document.querySelector('#air2-phone-shell');
  const demo = document.querySelector('#demo');
  const layer = document.createElement('div');
  layer.className = 'cozie-sheet-layer';
  layer.inert = true;
  layer.innerHTML = `
    <div class="cozie-sheet-scrim" aria-hidden="true"></div>
    <section id="cozie-sheet" class="cozie-sheet" role="dialog" aria-modal="true" aria-label="Cozie AI">
      <div class="cozie-sheet-grip" aria-hidden="true"></div>
      <button type="button" class="cozie-sheet-expand" aria-label="Expand conversation" hidden><img src="./assets/cozie-sheet-figma-expand.png" alt=""></button>
      <button type="button" class="cozie-sheet-close" aria-label="Close Cozie AI"><img src="./assets/cozie-sheet-close.svg" alt=""></button>
      <iframe class="cozie-sheet-frame" title="Cozie AI conversation"></iframe>
      <span tabindex="0" class="cozie-sheet-focus-end"></span>
    </section>`;
  shell.append(layer);

  const scrim = layer.querySelector('.cozie-sheet-scrim');
  const sheet = layer.querySelector('.cozie-sheet');
  const close = layer.querySelector('.cozie-sheet-close');
  const expand = layer.querySelector('.cozie-sheet-expand');
  const closeIcon = close.querySelector('img');
  const grip = layer.querySelector('.cozie-sheet-grip');
  const frame = layer.querySelector('iframe');
  const planConsent = document.createElement('div');
  planConsent.className = 'cozie-plan-consent';
  planConsent.hidden = true;
  planConsent.innerHTML = `
    <div class="cozie-plan-heading" aria-hidden="true">
      <span><img src="./assets/lactation-consent-back.svg" alt=""></span>
      <p><img src="./assets/lactation-consent-sparkle.svg" alt="">AI Lactation Plan</p>
    </div>
    <section class="cozie-plan-panel" role="dialog" aria-modal="true" aria-labelledby="cozie-plan-title">
      <button class="cozie-plan-close" type="button" aria-label="Close lactation plan introduction"><img src="./assets/cozie-sheet-close.svg" alt=""></button>
      <div class="cozie-plan-portraits" aria-hidden="true">
        <span><img src="./assets/lactation-consent-expert-1.png" alt="" loading="lazy"></span>
        <span><img src="./assets/lactation-consent-expert-2.png" alt="" loading="lazy"></span>
        <span><img src="./assets/lactation-consent-expert-3.png" alt="" loading="lazy"></span>
      </div>
      <h2 id="cozie-plan-title">Get a lactation plan tailored to your pumping routine and goals.</h2>
      <p class="cozie-plan-time">Takes about 30 seconds</p>
      <div class="cozie-plan-benefits">
        <h3>What you’ll get</h3>
        <p><img src="./assets/lactation-consent-message.svg" alt="">Personalized plan and guidance by 3 verified IBCLCs</p>
        <p><img src="./assets/lactation-consent-heart.svg" alt="">Consistent rhythm to reduce clogged duct risk</p>
      </div>
      <footer class="cozie-plan-actions">
        <p>By tapping “Get Started”, you consent to Momcozy processing your health-related responses to create and personalize your plan, as described in our <a href="https://momcozy.com/pages/privacy-security" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</p>
        <button type="button" class="cozie-plan-start">Get Started</button>
      </footer>
    </section>`;
  layer.append(planConsent);
  const planClose = planConsent.querySelector('.cozie-plan-close');
  const planStart = planConsent.querySelector('.cozie-plan-start');
  const frameUrl = new URL(location.href);
  if (frameUrl.searchParams.get('cozie') === 'report-demo') frameUrl.searchParams.set('reportDemo', '1');
  frameUrl.searchParams.set('cozie', 'sheet');
  frameUrl.hash = 'v1/intro';
  const frameOrigin = frameUrl.protocol === 'file:' ? '*' : frameUrl.origin;

  let opener;
  let drag;
  let dockPress;
  let ignoreDockClick = false;
  let background = [];
  let frameReady = false;
  let pendingSession;
  let pendingGuideEntry = '';
  let pendingLactationPlan = false;
  let hasPendingSession = false;
  let painSession = null;
  let returnToControlTimer;

  function v3ProPainSession() {
    if (state.selectedPumpId !== 'v3-pro' || state.page !== 'control' || state.modal || state.air2Offline || state.endingPending) return null;
    return state.running ? state.air2ActiveSessionId || null : 'v3-pro-control-preview';
  }

  window.startV3ProPainInquiry = () => {
    if (layer.inert || !layer.hasAttribute('data-pump-pain-trigger') || !painSession || painSession !== v3ProPainSession()) return false;
    frame.contentWindow.postMessage({type:'cozie-pump-pain-demo', id:painSession}, frameOrigin);
    return true;
  };

  function showPainTrigger(available) {
    if (layer.hasAttribute('data-pump-pain-trigger') === available) return;
    layer.toggleAttribute('data-pump-pain-trigger', available);
    window.dispatchEvent(new Event('cozie-pump-pain-trigger-availability'));
  }

  frame.addEventListener('load', () => {
    frameReady = true;
    sendSession();
  });
  frame.src = frameUrl.href;

  function sendSession() {
    if (!frameReady || !hasPendingSession || layer.inert) return;
    frame.contentWindow.postMessage({
      type:'cozie-pump-session', id:pendingSession, guideEntry:pendingGuideEntry,
      lactationPlan:pendingLactationPlan, rabbitToolbar:sheet.classList.contains('cozie-rabbit-sheet'),
      pumpPain:painSession ? {id:painSession, speed:state.speed, levels:[state.levelL, state.levelR]} : null
    }, frameOrigin);
    showPainTrigger(Boolean(painSession));
    pendingSession = null;
    hasPendingSession = false;
  }

  function setSheetLayout(fullscreen, compactToolbar) {
    shell.classList.toggle('cozie-sheet-fullscreen', fullscreen);
    sheet.classList.toggle('cozie-rabbit-sheet', compactToolbar);
    closeIcon.src = compactToolbar ? './assets/cozie-sheet-figma-close.svg' : './assets/cozie-sheet-close.svg';
    expand.hidden = !compactToolbar;
  }

  function openSheet(button, fullscreen = button.classList.contains('cozie-dock-entry'), demoSession = false) {
    if (layer.classList.contains('is-open')) return;
    opener = button;
    const rabbitToolbar = button.matches('.cozie-control-entry, [data-cozie-guide-notice], .pump-start-popup-chat');
    pendingLactationPlan = button.hasAttribute('data-cozie-lactation-plan');
    setSheetLayout(fullscreen || pendingLactationPlan, rabbitToolbar);
    background = [...shell.children, ...document.querySelectorAll('.cozie-scenarios, .demo-trigger-root')]
      .filter(element => element !== layer && !element.inert);
    for (const element of background) element.inert = true;
    layer.inert = false;
    layer.classList.add('is-open');
    shell.classList.add('cozie-sheet-open');
    if (sheet.matches('.cozie-sheet-history-open, .cozie-sheet-diary-open')) frame.focus({ preventScroll: true });
    else close.focus({ preventScroll: true });
    const controlEntry = button.matches('.cozie-control-entry, .pump-start-popup-chat');
    const air1Reminder = button.dataset.air1Reminder;
    pendingSession = air1Reminder === 'valve' || air1Reminder === 'finish' ? 'air1-reminder-' + air1Reminder :
      button.hasAttribute('data-cozie-device-check') ? 'device-selection-check' :
      controlEntry && state.running && !demoSession ? (state.air2ActiveSessionId || null) : null;
    pendingGuideEntry = button.dataset.cozieGuideNotice || '';
    painSession = controlEntry && !pendingGuideEntry && !demoSession ? v3ProPainSession() : null;
    if (painSession) pendingSession = painSession;
    sheet.classList.toggle('cozie-device-guide-sheet', pendingGuideEntry === 'device');
    hasPendingSession = true;
    if (pendingGuideEntry === 'device') window.PumpBeginnerGuide.finishSkipNotice(state.controlNotice);
    if (button.hasAttribute('data-pump-start-notice') && ['pumping-start','start-warning'].includes(state.controlNotice?.kind)) {
      state.controlNotice = null;
      v4View();
    }
    sendSession();
  }

  function closeSheet() {
    if (!layer.classList.contains('is-open')) return;
    clearTimeout(returnToControlTimer);
    returnToControlTimer = undefined;
    if (painSession) frame.contentWindow.postMessage('cozie-stop-pump-pain-demo', frameOrigin);
    painSession = null;
    showPainTrigger(false);
    layer.classList.remove('is-open');
    shell.classList.remove('cozie-sheet-open');
    if (sheet.classList.contains('cozie-sheet-skills-open')) {
      sheet.classList.remove('cozie-sheet-skills-open');
      frame.contentWindow.postMessage('cozie-sheet-dismiss-skills', frameOrigin);
    }
    layer.inert = true;
    pendingLactationPlan = false;
    planConsent.hidden = true;
    sheet.inert = false;
    for (const element of background) element.inert = false;
    const target = opener.isConnected ? opener : demo.querySelector('[data-cozie-sheet]');
    target?.focus({ preventScroll: true });
  }

  function dismissPlanConsent() {
    planConsent.hidden = true;
    sheet.inert = false;
    close.focus({preventScroll:true});
  }

  function focusPlanConsent() {
    if (!planConsent.hidden && !planConsent.contains(planConsent.ownerDocument.activeElement)) {
      planClose.focus({preventScroll:true});
    }
  }

  planConsent.querySelector('.cozie-plan-panel').addEventListener('animationend', focusPlanConsent);
  planClose.addEventListener('click', dismissPlanConsent);
  planStart.addEventListener('click', () => {
    dismissPlanConsent();
    frame.focus({preventScroll:true});
    frame.contentWindow.postMessage('cozie-lactation-plan-start', frameOrigin);
  });

  demo.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreDockClick = false;
    const button = event.target.closest('.cozie-dock-entry[data-cozie-sheet]');
    if (!button) return;
    dockPress = { button, id: event.pointerId, x: event.clientX, y: event.clientY };
    button.setPointerCapture(event.pointerId);
  });
  demo.addEventListener('pointerup', event => {
    if (event.pointerId !== dockPress?.id) return;
    const { button, x, y } = dockPress;
    dockPress = undefined;
    const rise = y - event.clientY;
    const sideways = Math.abs(event.clientX - x);
    ignoreDockClick = Math.hypot(rise, sideways) > 12;
    if (rise >= 30 && rise > sideways) openSheet(button);
  });
  demo.addEventListener('lostpointercapture', event => {
    if (event.pointerId === dockPress?.id) dockPress = undefined;
  });
  demo.addEventListener('click', event => {
    const button = event.target.closest('[data-cozie-sheet]');
    if (!button) return;
    if (button.classList.contains('cozie-dock-entry') && event.detail && ignoreDockClick) return;
    openSheet(button);
  });
  window.addEventListener('device-assistant-open-cozie', event => openSheet(event.detail, true));
  window.addEventListener('cozie-air1-first-pump-chat', event => openSheet(event.detail, false, true));
  expand.addEventListener('click', () => {
    if (layer.inert || expand.hidden) return;
    setSheetLayout(true, false);
    // Switch the toolbar without reopening the conversation or setting its session again.
    if (frameReady) frame.contentWindow.postMessage({type:'cozie-sheet-toolbar', compact:false}, frameOrigin);
    close.focus({preventScroll:true});
  });
  close.addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);
  layer.querySelector('.cozie-sheet-focus-end').addEventListener('focus', () => {
    if (sheet.matches('.cozie-sheet-history-open, .cozie-sheet-skills-open, .cozie-sheet-diary-open')) frame.focus();
    else (expand.hidden ? close : expand).focus();
  });
  window.addEventListener('keydown', event => {
    if (!planConsent.hidden) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismissPlanConsent();
      }
      if (event.key === 'Tab' && document.activeElement === (event.shiftKey ? planClose : planStart)) {
        event.preventDefault();
        (event.shiftKey ? planStart : planClose).focus();
      }
      return;
    }
    if (event.key === 'Escape' && !layer.inert) {
      event.preventDefault();
      event.stopPropagation();
      closeSheet();
    }
    if (event.key === 'Tab' && event.shiftKey && document.activeElement === (expand.hidden ? close : expand)) {
      event.preventDefault();
      frame.contentWindow.focus();
      frame.contentWindow.postMessage('cozie-sheet-focus-last', '*');
    }
  });
  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== (frameOrigin === '*' ? 'null' : frameOrigin)) return;
    if (event.data?.type === 'cozie-pump-pain-confirm') {
      const {id, speed} = event.data;
      if (layer.inert || returnToControlTimer || !painSession || id !== painSession || id !== v3ProPainSession() ||
          !Number.isInteger(speed) || speed < 1 || speed > 5) return;
      state.speed = speed;
      showPainTrigger(false);
      v4View();
      frame.contentWindow.postMessage({type:'cozie-pump-pain-applied', id, speed, levels:[state.levelL, state.levelR]}, frameOrigin);
      returnToControlTimer = setTimeout(closeSheet, 2600);
      return;
    }
    if (event.data === 'cozie-lactation-plan-ready' && pendingLactationPlan && !layer.inert) {
      pendingLactationPlan = false;
      sheet.inert = true;
      planConsent.hidden = false;
      requestAnimationFrame(focusPlanConsent);
    }
    if (event.data === 'cozie-sheet-close') closeSheet();
    if (event.data === 'cozie-open-getting-started-guide' && !layer.inert) {
      closeSheet();
      window.PumpBeginnerGuide.start({remindOnSkip:false});
    }
    if (event.data === 'cozie-open-device-quick-guide' && !layer.inert) {
      closeSheet();
      window.dispatchEvent(new Event('device-assistant-open-quick-guide'));
    }
    if (event.data?.type === 'cozie-sheet-skills') {
      sheet.classList.toggle('cozie-sheet-skills-open', event.data.open === true && !layer.inert);
    }
    if (event.data?.type === 'cozie-sheet-history') {
      sheet.classList.toggle('cozie-sheet-history-open', event.data.open === true);
      sheet.classList.toggle('cozie-sheet-diary-open', event.data.diary === true);
    }
  });

  grip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, y: event.clientY, time: event.timeStamp };
    grip.setPointerCapture(drag.id);
    layer.classList.add('is-dragging');
  });
  grip.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = Math.max(0, event.clientY - drag.y);
    sheet.style.setProperty('--cozie-drag', distance + 'px');
    layer.style.setProperty('--cozie-scrim', String(.24 * Math.max(0, 1 - distance / sheet.offsetHeight)));
  });
  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientY - drag.y;
    const quickSwipe = distance > 34 && distance / (event.timeStamp - drag.time) > .65;
    drag = null;
    layer.classList.remove('is-dragging');
    if (event.type === 'pointerup' && (distance > 88 || quickSwipe)) closeSheet();
    sheet.style.removeProperty('--cozie-drag');
    layer.style.removeProperty('--cozie-scrim');
  }
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);
  grip.addEventListener('lostpointercapture', endDrag);
})();
