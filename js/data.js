(function () {
  'use strict';

  window.HanNgu = window.HanNgu || {};

  var TONE_MAP = {
    'ā': 1, 'ē': 1, 'ī': 1, 'ō': 1, 'ū': 1, 'ǖ': 1,
    'á': 2, 'é': 2, 'í': 2, 'ó': 2, 'ú': 2, 'ǘ': 2,
    'ǎ': 3, 'ě': 3, 'ǐ': 3, 'ǒ': 3, 'ǔ': 3, 'ǚ': 3,
    'à': 4, 'è': 4, 'ì': 4, 'ò': 4, 'ù': 4, 'ǜ': 4
  };

  var STRIP_MAP = {
    'ā': 'a', 'á': 'a', 'ǎ': 'a', 'à': 'a',
    'ē': 'e', 'é': 'e', 'ě': 'e', 'è': 'e',
    'ī': 'i', 'í': 'i', 'ǐ': 'i', 'ì': 'i',
    'ō': 'o', 'ó': 'o', 'ǒ': 'o', 'ò': 'o',
    'ū': 'u', 'ú': 'u', 'ǔ': 'u', 'ù': 'u',
    'ǖ': 'u', 'ǘ': 'u', 'ǚ': 'u', 'ǜ': 'u', 'ü': 'u',
    'Ā': 'a', 'Á': 'a', 'Ǎ': 'a', 'À': 'a',
    'Ē': 'e', 'É': 'e', 'Ě': 'e', 'È': 'e',
    'Ī': 'i', 'Í': 'i', 'Ǐ': 'i', 'Ì': 'i',
    'Ō': 'o', 'Ó': 'o', 'Ǒ': 'o', 'Ò': 'o',
    'Ū': 'u', 'Ú': 'u', 'Ǔ': 'u', 'Ù': 'u',
    'Ǖ': 'u', 'Ǘ': 'u', 'Ǚ': 'u', 'Ǜ': 'u', 'Ü': 'u'
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function detectTone(syllable) {
    if (!syllable) return 5;
    var s = String(syllable).toLowerCase();
    for (var i = 0; i < s.length; i++) {
      if (TONE_MAP[s[i]]) return TONE_MAP[s[i]];
    }
    return 5;
  }

  function stripTone(str) {
    if (!str) return '';
    var out = '';
    var s = String(str);
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      out += STRIP_MAP[ch] ? STRIP_MAP[ch] : ch.toLowerCase();
    }
    return out.replace(/[\s'’.,!?。，！？]/g, '').replace(/v/g, 'u');
  }

  function stripVietnamese(str) {
    if (!str) return '';
    return String(str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  function renderTonePinyin(pinyin) {
    if (!pinyin) return '';
    var tokens = String(pinyin).trim().split(/\s+/);
    return tokens.map(function (tok) {
      var tone = detectTone(tok);
      return '<span class="tone-' + tone + '">' + escapeHtml(tok) + '</span>';
    }).join(' ');
  }

  function renderToneHanzi(hanzi, pinyin) {
    if (!hanzi) return '';
    var chars = Array.from(String(hanzi));
    var syllables = pinyin
      ? String(pinyin).replace(/[.,!?。，！？:：；;]/g, ' ').trim().split(/\s+/).filter(Boolean)
      : [];
    var sIdx = 0;
    return chars.map(function (ch) {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        var tone = syllables[sIdx] ? detectTone(syllables[sIdx]) : 5;
        sIdx++;
        return '<span class="tone-' + tone + '">' + escapeHtml(ch) + '</span>';
      }
      return escapeHtml(ch);
    }).join('');
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  var TOPICS = [
    {
      id: 'greetings',
      name: 'Giao tiếp & Xưng hô',
      hanzi: '礼',
      desc: 'Chào hỏi, hỏi đáp, xưng hô và ngữ khí cơ bản'
    },
    {
      id: 'numbers',
      name: 'Số đếm, Thời gian & Lượng từ',
      hanzi: '时',
      desc: 'Số đếm, ngày tháng, giờ giấc và lượng từ'
    },
    {
      id: 'family',
      name: 'Con người, Gia đình & Cơ thể',
      hanzi: '家',
      desc: 'Gia đình, nghề nghiệp, cơ thể và thú cưng'
    },
    {
      id: 'food',
      name: 'Ẩm thực, Mua sắm & Đồ vật',
      hanzi: '食',
      desc: 'Món ăn, đồ uống, tiền tệ và vật dụng hằng ngày'
    },
    {
      id: 'travel',
      name: 'Địa điểm, Giao thông & Thời tiết',
      hanzi: '行',
      desc: 'Nơi chốn, phương hướng, đi lại và thời tiết'
    },
    {
      id: 'daily',
      name: 'Học tập, Công việc & Sinh hoạt',
      hanzi: '学',
      desc: 'Trường lớp, công sở, thể thao và thói quen'
    },
    {
      id: 'verbs',
      name: 'Động từ cốt lõi',
      hanzi: '动',
      desc: 'Các động từ hành động, cảm xúc và năng nguyện'
    },
    {
      id: 'adj',
      name: 'Tính từ, Phó từ & Ngữ pháp',
      hanzi: '词',
      desc: 'Tính từ mô tả, màu sắc, phó từ và liên từ'
    }
  ];

  function hydrateWords(raw, hsk, prefix) {
    if (!Array.isArray(raw)) return [];
    return raw.map(function (t, i) {
      var idx = String(i + 1).padStart(3, '0');
      return {
        id: prefix + '_' + idx,
        hanzi: t[0],
        pinyin: t[1],
        hanViet: t[2],
        meaning: t[3],
        wordType: t[4],
        hsk: hsk,
        topic: t[5],
        example: {
          hanzi: t[6] || '',
          pinyin: t[7] || '',
          vi: t[8] || ''
        },
        tip: t[9] || ''
      };
    });
  }

  // Official HSK 1–2 (HSK 2.0) — 150 HSK 1 + 150 HSK 2 = 300 words
  var VOCABULARY = hydrateWords(window.HanNgu.RAW_HSK1, 1, 'h1')
    .concat(hydrateWords(window.HanNgu.RAW_HSK2, 2, 'h2'));

  var PINYIN_DATA = {
    tones: [
      { tone: 1, name: 'Thanh 1 (Âm bình)', contour: '55', example: 'mā', char: '妈', meaning: 'Mẹ', desc: 'Đọc cao và đều ngang từ đầu đến cuối, giữ ổn định độ cao.' },
      { tone: 2, name: 'Thanh 2 (Dương bình)', contour: '35', example: 'má', char: '麻', meaning: 'Cây gai / Tê', desc: 'Đi lên dứt khoát từ mức trung bình lên cao, gần giống dấu sắc.' },
      { tone: 3, name: 'Thanh 3 (Thượng thanh)', contour: '214', example: 'mǎ', char: '马', meaning: 'Con ngựa', desc: 'Xuống thấp nhất rồi lượn nhẹ lên. Trong câu thường chỉ đọc nửa phần trầm.' },
      { tone: 4, name: 'Thanh 4 (Khứ thanh)', contour: '51', example: 'mà', char: '骂', meaning: 'Mắng', desc: 'Rơi mạnh và nhanh từ đỉnh cao xuống đáy, dứt khoát như ra lệnh.' },
      { tone: 5, name: 'Thanh nhẹ (Khinh thanh)', contour: 'nhẹ', example: 'ma', char: '吗', meaning: 'Không? (trợ từ)', desc: 'Đọc ngắn, nhẹ và lướt, không nhấn trọng âm.' }
    ],
    initials: [
      { symbol: 'b', speakText: '波', tip: 'Môi khép rồi bật nhẹ, KHÔNG bật hơi (gần âm "p" nhẹ).' },
      { symbol: 'p', speakText: '坡', tip: 'Giống b nhưng bật hơi thật mạnh ra ngoài.' },
      { symbol: 'm', speakText: '摸', tip: 'Đọc giống âm "m" trong tiếng Việt.' },
      { symbol: 'f', speakText: '佛', tip: 'Răng trên chạm môi dưới, giống âm "ph" nhẹ.' },
      { symbol: 'd', speakText: '得', tip: 'Đầu lưỡi chạm lợi trên, không bật hơi (gần "t" nhẹ).' },
      { symbol: 't', speakText: '特', tip: 'Giống d nhưng bật hơi mạnh (gần "th" bật hơi).' },
      { symbol: 'n', speakText: '呢', tip: 'Đọc giống âm "n" trong tiếng Việt.' },
      { symbol: 'l', speakText: '勒', tip: 'Đọc giống âm "l" trong tiếng Việt.' },
      { symbol: 'g', speakText: '哥', tip: 'Âm cuống họng, không bật hơi (gần "c/k" nhẹ).' },
      { symbol: 'k', speakText: '科', tip: 'Giống g nhưng bật hơi mạnh từ cuống họng.' },
      { symbol: 'h', speakText: '喝', tip: 'Ma sát nhẹ ở cuống họng, giữa "h" và "kh".' },
      { symbol: 'j', speakText: '鸡', tip: 'Mặt lưỡi áp vòm cứng, không bật hơi (môi dẹt).' },
      { symbol: 'q', speakText: '七', tip: 'Giống j nhưng bật hơi mạnh, đầu lưỡi đặt thấp.' },
      { symbol: 'x', speakText: '西', tip: 'Mặt lưỡi gần vòm cứng, xát nhẹ (giữa "s" và "x" nhẹ).' },
      { symbol: 'zh', speakText: '知', tip: 'Uốn đầu lưỡi lên vòm cứng, KHÔNG bật hơi (gần "tr").' },
      { symbol: 'ch', speakText: '吃', tip: 'Uốn lưỡi giống zh nhưng bật hơi thật mạnh.' },
      { symbol: 'sh', speakText: '诗', tip: 'Uốn lưỡi lên vòm cứng và xát hơi (gần "s" nặng).' },
      { symbol: 'r', speakText: '日', tip: 'Uốn lưỡi giống sh nhưng rung dây thanh nhẹ.' },
      { symbol: 'z', speakText: '资', tip: 'Đầu lưỡi thẳng sau răng, không bật hơi (gần "d/z").' },
      { symbol: 'c', speakText: '雌', tip: 'Giống z nhưng bật hơi mạnh qua kẽ răng.' },
      { symbol: 's', speakText: '思', tip: 'Đọc giống âm "x" trong tiếng Việt.' }
    ],
    finals: [
      { symbol: 'a', speakText: '啊', tip: 'Mở rộng miệng tự nhiên như "a".' },
      { symbol: 'o', speakText: '哦', tip: 'Tròn môi vừa, hơi khép ở cuối ("ô-u").' },
      { symbol: 'e', speakText: '鹅', tip: 'Giữa âm "ơ" và "ưa", hơi dẹt môi.' },
      { symbol: 'i', speakText: '衣', tip: 'Giống "i" tiếng Việt (trừ sau z/c/s/zh/ch/sh/r đọc là "ư").' },
      { symbol: 'u', speakText: '乌', tip: 'Tròn và chu môi như âm "u".' },
      { symbol: 'ü', speakText: '鱼', tip: 'Miệng nói "i" nhưng môi tròn như "u" (âm "uy" tròn môi).' },
      { symbol: 'ai', speakText: '爱', tip: 'Giống vần "ai" tiếng Việt.' },
      { symbol: 'ei', speakText: '诶', tip: 'Giống vần "ây" tiếng Việt.' },
      { symbol: 'ao', speakText: '奥', tip: 'Giống vần "ao" nhưng khép tròn hơn ở cuối.' },
      { symbol: 'ou', speakText: '欧', tip: 'Giống vần "âu" tiếng Việt.' },
      { symbol: 'an', speakText: '安', tip: 'Giống vần "an" tiếng Việt.' },
      { symbol: 'en', speakText: '恩', tip: 'Giống vần "ân" tiếng Việt.' },
      { symbol: 'ang', speakText: '昂', tip: 'Mở rộng miệng hơn "ang" tiếng Việt.' },
      { symbol: 'eng', speakText: '鞥', tip: 'Giống "âng" nhưng ngân âm mũi sâu hơn.' },
      { symbol: 'ong', speakText: '轰', tip: 'Giống "ung" tròn môi sâu.' },
      { symbol: 'ia', speakText: '呀', tip: 'Lướt nhanh từ "i" sang "a" ("ia").' },
      { symbol: 'ie', speakText: '耶', tip: 'Lướt nhanh từ "i" sang "ê" ("iê").' },
      { symbol: 'iao', speakText: '腰', tip: 'Lướt từ "i" sang "ao" ("i-ao").' },
      { symbol: 'iu', speakText: '优', tip: 'Thực chất là iou rút gọn, đọc "i-âu".' },
      { symbol: 'ian', speakText: '烟', tip: 'Đọc gần như "i-en", không phải "i-an".' },
      { symbol: 'in', speakText: '因', tip: 'Giống vần "in" tiếng Việt.' },
      { symbol: 'iang', speakText: '央', tip: 'Lướt nhanh "i" sang "ang".' },
      { symbol: 'ing', speakText: '英', tip: 'Ngân âm mũi "i-âng/inh".' },
      { symbol: 'ua', speakText: '蛙', tip: 'Lướt nhanh từ "u" sang "a" ("oa").' },
      { symbol: 'uo', speakText: '窝', tip: 'Lướt nhanh từ "u" sang "ô" ("uô").' },
      { symbol: 'uai', speakText: '歪', tip: 'Lướt từ "u" sang "ai" ("oai").' },
      { symbol: 'ui', speakText: '威', tip: 'Thực chất là uei rút gọn, đọc "u-ây".' },
      { symbol: 'uan', speakText: '弯', tip: 'Lướt từ "u" sang "an" ("oan").' },
      { symbol: 'un', speakText: '温', tip: 'Thực chất là uen rút gọn, đọc "u-ân".' },
      { symbol: 'uang', speakText: '汪', tip: 'Lướt từ "u" sang "ang".' },
      { symbol: 'üe', speakText: '约', tip: 'Tròn môi từ "ü" lướt sang "ê".' },
      { symbol: 'üan', speakText: '冤', tip: 'Tròn môi từ "ü" lướt sang "en".' },
      { symbol: 'ün', speakText: '晕', tip: 'Đọc gần âm "uyn" tròn môi.' },
      { symbol: 'er', speakText: '儿', tip: 'Âm "ơ" đồng thời cuộn nhẹ đầu lưỡi lên.' }
    ]
  };

  var DIALOGUES = [
    {
      id: 'd1',
      title: 'Làm quen lần đầu',
      level: 'HSK 1',
      scenario: 'Hai người bạn mới gặp nhau tại lớp học tiếng Trung.',
      lines: [
        { speaker: 'Tiểu Minh', side: 'left', hanzi: '你好！你叫什么名字？', pinyin: 'nǐ hǎo! nǐ jiào shén me míng zi?', vi: 'Xin chào! Bạn tên là gì?' },
        { speaker: 'Lan', side: 'right', hanzi: '你好！我叫小兰。你呢？', pinyin: 'nǐ hǎo! wǒ jiào xiǎo lán. nǐ ne?', vi: 'Chào bạn! Mình tên là Tiểu Lan. Còn bạn?' },
        { speaker: 'Tiểu Minh', side: 'left', hanzi: '我叫小明，我是中国学生。', pinyin: 'wǒ jiào xiǎo míng, wǒ shì zhōng guó xué sheng.', vi: 'Mình là Tiểu Minh, mình là sinh viên Trung Quốc.' },
        { speaker: 'Lan', side: 'right', hanzi: '很高兴认识你！', pinyin: 'hěn gāo xìng rèn shi nǐ!', vi: 'Rất vui được làm quen với bạn!' },
        { speaker: 'Tiểu Minh', side: 'left', hanzi: '我也很高兴认识你！', pinyin: 'wǒ yě hěn gāo xìng rèn shi nǐ!', vi: 'Mình cũng rất vui được gặp bạn!' }
      ]
    },
    {
      id: 'd2',
      title: 'Gọi món ở nhà hàng',
      level: 'HSK 1',
      scenario: 'Khách vào quán ăn gọi cơm, món ăn và đồ uống.',
      lines: [
        { speaker: 'Phục vụ', side: 'left', hanzi: '你好！请问你想吃什么？', pinyin: 'nǐ hǎo! qǐng wèn nǐ xiǎng chī shén me?', vi: 'Xin chào! Xin hỏi bạn muốn ăn gì ạ?' },
        { speaker: 'Khách', side: 'right', hanzi: '我要一碗米饭和一个中国菜。', pinyin: 'wǒ yào yī wǎn mǐ fàn hé yī gè zhōng guó cài.', vi: 'Cho tôi một bát cơm và một món Trung Quốc.' },
        { speaker: 'Phục vụ', side: 'left', hanzi: '好的。你想喝茶还是喝水？', pinyin: 'hǎo de. nǐ xiǎng hē chá hái shi hē shuǐ?', vi: 'Vâng ạ. Bạn muốn uống trà hay uống nước?' },
        { speaker: 'Khách', side: 'right', hanzi: '我要一杯热茶，谢谢！', pinyin: 'wǒ yào yī bēi rè chá, xiè xie!', vi: 'Cho tôi một ly trà nóng, cảm ơn nhé!' },
        { speaker: 'Phục vụ', side: 'left', hanzi: '不客气，请等五分钟。', pinyin: 'bú kè qi, qǐng děng wǔ fēn zhōng.', vi: 'Không có gì, vui lòng chờ 5 phút ạ.' }
      ]
    },
    {
      id: 'd3',
      title: 'Hỏi giá & Mua hàng',
      level: 'HSK 2',
      scenario: 'Mặc cả nhẹ nhàng khi mua quà lưu niệm ở cửa hàng.',
      lines: [
        { speaker: 'Khách', side: 'right', hanzi: '请问，这个杯子多少钱？', pinyin: 'qǐng wèn, zhè gè bēi zi duō shao qián?', vi: 'Xin hỏi cái cốc này bao nhiêu tiền?' },
        { speaker: 'Chủ tiệm', side: 'left', hanzi: '这个杯子一百块。', pinyin: 'zhè gè bēi zi yī bǎi kuài.', vi: 'Cái cốc này 100 tệ.' },
        { speaker: 'Khách', side: 'right', hanzi: '太贵了！便宜一点可以吗？', pinyin: 'tài guì le! pián yi yī diǎn kě yǐ ma?', vi: 'Đắt quá! Rẻ hơn chút được không ạ?' },
        { speaker: 'Chủ tiệm', side: 'left', hanzi: '好吧，八十块卖给你。', pinyin: 'hǎo ba, bā shí kuài mài gěi nǐ.', vi: 'Thôi được, bán cho bạn 80 tệ nhé.' },
        { speaker: 'Khách', side: 'right', hanzi: '谢谢，我买两个！', pinyin: 'xiè xie, wǒ mǎi liǎng gè!', vi: 'Cảm ơn, tôi mua hai cái!' }
      ]
    },
    {
      id: 'd4',
      title: 'Hỏi đường đến bệnh viện',
      level: 'HSK 2',
      scenario: 'Một du khách hỏi đường người dân địa phương.',
      lines: [
        { speaker: 'Du khách', side: 'right', hanzi: '请问，医院在哪里？', pinyin: 'qǐng wèn, yī yuàn zài nǎ lǐ?', vi: 'Xin hỏi bệnh viện ở đâu ạ?' },
        { speaker: 'Người dân', side: 'left', hanzi: '你一直往前面走。', pinyin: 'nǐ yī zhí wǎng qián miàn zǒu.', vi: 'Bạn cứ đi thẳng về phía trước.' },
        { speaker: 'Du khách', side: 'right', hanzi: '然后呢？', pinyin: 'rán hòu ne?', vi: 'Rồi sao nữa ạ?' },
        { speaker: 'Người dân', side: 'left', hanzi: '在商店的右边，非常近。', pinyin: 'zài shāng diàn de yòu biān, fēi cháng jìn.', vi: 'Nó ở bên phải cửa hàng, rất gần thôi.' },
        { speaker: 'Du khách', side: 'right', hanzi: '太好了，谢谢您！', pinyin: 'tài hǎo le, xiè xie nín!', vi: 'Tuyệt quá, cảm ơn bác ạ!' }
      ]
    },
    {
      id: 'd5',
      title: 'Chia sẻ về học tiếng Trung',
      level: 'HSK 2',
      scenario: 'Hai người bạn trò chuyện về việc học chữ Hán mỗi ngày.',
      lines: [
        { speaker: 'Minh', side: 'left', hanzi: '你每天学习中文吗？', pinyin: 'nǐ měi tiān xué xí zhōng wén ma?', vi: 'Bạn học tiếng Trung mỗi ngày à?' },
        { speaker: 'Hoa', side: 'right', hanzi: '是的，我现在每天学习三十分钟。', pinyin: 'shì de, wǒ xiàn zài měi tiān xué xí sān shí fēn zhōng.', vi: 'Đúng rồi, giờ mỗi ngày mình học 30 phút.' },
        { speaker: 'Minh', side: 'left', hanzi: '写汉字容易吗？', pinyin: 'xiě hàn zì róng yì ma?', vi: 'Viết chữ Hán có dễ không?' },
        { speaker: 'Hoa', side: 'right', hanzi: '开始有点难，但是多写就容易了。', pinyin: 'kāi shǐ yǒu diǎn nán, dàn shì duō xiě jiù róng yì le.', vi: 'Lúc đầu hơi khó, nhưng viết nhiều rồi sẽ dễ thôi.' },
        { speaker: 'Minh', side: 'left', hanzi: '我也想跟你一起学习！', pinyin: 'wǒ yě xiǎng gēn nǐ yī qǐ xué xí!', vi: 'Mình cũng muốn học cùng với bạn!' }
      ]
    }
  ];

  window.HanNgu.DATA = {
    TOPICS: TOPICS,
    VOCABULARY: VOCABULARY,
    PINYIN_DATA: PINYIN_DATA,
    DIALOGUES: DIALOGUES
  };

  window.HanNgu.UTILS = {
    escapeHtml: escapeHtml,
    detectTone: detectTone,
    stripTone: stripTone,
    stripVietnamese: stripVietnamese,
    renderTonePinyin: renderTonePinyin,
    renderToneHanzi: renderToneHanzi,
    shuffle: shuffle
  };
})();
