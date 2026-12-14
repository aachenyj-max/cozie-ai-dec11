(() => {
  const timeline = document.querySelector('.timeline-content');
  const links = [...timeline.querySelectorAll('a')];
  const stages = [...document.querySelectorAll('.stages > .stage')];
  let selectedAnchor = stages.findIndex(stage => '#' + stage.id === location.hash);

  window.addEventListener('hashchange', () => {
    selectedAnchor = stages.findIndex(stage => '#' + stage.id === location.hash);
    updateTimeline();
  });
  for (const type of ['wheel','touchmove','keydown']) {
    window.addEventListener(type, () => { selectedAnchor = -1; }, {passive:true});
  }

  function updateTimeline() {
    const marker = Math.min(270, innerHeight * .38);
    let current = 0;
    stages.forEach((stage, index) => {
      if (stage.getBoundingClientRect().top <= marker) current = index;
    });
    const atEnd = window.scrollY > 0 && Math.ceil(window.scrollY + innerHeight) >= document.documentElement.scrollHeight;
    if (atEnd) {
      const target = stages[selectedAnchor]?.getBoundingClientRect();
      current = target && target.top >= 0 && target.top < innerHeight ? selectedAnchor : stages.length - 1;
    }
    stages.forEach((stage, index) => stage.classList.toggle('is-current', index === current));
    const activeLink = links.find(link => link.hash === '#' + stages[current].id);
    links.forEach(link => {
      if (link === activeLink) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const activeRow = activeLink.parentElement;
    timeline.style.setProperty('--timeline-offset', `-${activeRow.offsetTop + activeRow.offsetHeight / 2}px`);
  }

  window.addEventListener('scroll', updateTimeline, {passive:true});
  window.addEventListener('resize', updateTimeline);
  new ResizeObserver(updateTimeline).observe(timeline);
  updateTimeline();
  setupFinishTabs();
  document.querySelectorAll('.demo:not([data-video-demo],[data-gif-demo])').forEach(setupDemo);
  document.querySelectorAll('[data-video-demo]').forEach(setupVideoDemo);
  document.querySelectorAll('[data-gif-demo]').forEach(setupGifDemo);
})();

function setupFinishTabs() {
  const tabs = [...document.querySelectorAll('.finish-tabs [role="tab"]')];
  function select(active) {
    tabs.forEach(tab => {
      tab.setAttribute('aria-selected', String(tab === active));
      tab.tabIndex = tab === active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = tab !== active;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', event => {
      const destinations = {
        ArrowLeft:(index - 1 + tabs.length) % tabs.length,
        ArrowRight:(index + 1) % tabs.length,
        Home:0,
        End:tabs.length - 1
      };
      const next = tabs[destinations[event.key]];
      if (!next) return;
      event.preventDefault();
      select(next);
      next.focus();
    });
  });
}

function showDemoStep(steps, index) {
  steps.forEach((step, i) => {
    const active = i === index;
    if (active) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
    const description = step.querySelector('.demo-step-description');
    if (description) {
      step.querySelector('button').setAttribute('aria-expanded', String(active));
      description.setAttribute('aria-hidden', String(!active));
    }
  });
}

function setupGifDemo(demo) {
  const image = demo.querySelector('img');
  const camera = demo.querySelector('.teaching-camera');
  const viewport = camera?.parentElement ?? image;
  const steps = [...demo.querySelectorAll('.demo-steps li')];
  const buttons = steps.map(step => step.querySelector('button'));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let activeStep = 0;
  let nextSlide;
  let startFocus;
  let resetFocus;

  function showSlide(index) {
    clearTimeout(nextSlide);
    clearTimeout(startFocus);
    clearTimeout(resetFocus);
    activeStep = index;
    const extension = visible && !reducedMotion.matches ? 'gif' : 'jpg';
    image.src = `${buttons[index].dataset.gif}.${extension}`;
  }

  image.addEventListener('load', () => {
    if (image.currentSrc !== image.src) return;
    const slide = buttons[activeStep];
    showDemoStep(steps, activeStep);
    if (camera) {
      const frame = visible ? (slide.dataset.focus ?? 'overview') : 'overview';
      const focusDelay = visible && !reducedMotion.matches ? Number(slide.dataset.focusDelay ?? 0) : 0;
      camera.dataset.frame = focusDelay ? 'overview' : frame;
      if (focusDelay) {
        startFocus = setTimeout(() => { camera.dataset.frame = frame; }, focusDelay);
      }
    }
    if (!visible || reducedMotion.matches) return;
    clearTimeout(nextSlide);
    if (camera && slide.dataset.focusReset) {
      resetFocus = setTimeout(() => { camera.dataset.frame = 'overview'; }, Number(slide.dataset.focusReset));
    }
    nextSlide = setTimeout(() => showSlide((activeStep + 1) % steps.length), Number(slide.dataset.duration));
  });
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    viewport.scrollIntoView({block:'nearest', behavior:'instant'});
    showSlide(index);
  }));
  reducedMotion.addEventListener('change', () => showSlide(activeStep));

  new IntersectionObserver(([entry]) => {
    const nowVisible = entry.intersectionRatio >= .4;
    if (nowVisible === visible) return;
    visible = nowVisible;
    showSlide(visible ? activeStep : 0);
  }, {threshold:.4, rootMargin:`-${document.querySelector('.topbar').offsetHeight}px 0px 0px`}).observe(viewport);
}

function setupVideoDemo(demo) {
  const video = demo.querySelector('video');
  const steps = [...demo.querySelectorAll('.demo-steps li')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const play = () => video.play().catch(() => {});
  let visible = false;
  let resume = !reducedMotion.matches;
  const chapters = steps.map(step => {
    const button = step.querySelector('button');
    const time = Number(button.dataset.videoTime);
    button.addEventListener('click', () => {
      video.currentTime = time;
      video.scrollIntoView({block:'nearest', behavior:'instant'});
      play();
    });
    return time;
  });
  let activeStep = 0;
  function syncChapter() {
    const index = chapters.findLastIndex(time => time <= video.currentTime);
    if (index === activeStep) return;
    activeStep = index;
    showDemoStep(steps, index);
  }
  video.addEventListener('timeupdate', syncChapter);
  video.addEventListener('seeking', syncChapter);

  new IntersectionObserver(([entry]) => {
    const nowVisible = entry.intersectionRatio >= .4;
    if (nowVisible === visible) return;
    visible = nowVisible;
    if (visible) {
      if (resume && !reducedMotion.matches) play();
    } else {
      resume = !video.paused && !video.ended;
      video.pause();
    }
  }, {threshold:.4, rootMargin:`-${document.querySelector('.topbar').offsetHeight}px 0px 0px`}).observe(video);
}

function setupDemo(demo) {
  const frame = demo.querySelector('iframe');
  const phone = frame.parentElement;
  const steps = [...demo.querySelectorAll('.demo-steps li')];
  const buttons = steps.map(step => step.querySelector('button'));
  const status = demo.querySelector('.demo-status');
  const replay = demo.querySelector('[data-demo-replay]');
  const origin = location.protocol === 'file:' ? '*' : location.origin;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const width = Number(frame.width);
  const height = Number(frame.height);
  let visible = false;
  let ready = false;
  let playing = false;
  let requestedStep;
  let loadWhenVisible;
  let loadTimeout;
  let revealing = false;
  const loading = document.createElement('div');
  loading.className = 'demo-loading';
  const progress = document.createElement('div');
  progress.className = 'demo-progress';
  progress.setAttribute('role', 'progressbar');
  progress.setAttribute('aria-label', '演示加载进度');
  const fill = document.createElement('span');
  progress.append(fill);
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = '重新加载';
  retry.hidden = true;
  loading.append(progress, retry);
  phone.append(loading);

  function showProgress(value, duration) {
    fill.style.transitionDuration = duration + 'ms';
    fill.style.transform = 'scaleX(' + value + ')';
  }

  function loadDemo(reload = false) {
    clearTimeout(loadTimeout);
    const url = new URL(frame.dataset.src, location.href);
    if (reload) url.searchParams.set('retry', Date.now());
    showProgress(0, 0);
    fill.getBoundingClientRect();
    showProgress(.8, 8000);
    retry.hidden = true;
    frame.src = url.href;
    loadTimeout = setTimeout(() => {
      retry.hidden = false;
    }, 15000);
  }
  retry.addEventListener('click', () => loadDemo(true));

  new ResizeObserver(() => phone.style.setProperty('--phone-scale', phone.getBoundingClientRect().width / width)).observe(phone);
  function send(type, step) {
    frame.contentWindow.postMessage({type, step}, origin);
  }

  function setCamera(target) {
    let zoom = 1;
    let x = 0;
    let y = 0;
    if (target && !reducedMotion.matches) {
      const inset = 12;
      // Keep the whole control in view and pan only as far as the phone edges.
      zoom = Math.max(1, Math.min(target.zoom, (width - inset * 2) / target.width, (height - inset * 2) / target.height));
      const offset = (center, size) => Math.min(0, Math.max(size * (1 - zoom), size / 2 - center * zoom));
      x = offset(target.x + target.width / 2, width);
      y = offset(target.y + target.height / 2, height);
    }
    frame.style.setProperty('--camera-zoom', zoom);
    frame.style.setProperty('--camera-x', x + 'px');
    frame.style.setProperty('--camera-y', y + 'px');
  }
  reducedMotion.addEventListener('change', () => setCamera());

  function stop() {
    setCamera();
    if (ready) send('report-demo-stop');
    playing = false;
  }

  function start() {
    if (!ready || !visible || (requestedStep === undefined && (playing || reducedMotion.matches))) return;
    playing = true;
    status.hidden = true;
    send('report-demo-play', requestedStep);
    requestedStep = undefined;
  }

  function requestStep(index) {
    requestedStep = index;
    phone.scrollIntoView({block:'nearest', behavior:'instant'});
    if (visible) start();
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => requestStep(index)));
  replay.addEventListener('click', () => requestStep(0));

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .4;
    clearTimeout(loadWhenVisible);
    if (!visible) stop();
    else {
      if (!frame.hasAttribute('src')) {
        loadWhenVisible = setTimeout(() => {
          if (visible && !frame.hasAttribute('src')) loadDemo();
        }, 300);
      }
      start();
    }
  }, {threshold:.4, rootMargin:`-${document.querySelector('.topbar').offsetHeight}px 0px 0px`}).observe(phone);

  frame.addEventListener('load', () => send('report-demo-init'));
  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== (origin === '*' ? 'null' : origin)) return;
    const {type, step, camera} = event.data || {};
    if (type === 'report-demo-camera' && playing) setCamera(camera);
    if (type === 'report-demo-ready' && !ready && !revealing) {
      revealing = true;
      clearTimeout(loadTimeout);
      retry.hidden = true;
      showProgress(1, 180);
      setTimeout(() => {
        ready = true;
        phone.classList.add('is-demo-ready');
        loading.hidden = true;
        buttons.forEach(button => { button.disabled = false; });
        replay.disabled = false;
        showDemoStep(steps, 0);
        start();
      }, 220);
    }
    if (type === 'report-demo-step' && playing) showDemoStep(steps, step);
    if (type === 'report-demo-complete') playing = false;
    if (type === 'report-demo-error') {
      stop();
      status.hidden = false;
      status.textContent = '演示未能继续，请刷新页面。';
    }
  });
}
