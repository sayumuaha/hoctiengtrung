(function () {
  'use strict';

  window.HanNgu = window.HanNgu || {};

  var STORAGE_KEY = 'han_ngu_studio_v1';

  function todayStr() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function daysBetween(dateA, dateB) {
    if (!dateA || !dateB) return 999;
    var a = new Date(dateA + 'T00:00:00');
    var b = new Date(dateB + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  }

  function defaultState() {
    return {
      version: 1,
      progress: {},
      stats: {
        xp: 0,
        streak: 0,
        lastStudyDate: null,
        todayReviewed: 0,
        todayDate: todayStr(),
        dailyGoal: 10,
        quizzesCompleted: 0,
        totalCorrect: 0,
        totalAnswered: 0
      },
      bookmarks: [],
      customWords: [],
      settings: {
        theme: 'light',
        toneColors: true,
        showPinyinOnCard: false,
        sfx: true,
        speechRate: 0.9
      }
    };
  }

  var state = defaultState();

  function syncDailyCounter() {
    var today = todayStr();
    if (state.stats.todayDate !== today) {
      state.stats.todayDate = today;
      state.stats.todayReviewed = 0;
    }
    if (state.stats.lastStudyDate) {
      var gap = daysBetween(state.stats.lastStudyDate, today);
      if (gap > 1) {
        state.stats.streak = 0;
      }
    }
  }

  function touchStudyDay() {
    var today = todayStr();
    syncDailyCounter();
    if (state.stats.lastStudyDate !== today) {
      var gap = daysBetween(state.stats.lastStudyDate, today);
      state.stats.streak = gap === 1 ? (state.stats.streak || 0) + 1 : 1;
      state.stats.lastStudyDate = today;
    }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var base = defaultState();
        state = {
          version: 1,
          progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
          stats: Object.assign({}, base.stats, parsed.stats || {}),
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
          customWords: Array.isArray(parsed.customWords) ? parsed.customWords : [],
          settings: Object.assign({}, base.settings, parsed.settings || {})
        };
      }
    } catch (e) {
      state = defaultState();
    }
    syncDailyCounter();
    return state;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore quota errors cleanly
    }
  }

  function getState() {
    return state;
  }

  function getAllWords() {
    var baseWords = (window.HanNgu.DATA && window.HanNgu.DATA.VOCABULARY) || [];
    return state.customWords.concat(baseWords);
  }

  function getWordById(id) {
    var all = getAllWords();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function getWordProgress(id) {
    return state.progress[id] || {
      status: 'new',
      intervalDays: 0,
      reps: 0,
      nextReview: 0,
      lastReviewed: 0
    };
  }

  function reviewWord(id, quality) {
    // quality: 1 (Quên), 2 (Khó), 3 (Nhớ), 4 (Rất dễ)
    var now = Date.now();
    var p = Object.assign({}, getWordProgress(id));
    var xpGain = 0;

    if (quality === 1) {
      p.reps = 0;
      p.intervalDays = 0;
      p.status = 'learning';
      p.nextReview = now + 10 * 60 * 1000;
      xpGain = 2;
    } else if (quality === 2) {
      p.reps = Math.max(1, p.reps);
      p.intervalDays = p.intervalDays > 0 ? Math.max(1, Math.round(p.intervalDays * 1.2)) : 1;
      p.status = 'learning';
      p.nextReview = now + p.intervalDays * 86400000;
      xpGain = 5;
    } else if (quality === 3) {
      p.reps = (p.reps || 0) + 1;
      if (p.reps === 1) p.intervalDays = 1;
      else if (p.reps === 2) p.intervalDays = 3;
      else p.intervalDays = Math.round(p.intervalDays * 2.1);
      p.status = p.reps >= 2 || p.intervalDays >= 3 ? 'mastered' : 'learning';
      p.nextReview = now + p.intervalDays * 86400000;
      xpGain = 8;
    } else {
      p.reps = (p.reps || 0) + 2;
      p.intervalDays = p.intervalDays > 0 ? Math.round(p.intervalDays * 3) : 6;
      p.status = 'mastered';
      p.nextReview = now + p.intervalDays * 86400000;
      xpGain = 12;
    }

    p.lastReviewed = now;
    state.progress[id] = p;

    touchStudyDay();
    state.stats.todayReviewed = (state.stats.todayReviewed || 0) + 1;
    state.stats.xp = (state.stats.xp || 0) + xpGain;
    save();
    return { progress: p, xpGain: xpGain };
  }

  function recordQuizResult(correct, total) {
    touchStudyDay();
    var xpGain = correct * 10 + (correct === total && total > 0 ? 25 : 0);
    state.stats.quizzesCompleted = (state.stats.quizzesCompleted || 0) + 1;
    state.stats.totalCorrect = (state.stats.totalCorrect || 0) + correct;
    state.stats.totalAnswered = (state.stats.totalAnswered || 0) + total;
    state.stats.xp = (state.stats.xp || 0) + xpGain;
    save();
    return xpGain;
  }

  function isBookmarked(id) {
    return state.bookmarks.indexOf(id) !== -1;
  }

  function toggleBookmark(id) {
    var idx = state.bookmarks.indexOf(id);
    if (idx === -1) {
      state.bookmarks.push(id);
      save();
      return true;
    }
    state.bookmarks.splice(idx, 1);
    save();
    return false;
  }

  function addCustomWord(word) {
    var newWord = {
      id: 'cw_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      hanzi: word.hanzi.trim(),
      pinyin: word.pinyin.trim(),
      hanViet: (word.hanViet || '').trim(),
      meaning: word.meaning.trim(),
      wordType: word.wordType || 'Từ vựng',
      hsk: 0,
      topic: word.topic || 'greetings',
      example: {
        hanzi: (word.exHanzi || '').trim(),
        pinyin: (word.exPinyin || '').trim(),
        vi: (word.exVi || '').trim()
      },
      tip: (word.tip || '').trim(),
      isCustom: true
    };
    state.customWords.unshift(newWord);
    save();
    return newWord;
  }

  function deleteCustomWord(id) {
    state.customWords = state.customWords.filter(function (w) { return w.id !== id; });
    delete state.progress[id];
    state.bookmarks = state.bookmarks.filter(function (b) { return b !== id; });
    save();
  }

  function updateSetting(key, val) {
    if (key === 'dailyGoal') {
      state.stats.dailyGoal = Number(val) || 10;
    } else {
      state.settings[key] = val;
    }
    save();
  }

  function getDueWords() {
    var now = Date.now();
    return getAllWords().filter(function (w) {
      var p = state.progress[w.id];
      return p && p.nextReview && p.nextReview <= now;
    });
  }

  function getSummaryStats() {
    var all = getAllWords();
    var mastered = 0;
    var learning = 0;
    for (var i = 0; i < all.length; i++) {
      var p = state.progress[all[i].id];
      if (!p) continue;
      if (p.status === 'mastered') mastered++;
      else if (p.status === 'learning') learning++;
    }
    return {
      totalWords: all.length,
      mastered: mastered,
      learning: learning,
      dueCount: getDueWords().length,
      bookmarksCount: state.bookmarks.length,
      customCount: state.customWords.length,
      xp: state.stats.xp || 0,
      streak: state.stats.streak || 0,
      todayReviewed: state.stats.todayReviewed || 0,
      dailyGoal: state.stats.dailyGoal || 10,
      accuracy: state.stats.totalAnswered > 0
        ? Math.round((state.stats.totalCorrect / state.stats.totalAnswered) * 100)
        : 0
    };
  }

  function getTopicStats(topicId) {
    var words = getAllWords().filter(function (w) { return w.topic === topicId; });
    var mastered = 0;
    var learning = 0;
    for (var i = 0; i < words.length; i++) {
      var p = state.progress[words[i].id];
      if (!p) continue;
      if (p.status === 'mastered') mastered++;
      else if (p.status === 'learning') learning++;
    }
    return {
      total: words.length,
      mastered: mastered,
      learning: learning,
      pct: words.length ? Math.round((mastered / words.length) * 100) : 0
    };
  }

  function getHskStats(level) {
    var words = getAllWords().filter(function (w) { return w.hsk === level; });
    var mastered = 0;
    var learning = 0;
    for (var i = 0; i < words.length; i++) {
      var p = state.progress[words[i].id];
      if (!p) continue;
      if (p.status === 'mastered') mastered++;
      else if (p.status === 'learning') learning++;
    }
    return {
      total: words.length,
      mastered: mastered,
      learning: learning,
      pct: words.length ? Math.round((mastered / words.length) * 100) : 0
    };
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(str) {
    var parsed = JSON.parse(str);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Dữ liệu JSON không hợp lệ.');
    }
    var base = defaultState();
    state = {
      version: 1,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      stats: Object.assign({}, base.stats, parsed.stats || {}),
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      customWords: Array.isArray(parsed.customWords) ? parsed.customWords : [],
      settings: Object.assign({}, base.settings, parsed.settings || {})
    };
    syncDailyCounter();
    save();
    return state;
  }

  function resetProgress() {
    var keptSettings = Object.assign({}, state.settings);
    var keptCustom = state.customWords.slice();
    state = defaultState();
    state.settings = keptSettings;
    state.customWords = keptCustom;
    save();
  }

  load();

  window.HanNgu.Store = {
    load: load,
    save: save,
    getState: getState,
    getAllWords: getAllWords,
    getWordById: getWordById,
    getWordProgress: getWordProgress,
    reviewWord: reviewWord,
    recordQuizResult: recordQuizResult,
    isBookmarked: isBookmarked,
    toggleBookmark: toggleBookmark,
    addCustomWord: addCustomWord,
    deleteCustomWord: deleteCustomWord,
    updateSetting: updateSetting,
    getDueWords: getDueWords,
    getSummaryStats: getSummaryStats,
    getTopicStats: getTopicStats,
    getHskStats: getHskStats,
    exportJSON: exportJSON,
    importJSON: importJSON,
    resetProgress: resetProgress
  };
})();
