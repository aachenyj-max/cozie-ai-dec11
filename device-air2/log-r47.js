/* Air 2 log sheet: model-aware capacity and independently layered vessel fill. */
(function () {
  var MODEL_CAPACITY_ML = { 'Air 2': 180, air2: 180 };
  var ML_PER_OZ = 29.5735;
  const REPORT_CAPACITY_ML = 300;
  const reportAsset = name => './assets/report-milk/' + name + '.svg';
  const toMl = ounces => Math.round(ounces * ML_PER_OZ);

  function capacityMl() {
    var model = state.deviceModel || state.model || 'Air 2';
    return Number(state.bowlCapacityMl) || MODEL_CAPACITY_ML[model] || 180;
  }

  function isMetric(vessel) {
    return Boolean(vessel?.closest('.r47-metric-amount'));
  }

  function capacityOz(vessel) {
    return (isMetric(vessel) ? REPORT_CAPACITY_ML : capacityMl()) / ML_PER_OZ;
  }
  window.air2CapacityOz = capacityOz;

  function asset(name) {
    return r2Asset(name);
  }

  function vesselStyles(amount, capacity) {
    var fill = Math.max(0, Math.min(100, amount / capacity * 100));
    return {
      '--fill': fill.toFixed(2) + '%',
      '--fill-px': (139 * fill / 100).toFixed(2) + 'px',
      '--knob-top': ((100 - fill) * 1.49).toFixed(2) + 'px'
    };
  }

  function vessel(side, amount, reportEditor, singleSide, metric) {
    const capacity = metric ? REPORT_CAPACITY_ML / ML_PER_OZ : capacityOz();
    var safeAmount = Math.max(0, Math.min(reportEditor ? Math.round(capacity * 100) / 100 : capacity, Number(amount) || 0));
    var label = side === 'l' ? 'Left' : 'Right';
    var styles = Object.entries(vesselStyles(safeAmount, capacity)).map(function (entry) { return entry.join(':'); }).join(';');
    var control = reportEditor
      ? 'type="button" data-report-milk="' + side + '" role="slider" aria-label="' + label + ' milk amount" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="' + capacityOz().toFixed(2) + '" aria-valuenow="' + safeAmount.toFixed(2) + '"'
      : 'data-r47-milk="' + side + '" aria-label="Adjust ' + label.toLowerCase() + ' amount"';
    if (metric) {
      control += ' type="button" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="' + REPORT_CAPACITY_ML + '" aria-valuenow="' + toMl(safeAmount) + '" aria-valuetext="' + toMl(safeAmount) + ' mL"';
    }
    var number = reportEditor
      ? '<label class="v4-amount-number"><input type="number" name="' + side + '" aria-label="' + label + ' milk amount in ounces" inputmode="decimal" min="0" max="' + capacityOz().toFixed(2) + '" step="0.01" required value="' + safeAmount.toFixed(2) + '"><small>oz</small></label>'
      : '<p class="v4-amount-number">' + (metric ? toMl(safeAmount) + '<small>ml</small>' : safeAmount.toFixed(1) + '<small>oz</small>') + '</p>';
    const base = metric
      ? '<img class="r37-log-base" src="' + reportAsset('vessel-base') + '" alt="" draggable="false">' +
        '<img class="r47-metric-overlay" src="' + reportAsset('vessel-overlay') + '" alt="" draggable="false">' +
        '<span class="r47-metric-side" aria-hidden="true">' + side.toUpperCase() + '</span>' +
        '<img class="r47-metric-glint" src="' + reportAsset('vessel-glint') + '" alt="" draggable="false">'
      : '<img class="r37-log-base" src="' + asset(side === 'l' ? 'log-l.svg' : 'log-r.svg') + '" alt="" draggable="false">';
    const arrow = direction => metric ? reportAsset(direction) : asset('log-' + direction + '.svg');
    return '<div class="v4-vessel-wrap r47-log-wrap">' +
      '<div class="r37-log-vessel r47-log-' + side + '"' + (reportEditor ? '' : ' data-r47-vessel="' + side + '"') + ' style="' + styles + '">' +
        base + '<span class="r37-log-fill" aria-hidden="true"><img src="' + (metric ? reportAsset('milk') : asset('log-milk.svg')) + '" alt=""></span>' +
        (singleSide && !metric ? '<span class="r47-single-side-label" aria-hidden="true">' + side.toUpperCase() + '</span>' : '') +
        '<button ' + control + '>' +
          '<img src="' + arrow('up') + '" alt="">' +
          '<img src="' + arrow('down') + '" alt="">' +
        '</button>' +
      '</div>' + number + '</div>';
  }

  function measure(metric) {
    const tick = name => '<img src="' + reportAsset(name) + '" alt="">';
    const ticks = metric ? tick('tick').repeat(5) + tick('mid') + tick('tick').repeat(4) : '<i></i>'.repeat(10);
    const max = metric ? REPORT_CAPACITY_ML + 'ml' : capacityOz().toFixed(1) + ' oz';
    return '<div class="r47-measure" aria-label="Pump capacity scale"><b>' + max + '</b>' +
      '<span>' + ticks + '</span><b>0</b></div>';
  }

  window.air2LogAmounts = function (left, right, reportEditor, singleSide, metric = false) {
    var voiceIcon = reportEditor ? '' :
      '<button type="button" class="r47-voice-icon" aria-label="Voice input" title="Start voice input" aria-pressed="false">' +
      (metric ? '<span class="report-voice-art" aria-hidden="true"><span></span><img src="./assets/report-upgrade/voice-silk.svg" alt=""></span>' +
        '<span class="r47-voice-symbol report-voice-label" aria-hidden="true"><img src="./assets/report-upgrade/microphone.svg" alt="">Voice Input</span>' :
      '<span class="r47-voice-art" aria-hidden="true"><span class="r47-voice-art-base"></span><span class="r47-voice-art-top"></span><span class="r47-voice-art-center"></span><span class="r47-voice-art-left"></span><span class="r47-voice-art-bottom"></span></span>' +
      '<span class="r47-voice-symbol" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">' +
      '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg>' +
      '</span>' ) +
      '<span class="r47-voice-details" aria-hidden="true"><span class="r47-voice-bars">' +
      Array.from({length:12}, (_, index) =>
        '<i style="--bar-index:' + index + ';--bar-peak:' + (3 + Math.random() * 10).toFixed(1) +
        'px;--bar-fall:' + (3 + Math.random() * 5).toFixed(1) + 'px"></i>'
      ).join('') + '</span></span></button>' +
      '<span class="r47-voice-status" lang="zh-CN" role="status"></span>';
    const sides = singleSide ? [singleSide] : ['l', 'r'];
    const amounts = {l:left, r:right};
    const total = sides.reduce((sum, side) => sum + Math.max(0, Math.min(REPORT_CAPACITY_ML, toMl(amounts[side]))), 0);
    const summary = metric ? '<p class="report-entry-total"><span data-r47-total>' + total + '</span><small>ml</small></p>' : '';
    const vessels = sides.map(side => vessel(side, amounts[side], reportEditor, Boolean(singleSide), metric));
    return summary + '<div class="r47-log-amounts' + (metric ? ' r47-metric-amount' : '') + (singleSide ? ' r47-single-amount' : '') + '">' +
      vessels[0] + measure(metric) + (vessels[1] || '') + voiceIcon + '</div>';
  };
  window.air2PaintLogVessel = function (vessel, amount) {
    Object.entries(vesselStyles(amount, capacityOz(vessel))).forEach(function (entry) {
      vessel.style.setProperty(entry[0], entry[1]);
    });
  };

  function setLogAmount(vessel, value) {
    const capacity = capacityOz(vessel);
    const metric = isMetric(vessel);
    const amount = Math.max(0, Math.min(capacity, value));
    const rounded = metric ? toMl(amount) / ML_PER_OZ : Math.min(capacity, Math.round(amount * 10) / 10);
    const key = vessel.dataset.r47Vessel === 'l' ? 'milkL' : 'milkR';
    window.air2PaintLogVessel(vessel, rounded);
    if (state[key] === rounded) return false;
    state[key] = rounded;
    const label = vessel.parentNode.querySelector('.v4-amount-number');
    const displayed = metric ? toMl(rounded) : rounded.toFixed(1);
    label.firstChild.nodeValue = displayed;
    if (metric) {
      const control = vessel.querySelector('[data-r47-milk]');
      control.setAttribute('aria-valuenow', displayed);
      control.setAttribute('aria-valuetext', displayed + ' mL');
      const entry = vessel.closest('.report-entry');
      const total = [...entry.querySelectorAll('[data-r47-milk]')].reduce((sum, slider) =>
        sum + Number(slider.getAttribute('aria-valuenow')), 0);
      entry.querySelector('[data-r47-total]').textContent = total;
    }
    return true;
  }

  window.air2DragLogAmount = function (vessel, value) {
    if (setLogAmount(vessel, value)) document.dispatchEvent(new Event('air2-amount-change'));
  };

  function durationLabel(total) {
    var minutes = Math.floor(total / 60);
    var seconds = total % 60;
    return minutes + ' min' + (seconds ? ' ' + seconds + ' sec' : '');
  }

  function durationPicker(total) {
    var minutes = Math.floor(total / 60);
    var wheel = function (label, unit, max, value) {
      var rows = Array.from({length:max + 1}, function (_, i) {
        return '<div class="r47-wheel-option" data-r47-value="' + i + '">' +
          String(i).padStart(2, '0') + '<small>' + unit + '</small></div>';
      });
      return '<div class="r47-wheel" data-r47-wheel="' + unit + '" tabindex="0" role="spinbutton" aria-label="' +
        label + '" aria-valuemin="0" aria-valuemax="' + max + '" aria-valuenow="' + value + '" aria-valuetext="' + value + ' ' + unit + '">' +
        rows.join('') + '</div>';
    };
    return '<div class="r47-duration-picker">' +
      '<button type="button" class="v4-duration" data-r47-duration-toggle aria-expanded="false" aria-controls="r47-duration-wheels">' +
      '<span>Duration</span><b><span data-r47-duration-label>' + durationLabel(total) + '</span><img src="' + asset('log-chevron.svg') + '" alt=""></b></button>' +
      '<input type="hidden" data-session-log-duration value="' + total + '">' +
      '<div class="r47-duration-wheels" id="r47-duration-wheels" hidden>' +
      wheel('Minutes', 'min', Math.max(60, minutes), minutes) + wheel('Seconds', 'sec', 59, total % 60) + '</div></div>';
  }

  function updateWheel(wheel, value) {
    var previous = Number(wheel.getAttribute('aria-valuenow'));
    wheel.children[previous].classList.remove('is-selected');
    wheel.children[value].classList.add('is-selected');
    wheel.setAttribute('aria-valuenow', value);
    wheel.setAttribute('aria-valuetext', value + ' ' + wheel.dataset.r47Wheel);
    var picker = wheel.closest('.r47-duration-picker');
    var wheels = picker.querySelectorAll('[data-r47-wheel]');
    var total = Number(wheels[0].getAttribute('aria-valuenow')) * 60 + Number(wheels[1].getAttribute('aria-valuenow'));
    var input = picker.querySelector('[data-session-log-duration]');
    if (Number(input.value) === total) return;
    input.value = total;
    picker.querySelector('[data-r47-duration-label]').textContent = durationLabel(total);
    input.dispatchEvent(new Event('change', {bubbles:true}));
  }

  function scrollWheelTo(wheel, value) {
    var rowHeight = wheel.firstElementChild.offsetHeight;
    wheel.scrollTop = value * rowHeight;
    updateWheel(wheel, value);
  }

  let voiceSession;
  const voiceSilenceMs = 5000;
  const voiceInputFailed = '未识别到奶量，录入未成功。请重试。';

  function spokenNumber(value) {
    const digits = '零一二三四五六七八九';
    const scales = {十:10, 百:100, 千:1000, 万:10000};
    const normalized = value.replace(/点/g, '.').replace(/[零一二三四五六七八九]/g, digit => digits.indexOf(digit));
    if (!/[十百千万]/.test(normalized)) return Number(normalized);
    const [integer, fraction] = normalized.split('.');
    let total = 0, section = 0, lastScale = 1, number = '';
    for (const char of integer) {
      if (!Object.hasOwn(scales, char)) {
        number += char;
        continue;
      }
      lastScale = scales[char];
      if (char === '万') {
        total += (section + Number(number) || 1) * lastScale;
        section = 0;
      } else {
        section += Number(number || '1') * lastScale;
      }
      number = '';
    }
    // Spoken shorthand such as 一百九 means 190, while 一百零九 means 109.
    const tailScale = number.length === 1 ? Math.max(1, lastScale / 10) : 1;
    return total + section + Number(number) * tailScale + Number(fraction ? '0.' + fraction : 0);
  }

  function spokenAmounts(transcript) {
    const text = transcript.normalize('NFKC').replace(/\s+/g, '')
      .replace(/两/g, '二').replace(/[〇○]/g, '零');
    const amounts = {};
    const entries = text.matchAll(/([左右])(?:侧|边|胸)?(?:的)?(?:奶量|乳量)?(?:是|为|有|[:：])?(-?[0-9零一二三四五六七八九十百千万]+(?:[.点][0-9零一二三四五六七八九]+)?)(毫升|ml|盎司|oz)?(?![0-9零一二三四五六七八九十百千万点]|\.[0-9零一二三四五六七八九])/gi);
    for (const [, side, spoken, unit] of entries) {
      const value = spoken.startsWith('-') ? -spokenNumber(spoken.slice(1)) : spokenNumber(spoken);
      amounts[side === '左' ? 'l' : 'r'] = {value, unit};
    }
    return amounts;
  }

  function voiceStatus(button, message, showToast = false) {
    const status = button.parentElement?.querySelector('.r47-voice-status');
    if (!status) return;
    status.parentElement.querySelector('.r47-voice-toast')?.remove();
    status.textContent = message;
    if (!showToast) return;
    const toast = document.createElement('span');
    toast.className = 'r47-voice-toast';
    toast.dataset.nodeId = '11949:82889';
    toast.lang = status.lang;
    toast.setAttribute('aria-hidden', 'true');
    toast.textContent = message;
    status.after(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function closeVoice(message = '', toast = false) {
    const voice = voiceSession;
    if (!voice) return;
    voiceSession = null;
    clearTimeout(voice.timer);
    voice.button.setAttribute('aria-pressed', 'false');
    voice.button.title = 'Start voice input';
    voiceStatus(voice.button, message, toast);
    if (!voice.ended) voice.recognition.abort();
  }

  function applyVoice(voice) {
    if (voiceSession !== voice || !voice.sheet.isConnected) return;
    const metric = isMetric(voice.button);
    const mlLimit = metric ? REPORT_CAPACITY_ML : capacityMl();
    const ozLimit = (mlLimit / ML_PER_OZ).toFixed(1);
    let updated = false;
    let overLimit = false;
    for (const [side, {value, unit}] of Object.entries(spokenAmounts(voice.transcript))) {
      const vessel = voice.sheet.querySelector('.r47-log-' + side);
      if (!vessel) continue;
      if (!Number.isFinite(value) || value < 0) continue;
      const milliliters = unit ? /^(毫升|ml)$/i.test(unit) : metric;
      const ounces = milliliters ? value / ML_PER_OZ : value;
      const limit = milliliters ? mlLimit : metric ? mlLimit / ML_PER_OZ : Number(ozLimit);
      if (value > limit) {
        overLimit = true;
        continue;
      }
      setLogAmount(vessel, ounces);
      updated = true;
    }
    if (updated) document.dispatchEvent(new Event('air2-amount-change'));
    if (overLimit) closeVoice(`单侧奶量上限为 ${metric ? mlLimit + ' mL' : ozLimit + ' oz（' + mlLimit + ' mL）'}`, true);
    else if (!updated) closeVoice(voiceInputFailed, true);
    else closeVoice();
  }

  function finishVoice(voice) {
    if (voice.finishing) return;
    voice.finishing = true;
    clearTimeout(voice.timer);
    voice.button.setAttribute('aria-pressed', 'false');
    if (voice.ended) {
      applyVoice(voice);
      return;
    }
    voiceStatus(voice.button, '正在应用奶量…');
    // stop() can deliver one more final result before the end event.
    voice.timer = setTimeout(() => applyVoice(voice), 1500);
    try { voice.recognition.stop(); } catch (_) { applyVoice(voice); }
  }

  function startVoice(button) {
    const SpeechRecognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognizer) {
      voiceStatus(button, '当前浏览器不支持语音识别，请拖动调整奶量。');
      return;
    }
    const recognition = new SpeechRecognizer();
    const voice = {button, sheet:button.closest('.r47-log'), recognition, transcript:''};
    voiceSession = voice;
    voiceStatus(button, '正在连接麦克风…');
    button.title = 'Stop voice input and apply';
    button.setAttribute('aria-pressed', 'true');
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = true;
    const current = () => voiceSession === voice && voice.sheet.isConnected;
    const waitForSilence = () => {
      clearTimeout(voice.timer);
      voice.timer = setTimeout(() => {
        if (current()) finishVoice(voice);
      }, voiceSilenceMs);
    };
    voice.timer = setTimeout(() => closeVoice('麦克风未就绪，请检查浏览器权限。'), 15000);
    recognition.onaudiostart = () => {
      if (!current() || voice.finishing) return;
      voiceStatus(button, '再点一次、说「结束」，或停说 5 秒');
      if (!voice.speaking) waitForSilence();
    };
    recognition.onspeechstart = () => {
      if (!current() || voice.finishing) return;
      voice.speaking = true;
      voice.detectedSpeech = true;
      clearTimeout(voice.timer);
    };
    recognition.onspeechend = () => {
      if (!current() || voice.finishing) return;
      voice.speaking = false;
      voice.detectedSpeech = true;
      waitForSilence();
    };
    recognition.onresult = event => {
      if (!current()) return;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) voice.transcript += ' ' + result[0].transcript;
      }
      if (/(?:结束(?:录音|录入)?|停止录音)[\s，。！？、,.!?]*$/.test(voice.transcript)) finishVoice(voice);
      else if (!voice.finishing && !voice.detectedSpeech) waitForSilence();
    };
    recognition.onend = () => {
      if (!current()) return;
      voice.ended = true;
      if (voice.finishing) applyVoice(voice);
      else if (voice.transcript.trim()) {
        if (voice.speaking) waitForSilence();
        button.setAttribute('aria-pressed', 'false');
        button.title = 'Apply recognized amounts';
        voiceStatus(button, '录音已停止，即将应用奶量。');
      } else {
        closeVoice(voiceInputFailed, true);
      }
    };
    recognition.onnomatch = () => {
      if (current() && !voice.transcript.trim()) closeVoice(voiceInputFailed, true);
    };
    recognition.onerror = event => {
      if (!current()) return;
      if (event.error === 'no-speech') {
        if (!voice.transcript.trim()) closeVoice(voiceInputFailed, true);
        return;
      }
      const messages = {
        'not-allowed':'请允许浏览器使用麦克风后重试。',
        'service-not-allowed':'当前浏览器的语音识别服务不可用。',
        'audio-capture':'未检测到可用麦克风。',
        'network':'语音识别连接失败，请重试。',
        'aborted':''
      };
      closeVoice(messages[event.error] ?? '语音识别暂不可用。');
    };
    try { recognition.start(); } catch (_) { closeVoice('语音识别暂不可用。'); }
  }

  new MutationObserver(() => {
    if (voiceSession && !voiceSession.sheet.isConnected) closeVoice();
  }).observe(document.getElementById('demo'), {childList:true, subtree:true});

  document.addEventListener('click', function (event) {
    const voiceButton = event.target.closest('.r47-voice-icon');
    if (voiceButton) {
      if (voiceSession?.button === voiceButton) finishVoice(voiceSession);
      else {
        closeVoice();
        startVoice(voiceButton);
      }
      return;
    }

    var toggle = event.target.closest('[data-r47-duration-toggle]');
    if (toggle) {
      var panel = document.getElementById(toggle.getAttribute('aria-controls'));
      var opening = panel.hidden;
      panel.hidden = !opening;
      toggle.setAttribute('aria-expanded', String(opening));
      if (opening) {
        panel.querySelectorAll('[data-r47-wheel]').forEach(function (wheel) {
          scrollWheelTo(wheel, Number(wheel.getAttribute('aria-valuenow')));
        });
        var sheet = toggle.closest('.r47-log');
        var overflow = panel.getBoundingClientRect().bottom - sheet.getBoundingClientRect().bottom;
        if (overflow > 0) sheet.scrollTop += overflow;
      }
      return;
    }
    var option = event.target.closest('.r47-wheel-option');
    if (option) scrollWheelTo(option.parentNode, Number(option.dataset.r47Value));
  });

  document.addEventListener('scroll', function (event) {
    var wheel = event.target;
    if (!wheel.matches?.('[data-r47-wheel]') || !wheel.clientHeight) return;
    var value = Math.round(wheel.scrollTop / wheel.firstElementChild.offsetHeight);
    updateWheel(wheel, Math.max(0, Math.min(wheel.children.length - 1, value)));
  }, true);

  document.addEventListener('keydown', function (event) {
    const slider = event.target.closest('.r47-metric-amount [data-r47-milk]');
    if (slider) {
      const amount = Number(slider.getAttribute('aria-valuenow'));
      const changes = {ArrowUp:amount + 1, ArrowRight:amount + 1, ArrowDown:amount - 1, ArrowLeft:amount - 1, Home:0, End:REPORT_CAPACITY_ML};
      if (!Object.hasOwn(changes, event.key)) return;
      event.preventDefault();
      window.air2DragLogAmount(slider.closest('[data-r47-vessel]'), changes[event.key] / ML_PER_OZ);
      return;
    }
    var wheel = event.target.closest('[data-r47-wheel]');
    if (!wheel) return;
    var value = Number(wheel.getAttribute('aria-valuenow'));
    var max = wheel.children.length - 1;
    switch (event.key) {
      case 'ArrowUp': value--; break;
      case 'ArrowDown': value++; break;
      case 'Home': value = 0; break;
      case 'End': value = max; break;
      default: return;
    }
    event.preventDefault();
    scrollWheelTo(wheel, Math.max(0, Math.min(max, value)));
  });

  window.v4Log = function () {
    var left = Number(state.milkL || 0);
    var right = Number(state.milkR || 0);
    var session = window.Air2Report?.pendingLog?.();
    return '<div class="v4-overlay"><section class="v4-log r2-log r47-log" role="dialog" aria-modal="true" aria-labelledby="r47-log-title">' +
      '<button class="v4-circle close" data-v4="control"><img src="' + asset('log-close.svg') + '" alt="Close"></button>' +
      '<h1 id="r47-log-title">Log Pumping Amount</h1><p class="v4-log-date">' + (session ? session.date : 'Apr 1, 9:41 AM') + '</p>' +
      window.air2LogAmounts(left, right, false, session?.singleSide) +
      (session
        ? '<div class="r47-duration-picker"><div class="v4-duration"><span>Duration</span><b>' + durationLabel(session.duration) + '</b></div></div>'
        : durationPicker(1200)) +
      '<button class="v4-start v4-save" data-v4="save">Save</button>' +
    '</section></div>';
  };

  document.addEventListener('click', function (event) {
    var control = event.target.closest('[data-r47-milk]');
    if (!control) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    /* Values are adjusted by vertical drag; a tap is inert. */
  }, true);

  /* review-state intentionally freezes v4View; repaint the open log review once. */
  if (state.reviewFrozen && state.modal === 'log') {
    root.innerHTML = v4Control() + window.v4Log();
  }
}());


/* R49: direct pointer drag keeps the handle at the true milk surface. */
(function () {
  var drag;
  document.addEventListener("pointerdown", function (event) {
    var vessel = event.target.closest("[data-r47-vessel]");
    if (drag || event.button !== 0 || !vessel) return;
    event.preventDefault(); event.stopImmediatePropagation();
    var key = vessel.dataset.r47Vessel === "l" ? "milkL" : "milkR";
    drag = { vessel, id: event.pointerId, y: event.clientY, start: Number(state[key]) || 0,
      range: vessel.querySelector(".r37-log-base").getBoundingClientRect().height || 149 };
    vessel.setPointerCapture(event.pointerId);
  }, true);
  document.addEventListener("pointermove", function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    window.air2DragLogAmount(drag.vessel, drag.start - (event.clientY - drag.y) / drag.range * window.air2CapacityOz(drag.vessel));
  }, true);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    document.addEventListener(type, function (event) {
      if (drag && event.pointerId === drag.id) drag = null;
    }, true);
  }
}());
