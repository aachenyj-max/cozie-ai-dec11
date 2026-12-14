(function () {
  var step = 0, overlay = null, previousFocus = null, remindOnSkip = true;
  function model() { return window.Air2PumpModels.current().name; }
  function steps() {
    if (model() === 'M5 Smart') return [
      {selector:'.m5-sync > span', title:'Control both pumps together', body:'Turn on Sync to control both pumps together, including their mode and pumping actions.'},
      {selector:'[data-m5-side="l"]', title:'Control one pump', body:'Turn off Sync and select a pump to adjust its mode and control it independently.'},
      {selector:'.air2-level-card', title:'Adjust suction levels', body:'Adjust the left and right levels separately, or use Both to adjust them together.'},
      {selector:'.m5-light', title:'Turn the light on or off', body:'Use the Light switch to turn the pump light on or off.'}
    ];
    return [
      {selector:model() === 'V3 Pro' ? '.v3-pro-console' : '.v4-pump-row', title:'Your pump', body:'View your connected pump and return here to control your pumping session.'},
      {selector:model() === 'V3 Pro' ? '.v3-pro-mode-card' : '.v4-controls > :first-child', title:'Choose a pumping mode', body:'Choose a mode that feels comfortable, or open the mode selection to explore available options.'},
      {selector:'.air2-level-card', title:'Adjust suction levels', body:'Adjust the left and right levels separately, or use Both to adjust them together.'},
      {selector:'.air2-speed-card', title:'Adjust pumping speed', body:model() === 'V3 Pro' ? 'Choose a speed from 1 to 5 to find a comfortable rhythm.' : 'Choose Slow, Regular or Fast to find a comfortable rhythm.'}
    ];
  }
  function close() {
    if (overlay) overlay.remove();
    overlay = null;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus({preventScroll:true});
  }
  function draw() {
    var screen = document.querySelector('#demo .v4-control');
    if (!screen) return close();
    if (overlay) overlay.remove();
    var data = steps()[step], target = screen.querySelector(data.selector);
    if (!target) return close();
    const pageScrolls = getComputedStyle(screen).overflowY === 'auto';
    var scroller = pageScrolls ? screen : target.closest('.m5-controls, .v4-controls');
    if (scroller) {
      if (step >= 2) {
        var scale = scroller.getBoundingClientRect().height / scroller.clientHeight || 1;
        scroller.scrollTop = Math.max(0, scroller.scrollTop + (target.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / scale - (step === 2 ? 30 : 145));
      } else scroller.scrollTop = 0;
    }
    overlay = document.createElement('div');
    overlay.className = 'beginner-guide';
    overlay.innerHTML = '<div class="beginner-guide-spot"></div><section class="beginner-guide-card" role="dialog" aria-modal="true" aria-labelledby="beginner-guide-title"><h2 id="beginner-guide-title"></h2><p></p><div class="beginner-guide-actions"><span></span><div><button type="button" data-guide-skip>Skip</button><button type="button" data-guide-next></button></div></div></section>';
    (pageScrolls ? screen.parentElement : screen).appendChild(overlay);
    var card = overlay.querySelector('.beginner-guide-card');
    card.querySelector('h2').textContent = data.title;
    card.querySelector('p').textContent = data.body;
    card.querySelector('.beginner-guide-actions > span').textContent = (step + 1) + '/4';
    var next = card.querySelector('[data-guide-next]');
    next.textContent = step === 3 ? 'Done' : 'Next';
    card.querySelector('[data-guide-skip]').hidden = step === 3;
    card.querySelector('[data-guide-skip]').onclick = function () { close(); if (remindOnSkip) showSkipNotice(); };
    next.onclick = function () { if (step === 3) close(); else { step++; draw(); } };
    overlay.onkeydown = function(e) { if (e.key === 'Escape') close(); if(e.key === 'Tab') { var buttons = Array.from(card.querySelectorAll('button:not([hidden])')); if(e.shiftKey && document.activeElement === buttons[0]) {e.preventDefault();buttons[buttons.length-1].focus();} else if(!e.shiftKey && document.activeElement === buttons[buttons.length-1]) {e.preventDefault();buttons[0].focus();} } };
    var sr = screen.getBoundingClientRect(), tr = target.getBoundingClientRect();
    // The first Air2 step highlights the pump artwork, not the controls below it.
    if (step === 0 && target.matches('.v4-pump-row')) {
      var pumps = Array.from(target.querySelectorAll('.hardware, .c32-vessel'));
      if (pumps.length) {
        var rects = pumps.map(function (pump) { return pump.getBoundingClientRect(); });
        var l = Math.min.apply(null, rects.map(function (rect) { return rect.left; }));
        var t = Math.min.apply(null, rects.map(function (rect) { return rect.top; }));
        var r = Math.max.apply(null, rects.map(function (rect) { return rect.right; }));
        var b = Math.max.apply(null, rects.map(function (rect) { return rect.bottom; }));
        tr = {left:l, top:t, width:r-l, height:b-t};
      }
    }
    var sx = sr.width / screen.offsetWidth, sy = sr.height / screen.offsetHeight;
    var left = Math.max(0,(tr.left-sr.left)/sx), top = Math.max(0,(tr.top-sr.top)/sy);
    var width = Math.min(screen.offsetWidth-left,tr.width/sx), height = Math.min(screen.offsetHeight-top,tr.height/sy);
    var spot = overlay.querySelector('.beginner-guide-spot');
    Object.assign(spot.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    if (step === 0 && target.matches('.v4-pump-row') && pumps && pumps.length) {
      overlay.classList.add('beginner-guide-pump-outlines');
      var shade = document.createElement('div');
      shade.className = 'beginner-guide-shade';
      overlay.insertBefore(shade, spot);
      pumps.forEach(function (pump) {
        var art = pump.querySelector('img');
        if (!art) return;
        var bounds = pump.getBoundingClientRect(), rect = art.getBoundingClientRect();
        var crop = document.createElement('div');
        crop.className = 'beginner-guide-pump-crop';
        Object.assign(crop.style, {
          left:(bounds.left-sr.left)/sx+'px', top:(bounds.top-sr.top)/sy+'px',
          width:bounds.width/sx+'px', height:bounds.height/sy+'px'
        });
        var image = document.createElement('img');
        image.src = art.currentSrc || art.src;
        image.alt = '';
        Object.assign(image.style, {
          left:(rect.left-bounds.left)/sx+'px', top:(rect.top-bounds.top)/sy+'px',
          width:rect.width/sx+'px', height:rect.height/sy+'px',
          transform:getComputedStyle(art).transform
        });
        crop.appendChild(image);
        overlay.insertBefore(crop, spot);
      });
    }
    var cardHeight = card.offsetHeight, below = top + height + 16, above = top - cardHeight - 16;
    var cardTop = below + cardHeight < screen.offsetHeight - 20 ? below : Math.max(24,above);
    card.style.top = cardTop + 'px';
    card.classList.toggle('arrow-down',cardTop < top);
    next.focus({preventScroll:true});
  }
  function finishSkipNotice(notice) {
    if (state.controlNotice !== notice || notice?.kind !== 'guide-skip') return;
    state.controlNotice = null;
    if (state.page === 'control') v4View();
  }
  function showSkipNotice(entry = 'pump') {
    var now = Date.now();
    var text = entry === 'device'
      ? 'Find the Getting Started Guide anytime in Cozie AI'
      : 'Find the Feature Guide anytime in Cozie AI';
    var notice = {kind:'guide-skip', entry:entry, text:text, id:now, startedAt:now, duration:5000, backdrop:true};
    state.controlNotice = notice;
    v4View();
    setTimeout(function () { finishSkipNotice(notice); }, notice.duration);
  }
  function start(options) {
    remindOnSkip = options?.remindOnSkip !== false;
    previousFocus = document.activeElement;
    if (typeof state === 'undefined') return;
    if (location.hash !== '#device') location.hash = 'device';
    state.page = 'control'; state.modal = null;
    if (state.controlNotice?.kind === 'guide-skip') state.controlNotice = null;
    if (typeof window.v4View === 'function') window.v4View(); else if (typeof window.view === 'function') window.view();
    step = 0; requestAnimationFrame(draw);
  }
  window.PumpBeginnerGuide = {start:start, close:close, showSkipNotice, finishSkipNotice};
}());
