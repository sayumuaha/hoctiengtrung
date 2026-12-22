(function () {
  'use strict';

  window.HanNgu = window.HanNgu || {};

  var DATA = window.HanNgu.DATA;
  var UTILS = window.HanNgu.UTILS;
  var Store = window.HanNgu.Store;
  var Audio = window.HanNgu.Audio;
  var Writer = window.HanNgu.Writer;

  var VIEW_META = {
    dashboard: { title: 'Tổng quan', subtitle: 'Học tiếng Trung theo cách trực quan & bền vững' },
    flashcards: { title: 'Flashcard thông minh', subtitle: 'Ôn tập lặp lại ngắt quãng (SRS) kèm màu thanh điệu' },
    writing: { title: 'Tập viết chữ Hán', subtitle: 'Luyện nét chữ trên ô Mễ tự cách (米字格)' },
    quiz: { title: 'Luyện tập trắc nghiệm', subtitle: 'Kiểm tra từ vựng, nghe hiểu và nhận diện thanh điệu' },
    pinyin: { title: 'Phát âm Pinyin', subtitle: 'Làm chủ 4 thanh điệu, 21 thanh mẫu và vận mẫu' },
    dictionary: { title: 'Từ điển & Hội thoại', subtitle: 'Tra cứu nhanh & luyện nghe hội thoại thực tế' }
  };

  var appState = {
    view: 'dashboard',
    // Flashcards
    fcFilter: 'all', // all | due | bookmarked | hsk1 | hsk2 | topic:<id>
    fcDeck: [],
    fcIndex: 0,
    fcFlipped: false,
    // Writing
    wrTopic: 'all',
    wrHsk: 'all',
    wrSearch: '',
    wrWordId: null,
    wrCharIndex: 0,
    wrShowGuide: true,
    wrInkColor: '#1C1917',
    wrBrushSize: 12,
    wrCanvas: null,
    // Quiz
    qzPhase: 'setup', // setup | playing | summary
    qzMode: 'hanzi-vi', // hanzi-vi | vi-hanzi | listening | tone
    qzTopic: 'all',
    qzHsk: 'all',
    qzShowPinyinHint: false,
    qzQuestions: [],
    qzIndex: 0,
    qzSelected: null,
    qzCorrectCount: 0,
    qzWrongList: [],
    // Pinyin
    pyTab: 'initials', // initials | finals
    pySelected: null,
    // Dictionary
    dictTab: 'vocab', // vocab | dialogues
    dictSearch: '',
    dictTopic: 'all',
    dictHsk: 'all',
    dictStatus: 'all',
    dictLimit: 60,
    dlgId: 'd1',
    dlgShowPinyin: true,
    dlgShowVi: true,
    dlgSpeakingIdx: -1,
    dlgIsPlaying: false
  };

  function el(id) {
    return document.getElementById(id);
  }

  function topicNameById(id) {
    for (var i = 0; i < DATA.TOPICS.length; i++) {
      if (DATA.TOPICS[i].id === id) return DATA.TOPICS[i].name;
    }
    return 'Khác';
  }

  function toast(msg) {
    var box = el('toastContainer');
    if (!box) return;
    var node = document.createElement('div');
    node.className = 'toast';
    node.textContent = msg;
    box.appendChild(node);
    setTimeout(function () {
      node.style.opacity = '0';
      node.style.transform = 'translateY(8px)';
      node.style.transition = 'all 0.2s ease';
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 220);
    }, 2600);
  }

  function applyThemeAndToneClasses() {
    var st = Store.getState();
    var theme = st.settings.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    var sun = el('themeIconSun');
    var moon = el('themeIconMoon');
    if (sun && moon) {
      sun.hidden = theme === 'dark';
      moon.hidden = theme !== 'dark';
    }

    var toneOn = st.settings.toneColors !== false;
    document.body.classList.toggle('no-tone-colors', !toneOn);
    var toneBtn = el('toggleToneBtn');
    if (toneBtn) toneBtn.classList.toggle('is-active', toneOn);

    if (appState.wrCanvas) {
      appState.wrCanvas.render();
    }
  }

  function updateHeaderStats() {
    var s = Store.getSummaryStats();
    var stEl = el('headerStreak');
    var xpEl = el('headerXp');
    var dueBadge = el('navDueBadge');
    if (stEl) stEl.textContent = String(s.streak);
    if (xpEl) xpEl.textContent = String(s.xp);
    if (dueBadge) {
      dueBadge.textContent = String(s.dueCount);
      dueBadge.hidden = s.dueCount <= 0;
    }
  }

  function destroyWritingCanvas() {
    if (appState.wrCanvas) {
      appState.wrCanvas.destroy();
      appState.wrCanvas = null;
    }
  }

  function navigate(view, opts) {
    opts = opts || {};
    Audio.stop();
    appState.dlgIsPlaying = false;
    appState.dlgSpeakingIdx = -1;

    if (view !== 'writing') destroyWritingCanvas();
    if (!VIEW_META[view]) view = 'dashboard';
    appState.view = view;

    if (opts.fcFilter) {
      appState.fcFilter = opts.fcFilter;
      buildFlashcardDeck();
    }
    if (opts.wrWordId) {
      appState.wrWordId = opts.wrWordId;
      appState.wrCharIndex = 0;
    }
    if (opts.dictTab) {
      appState.dictTab = opts.dictTab;
    }

    var meta = VIEW_META[view];
    el('pageTitle').textContent = meta.title;
    el('pageSubtitle').textContent = meta.subtitle;

    document.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-view') === view);
    });

    if (location.hash !== '#' + view) {
      try {
        history.replaceState(null, '', '#' + view);
      } catch (e) {}
    }

    renderView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderView() {
    updateHeaderStats();
    var container = el('viewContainer');
    if (!container) return;

    switch (appState.view) {
      case 'dashboard': renderDashboard(container); break;
      case 'flashcards': renderFlashcards(container); break;
      case 'writing': renderWriting(container); break;
      case 'quiz': renderQuiz(container); break;
      case 'pinyin': renderPinyin(container); break;
      case 'dictionary': renderDictionary(container); break;
      default: renderDashboard(container);
    }
  }

  // ==================== DASHBOARD ====================
  function renderDashboard(container) {
    var s = Store.getSummaryStats();
    var goalPct = Math.min(100, Math.round((s.todayReviewed / Math.max(1, s.dailyGoal)) * 100));
    var r = 38;
    var circ = 2 * Math.PI * r;
    var dashOffset = circ * (1 - goalPct / 100);

    var ctaText = s.dueCount > 0
      ? 'Ôn ngay ' + s.dueCount + ' thẻ đến hạn'
      : 'Bắt đầu học Flashcard';
    var ctaFilter = s.dueCount > 0 ? 'due' : 'all';

    var hsk1 = Store.getHskStats(1);
    var hsk2 = Store.getHskStats(2);

    var hskCardsHtml = [
      { level: 1, title: 'HSK 1 (HSK 2.0)', desc: '150 từ nhập môn giao tiếp cơ bản', st: hsk1, color: 'var(--jade)', badge: 'badge-jade' },
      { level: 2, title: 'HSK 2 (HSK 2.0)', desc: '150 từ sơ cấp mở rộng (tổng 300 từ)', st: hsk2, color: 'var(--primary)', badge: 'badge-primary' }
    ].map(function (h) {
      return (
        '<div class="hsk-card">' +
          '<div class="hsk-card-head">' +
            '<div>' +
              '<h3 class="hsk-card-title">' + h.title + '</h3>' +
              '<p class="hsk-card-sub">' + h.desc + '</p>' +
            '</div>' +
            '<span class="badge ' + h.badge + '">' + h.st.mastered + '/' + h.st.total + ' thuộc</span>' +
          '</div>' +
          '<div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + h.st.pct + '%;background:' + h.color + ';"></div></div>' +
            '<div class="topic-meta" style="margin-top:6px;">' +
              '<span>' + h.st.pct + '% hoàn thành</span>' +
              '<span>' + h.st.learning + ' đang học</span>' +
            '</div>' +
          '</div>' +
          '<div class="btn-row">' +
            '<button class="btn btn-primary btn-sm" type="button" data-hsk-flash="' + h.level + '">Học Flashcard</button>' +
            '<button class="btn btn-secondary btn-sm" type="button" data-hsk-quiz="' + h.level + '">Làm Quiz HSK ' + h.level + '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    var topicsHtml = DATA.TOPICS.map(function (t) {
      var ts = Store.getTopicStats(t.id);
      return (
        '<button class="topic-card" type="button" data-open-topic="' + t.id + '">' +
          '<div class="topic-card-top">' +
            '<div class="topic-hanzi-badge">' + UTILS.escapeHtml(t.hanzi) + '</div>' +
            '<span class="badge ' + (ts.pct === 100 ? 'badge-jade' : '') + '">' + ts.mastered + '/' + ts.total + ' thuộc</span>' +
          '</div>' +
          '<div>' +
            '<h3>' + UTILS.escapeHtml(t.name) + '</h3>' +
            '<p>' + UTILS.escapeHtml(t.desc) + '</p>' +
          '</div>' +
          '<div>' +
            '<div class="progress-track"><div class="progress-fill" style="width:' + ts.pct + '%"></div></div>' +
            '<div class="topic-meta" style="margin-top:6px;">' +
              '<span>' + ts.pct + '% hoàn thành</span>' +
              '<span>' + ts.learning + ' đang học</span>' +
            '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    container.innerHTML =
      '<section class="hero-banner">' +
        '<div>' +
          '<div class="hero-eyebrow">汉语学堂 · HSK 1–2</div>' +
          '<h2>Chào mừng đến với Hán Ngữ Studio</h2>' +
          '<p>Hôm nay bạn đã ôn tập <strong>' + s.todayReviewed + '/' + s.dailyGoal + '</strong> thẻ từ vựng. Duy trì chuỗi học mỗi ngày để nhớ mặt chữ và thanh điệu bền lâu hơn.</p>' +
          '<div class="btn-row">' +
            '<button class="btn btn-primary btn-lg" type="button" id="heroStartBtn">' + ctaText + '</button>' +
            '<button class="btn btn-secondary btn-lg" type="button" id="heroQuizBtn">Làm bài kiểm tra</button>' +
          '</div>' +
        '</div>' +
        '<div class="goal-ring-box">' +
          '<div class="goal-ring-wrap">' +
            '<svg width="92" height="92" viewBox="0 0 92 92">' +
              '<circle cx="46" cy="46" r="' + r + '" fill="none" stroke="var(--muted)" stroke-width="8"></circle>' +
              '<circle cx="46" cy="46" r="' + r + '" fill="none" stroke="var(--jade)" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + dashOffset.toFixed(2) + '"></circle>' +
            '</svg>' +
            '<div class="goal-ring-center"><strong>' + goalPct + '%</strong><span>' + s.todayReviewed + '/' + s.dailyGoal + '</span></div>' +
          '</div>' +
          '<div class="goal-ring-label">Mục tiêu ngày</div>' +
        '</div>' +
      '</section>' +

      '<section class="stats-grid">' +
        '<div class="stat-card">' +
          '<div class="stat-card-icon" style="background:var(--primary-soft);color:var(--primary);">🔥</div>' +
          '<div><div class="stat-card-val">' + s.streak + ' ngày</div><div class="stat-card-label">Chuỗi học liên tiếp</div></div>' +
        '</div>' +
        '<div class="stat-card">' +
          '<div class="stat-card-icon" style="background:var(--gold-soft);color:var(--gold);">✦</div>' +
          '<div><div class="stat-card-val">' + s.xp + ' XP</div><div class="stat-card-label">Điểm kinh nghiệm</div></div>' +
        '</div>' +
        '<div class="stat-card">' +
          '<div class="stat-card-icon" style="background:var(--jade-soft);color:var(--jade);">✓</div>' +
          '<div><div class="stat-card-val">' + s.mastered + '/' + s.totalWords + '</div><div class="stat-card-label">Từ đã thành thạo</div></div>' +
        '</div>' +
        '<div class="stat-card">' +
          '<div class="stat-card-icon" style="background:var(--blue-soft);color:var(--blue);">◎</div>' +
          '<div><div class="stat-card-val">' + s.accuracy + '%</div><div class="stat-card-label">Độ chính xác Quiz</div></div>' +
        '</div>' +
      '</section>' +

      '<div class="section-header">' +
        '<h2>Lộ trình cấp độ HSK 2.0 (300 từ chuẩn)</h2>' +
        '<span class="muted-text">150 HSK 1 + 150 HSK 2</span>' +
      '</div>' +
      '<section class="hsk-grid">' + hskCardsHtml + '</section>' +

      '<div class="section-header">' +
        '<h2>Chủ đề từ vựng (' + DATA.TOPICS.length + ' bộ · ' + s.totalWords + ' từ)</h2>' +
        '<button class="btn btn-ghost btn-sm" type="button" id="dashOpenDictBtn">Xem toàn bộ từ điển →</button>' +
      '</div>' +
      '<section class="topics-grid">' + topicsHtml + '</section>' +

      '<div class="section-header"><h2>Luyện kỹ năng nhanh</h2></div>' +
      '<section class="quick-actions-grid">' +
        '<button class="quick-action-card" type="button" data-jump="writing">' +
          '<div class="stat-card-icon" style="background:var(--primary-soft);color:var(--primary);">笔</div>' +
          '<div><strong>Tập viết chữ Hán</strong><span>Luyện nét trên ô Mễ tự cách</span></div>' +
        '</button>' +
        '<button class="quick-action-card" type="button" data-jump="pinyin">' +
          '<div class="stat-card-icon" style="background:var(--jade-soft);color:var(--jade);">声</div>' +
          '<div><strong>Bảng phát âm Pinyin</strong><span>4 thanh điệu &amp; thanh/vận mẫu</span></div>' +
        '</button>' +
        '<button class="quick-action-card" type="button" data-jump-dlg="1">' +
          '<div class="stat-card-icon" style="background:var(--gold-soft);color:var(--gold);">话</div>' +
          '<div><strong>Hội thoại mẫu</strong><span>5 tình huống giao tiếp thực tế</span></div>' +
        '</button>' +
      '</section>';

    el('heroStartBtn').addEventListener('click', function () {
      navigate('flashcards', { fcFilter: ctaFilter });
    });
    el('heroQuizBtn').addEventListener('click', function () {
      navigate('quiz');
    });
    el('dashOpenDictBtn').addEventListener('click', function () {
      navigate('dictionary', { dictTab: 'vocab' });
    });
    container.querySelectorAll('[data-hsk-flash]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate('flashcards', { fcFilter: 'hsk' + btn.getAttribute('data-hsk-flash') });
      });
    });
    container.querySelectorAll('[data-hsk-quiz]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.qzHsk = btn.getAttribute('data-hsk-quiz');
        appState.qzTopic = 'all';
        appState.qzPhase = 'setup';
        navigate('quiz');
      });
    });
    container.querySelectorAll('[data-open-topic]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate('flashcards', { fcFilter: 'topic:' + btn.getAttribute('data-open-topic') });
      });
    });
    container.querySelectorAll('[data-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-jump'));
      });
    });
    container.querySelectorAll('[data-jump-dlg]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate('dictionary', { dictTab: 'dialogues' });
      });
    });
  }

  // ==================== FLASHCARDS ====================
  function buildFlashcardDeck() {
    var all = Store.getAllWords();
    var filter = appState.fcFilter;
    var deck;
    if (filter === 'due') {
      deck = Store.getDueWords();
    } else if (filter === 'bookmarked') {
      deck = all.filter(function (w) { return Store.isBookmarked(w.id); });
    } else if (filter === 'hsk1') {
      deck = all.filter(function (w) { return w.hsk === 1; });
    } else if (filter === 'hsk2') {
      deck = all.filter(function (w) { return w.hsk === 2; });
    } else if (filter.indexOf('topic:') === 0) {
      var tid = filter.slice(6);
      deck = all.filter(function (w) { return w.topic === tid; });
    } else {
      deck = all.slice();
    }
    appState.fcDeck = deck;
    appState.fcIndex = 0;
    appState.fcFlipped = false;
  }

  function renderFlashcards(container) {
    if (!appState.fcDeck.length) buildFlashcardDeck();
    var st = Store.getState();
    var showPinyinFront = !!st.settings.showPinyinOnCard;
    var dueCount = Store.getDueWords().length;
    var bmCount = st.bookmarks.length;

    var topicOptions = DATA.TOPICS.map(function (t) {
      var val = 'topic:' + t.id;
      return '<option value="' + val + '"' + (appState.fcFilter === val ? ' selected' : '') + '>' + UTILS.escapeHtml(t.name) + '</option>';
    }).join('');

    var filterBarHtml =
      '<div class="filter-bar">' +
        '<div class="chip-group">' +
          '<button class="chip ' + (appState.fcFilter === 'all' ? 'is-active' : '') + '" data-fc-filter="all" type="button">Tất cả</button>' +
          '<button class="chip ' + (appState.fcFilter === 'due' ? 'is-active' : '') + '" data-fc-filter="due" type="button">Cần ôn (' + dueCount + ')</button>' +
          '<button class="chip ' + (appState.fcFilter === 'bookmarked' ? 'is-active' : '') + '" data-fc-filter="bookmarked" type="button">Đã lưu (' + bmCount + ')</button>' +
          '<button class="chip ' + (appState.fcFilter === 'hsk1' ? 'is-active' : '') + '" data-fc-filter="hsk1" type="button">HSK 1</button>' +
          '<button class="chip ' + (appState.fcFilter === 'hsk2' ? 'is-active' : '') + '" data-fc-filter="hsk2" type="button">HSK 2</button>' +
        '</div>' +
        '<select class="select-input" id="fcTopicSelect" aria-label="Lọc theo chủ đề">' +
          '<option value="">Theo chủ đề...</option>' + topicOptions +
        '</select>' +
        '<label class="inline-toggle">' +
          '<span>Hiện Pinyin mặt trước</span>' +
          '<span class="switch"><input type="checkbox" id="fcPinyinToggle"' + (showPinyinFront ? ' checked' : '') + ' /><span class="switch-slider"></span></span>' +
        '</label>' +
      '</div>';

    var bodyHtml = '';
    if (!appState.fcDeck.length) {
      bodyHtml =
        '<div class="empty-state">' +
          '<div class="hanzi">空</div>' +
          '<h3>Chưa có thẻ nào trong bộ lọc này</h3>' +
          '<p class="muted-text" style="margin-bottom:14px;">Bạn có thể chuyển sang "Tất cả" hoặc lưu thêm từ vựng yêu thích.</p>' +
          '<button class="btn btn-primary" type="button" id="fcResetFilterBtn">Xem tất cả từ vựng</button>' +
        '</div>';
    } else {
      if (appState.fcIndex >= appState.fcDeck.length) appState.fcIndex = 0;
      if (appState.fcIndex < 0) appState.fcIndex = appState.fcDeck.length - 1;
      var word = appState.fcDeck[appState.fcIndex];
      var prog = Store.getWordProgress(word.id);
      var bookmarked = Store.isBookmarked(word.id);
      var statusBadge = prog.status === 'mastered'
        ? '<span class="badge badge-jade">Đã thuộc</span>'
        : prog.status === 'learning'
          ? '<span class="badge badge-gold">Đang học</span>'
          : '<span class="badge">Từ mới</span>';

      bodyHtml =
        '<div class="flashcard-stage">' +
          '<div class="fc-progress-row">' +
            '<span>Thẻ <strong>' + (appState.fcIndex + 1) + '</strong> / ' + appState.fcDeck.length + ' · ' + UTILS.escapeHtml(topicNameById(word.topic)) + '</span>' +
            '<div class="btn-row">' +
              statusBadge +
              (word.hsk ? '<span class="badge badge-primary">HSK ' + word.hsk + '</span>' : '<span class="badge badge-blue">Tự thêm</span>') +
            '</div>' +
          '</div>' +

          '<div class="flashcard-scene">' +
            '<div class="flashcard' + (appState.fcFlipped ? ' is-flipped' : '') + '" id="fcCard">' +
              '<!-- Front -->' +
              '<div class="flashcard-face flashcard-front">' +
                '<div class="fc-face-top">' +
                  '<span class="badge">' + UTILS.escapeHtml(word.wordType || 'Từ vựng') + '</span>' +
                  '<div class="fc-face-actions">' +
                    '<button class="icon-btn" type="button" id="fcSpeakBtn" title="Nghe phát âm (A)" aria-label="Nghe phát âm">🔊</button>' +
                    '<button class="icon-btn" type="button" id="fcSpeakSlowBtn" title="Nghe chậm" aria-label="Nghe chậm" style="font-size:12px;font-weight:700;">0.6×</button>' +
                    '<button class="icon-btn ' + (bookmarked ? 'is-active' : '') + '" type="button" id="fcBookmarkBtn" title="Lưu từ" aria-label="Lưu từ">' + (bookmarked ? '★' : '☆') + '</button>' +
                  '</div>' +
                '</div>' +
                '<div class="fc-front-center">' +
                  '<div class="hanzi fc-hanzi-big">' + UTILS.renderToneHanzi(word.hanzi, word.pinyin) + '</div>' +
                  (showPinyinFront ? '<div class="fc-front-pinyin">' + UTILS.renderTonePinyin(word.pinyin) + '</div>' : '') +
                '</div>' +
                '<div class="fc-hint-text">Bấm vào thẻ hoặc nhấn <kbd>Space</kbd> để xem nghĩa</div>' +
              '</div>' +

              '<!-- Back -->' +
              '<div class="flashcard-face flashcard-back">' +
                '<div class="fc-back-head">' +
                  '<div>' +
                    '<span class="hanzi fc-hanzi-small">' + UTILS.renderToneHanzi(word.hanzi, word.pinyin) + '</span> ' +
                    '<span class="fc-pinyin-main">' + UTILS.renderTonePinyin(word.pinyin) + '</span>' +
                  '</div>' +
                  '<div class="fc-face-actions">' +
                    '<button class="btn btn-secondary btn-sm" type="button" id="fcWriteJumpBtn">Tập viết</button>' +
                    '<button class="icon-btn" type="button" id="fcBackSpeakBtn" title="Nghe phát âm">🔊</button>' +
                  '</div>' +
                '</div>' +
                '<div class="fc-meaning-block">' +
                  '<h3 class="fc-meaning-vi">' + UTILS.escapeHtml(word.meaning) + '</h3>' +
                  (word.hanViet ? '<span class="fc-hanviet">Hán-Việt: ' + UTILS.escapeHtml(word.hanViet) + '</span>' : '') +
                '</div>' +
                (word.example && word.example.hanzi
                  ? '<div class="fc-example-box">' +
                      '<div>' +
                        '<div class="hanzi fc-ex-hanzi">' + UTILS.escapeHtml(word.example.hanzi) + '</div>' +
                        '<div class="fc-ex-pinyin">' + UTILS.escapeHtml(word.example.pinyin) + '</div>' +
                        '<div class="fc-ex-vi">' + UTILS.escapeHtml(word.example.vi) + '</div>' +
                      '</div>' +
                      '<button class="icon-btn" type="button" id="fcExSpeakBtn" title="Nghe câu ví dụ">🔊</button>' +
                    '</div>'
                  : '') +
                (word.tip ? '<div class="fc-tip-box"><strong>Mẹo nhớ:</strong> ' + UTILS.escapeHtml(word.tip) + '</div>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="srs-controls">' +
            '<button class="srs-btn" data-q="1" type="button"><strong style="color:var(--danger);">Quên</strong><span>10 phút · [1]</span></button>' +
            '<button class="srs-btn" data-q="2" type="button"><strong style="color:var(--gold);">Khó</strong><span>1 ngày · [2]</span></button>' +
            '<button class="srs-btn" data-q="3" type="button"><strong style="color:var(--jade);">Nhớ</strong><span>1–3 ngày · [3]</span></button>' +
            '<button class="srs-btn" data-q="4" type="button"><strong style="color:var(--blue);">Rất dễ</strong><span>6+ ngày · [4]</span></button>' +
          '</div>' +

          '<div class="fc-nav-row">' +
            '<button class="btn btn-secondary" id="fcPrevBtn" type="button">← Thẻ trước</button>' +
            '<button class="btn btn-ghost btn-sm" id="fcShuffleBtn" type="button">Trộn thẻ</button>' +
            '<button class="btn btn-secondary" id="fcNextBtn" type="button">Thẻ tiếp →</button>' +
          '</div>' +

          '<div class="kbd-hint">Phím tắt: <kbd>Space</kbd> Lật thẻ · <kbd>A</kbd> Nghe · <kbd>1–4</kbd> Đánh giá · <kbd>←/→</kbd> Đổi thẻ</div>' +
        '</div>';
    }

    container.innerHTML = filterBarHtml + bodyHtml;

    // Bind filter events
    container.querySelectorAll('[data-fc-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.fcFilter = btn.getAttribute('data-fc-filter');
        buildFlashcardDeck();
        renderFlashcards(container);
      });
    });

    el('fcTopicSelect').addEventListener('change', function (e) {
      if (e.target.value) {
        appState.fcFilter = e.target.value;
        buildFlashcardDeck();
        renderFlashcards(container);
      }
    });

    el('fcPinyinToggle').addEventListener('change', function (e) {
      Store.updateSetting('showPinyinOnCard', e.target.checked);
      renderFlashcards(container);
    });

    var resetBtn = el('fcResetFilterBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        appState.fcFilter = 'all';
        buildFlashcardDeck();
        renderFlashcards(container);
      });
      return;
    }

    var currentWord = appState.fcDeck[appState.fcIndex];
    el('fcCard').addEventListener('click', function (ev) {
      if (ev.target.closest('button')) return;
      flipFlashcard();
    });

    el('fcSpeakBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      Audio.speak(currentWord.hanzi);
    });
    el('fcSpeakSlowBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      Audio.speak(currentWord.hanzi, { rate: 0.55 });
    });
    el('fcBackSpeakBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      Audio.speak(currentWord.hanzi);
    });
    var exBtn = el('fcExSpeakBtn');
    if (exBtn) {
      exBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        Audio.speak(currentWord.example.hanzi);
      });
    }
    el('fcBookmarkBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      var saved = Store.toggleBookmark(currentWord.id);
      toast(saved ? 'Đã lưu "' + currentWord.hanzi + '" vào danh sách yêu thích' : 'Đã bỏ lưu "' + currentWord.hanzi + '"');
      renderFlashcards(container);
    });
    el('fcWriteJumpBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      navigate('writing', { wrWordId: currentWord.id });
    });

    container.querySelectorAll('.srs-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        rateCurrentFlashcard(Number(btn.getAttribute('data-q')));
      });
    });

    el('fcPrevBtn').addEventListener('click', function () {
      appState.fcIndex = (appState.fcIndex - 1 + appState.fcDeck.length) % appState.fcDeck.length;
      appState.fcFlipped = false;
      renderFlashcards(container);
    });
    el('fcNextBtn').addEventListener('click', function () {
      appState.fcIndex = (appState.fcIndex + 1) % appState.fcDeck.length;
      appState.fcFlipped = false;
      renderFlashcards(container);
    });
    el('fcShuffleBtn').addEventListener('click', function () {
      appState.fcDeck = UTILS.shuffle(appState.fcDeck);
      appState.fcIndex = 0;
      appState.fcFlipped = false;
      toast('Đã trộn thứ tự bộ thẻ!');
      renderFlashcards(container);
    });
  }

  function flipFlashcard() {
    var card = el('fcCard');
    if (!card) return;
    appState.fcFlipped = !appState.fcFlipped;
    card.classList.toggle('is-flipped', appState.fcFlipped);
    Audio.playSfx('flip');
  }

  function rateCurrentFlashcard(quality) {
    if (!appState.fcDeck.length) return;
    var word = appState.fcDeck[appState.fcIndex];
    var res = Store.reviewWord(word.id, quality);
    Audio.playSfx(quality >= 3 ? 'correct' : 'flip');
    updateHeaderStats();

    var label = ['', 'Quên', 'Khó', 'Nhớ', 'Rất dễ'][quality];
    toast('Đã đánh giá "' + word.hanzi + '": ' + label + ' (+' + res.xpGain + ' XP)');

    if (appState.fcFilter === 'due') {
      appState.fcDeck.splice(appState.fcIndex, 1);
      if (appState.fcIndex >= appState.fcDeck.length) appState.fcIndex = 0;
    } else {
      appState.fcIndex = (appState.fcIndex + 1) % appState.fcDeck.length;
    }
    appState.fcFlipped = false;
    renderFlashcards(el('viewContainer'));
  }

  // ==================== WRITING STUDIO ====================
  function renderWriting(container) {
    destroyWritingCanvas();
    var allWords = Store.getAllWords();
    var filtered = allWords.filter(function (w) {
      if (appState.wrHsk === '1' && w.hsk !== 1) return false;
      if (appState.wrHsk === '2' && w.hsk !== 2) return false;
      if (appState.wrTopic !== 'all' && w.topic !== appState.wrTopic) return false;
      if (appState.wrSearch) {
        var q = UTILS.stripVietnamese(appState.wrSearch);
        var pFlat = UTILS.stripTone(w.pinyin);
        return (
          w.hanzi.indexOf(appState.wrSearch) !== -1 ||
          pFlat.indexOf(UTILS.stripTone(appState.wrSearch)) !== -1 ||
          UTILS.stripVietnamese(w.meaning).indexOf(q) !== -1 ||
          UTILS.stripVietnamese(w.hanViet).indexOf(q) !== -1
        );
      }
      return true;
    });

    if (!filtered.length) filtered = allWords;

    var selectedWord = Store.getWordById(appState.wrWordId);
    if (!selectedWord) selectedWord = filtered[0];
    appState.wrWordId = selectedWord.id;

    var chars = Array.from(selectedWord.hanzi).filter(function (c) { return /[\u4e00-\u9fff]/.test(c); });
    if (!chars.length) chars = Array.from(selectedWord.hanzi);
    if (appState.wrCharIndex >= chars.length) appState.wrCharIndex = 0;
    var activeChar = chars[appState.wrCharIndex];

    var topicOpts = '<option value="all">Mọi chủ đề</option>' + DATA.TOPICS.map(function (t) {
      return '<option value="' + t.id + '"' + (appState.wrTopic === t.id ? ' selected' : '') + '>' + UTILS.escapeHtml(t.name) + '</option>';
    }).join('');

    var wordListHtml = filtered.map(function (w) {
      return (
        '<button class="writing-word-item ' + (w.id === selectedWord.id ? 'is-active' : '') + '" data-wr-word="' + w.id + '" type="button">' +
          '<span class="hanzi">' + UTILS.renderToneHanzi(w.hanzi, w.pinyin) + '</span>' +
          '<span class="writing-word-meta">' +
            '<strong>' + UTILS.escapeHtml(w.meaning) + '</strong>' +
            '<span>' + UTILS.escapeHtml(w.pinyin) + '</span>' +
          '</span>' +
        '</button>'
      );
    }).join('');

    var charTabsHtml = chars.map(function (ch, idx) {
      return '<button class="char-tab ' + (idx === appState.wrCharIndex ? 'is-active' : '') + '" data-wr-char="' + idx + '" type="button">' + UTILS.escapeHtml(ch) + '</button>';
    }).join('');

    var swatches = ['#1C1917', '#C83E37', '#2A7B6F'].map(function (col) {
      return '<button class="ink-swatch ' + (appState.wrInkColor === col ? 'is-active' : '') + '" data-ink="' + col + '" style="background:' + col + ';" type="button" aria-label="Chọn màu mực"></button>';
    }).join('');

    container.innerHTML =
      '<div class="writing-layout">' +
        '<aside class="card writing-list-panel">' +
          '<input class="text-input" id="wrSearchInput" type="search" placeholder="Tìm chữ, pinyin, nghĩa..." value="' + UTILS.escapeHtml(appState.wrSearch) + '" />' +
          '<div style="display:flex;gap:6px;margin-top:8px;">' +
            '<select class="select-input" id="wrHskSelect" style="width:94px;padding:7px 8px;">' +
              '<option value="all"' + (appState.wrHsk === 'all' ? ' selected' : '') + '>Tất cả</option>' +
              '<option value="1"' + (appState.wrHsk === '1' ? ' selected' : '') + '>HSK 1</option>' +
              '<option value="2"' + (appState.wrHsk === '2' ? ' selected' : '') + '>HSK 2</option>' +
            '</select>' +
            '<select class="select-input" id="wrTopicSelect" style="flex:1;min-width:0;">' + topicOpts + '</select>' +
          '</div>' +
          '<div class="writing-word-list">' + wordListHtml + '</div>' +
        '</aside>' +

        '<section class="writing-center">' +
          '<div class="char-selector-row">' + charTabsHtml + '</div>' +
          '<div class="canvas-frame"><canvas id="hanziCanvas" aria-label="Ô tập viết chữ Hán"></canvas></div>' +
          '<div class="canvas-toolbar">' +
            '<span class="stroke-counter-pill">Số nét: <strong id="wrStrokeCount">0</strong></span>' +
            '<button class="btn btn-secondary btn-sm" id="wrUndoBtn" type="button">Hoàn tác</button>' +
            '<button class="btn btn-secondary btn-sm" id="wrReplayBtn" type="button">Xem lại nét</button>' +
            '<button class="btn btn-danger btn-sm" id="wrClearBtn" type="button">Xóa</button>' +
          '</div>' +
          '<div class="canvas-toolbar">' +
            '<div class="ink-swatches" title="Màu mực">' + swatches + '</div>' +
            '<label class="btn btn-secondary btn-sm" style="gap:8px;cursor:default;">' +
              '<span>Cỡ bút</span>' +
              '<input type="range" id="wrBrushRange" min="6" max="22" value="' + appState.wrBrushSize + '" style="width:76px;" />' +
            '</label>' +
            '<label class="inline-toggle" style="margin-left:0;">' +
              '<span>Chữ mẫu</span>' +
              '<span class="switch"><input type="checkbox" id="wrGuideToggle"' + (appState.wrShowGuide ? ' checked' : '') + ' /><span class="switch-slider"></span></span>' +
            '</label>' +
          '</div>' +
        '</section>' +

        '<aside class="card writing-info-panel">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">' +
            '<div>' +
              '<h3 class="hanzi">' + UTILS.renderToneHanzi(selectedWord.hanzi, selectedWord.pinyin) + '</h3>' +
              '<div style="font-size:17px;font-weight:700;">' + UTILS.renderTonePinyin(selectedWord.pinyin) + '</div>' +
            '</div>' +
            '<button class="icon-btn" id="wrSpeakBtn" type="button" title="Nghe phát âm">🔊</button>' +
          '</div>' +
          '<p style="font-size:17px;font-weight:700;margin:12px 0 8px;">' + UTILS.escapeHtml(selectedWord.meaning) + '</p>' +
          (selectedWord.hanViet ? '<div class="fc-hanviet" style="margin-bottom:12px;">Hán-Việt: ' + UTILS.escapeHtml(selectedWord.hanViet) + '</div>' : '') +
          (selectedWord.tip ? '<div class="fc-tip-box" style="margin-bottom:14px;"><strong>Gợi ý nhớ chữ:</strong> ' + UTILS.escapeHtml(selectedWord.tip) + '</div>' : '') +
          '<div class="btn-row">' +
            '<button class="btn btn-secondary btn-sm" id="wrPrevWordBtn" type="button">← Từ trước</button>' +
            '<button class="btn btn-primary btn-sm" id="wrNextWordBtn" type="button">Từ tiếp →</button>' +
          '</div>' +
        '</aside>' +
      '</div>';

    var canvasEl = el('hanziCanvas');
    appState.wrCanvas = new Writer.HanziCanvas(canvasEl, {
      guideChar: activeChar,
      showGuide: appState.wrShowGuide,
      inkColor: appState.wrInkColor,
      brushSize: appState.wrBrushSize,
      onChange: function (count) {
        var cEl = el('wrStrokeCount');
        if (cEl) cEl.textContent = String(count);
      }
    });

    el('wrSearchInput').addEventListener('input', function (e) {
      appState.wrSearch = e.target.value;
      var listEl = container.querySelector('.writing-word-list');
      var qRaw = e.target.value;
      var qVi = UTILS.stripVietnamese(qRaw);
      var qPy = UTILS.stripTone(qRaw);
      var matched = allWords.filter(function (w) {
        if (appState.wrHsk === '1' && w.hsk !== 1) return false;
        if (appState.wrHsk === '2' && w.hsk !== 2) return false;
        if (appState.wrTopic !== 'all' && w.topic !== appState.wrTopic) return false;
        if (!qRaw) return true;
        return (
          w.hanzi.indexOf(qRaw) !== -1 ||
          UTILS.stripTone(w.pinyin).indexOf(qPy) !== -1 ||
          UTILS.stripVietnamese(w.meaning).indexOf(qVi) !== -1 ||
          UTILS.stripVietnamese(w.hanViet).indexOf(qVi) !== -1
        );
      });
      listEl.innerHTML = matched.map(function (w) {
        return (
          '<button class="writing-word-item ' + (w.id === selectedWord.id ? 'is-active' : '') + '" data-wr-word="' + w.id + '" type="button">' +
            '<span class="hanzi">' + UTILS.renderToneHanzi(w.hanzi, w.pinyin) + '</span>' +
            '<span class="writing-word-meta">' +
              '<strong>' + UTILS.escapeHtml(w.meaning) + '</strong>' +
              '<span>' + UTILS.escapeHtml(w.pinyin) + '</span>' +
            '</span>' +
          '</button>'
        );
      }).join('') || '<p class="muted-text" style="padding:12px;">Không tìm thấy từ phù hợp.</p>';
      listEl.querySelectorAll('[data-wr-word]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          appState.wrWordId = btn.getAttribute('data-wr-word');
          appState.wrCharIndex = 0;
          renderWriting(container);
        });
      });
    });

    el('wrHskSelect').addEventListener('change', function (e) {
      appState.wrHsk = e.target.value;
      renderWriting(container);
    });
    el('wrTopicSelect').addEventListener('change', function (e) {
      appState.wrTopic = e.target.value;
      renderWriting(container);
    });
    container.querySelectorAll('[data-wr-word]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.wrWordId = btn.getAttribute('data-wr-word');
        appState.wrCharIndex = 0;
        renderWriting(container);
      });
    });
    container.querySelectorAll('[data-wr-char]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.wrCharIndex = Number(btn.getAttribute('data-wr-char'));
        container.querySelectorAll('[data-wr-char]').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        appState.wrCanvas.setGuideChar(chars[appState.wrCharIndex], true);
      });
    });

    el('wrUndoBtn').addEventListener('click', function () { appState.wrCanvas.undo(); });
    el('wrClearBtn').addEventListener('click', function () { appState.wrCanvas.clear(); });
    el('wrReplayBtn').addEventListener('click', function () {
      if (!appState.wrCanvas.replay()) toast('Hãy viết vài nét lên ô trước khi xem lại!');
    });
    container.querySelectorAll('[data-ink]').forEach(function (sw) {
      sw.addEventListener('click', function () {
        var col = sw.getAttribute('data-ink');
        appState.wrInkColor = col;
        appState.wrCanvas.setInkColor(col);
        container.querySelectorAll('[data-ink]').forEach(function (s) { s.classList.remove('is-active'); });
        sw.classList.add('is-active');
      });
    });
    el('wrBrushRange').addEventListener('input', function (e) {
      appState.wrBrushSize = Number(e.target.value);
      appState.wrCanvas.setBrushSize(appState.wrBrushSize);
    });
    el('wrGuideToggle').addEventListener('change', function (e) {
      appState.wrShowGuide = e.target.checked;
      appState.wrCanvas.setShowGuide(appState.wrShowGuide);
    });
    el('wrSpeakBtn').addEventListener('click', function () {
      Audio.speak(selectedWord.hanzi);
    });

    var idxInList = filtered.findIndex(function (w) { return w.id === selectedWord.id; });
    el('wrPrevWordBtn').addEventListener('click', function () {
      var prev = filtered[(idxInList - 1 + filtered.length) % filtered.length];
      appState.wrWordId = prev.id;
      appState.wrCharIndex = 0;
      renderWriting(container);
    });
    el('wrNextWordBtn').addEventListener('click', function () {
      var next = filtered[(idxInList + 1) % filtered.length];
      appState.wrWordId = next.id;
      appState.wrCharIndex = 0;
      renderWriting(container);
    });
  }

  // ==================== QUIZ ====================
  function generateQuizQuestions(customPool) {
    var all = Store.getAllWords();
    var pool;
    if (customPool && customPool.length) {
      pool = customPool.slice();
    } else {
      pool = all.filter(function (w) {
        if (appState.qzHsk === '1' && w.hsk !== 1) return false;
        if (appState.qzHsk === '2' && w.hsk !== 2) return false;
        if (appState.qzTopic !== 'all' && w.topic !== appState.qzTopic) return false;
        return true;
      });
    }
    if (!pool.length) pool = all.slice();

    if (appState.qzMode === 'tone') {
      // Tone identification questions using 1-4 tone syllables from vocab
      var singleToneWords = pool.filter(function (w) {
        var first = w.pinyin.split(/\s+/)[0];
        var t = UTILS.detectTone(first);
        return t >= 1 && t <= 4;
      });
      var selectedTone = UTILS.shuffle(singleToneWords).slice(0, 10);
      return selectedTone.map(function (w) {
        var firstSyl = w.pinyin.split(/\s+/)[0];
        var firstChar = Array.from(w.hanzi)[0];
        var tone = UTILS.detectTone(firstSyl);
        return {
          mode: 'tone',
          word: w,
          targetChar: firstChar,
          targetSyllable: firstSyl,
          correctAnswer: String(tone),
          options: [
            { value: '1', label: 'Thanh 1 (55 · ngang cao)', sub: 'ā' },
            { value: '2', label: 'Thanh 2 (35 · đi lên)', sub: 'á' },
            { value: '3', label: 'Thanh 3 (214 · trầm lượn)', sub: 'ǎ' },
            { value: '4', label: 'Thanh 4 (51 · rơi xuống)', sub: 'à' }
          ]
        };
      });
    }

    var count = Math.min(10, pool.length);
    var picked = UTILS.shuffle(pool).slice(0, count);
    return picked.map(function (w) {
      var distractors = UTILS.shuffle(all.filter(function (x) { return x.id !== w.id; })).slice(0, 3);
      var opts = UTILS.shuffle([w].concat(distractors));
      return {
        mode: appState.qzMode,
        word: w,
        correctAnswer: w.id,
        options: opts.map(function (o) {
          return {
            value: o.id,
            hanzi: o.hanzi,
            pinyin: o.pinyin,
            meaning: o.meaning
          };
        })
      };
    });
  }

  function renderQuiz(container) {
    if (appState.qzPhase === 'setup') {
      var modes = [
        { id: 'hanzi-vi', title: 'Hán tự → Nghĩa Việt', desc: 'Nhìn chữ Hán chọn đúng nghĩa tiếng Việt' },
        { id: 'vi-hanzi', title: 'Nghĩa Việt → Hán tự', desc: 'Đọc nghĩa tiếng Việt chọn đúng chữ Hán' },
        { id: 'listening', title: 'Luyện nghe (Audio)', desc: 'Nghe phát âm tiếng Trung chọn nghĩa đúng' },
        { id: 'tone', title: 'Nhận diện thanh điệu', desc: 'Nghe và xác định thanh 1, 2, 3 hay 4' }
      ];
      var topicOpts = '<option value="all">Tất cả chủ đề (' + Store.getAllWords().length + ' từ)</option>' + DATA.TOPICS.map(function (t) {
        return '<option value="' + t.id + '"' + (appState.qzTopic === t.id ? ' selected' : '') + '>' + UTILS.escapeHtml(t.name) + '</option>';
      }).join('');

      container.innerHTML =
        '<div class="quiz-container card">' +
          '<h2 style="margin:0 0 4px;">Thiết lập bài kiểm tra</h2>' +
          '<p class="muted-text">Mỗi lượt gồm tối đa 10 câu hỏi trắc nghiệm. Trả lời đúng +10 XP, đạt điểm tuyệt đối +25 XP thưởng!</p>' +
          '<div class="quiz-modes-grid">' +
            modes.map(function (m) {
              return (
                '<button class="quiz-mode-card ' + (appState.qzMode === m.id ? 'is-active' : '') + '" data-qz-mode="' + m.id + '" type="button">' +
                  '<strong>' + m.title + '</strong><span>' + m.desc + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div class="filter-bar" style="margin-bottom:18px;">' +
            '<select class="select-input" id="qzHskSelect" style="min-width:160px;">' +
              '<option value="all"' + (appState.qzHsk === 'all' ? ' selected' : '') + '>Tất cả (' + Store.getAllWords().length + ' từ)</option>' +
              '<option value="1"' + (appState.qzHsk === '1' ? ' selected' : '') + '>HSK 1 (150 từ)</option>' +
              '<option value="2"' + (appState.qzHsk === '2' ? ' selected' : '') + '>HSK 2 (150 từ)</option>' +
            '</select>' +
            '<select class="select-input" id="qzTopicSelect" style="flex:1;min-width:180px;">' + topicOpts + '</select>' +
            '<label class="inline-toggle" style="margin-left:0;">' +
              '<span>Gợi ý Pinyin</span>' +
              '<span class="switch"><input type="checkbox" id="qzHintToggle"' + (appState.qzShowPinyinHint ? ' checked' : '') + ' /><span class="switch-slider"></span></span>' +
            '</label>' +
          '</div>' +
          '<button class="btn btn-primary btn-lg" id="qzStartBtn" type="button" style="width:100%;">Bắt đầu làm bài (10 câu)</button>' +
        '</div>';

      container.querySelectorAll('[data-qz-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          appState.qzMode = btn.getAttribute('data-qz-mode');
          container.querySelectorAll('[data-qz-mode]').forEach(function (b) { b.classList.remove('is-active'); });
          btn.classList.add('is-active');
        });
      });
      el('qzHskSelect').addEventListener('change', function (e) { appState.qzHsk = e.target.value; });
      el('qzTopicSelect').addEventListener('change', function (e) { appState.qzTopic = e.target.value; });
      el('qzHintToggle').addEventListener('change', function (e) { appState.qzShowPinyinHint = e.target.checked; });
      el('qzStartBtn').addEventListener('click', function () {
        appState.qzQuestions = generateQuizQuestions();
        appState.qzIndex = 0;
        appState.qzSelected = null;
        appState.qzCorrectCount = 0;
        appState.qzWrongList = [];
        appState.qzPhase = 'playing';
        renderQuiz(container);
      });
      return;
    }

    if (appState.qzPhase === 'playing') {
      var q = appState.qzQuestions[appState.qzIndex];
      var pct = Math.round(((appState.qzIndex + (appState.qzSelected !== null ? 1 : 0)) / appState.qzQuestions.length) * 100);
      var promptHtml = '';

      if (q.mode === 'hanzi-vi') {
        promptHtml =
          '<p class="muted-text">Chọn nghĩa tiếng Việt đúng cho từ sau:</p>' +
          '<div class="hanzi quiz-prompt-hanzi">' + UTILS.renderToneHanzi(q.word.hanzi, q.word.pinyin) + '</div>' +
          (appState.qzShowPinyinHint ? '<div style="font-size:18px;font-weight:600;margin-bottom:8px;">' + UTILS.renderTonePinyin(q.word.pinyin) + '</div>' : '') +
          '<button class="btn btn-secondary btn-sm" id="qzPlayAudioBtn" type="button">🔊 Nghe phát âm</button>';
      } else if (q.mode === 'vi-hanzi') {
        promptHtml =
          '<p class="muted-text">Chọn chữ Hán đúng cho nghĩa sau:</p>' +
          '<div class="quiz-prompt-vi">' + UTILS.escapeHtml(q.word.meaning) + '</div>' +
          (q.word.hanViet ? '<span class="badge badge-gold">Hán-Việt: ' + UTILS.escapeHtml(q.word.hanViet) + '</span>' : '');
      } else if (q.mode === 'listening') {
        promptHtml =
          '<p class="muted-text">Bấm nút nghe và chọn nghĩa đúng:</p>' +
          '<div style="margin:22px 0;">' +
            '<button class="btn btn-primary btn-lg" id="qzPlayAudioBtn" type="button">🔊 Phát âm lại</button>' +
          '</div>' +
          (appState.qzSelected !== null
            ? '<div class="hanzi" style="font-size:32px;">' + UTILS.renderToneHanzi(q.word.hanzi, q.word.pinyin) + ' <span style="font-size:18px;font-family:var(--font-ui);">' + UTILS.renderTonePinyin(q.word.pinyin) + '</span></div>'
            : '');
      } else if (q.mode === 'tone') {
        promptHtml =
          '<p class="muted-text">Âm tiết đầu tiên của từ này mang thanh điệu nào?</p>' +
          '<div class="hanzi quiz-prompt-hanzi">' + UTILS.escapeHtml(q.targetChar) + '</div>' +
          '<div style="font-size:15px;color:var(--subtle);margin-bottom:10px;">Từ đầy đủ: ' + UTILS.escapeHtml(q.word.hanzi) + ' — ' + UTILS.escapeHtml(q.word.meaning) + '</div>' +
          '<button class="btn btn-secondary btn-sm" id="qzPlayAudioBtn" type="button">🔊 Nghe âm thanh</button>';
      }

      var optionsHtml = q.options.map(function (opt) {
        var cls = 'quiz-option';
        if (appState.qzSelected !== null) {
          if (opt.value === q.correctAnswer) cls += ' is-correct';
          else if (opt.value === appState.qzSelected) cls += ' is-wrong';
        }
        var inner = '';
        if (q.mode === 'tone') {
          inner = '<strong>' + UTILS.escapeHtml(opt.label) + '</strong><span class="tone-' + opt.value + '" style="font-size:15px;font-weight:700;">Ví dụ: ' + opt.sub + '</span>';
        } else if (q.mode === 'vi-hanzi') {
          inner = '<span class="hanzi">' + UTILS.renderToneHanzi(opt.hanzi, opt.pinyin) + '</span>' +
            (appState.qzShowPinyinHint || appState.qzSelected !== null ? '<span style="font-size:12.5px;color:var(--subtle);">' + UTILS.escapeHtml(opt.pinyin) + '</span>' : '');
        } else {
          inner = '<span>' + UTILS.escapeHtml(opt.meaning) + '</span>';
        }
        return '<button class="' + cls + '" data-opt-val="' + UTILS.escapeHtml(opt.value) + '"' + (appState.qzSelected !== null ? ' disabled' : '') + ' type="button">' + inner + '</button>';
      }).join('');

      var feedbackHtml = '';
      if (appState.qzSelected !== null) {
        var isRight = appState.qzSelected === q.correctAnswer;
        feedbackHtml =
          '<div class="quiz-feedback ' + (isRight ? 'is-correct' : 'is-wrong') + '">' +
            '<div>' +
              '<strong>' + (isRight ? 'Chính xác!' : 'Chưa đúng rồi!') + '</strong>' +
              '<div style="font-size:13.5px;margin-top:2px;">' +
                UTILS.escapeHtml(q.word.hanzi) + ' (' + UTILS.escapeHtml(q.word.pinyin) + ') — <strong>' + UTILS.escapeHtml(q.word.meaning) + '</strong>' +
                (q.mode === 'tone' ? ' · Thanh ' + q.correctAnswer : '') +
              '</div>' +
            '</div>' +
            '<button class="btn btn-primary btn-sm" id="qzNextBtn" type="button">' +
              (appState.qzIndex + 1 < appState.qzQuestions.length ? 'Câu tiếp →' : 'Xem kết quả') +
            '</button>' +
          '</div>';
      }

      container.innerHTML =
        '<div class="quiz-container">' +
          '<div class="fc-progress-row">' +
            '<span>Câu <strong>' + (appState.qzIndex + 1) + '</strong> / ' + appState.qzQuestions.length + ' · Đúng: <strong>' + appState.qzCorrectCount + '</strong></span>' +
            '<button class="btn btn-ghost btn-sm" id="qzQuitBtn" type="button">Thoát</button>' +
          '</div>' +
          '<div class="progress-track" style="margin-bottom:16px;"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="card quiz-question-card">' +
            promptHtml +
            '<div class="quiz-options-grid">' + optionsHtml + '</div>' +
            feedbackHtml +
          '</div>' +
        '</div>';

      var playBtn = el('qzPlayAudioBtn');
      if (playBtn) {
        playBtn.addEventListener('click', function () {
          Audio.speak(q.mode === 'tone' ? q.targetChar : q.word.hanzi);
        });
      }
      if ((q.mode === 'listening' || q.mode === 'tone') && appState.qzSelected === null) {
        setTimeout(function () {
          Audio.speak(q.mode === 'tone' ? q.targetChar : q.word.hanzi);
        }, 120);
      }

      el('qzQuitBtn').addEventListener('click', function () {
        appState.qzPhase = 'setup';
        renderQuiz(container);
      });

      container.querySelectorAll('[data-opt-val]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var val = btn.getAttribute('data-opt-val');
          appState.qzSelected = val;
          if (val === q.correctAnswer) {
            appState.qzCorrectCount++;
            Audio.playSfx('correct');
          } else {
            appState.qzWrongList.push(q.word);
            Audio.playSfx('wrong');
          }
          renderQuiz(container);
        });
      });

      var nextBtn = el('qzNextBtn');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          if (appState.qzIndex + 1 < appState.qzQuestions.length) {
            appState.qzIndex++;
            appState.qzSelected = null;
          } else {
            var xp = Store.recordQuizResult(appState.qzCorrectCount, appState.qzQuestions.length);
            appState.qzLastXp = xp;
            appState.qzPhase = 'summary';
            Audio.playSfx('complete');
            updateHeaderStats();
          }
          renderQuiz(container);
        });
      }
      return;
    }

    // Summary
    var total = appState.qzQuestions.length;
    var pctScore = total ? Math.round((appState.qzCorrectCount / total) * 100) : 0;
    var uniqueWrong = [];
    var seenIds = {};
    appState.qzWrongList.forEach(function (w) {
      if (!seenIds[w.id]) { seenIds[w.id] = true; uniqueWrong.push(w); }
    });

    container.innerHTML =
      '<div class="quiz-container card" style="text-align:center;padding:34px 26px;">' +
        '<span class="badge badge-jade">Hoàn thành bài kiểm tra</span>' +
        '<div class="quiz-summary-score">' + appState.qzCorrectCount + ' / ' + total + '</div>' +
        '<p style="font-size:16px;margin:0 0 18px;">Độ chính xác <strong>' + pctScore + '%</strong> · Nhận được <strong style="color:var(--gold);">+' + (appState.qzLastXp || 0) + ' XP</strong></p>' +
        '<div class="btn-row" style="justify-content:center;margin-bottom:18px;">' +
          (uniqueWrong.length ? '<button class="btn btn-jade" id="qzRetryWrongBtn" type="button">Làm lại ' + uniqueWrong.length + ' câu sai</button>' : '') +
          '<button class="btn btn-primary" id="qzNewBtn" type="button">Bài kiểm tra mới</button>' +
        '</div>' +
        (uniqueWrong.length
          ? '<div style="text-align:left;"><h3 style="margin:8px 0;font-size:15px;">Các từ cần ôn lại</h3>' +
            '<div class="review-wrong-list">' +
              uniqueWrong.map(function (w) {
                return (
                  '<div class="review-wrong-item">' +
                    '<div><span class="hanzi" style="font-size:22px;">' + UTILS.renderToneHanzi(w.hanzi, w.pinyin) + '</span> · <span>' + UTILS.escapeHtml(w.pinyin) + '</span> — <strong>' + UTILS.escapeHtml(w.meaning) + '</strong></div>' +
                    '<button class="icon-btn" data-wrong-speak="' + UTILS.escapeHtml(w.hanzi) + '" type="button">🔊</button>' +
                  '</div>'
                );
              }).join('') +
            '</div></div>'
          : '<p class="muted-text">Xuất sắc! Bạn trả lời đúng toàn bộ câu hỏi.</p>') +
      '</div>';

    el('qzNewBtn').addEventListener('click', function () {
      appState.qzPhase = 'setup';
      renderQuiz(container);
    });
    var retryBtn = el('qzRetryWrongBtn');
    if (retryBtn) {
      retryBtn.addEventListener('click', function () {
        appState.qzQuestions = generateQuizQuestions(uniqueWrong);
        appState.qzIndex = 0;
        appState.qzSelected = null;
        appState.qzCorrectCount = 0;
        appState.qzWrongList = [];
        appState.qzPhase = 'playing';
        renderQuiz(container);
      });
    }
    container.querySelectorAll('[data-wrong-speak]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.speak(btn.getAttribute('data-wrong-speak'));
      });
    });
  }

  // ==================== PINYIN LAB ====================
  function renderPinyin(container) {
    var tones = DATA.PINYIN_DATA.tones;
    var list = appState.pyTab === 'initials' ? DATA.PINYIN_DATA.initials : DATA.PINYIN_DATA.finals;
    var selected = appState.pySelected && list.some(function (x) { return x.symbol === appState.pySelected.symbol; })
      ? appState.pySelected
      : list[0];
    appState.pySelected = selected;

    var toneSvg =
      '<svg viewBox="0 0 600 185" style="width:100%;max-height:200px;display:block;" aria-label="Biểu đồ cao độ 4 thanh điệu tiếng Trung">' +
        '<g stroke="var(--border)" stroke-width="1" stroke-dasharray="4 4">' +
          '<line x1="48" y1="25" x2="575" y2="25"/>' +
          '<line x1="48" y1="60" x2="575" y2="60"/>' +
          '<line x1="48" y1="95" x2="575" y2="95"/>' +
          '<line x1="48" y1="130" x2="575" y2="130"/>' +
          '<line x1="48" y1="165" x2="575" y2="165"/>' +
        '</g>' +
        '<g fill="var(--subtle)" font-size="12" font-weight="600">' +
          '<text x="24" y="29">5</text><text x="24" y="64">4</text><text x="24" y="99">3</text><text x="24" y="134">2</text><text x="24" y="169">1</text>' +
        '</g>' +
        // Tone 1: 55
        '<path d="M 65 25 L 170 25" stroke="var(--tone-1)" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<text x="117" y="18" text-anchor="middle" fill="var(--tone-1)" font-size="13" font-weight="700">1: mā (55)</text>' +
        // Tone 2: 35
        '<path d="M 200 95 L 305 25" stroke="var(--tone-2)" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<text x="252" y="18" text-anchor="middle" fill="var(--tone-2)" font-size="13" font-weight="700">2: má (35)</text>' +
        // Tone 3: 214
        '<path d="M 335 130 Q 382 178 440 60" stroke="var(--tone-3)" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<text x="388" y="18" text-anchor="middle" fill="var(--tone-3)" font-size="13" font-weight="700">3: mǎ (214)</text>' +
        // Tone 4: 51
        '<path d="M 470 25 L 560 165" stroke="var(--tone-4)" stroke-width="5" stroke-linecap="round" fill="none"/>' +
        '<text x="515" y="18" text-anchor="middle" fill="var(--tone-4)" font-size="13" font-weight="700">4: mà (51)</text>' +
      '</svg>';

    var toneCardsHtml = tones.map(function (t) {
      return (
        '<button class="tone-card" data-tone-speak="' + t.char + '" type="button">' +
          '<div class="hanzi tone-card-char tone-' + t.tone + '">' + t.char + '</div>' +
          '<div class="tone-card-pinyin tone-' + t.tone + '">' + t.example + '</div>' +
          '<div class="tone-card-contour">' + t.contour + '</div>' +
          '<div style="font-size:12.5px;font-weight:700;margin-top:4px;">' + t.meaning + '</div>' +
          '<p class="muted-text" style="font-size:11.5px;margin-top:4px;">' + t.desc + '</p>' +
        '</button>'
      );
    }).join('');

    var cellsHtml = list.map(function (item) {
      return '<button class="pinyin-cell ' + (item.symbol === selected.symbol ? 'is-active' : '') + '" data-py-sym="' + item.symbol + '" type="button">' + item.symbol + '</button>';
    }).join('');

    container.innerHTML =
      '<div class="tone-svg-wrap">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">' +
          '<h2 style="margin:0;font-size:17px;">Biểu đồ cao độ 4 thanh điệu</h2>' +
          '<span class="muted-text">Bấm vào từng thẻ bên dưới để nghe mẫu</span>' +
        '</div>' +
        toneSvg +
      '</div>' +
      '<div class="tones-grid">' + toneCardsHtml + '</div>' +

      '<div class="section-header" style="margin-top:30px;">' +
        '<div class="subtabs" style="margin-bottom:0;">' +
          '<button class="subtab ' + (appState.pyTab === 'initials' ? 'is-active' : '') + '" data-py-tab="initials" type="button">Thanh mẫu (21)</button>' +
          '<button class="subtab ' + (appState.pyTab === 'finals' ? 'is-active' : '') + '" data-py-tab="finals" type="button">Vận mẫu (34)</button>' +
        '</div>' +
      '</div>' +

      '<div class="pinyin-layout">' +
        '<div class="pinyin-grid">' + cellsHtml + '</div>' +
        '<aside class="card pinyin-detail-card">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<div class="pinyin-detail-big">' + selected.symbol + '</div>' +
            '<button class="btn btn-primary btn-sm" id="pySpeakDetailBtn" type="button">🔊 Nghe</button>' +
          '</div>' +
          '<div style="margin:10px 0 12px;font-size:14px;color:var(--subtle);">Chữ mẫu đọc TTS: <strong class="hanzi" style="font-size:22px;color:var(--ink);">' + selected.speakText + '</strong></div>' +
          '<div class="fc-tip-box"><strong>Cách phát âm:</strong> ' + UTILS.escapeHtml(selected.tip) + '</div>' +
        '</aside>' +
      '</div>';

    container.querySelectorAll('[data-tone-speak]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.speak(btn.getAttribute('data-tone-speak'));
      });
    });

    container.querySelectorAll('[data-py-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appState.pyTab = btn.getAttribute('data-py-tab');
        appState.pySelected = null;
        renderPinyin(container);
      });
    });

    container.querySelectorAll('[data-py-sym]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sym = btn.getAttribute('data-py-sym');
        var found = list.find(function (x) { return x.symbol === sym; });
        if (found) {
          appState.pySelected = found;
          Audio.speak(found.speakText);
          renderPinyin(container);
        }
      });
    });

    el('pySpeakDetailBtn').addEventListener('click', function () {
      Audio.speak(selected.speakText);
    });
  }

  // ==================== DICTIONARY & DIALOGUES ====================
  function renderDictionary(container) {
    var subtabsHtml =
      '<div class="subtabs">' +
        '<button class="subtab ' + (appState.dictTab === 'vocab' ? 'is-active' : '') + '" data-dict-tab="vocab" type="button">Từ vựng (' + Store.getAllWords().length + ')</button>' +
        '<button class="subtab ' + (appState.dictTab === 'dialogues' ? 'is-active' : '') + '" data-dict-tab="dialogues" type="button">Hội thoại mẫu (' + DATA.DIALOGUES.length + ')</button>' +
      '</div>';

    if (appState.dictTab === 'vocab') {
      var topicOpts = '<option value="all">Mọi chủ đề</option>' + DATA.TOPICS.map(function (t) {
        return '<option value="' + t.id + '"' + (appState.dictTopic === t.id ? ' selected' : '') + '>' + UTILS.escapeHtml(t.name) + '</option>';
      }).join('');

      container.innerHTML = subtabsHtml +
        '<div class="filter-bar">' +
          '<input class="text-input" id="dictSearchInput" type="search" style="flex:1;min-width:210px;" placeholder="Tìm chữ Hán, pinyin (vd: nihao), Hán-Việt, nghĩa..." value="' + UTILS.escapeHtml(appState.dictSearch) + '" />' +
          '<select class="select-input" id="dictTopicSelect">' + topicOpts + '</select>' +
          '<select class="select-input" id="dictHskSelect">' +
            '<option value="all"' + (appState.dictHsk === 'all' ? ' selected' : '') + '>Mọi cấp độ</option>' +
            '<option value="1"' + (appState.dictHsk === '1' ? ' selected' : '') + '>HSK 1</option>' +
            '<option value="2"' + (appState.dictHsk === '2' ? ' selected' : '') + '>HSK 2</option>' +
            '<option value="custom"' + (appState.dictHsk === 'custom' ? ' selected' : '') + '>Từ tự thêm</option>' +
          '</select>' +
          '<select class="select-input" id="dictStatusSelect">' +
            '<option value="all"' + (appState.dictStatus === 'all' ? ' selected' : '') + '>Mọi trạng thái</option>' +
            '<option value="mastered"' + (appState.dictStatus === 'mastered' ? ' selected' : '') + '>Đã thuộc</option>' +
            '<option value="learning"' + (appState.dictStatus === 'learning' ? ' selected' : '') + '>Đang học</option>' +
            '<option value="new"' + (appState.dictStatus === 'new' ? ' selected' : '') + '>Chưa học</option>' +
            '<option value="bookmarked"' + (appState.dictStatus === 'bookmarked' ? ' selected' : '') + '>Đã lưu ★</option>' +
          '</select>' +
        '</div>' +
        '<div id="dictResultMeta" class="muted-text" style="margin-bottom:10px;"></div>' +
        '<div class="vocab-list" id="dictVocabList"></div>';

      bindDictSubtabs(container);
      renderVocabResults();

      el('dictSearchInput').addEventListener('input', function (e) {
        appState.dictSearch = e.target.value;
        appState.dictLimit = 60;
        renderVocabResults();
      });
      el('dictTopicSelect').addEventListener('change', function (e) {
        appState.dictTopic = e.target.value;
        appState.dictLimit = 60;
        renderVocabResults();
      });
      el('dictHskSelect').addEventListener('change', function (e) {
        appState.dictHsk = e.target.value;
        appState.dictLimit = 60;
        renderVocabResults();
      });
      el('dictStatusSelect').addEventListener('change', function (e) {
        appState.dictStatus = e.target.value;
        appState.dictLimit = 60;
        renderVocabResults();
      });
      return;
    }

    // Dialogues tab
    var activeDlg = DATA.DIALOGUES.find(function (d) { return d.id === appState.dlgId; }) || DATA.DIALOGUES[0];
    appState.dlgId = activeDlg.id;

    var pickerHtml = DATA.DIALOGUES.map(function (d) {
      return (
        '<button class="dialogue-picker-card ' + (d.id === activeDlg.id ? 'is-active' : '') + '" data-dlg-id="' + d.id + '" type="button">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">' +
            '<strong>' + UTILS.escapeHtml(d.title) + '</strong>' +
            '<span class="badge badge-primary">' + d.level + '</span>' +
          '</div>' +
          '<span>' + UTILS.escapeHtml(d.scenario) + '</span>' +
        '</button>'
      );
    }).join('');

    var linesHtml = activeDlg.lines.map(function (line, idx) {
      var initial = Array.from(line.speaker)[0] || 'A';
      return (
        '<div class="chat-bubble-row ' + (line.side === 'right' ? 'is-right' : '') + (appState.dlgSpeakingIdx === idx ? ' is-speaking' : '') + '" data-line-idx="' + idx + '">' +
          '<div class="chat-avatar">' + UTILS.escapeHtml(initial) + '</div>' +
          '<div class="chat-bubble">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
              '<span class="chat-speaker">' + UTILS.escapeHtml(line.speaker) + '</span>' +
              '<button class="icon-btn" style="width:28px;height:28px;font-size:12px;" data-line-speak="' + idx + '" type="button" title="Nghe câu này">🔊</button>' +
            '</div>' +
            '<div class="hanzi chat-hanzi">' + UTILS.renderToneHanzi(line.hanzi, line.pinyin) + '</div>' +
            (appState.dlgShowPinyin ? '<div class="chat-pinyin">' + UTILS.escapeHtml(line.pinyin) + '</div>' : '') +
            (appState.dlgShowVi ? '<div class="chat-vi">' + UTILS.escapeHtml(line.vi) + '</div>' : '') +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML = subtabsHtml +
      '<div class="dialogue-layout">' +
        '<div class="dialogue-list">' + pickerHtml + '</div>' +
        '<div class="card">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--border);">' +
            '<div>' +
              '<h2 style="margin:0;font-size:18px;">' + UTILS.escapeHtml(activeDlg.title) + '</h2>' +
              '<p class="muted-text">' + UTILS.escapeHtml(activeDlg.scenario) + '</p>' +
            '</div>' +
            '<div class="btn-row">' +
              '<button class="btn ' + (appState.dlgIsPlaying ? 'btn-danger' : 'btn-primary') + ' btn-sm" id="dlgPlayAllBtn" type="button">' +
                (appState.dlgIsPlaying ? '■ Dừng' : '▶ Nghe cả hội thoại') +
              '</button>' +
              '<button class="chip ' + (appState.dlgShowPinyin ? 'is-active' : '') + '" id="dlgTogglePinyin" type="button">Pinyin</button>' +
              '<button class="chip ' + (appState.dlgShowVi ? 'is-active' : '') + '" id="dlgToggleVi" type="button">Dịch Việt</button>' +
            '</div>' +
          '</div>' +
          '<div class="chat-stream">' + linesHtml + '</div>' +
        '</div>' +
      '</div>';

    bindDictSubtabs(container);

    container.querySelectorAll('[data-dlg-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.stop();
        appState.dlgIsPlaying = false;
        appState.dlgSpeakingIdx = -1;
        appState.dlgId = btn.getAttribute('data-dlg-id');
        renderDictionary(container);
      });
    });

    el('dlgTogglePinyin').addEventListener('click', function () {
      appState.dlgShowPinyin = !appState.dlgShowPinyin;
      renderDictionary(container);
    });
    el('dlgToggleVi').addEventListener('click', function () {
      appState.dlgShowVi = !appState.dlgShowVi;
      renderDictionary(container);
    });
    el('dlgPlayAllBtn').addEventListener('click', function () {
      if (appState.dlgIsPlaying) {
        Audio.stop();
        appState.dlgIsPlaying = false;
        appState.dlgSpeakingIdx = -1;
        renderDictionary(container);
      } else {
        appState.dlgIsPlaying = true;
        renderDictionary(container);
        Audio.playDialogue(
          activeDlg.lines,
          function (idx) {
            appState.dlgSpeakingIdx = idx;
            container.querySelectorAll('[data-line-idx]').forEach(function (row) {
              row.classList.toggle('is-speaking', Number(row.getAttribute('data-line-idx')) === idx);
            });
          },
          function () {
            appState.dlgIsPlaying = false;
            appState.dlgSpeakingIdx = -1;
            if (appState.view === 'dictionary' && appState.dictTab === 'dialogues') {
              renderDictionary(el('viewContainer'));
            }
          }
        );
      }
    });

    container.querySelectorAll('[data-line-speak]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-line-speak'));
        Audio.speak(activeDlg.lines[idx].hanzi);
      });
    });
  }

  function bindDictSubtabs(container) {
    container.querySelectorAll('[data-dict-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.stop();
        appState.dlgIsPlaying = false;
        appState.dlgSpeakingIdx = -1;
        appState.dictTab = btn.getAttribute('data-dict-tab');
        renderDictionary(container);
      });
    });
  }

  function renderVocabResults() {
    var listEl = el('dictVocabList');
    var metaEl = el('dictResultMeta');
    if (!listEl || !metaEl) return;

    var qRaw = appState.dictSearch.trim();
    var qVi = UTILS.stripVietnamese(qRaw);
    var qPy = UTILS.stripTone(qRaw);

    var filtered = Store.getAllWords().filter(function (w) {
      if (appState.dictTopic !== 'all' && w.topic !== appState.dictTopic) return false;
      if (appState.dictHsk === '1' && w.hsk !== 1) return false;
      if (appState.dictHsk === '2' && w.hsk !== 2) return false;
      if (appState.dictHsk === 'custom' && !w.isCustom) return false;

      if (appState.dictStatus === 'bookmarked' && !Store.isBookmarked(w.id)) return false;
      if (appState.dictStatus === 'mastered' && Store.getWordProgress(w.id).status !== 'mastered') return false;
      if (appState.dictStatus === 'learning' && Store.getWordProgress(w.id).status !== 'learning') return false;
      if (appState.dictStatus === 'new' && Store.getWordProgress(w.id).status !== 'new') return false;

      if (qRaw) {
        return (
          w.hanzi.indexOf(qRaw) !== -1 ||
          UTILS.stripTone(w.pinyin).indexOf(qPy) !== -1 ||
          UTILS.stripVietnamese(w.meaning).indexOf(qVi) !== -1 ||
          UTILS.stripVietnamese(w.hanViet).indexOf(qVi) !== -1
        );
      }
      return true;
    });

    var visible = filtered.slice(0, appState.dictLimit);
    var remaining = filtered.length - visible.length;

    metaEl.textContent = remaining > 0
      ? 'Tìm thấy ' + filtered.length + ' từ vựng (đang hiển thị ' + visible.length + ')'
      : 'Tìm thấy ' + filtered.length + ' từ vựng';

    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><div class="hanzi">无</div><h3>Không tìm thấy từ phù hợp</h3><p class="muted-text">Thử xóa bớt bộ lọc hoặc thêm từ mới bằng nút "+ Thêm từ".</p></div>';
      return;
    }

    var moreBtnHtml = remaining > 0
      ? '<div style="grid-column:1/-1;text-align:center;margin-top:8px;"><button class="btn btn-secondary" id="dictLoadMoreBtn" type="button">Hiển thị thêm (còn ' + remaining + ' từ)</button></div>'
      : '';

    listEl.innerHTML = visible.map(function (w) {
      var bm = Store.isBookmarked(w.id);
      var prog = Store.getWordProgress(w.id);
      return (
        '<article class="vocab-card">' +
          '<div class="vocab-card-head">' +
            '<div>' +
              '<div class="hanzi vocab-hanzi">' + UTILS.renderToneHanzi(w.hanzi, w.pinyin) + '</div>' +
              '<div class="vocab-pinyin">' + UTILS.renderTonePinyin(w.pinyin) + '</div>' +
            '</div>' +
            '<div class="vocab-actions">' +
              '<button class="icon-btn" data-vc-speak="' + UTILS.escapeHtml(w.hanzi) + '" type="button" title="Nghe phát âm">🔊</button>' +
              '<button class="icon-btn ' + (bm ? 'is-active' : '') + '" data-vc-bm="' + w.id + '" type="button" title="Lưu từ">' + (bm ? '★' : '☆') + '</button>' +
              '<button class="icon-btn" data-vc-write="' + w.id + '" type="button" title="Tập viết chữ này">笔</button>' +
              (w.isCustom ? '<button class="icon-btn" data-vc-del="' + w.id + '" type="button" title="Xóa từ tự thêm" style="color:var(--danger);">🗑</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="vocab-meaning">' + UTILS.escapeHtml(w.meaning) + '</div>' +
          '<div class="btn-row">' +
            (w.hanViet ? '<span class="badge badge-gold">Hán-Việt: ' + UTILS.escapeHtml(w.hanViet) + '</span>' : '') +
            (w.hsk ? '<span class="badge">HSK ' + w.hsk + '</span>' : '<span class="badge badge-blue">Tự thêm</span>') +
            (prog.status === 'mastered' ? '<span class="badge badge-jade">Đã thuộc</span>' : prog.status === 'learning' ? '<span class="badge badge-gold">Đang học</span>' : '') +
          '</div>' +
          (w.example && w.example.hanzi
            ? '<div class="vocab-example"><span class="hanzi">' + UTILS.escapeHtml(w.example.hanzi) + '</span> — ' + UTILS.escapeHtml(w.example.vi) + '</div>'
            : '') +
        '</article>'
      );
    }).join('') + moreBtnHtml;

    var loadMoreBtn = el('dictLoadMoreBtn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        appState.dictLimit += 60;
        renderVocabResults();
      });
    }

    listEl.querySelectorAll('[data-vc-speak]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.speak(btn.getAttribute('data-vc-speak'));
      });
    });
    listEl.querySelectorAll('[data-vc-bm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-vc-bm');
        Store.toggleBookmark(id);
        renderVocabResults();
      });
    });
    listEl.querySelectorAll('[data-vc-write]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate('writing', { wrWordId: btn.getAttribute('data-vc-write') });
      });
    });
    listEl.querySelectorAll('[data-vc-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-vc-del');
        Store.deleteCustomWord(id);
        toast('Đã xóa từ vựng tự thêm.');
        buildFlashcardDeck();
        renderVocabResults();
      });
    });
  }

  // ==================== MODALS ====================
  function openModal(id) {
    var m = el(id);
    if (m) m.hidden = false;
  }

  function closeModal(id) {
    var m = el(id);
    if (m) m.hidden = true;
  }

  function bindModals() {
    // Populate topic select for custom word form
    el('cwTopic').innerHTML = DATA.TOPICS.map(function (t) {
      return '<option value="' + t.id + '">' + UTILS.escapeHtml(t.name) + '</option>';
    }).join('');

    function updateCustomPreview() {
      var h = el('cwHanzi').value.trim() || '汉字';
      var p = el('cwPinyin').value.trim() || 'hàn zì';
      el('customWordPreview').innerHTML =
        '<div class="hanzi preview-hanzi">' + UTILS.renderToneHanzi(h, p) + '</div>' +
        '<div class="preview-pinyin">' + UTILS.renderTonePinyin(p) + '</div>';
    }
    el('cwHanzi').addEventListener('input', updateCustomPreview);
    el('cwPinyin').addEventListener('input', updateCustomPreview);

    el('openAddWordBtn').addEventListener('click', function () {
      el('addWordForm').reset();
      updateCustomPreview();
      openModal('addWordModal');
    });

    el('addWordForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var hanzi = el('cwHanzi').value.trim();
      var pinyin = el('cwPinyin').value.trim();
      var meaning = el('cwMeaning').value.trim();
      if (!hanzi || !pinyin || !meaning) return;
      Store.addCustomWord({
        hanzi: hanzi,
        pinyin: pinyin,
        hanViet: el('cwHanViet').value,
        meaning: meaning,
        wordType: el('cwType').value,
        topic: el('cwTopic').value,
        exHanzi: el('cwExHanzi').value,
        exPinyin: el('cwExPinyin').value,
        exVi: el('cwExVi').value,
        tip: el('cwTip').value
      });
      closeModal('addWordModal');
      buildFlashcardDeck();
      toast('Đã thêm từ "' + hanzi + '" thành công!');
      renderView();
    });

    function openSettings() {
      var st = Store.getState();
      el('settingDailyGoal').value = st.stats.dailyGoal || 10;
      el('settingDailyGoalVal').textContent = (st.stats.dailyGoal || 10) + ' từ';
      el('settingSpeechRate').value = st.settings.speechRate || 0.9;
      el('settingSpeechRateVal').textContent = Number(st.settings.speechRate || 0.9).toFixed(1) + '×';
      el('settingSfx').checked = st.settings.sfx !== false;
      updatePwaStatus();
      openModal('settingsModal');
    }

    function updatePwaStatus() {
      var badge = el('pwaOfflineStatus');
      if (!badge) return;
      var canSw = ('serviceWorker' in navigator) &&
        (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
      if (!canSw) {
        badge.className = 'badge badge-gold';
        badge.textContent = 'Cần chạy qua HTTPS/localhost';
        return;
      }
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && (reg.active || reg.installing || reg.waiting)) {
          badge.className = 'badge badge-jade';
          badge.textContent = 'Sẵn sàng chạy offline (PWA)';
        } else {
          badge.className = 'badge';
          badge.textContent = 'Chưa kích hoạt cache offline';
        }
      }).catch(function () {
        badge.className = 'badge';
        badge.textContent = 'Không xác định';
      });
    }

    el('openSettingsBtn').addEventListener('click', openSettings);
    el('mobileSettingsBtn').addEventListener('click', openSettings);

    el('settingDailyGoal').addEventListener('input', function (e) {
      el('settingDailyGoalVal').textContent = e.target.value + ' từ';
      Store.updateSetting('dailyGoal', Number(e.target.value));
      if (appState.view === 'dashboard') renderDashboard(el('viewContainer'));
    });

    el('settingSpeechRate').addEventListener('input', function (e) {
      el('settingSpeechRateVal').textContent = Number(e.target.value).toFixed(1) + '×';
      Store.updateSetting('speechRate', Number(e.target.value));
    });

    el('settingSfx').addEventListener('change', function (e) {
      Store.updateSetting('sfx', e.target.checked);
    });

    el('exportDataBtn').addEventListener('click', function () {
      var blob = new Blob([Store.exportJSON()], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'han-ngu-studio-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast('Đã xuất file sao lưu JSON.');
    });

    el('importFileInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          Store.importJSON(String(reader.result));
          applyThemeAndToneClasses();
          buildFlashcardDeck();
          renderView();
          toast('Khôi phục dữ liệu thành công!');
          closeModal('settingsModal');
        } catch (err) {
          toast('File JSON không hợp lệ.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    el('importTextBtn').addEventListener('click', function () {
      var raw = el('importJsonText').value.trim();
      if (!raw) {
        toast('Vui lòng dán dữ liệu JSON trước.');
        return;
      }
      try {
        Store.importJSON(raw);
        applyThemeAndToneClasses();
        buildFlashcardDeck();
        renderView();
        toast('Khôi phục dữ liệu thành công!');
        el('importJsonText').value = '';
        closeModal('settingsModal');
      } catch (err) {
        toast('Dữ liệu JSON không hợp lệ.');
      }
    });

    el('resetProgressBtn').addEventListener('click', function () {
      if (window.confirm('Bạn có chắc muốn đặt lại toàn bộ tiến độ, XP và chuỗi ngày học? (Từ tự thêm sẽ được giữ nguyên)')) {
        Store.resetProgress();
        buildFlashcardDeck();
        renderView();
        toast('Đã đặt lại tiến độ học.');
        closeModal('settingsModal');
      }
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
      bd.addEventListener('click', function (e) {
        if (e.target === bd) bd.hidden = true;
      });
    });
  }

  // ==================== INIT ====================
  function init() {
    applyThemeAndToneClasses();
    buildFlashcardDeck();
    bindModals();

    document.querySelectorAll('[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-view'));
      });
    });

    el('toggleThemeBtn').addEventListener('click', function () {
      var cur = Store.getState().settings.theme;
      Store.updateSetting('theme', cur === 'dark' ? 'light' : 'dark');
      applyThemeAndToneClasses();
    });

    el('toggleToneBtn').addEventListener('click', function () {
      var cur = Store.getState().settings.toneColors !== false;
      Store.updateSetting('toneColors', !cur);
      applyThemeAndToneClasses();
      toast(!cur ? 'Đã bật tô màu thanh điệu' : 'Đã tắt tô màu thanh điệu');
    });

    window.addEventListener('resize', function () {
      if (appState.wrCanvas) appState.wrCanvas.resize();
    });

    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (appState.view !== 'flashcards' || !appState.fcDeck.length) return;
      if (!el('addWordModal').hidden || !el('settingsModal').hidden) return;

      if (e.code === 'Space') {
        e.preventDefault();
        flipFlashcard();
      } else if (e.key === 'a' || e.key === 'A') {
        Audio.speak(appState.fcDeck[appState.fcIndex].hanzi);
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        rateCurrentFlashcard(Number(e.key));
      } else if (e.key === 'ArrowRight') {
        appState.fcIndex = (appState.fcIndex + 1) % appState.fcDeck.length;
        appState.fcFlipped = false;
        renderFlashcards(el('viewContainer'));
      } else if (e.key === 'ArrowLeft') {
        appState.fcIndex = (appState.fcIndex - 1 + appState.fcDeck.length) % appState.fcDeck.length;
        appState.fcFlipped = false;
        renderFlashcards(el('viewContainer'));
      }
    });

    var hashView = (location.hash || '').replace('#', '');
    navigate(VIEW_META[hashView] ? hashView : 'dashboard');

    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // Ignore SW errors cleanly in dev contexts
      });
    }
  }

  window.HanNgu.App = {
    init: init,
    navigate: navigate,
    toast: toast
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
