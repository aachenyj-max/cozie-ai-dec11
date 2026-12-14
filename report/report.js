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
  document.querySelectorAll('.demo:not([data-video-demo],[data-gif-demo])').forEach(setupDemo);
  document.querySelectorAll('[data-video-demo]').forEach(setupVideoDemo);
  document.querySelectorAll('[data-gif-demo]').forEach(setupGifDemo);
})();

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

function setupNarration(demo, buttons) {
  const inline = demo.hasAttribute('data-inline-narration');
  const firstLine = buttons[0]?.dataset.narration;
  if (!inline && !firstLine) return;
  const template = document.querySelector('#report-narration-template').content;
  if (inline) return setupInlineNarration(buttons, template);

  const intro = template.firstElementChild.cloneNode(true);
  demo.querySelector('.demo-details').append(intro);
  const speech = intro.querySelector('p');
  const rabbit = intro.querySelector('.onboarding-avatar img');
  const narrate = createNarrator(speech, rabbit);
  narrate(false, firstLine);
  return (text = firstLine, animate) => narrate(animate, text);
}

function setupInlineNarration(buttons, template) {
  const list = buttons[0].closest('.demo-steps');
  const track = document.createElement('div');
  track.className = 'inline-step-track';
  const avatar = template.querySelector('.onboarding-avatar').cloneNode(true);
  avatar.classList.add('inline-step-rabbit');
  list.before(track);
  const lastList = buttons.at(-1).closest('.demo-steps');
  // The rabbit travels across the before, after, and reference lists as one group.
  for (let group = list; group;) {
    const next = group.nextElementSibling;
    track.append(group);
    if (group === lastList) break;
    group = next;
  }
  avatar.hidden = !buttons[0].parentElement.hasAttribute('aria-current');
  track.append(avatar);

  const entries = buttons.map(button => {
    const description = button.parentElement.querySelector('.demo-step-description');
    const fullText = description.querySelector('span');
    fullText.dataset.narrationText = '';
    const stream = document.createElement('span');
    stream.dataset.narrationStream = '';
    stream.setAttribute('aria-hidden', 'true');
    stream.inert = true;
    const speech = document.createElement('div');
    speech.className = 'inline-step-copy';
    speech.append(fullText, stream);
    const perch = document.createElement('div');
    perch.className = 'inline-step-perch';
    perch.setAttribute('aria-hidden', 'true');
    const row = document.createElement('div');
    row.className = 'inline-step-narration';
    row.append(perch, speech);
    description.append(row);
    return {perch, narrate:createNarrator(speech)};
  });
  let active = entries[0];
  let position;
  let travel;

  function destination() {
    const {left, top} = track.getBoundingClientRect();
    const perch = active.perch.getBoundingClientRect();
    return {x:perch.left - left, y:perch.top - top};
  }

  function place(x, y) {
    position = {x, y};
    avatar.style.transform = `translate(${x}px,${y}px)`;
  }

  function settle() {
    const {x, y} = destination();
    place(x, y);
  }

  settle();
  new ResizeObserver(() => { if (travel === undefined) settle(); }).observe(track);

  return (_text, animate, index) => {
    const entry = entries[index];
    avatar.hidden = false;
    if (entry !== active) {
      active.narrate(false);
      active = entry;
      cancelAnimationFrame(travel);
      travel = undefined;
      if (animate) {
        const origin = position;
        const startedAt = performance.now();
        function hop(now) {
          const progress = Math.min(1, Math.max(0, (now - startedAt) / 470));
          const easing = progress * progress * (3 - 2 * progress);
          const arc = Math.sin(Math.PI * progress);
          const target = destination();
          place(
            origin.x + (target.x - origin.x) * easing + 9 * arc,
            origin.y + (target.y - origin.y) * easing - 16 * arc
          );
          travel = progress < 1 ? requestAnimationFrame(hop) : undefined;
        }
        travel = requestAnimationFrame(hop);
      } else {
        settle();
      }
    } else if (!animate && travel !== undefined) {
      cancelAnimationFrame(travel);
      travel = undefined;
      settle();
    }
    entry.narrate(animate);
  };
}

function createNarrator(speech, rabbit, jumpHeight = 22) {
  const fullText = speech.querySelector('[data-narration-text]');
  const stream = speech.querySelector('[data-narration-stream]');
  let frame;
  let hop;

  return (animate, text) => {
    cancelAnimationFrame(frame);
    hop?.cancel();
    if (rabbit) fullText.textContent = text;
    speech.classList.toggle('is-streaming', animate);
    stream.replaceChildren();
    if (!animate) return;

    hop = rabbit?.animate([
      {transform:'translateY(0) scale(1)', offset:0, easing:'ease-in'},
      {transform:'translateY(3px) scale(1.1,.87)', offset:.14, easing:'ease-out'},
      {transform:`translateY(${-jumpHeight}px) scale(.97,1.06)`, offset:.44, easing:'ease-in'},
      {transform:'translateY(2px) scale(1.085,.90)', offset:.76, easing:'ease-out'},
      {transform:'translateY(-3px) scale(.99,1.02)', offset:.89, easing:'ease-in'},
      {transform:'translateY(0) scale(1)', offset:1}
    ], {duration:650});
    stream.append(...Array.from(fullText.childNodes, node => node.cloneNode(true)));
    const walker = document.createTreeWalker(stream, NodeFilter.SHOW_TEXT);
    const runs = [];
    let length = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const characters = Array.from(node.textContent);
      runs.push({node, characters, start:length});
      length += characters.length;
      node.textContent = '';
    }
    let startedAt;
    let displayed = 0;
    function reveal(now) {
      startedAt ??= now;
      const count = Math.min(length, 1 + Math.floor((now - startedAt) / 28));
      if (count !== displayed) {
        for (const {node, characters, start} of runs) {
          if (count > start && displayed < start + characters.length) {
            node.textContent = characters.slice(0, count - start).join('');
          }
        }
        displayed = count;
      }
      if (count < length) frame = requestAnimationFrame(reveal);
      else speech.classList.remove('is-streaming');
    }
    frame = requestAnimationFrame(reveal);
  };
}

function setupWorkflowZoom(demo) {
  const preview = demo.querySelector('[data-workflow-preview]');
  if (!preview) return;
  const dialog = demo.closest('section').querySelector('.workflow-zoom');
  const pane = dialog.querySelector('.workflow-zoom-content');
  const image = pane.querySelector('img');
  const zoomOut = dialog.querySelector('[data-workflow-zoom-out]');
  const zoomIn = dialog.querySelector('[data-workflow-zoom-in]');
  const scales = [1, 1.5, 2, 3, 4];
  let level = 0;

  function setZoom(next) {
    const ratio = scales[next] / scales[level];
    const x = (pane.scrollLeft + pane.clientWidth / 2) * ratio - pane.clientWidth / 2;
    const y = (pane.scrollTop + pane.clientHeight / 2) * ratio - pane.clientHeight / 2;
    level = next;
    image.style.width = scales[level] * 100 + '%';
    pane.scrollTo(x, y);
    zoomOut.disabled = level === 0;
    zoomIn.disabled = level === scales.length - 1;
  }

  zoomOut.addEventListener('click', () => setZoom(level - 1));
  zoomIn.addEventListener('click', () => setZoom(level + 1));
  preview.addEventListener('click', event => {
    if (!preview.hasAttribute('href') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    image.src = preview.href;
    dialog.showModal();
    setZoom(0);
    pane.scrollTo(0, 0);
  });

  return source => {
    if (source === 'pumping-workflow-events.jpg') preview.href = source;
    else preview.removeAttribute('href');
  };
}

function setupGifDemo(demo) {
  const image = demo.querySelector('img');
  const video = demo.querySelector('[data-chapter-video]');
  const imageAlt = image.alt;
  const camera = demo.querySelector('.teaching-camera');
  const viewport = camera?.parentElement ?? image;
  const steps = [...demo.querySelectorAll('.demo-steps li')];
  const buttons = steps.map(step => step.querySelector('button'));
  const narrate = setupNarration(demo, buttons);
  const updateWorkflowPreview = setupWorkflowZoom(demo);
  const keepStep = demo.hasAttribute('data-keep-step') || buttons.some(button => button.dataset.still);
  const autoplaySteps = buttons.flatMap((button, index) => button.hasAttribute('data-manual-step') ? [] : [index]);
  const galleries = new Map([...demo.querySelectorAll('[data-still-gallery]')].map(element => {
    const step = buttons.findIndex(button => button.getAttribute('aria-controls') === element.dataset.stillGallery);
    return [step, {element, frames:[...element.querySelectorAll('button')]}];
  }));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let activeStep = 0;
  let activeFrame = 0;
  let activeSlide = buttons[0];
  let nextSlide;
  let startFocus;
  let resetFocus;
  let requestedVideoPlayback = false;

  function videoInView() {
    const {top, bottom, height} = video.getBoundingClientRect();
    const topbar = document.querySelector('.topbar').offsetHeight;
    return height > 0 && Math.min(bottom, innerHeight) - Math.max(top, topbar) >= height * .4;
  }

  function showSlide(index, frame = 0, userSelected = false) {
    clearTimeout(nextSlide);
    clearTimeout(startFocus);
    clearTimeout(resetFocus);
    activeStep = index;
    activeFrame = frame;
    activeSlide = galleries.get(index)?.frames[frame] ?? buttons[index];
    updateWorkflowPreview?.(activeSlide.dataset.still);
    if (video) {
      const clip = activeSlide.dataset.video;
      image.hidden = Boolean(clip);
      video.hidden = !clip;
      if (clip) {
        if (userSelected) requestedVideoPlayback = true;
        if (video.getAttribute('src') !== clip) video.src = clip;
        else if (userSelected) video.currentTime = 0;
        slideLoaded();
        requestAnimationFrame(() => {
          if (activeSlide.dataset.video !== clip) return;
          if (videoInView() && (!reducedMotion.matches || requestedVideoPlayback)) {
            video.play().catch(() => {});
          } else video.pause();
        });
        return;
      }
      requestedVideoPlayback = false;
      video.pause();
    }
    const extension = visible && !reducedMotion.matches ? 'gif' : 'jpg';
    const {still, gif, alt} = activeSlide.dataset;
    image.alt = alt ?? imageAlt;
    if (still && image.src === new URL(still, document.baseURI).href && image.complete && image.naturalWidth) {
      slideLoaded();
    } else {
      image.src = still ?? `${gif}.${extension}`;
    }
  }

  function slideLoaded() {
    const slide = activeSlide;
    if (!slide.dataset.video && image.currentSrc !== image.src) return;
    const gallery = galleries.get(activeStep);
    galleries.forEach(({element}, index) => { element.hidden = index !== activeStep; });
    gallery?.frames.forEach((button, index) => button.setAttribute('aria-pressed', String(index === activeFrame)));
    showDemoStep(steps, activeStep);
    narrate?.(buttons[activeStep].dataset.narration, visible && !reducedMotion.matches, activeStep);
    if (camera) {
      const frame = visible || slide.dataset.still ? (slide.dataset.focus ?? 'overview') : 'overview';
      const focusDelay = visible && !reducedMotion.matches ? Number(slide.dataset.focusDelay ?? 0) : 0;
      camera.dataset.frame = focusDelay ? 'overview' : frame;
      if (focusDelay) {
        startFocus = setTimeout(() => { camera.dataset.frame = frame; }, focusDelay);
      }
    }
    const autoplayIndex = autoplaySteps.indexOf(activeStep);
    if (slide.dataset.video || !visible || reducedMotion.matches || autoplayIndex === -1) return;
    clearTimeout(nextSlide);
    if (camera && slide.dataset.focusReset) {
      resetFocus = setTimeout(() => { camera.dataset.frame = 'overview'; }, Number(slide.dataset.focusReset));
    }
    nextSlide = setTimeout(() => {
      if (gallery && activeFrame + 1 < gallery.frames.length) showSlide(activeStep, activeFrame + 1);
      else showSlide(autoplaySteps[(autoplayIndex + 1) % autoplaySteps.length]);
    }, Number(slide.dataset.duration));
  }
  image.addEventListener('load', () => { if (!activeSlide.dataset.video) slideLoaded(); });
  video?.addEventListener('ended', () => {
    const index = autoplaySteps.indexOf(activeStep);
    if (activeSlide.dataset.video && videoInView() && !reducedMotion.matches && index !== -1) {
      showSlide(autoplaySteps[(index + 1) % autoplaySteps.length]);
    }
  });
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    viewport.scrollIntoView({block:keepStep ? 'center' : 'nearest', behavior:'instant'});
    showSlide(index, 0, true);
  }));
  galleries.forEach(({frames}, step) => {
    frames.forEach((button, index) => button.addEventListener('click', () => showSlide(step, index)));
  });
  reducedMotion.addEventListener('change', () => showSlide(activeStep, activeFrame));

  new IntersectionObserver(([entry]) => {
    const nowVisible = entry.intersectionRatio >= .4;
    if (nowVisible === visible) return;
    visible = nowVisible;
    showSlide(visible || keepStep || narrate ? activeStep : 0, activeFrame);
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
  const viewport = phone.parentElement;
  const visual = viewport.parentElement;
  const chart = demo.querySelector('.finish-chart');
  const chartButton = demo.querySelector('[data-finish-chart]');
  const reminderButton = demo.querySelector('[data-finish-reminder]');
  const steps = [...demo.querySelectorAll('.demo-steps li')];
  const buttons = steps.map(step => step.querySelector('button'));
  const chapterButtons = buttons.filter(button => button !== chartButton && button !== reminderButton);
  const reminderStep = buttons.indexOf(reminderButton);
  const narrate = setupNarration(demo, buttons);
  let narratedStep;
  const status = demo.querySelector('.demo-status');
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
  let cameraTarget;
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

  new ResizeObserver(() => {
    phone.style.setProperty('--phone-scale', viewport.clientWidth / width);
    setCamera(cameraTarget);
  }).observe(viewport);
  function send(type, step) {
    frame.contentWindow.postMessage({type, step}, origin);
  }

  function setCamera(target) {
    cameraTarget = target;
    let zoom = 1;
    let x = 0;
    let y = 0;
    let expansion = 0;
    if (target && !reducedMotion.matches) {
      const inset = 12;
      const scale = viewport.clientWidth / width;
      const padding = getComputedStyle(visual);
      const available = visual.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight);
      const extra = Math.max(0, Math.min(44, available - viewport.clientWidth)) / scale;
      // Widen the frame where space allows so broad charts stay readable in close-up.
      zoom = Math.max(1, Math.min(target.zoom, (width + extra - inset * 2) / target.width, (height - inset * 2) / target.height));
      const expandedWidth = Math.min(extra, width * (zoom - 1));
      expansion = expandedWidth * scale;
      const offset = (center, size, extraSize = 0) =>
        Math.min(-extraSize / 2, Math.max(size * (1 - zoom) + extraSize / 2, size / 2 - center * zoom));
      x = offset(target.x + target.width / 2, width, expandedWidth);
      y = offset(target.y + target.height / 2, height);
    }
    phone.style.setProperty('--camera-expansion', expansion + 'px');
    frame.style.setProperty('--camera-zoom', zoom);
    frame.style.setProperty('--camera-x', x + 'px');
    frame.style.setProperty('--camera-y', y + 'px');
  }
  reducedMotion.addEventListener('change', () => {
    setCamera();
    start();
  });

  function showStep(index) {
    showDemoStep(steps, index);
    if (!buttons[index] || narratedStep === index) return;
    narratedStep = index;
    narrate?.(buttons[index].dataset.narration, !reducedMotion.matches, index);
  }

  function showChart(visible) {
    demo.classList.toggle('is-chart-visible', visible);
    chart.hidden = !visible;
    if (visible) showStep(buttons.indexOf(chartButton));
  }

  function stop() {
    setCamera();
    if (ready) send('report-demo-stop');
    playing = false;
  }

  function start() {
    if (!ready || !visible || !chart.hidden || narratedStep === reminderStep ||
        (requestedStep === undefined && (playing || reducedMotion.matches))) return;
    playing = true;
    status.hidden = true;
    send('report-demo-play', requestedStep);
    requestedStep = undefined;
  }

  function requestStep(index) {
    requestedStep = index;
    showChart(false);
    showStep(index);
    phone.scrollIntoView({block:'nearest', behavior:'instant'});
    if (visible) start();
  }
  chapterButtons.forEach((button, index) => button.addEventListener('click', () => requestStep(index)));
  reminderButton.addEventListener('click', () => {
    requestedStep = undefined;
    stop();
    showChart(false);
    showStep(reminderStep);
  });
  chartButton.addEventListener('click', () => {
    requestedStep = undefined;
    stop();
    showChart(true);
    chart.scrollIntoView({block:'nearest', behavior:'instant'});
  });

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
      if (chart.hidden) start();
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
        chapterButtons.forEach(button => { button.disabled = false; });
        if (chart.hidden && requestedStep === undefined && narratedStep !== reminderStep) showStep(0);
        start();
      }, 220);
    }
    if (type === 'report-demo-step' && playing) showStep(step);
    if (type === 'report-demo-complete') playing = false;
    if (type === 'report-demo-error') {
      stop();
      status.hidden = false;
      status.textContent = '演示未能继续，请刷新页面。';
    }
  });
}
