(function () {
  'use strict';

  window.HanNgu = window.HanNgu || {};

  var cachedVoice = null;
  var dialogueToken = 0;
  var audioCtx = null;

  function pickChineseVoice() {
    if (!('speechSynthesis' in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    var preferred = voices.filter(function (v) {
      return /^zh[-_]CN/i.test(v.lang);
    });
    if (preferred.length) return preferred[0];

    var anyZh = voices.filter(function (v) {
      return /^zh/i.test(v.lang) || /chinese|mandarin|普通话|中文/i.test(v.name);
    });
    return anyZh.length ? anyZh[0] : null;
  }

  function refreshVoice() {
    cachedVoice = pickChineseVoice();
  }

  if ('speechSynthesis' in window) {
    refreshVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoice);
    } else {
      window.speechSynthesis.onvoiceschanged = refreshVoice;
    }
  }

  function stop() {
    dialogueToken++;
    if ('speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
    }
  }

  function speak(text, opts) {
    opts = opts || {};
    if (!text) return;
    if (!('speechSynthesis' in window)) {
      if (window.HanNgu.App && window.HanNgu.App.toast) {
        window.HanNgu.App.toast('Trình duyệt không hỗ trợ đọc phát âm (Web Speech API).');
      }
      if (opts.onEnd) opts.onEnd();
      return;
    }

    stop();

    var storeRate = 0.9;
    if (window.HanNgu.Store) {
      var st = window.HanNgu.Store.getState();
      if (st && st.settings && typeof st.settings.speechRate === 'number') {
        storeRate = st.settings.speechRate;
      }
    }

    var utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = typeof opts.rate === 'number' ? opts.rate : storeRate;
    if (!cachedVoice) refreshVoice();
    if (cachedVoice) utter.voice = cachedVoice;

    utter.onend = function () {
      if (opts.onEnd) opts.onEnd();
    };
    utter.onerror = function () {
      if (opts.onEnd) opts.onEnd();
    };

    try {
      window.speechSynthesis.speak(utter);
    } catch (e) {
      if (opts.onEnd) opts.onEnd();
    }
  }

  function playDialogue(lines, onLineStart, onDone) {
    stop();
    if (!lines || !lines.length) {
      if (onDone) onDone();
      return;
    }
    var token = ++dialogueToken;
    var idx = 0;

    function next() {
      if (token !== dialogueToken) return;
      if (idx >= lines.length) {
        if (onDone) onDone();
        return;
      }
      var currentIdx = idx;
      var line = lines[idx++];
      if (onLineStart) onLineStart(currentIdx);

      if (!('speechSynthesis' in window)) {
        setTimeout(next, 1400);
        return;
      }

      var storeRate = 0.9;
      if (window.HanNgu.Store) {
        var st = window.HanNgu.Store.getState();
        if (st && st.settings && typeof st.settings.speechRate === 'number') {
          storeRate = st.settings.speechRate;
        }
      }

      var utter = new SpeechSynthesisUtterance(line.hanzi);
      utter.lang = 'zh-CN';
      utter.rate = storeRate;
      if (!cachedVoice) refreshVoice();
      if (cachedVoice) utter.voice = cachedVoice;

      utter.onend = function () {
        if (token !== dialogueToken) return;
        setTimeout(next, 420);
      };
      utter.onerror = function () {
        if (token !== dialogueToken) return;
        setTimeout(next, 420);
      };
      window.speechSynthesis.speak(utter);
    }

    next();
  }

  function playSfx(type) {
    if (window.HanNgu.Store) {
      var st = window.HanNgu.Store.getState();
      if (st && st.settings && st.settings.sfx === false) return;
    }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var now = audioCtx.currentTime;

      function tone(freq, start, dur, vol, wave) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(vol || 0.08, now + start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      }

      if (type === 'flip') {
        tone(520, 0, 0.07, 0.035, 'triangle');
      } else if (type === 'correct') {
        tone(587.33, 0, 0.14, 0.07, 'sine');
        tone(880, 0.09, 0.22, 0.08, 'sine');
      } else if (type === 'wrong') {
        tone(240, 0, 0.14, 0.07, 'triangle');
        tone(195, 0.1, 0.2, 0.07, 'triangle');
      } else if (type === 'complete') {
        tone(523.25, 0, 0.16, 0.07, 'sine');
        tone(659.25, 0.11, 0.16, 0.07, 'sine');
        tone(783.99, 0.22, 0.3, 0.08, 'sine');
      }
    } catch (e) {
      // AudioContext blocked or unsupported
    }
  }

  window.HanNgu.Audio = {
    speak: speak,
    stop: stop,
    playDialogue: playDialogue,
    playSfx: playSfx
  };
})();
