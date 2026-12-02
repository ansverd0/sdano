/* Сдано — приложение. Local-first, без бэкенда. */
(function () {
  'use strict';

  const cfg = window.SDANO || {};
  const TEST = new URLSearchParams(location.search).has('test');
  const KEY = (cfg.storageKey || 'sdano.v1') + (TEST ? '.test' : '');
  const DAY = 864e5;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.prototype.slice.call(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const rand = () => Math.random().toString(36).slice(2, 7);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TYPES = {
    essay: { label: 'эссе', emoji: '✍️' },
    test: { label: 'тест', emoji: '🧪' },
    presentation: { label: 'презентация', emoji: '📊' },
    project: { label: 'проект', emoji: '🛠' },
    report: { label: 'отчёт', emoji: '📄' },
    other: { label: 'другое', emoji: '📌' }
  };
  const EFFORTS = {
    s: { xp: 20, label: 'до 1 часа' },
    m: { xp: 40, label: '2–3 часа' },
    l: { xp: 70, label: 'весь вечер' }
  };
  const LEVELS = [
    { xp: 0, title: 'Первокурсник' },
    { xp: 100, title: 'Взялся за ум' },
    { xp: 250, title: 'Дедлайн-ниндзя' },
    { xp: 500, title: 'Закрыватель хвостов' },
    { xp: 900, title: 'Легенда сессии' },
    { xp: 1400, title: 'Машина дедлайнов' },
    { xp: 2100, title: 'Икона курса' },
    { xp: 3000, title: 'Сдал всё' },
    { xp: 4200, title: 'Академический ниндзя' },
    { xp: 6000, title: 'Легенда вуза' }
  ];
  const COLORS = ['#c9f25b', '#8ab6ff', '#ffb4a2', '#c0a8ff', '#ffc95c', '#9ee6c8'];
  const EMOJIS = ['📚', '📜', '💻', '🧪', '📊', '🛠', '📄', '🧠', '🎓', '✍️', '🎯', '🧩'];
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MONTHS_FULL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  const ACHS = [
    { id: 'first', icon: '👣', name: 'Первый шаг', desc: 'Отметить первое задание', test: (s, m) => m.doneCount >= 1 },
    { id: 'five', icon: '🔥', name: 'Разогрев', desc: 'Закрыть 5 заданий', test: (s, m) => m.doneCount >= 5 },
    { id: 'ten', icon: '💪', name: 'Десятка', desc: 'Закрыть 10 заданий', test: (s, m) => m.doneCount >= 10 },
    { id: 'subject', icon: '🏁', name: 'Дисциплина закрыта', desc: 'Все задания одной дисциплины', test: (s, m) => m.subjects.some((x) => x.total > 0 && x.done === x.total) },
    { id: 'early', icon: '🌅', name: 'Ранняя пташка', desc: 'Закрыть за 3+ дня до дедлайна', test: (s, m) => m.doneTasks.some((t) => { const d = effectiveDue(t); return d && new Date(t.doneAt) <= new Date(d.getTime() - 3 * DAY); }) },
    { id: 'night', icon: '🌚', name: 'Ночной дожор', desc: 'Отметить с 23:00 до 4:00', test: (s, m) => m.doneTasks.some((t) => { const h = new Date(t.doneAt).getHours(); return h >= 23 || h < 4; }) },
    { id: 'streak3', icon: '📅', name: 'Три дня подряд', desc: 'Заниматься 3 дня подряд', test: (s, m) => m.streak.best >= 3 },
    { id: 'streak7', icon: '🗓️', name: 'Неделя', desc: '7 дней подряд', test: (s, m) => m.streak.best >= 7 },
    { id: 'level3', icon: '⭐', name: 'Уровень 3', desc: 'Набрать 250 XP', test: (s, m) => m.xp >= 250 },
    { id: 'plan', icon: '🧠', name: 'План есть', desc: 'Собрать план по заданию', test: (s) => !!s.usedPlan },
    { id: 'pro', icon: '👑', name: 'Pro', desc: 'Активировать Pro', test: (s) => !!s.pro },
    { id: 'all', icon: '🏆', name: 'Всё сдано', desc: 'Закрыть все задания', test: (s, m) => m.total >= 5 && m.doneCount === m.total }
  ];

  const PLAN_STEPS = {
    essay: [
      ['Сформулировать тезис', 'Выпиши вопрос эссе и 3 тезиса, которые будешь доказывать.', 0.5],
      ['Собрать источники', '3–5 источников, цитаты со страницами и ссылками.', 1],
      ['Сделать каркас', 'Вступление → тезис → аргументы → контраргумент → вывод.', 0.5],
      ['Написать черновик', '60–70% текста без правок и перфекционизма.', 2],
      ['Правка', 'Сократи воду, проверь логику, ссылки и цитаты.', 1],
      ['Финал', 'Оформление, титул, проверка требований, сдача.', 0.5]
    ],
    test: [
      ['Собрать список тем', 'Выпиши все темы и вопросы из Moodle или методички.', 0.5],
      ['Пройтись по конспекту', 'Отметь темы, где плаваешь.', 1],
      ['Сделать шпаргалку', 'Короткие тезисы по слабым темам.', 1],
      ['Тренировка', 'Пройди пробный тест или вопросы из методички.', 0.5],
      ['Финальный прогон', 'Повтори шпаргалку и пройди тест.', 0.5]
    ],
    presentation: [
      ['Собрать материал', 'Тезисы, цифры, примеры — только то, что скажешь вслух.', 1],
      ['Сделать структуру', '5–8 слайдов: проблема → решение → вывод.', 0.5],
      ['Собрать слайды', 'Текст и картинки, без простыней.', 2],
      ['Отрепетировать', 'Проговори вслух с таймером 5–7 минут.', 1],
      ['Финал', 'Проверить шрифты, файл и запасную копию.', 0.5]
    ],
    project: [
      ['Сузить задачу', 'Что именно сдаём и по каким критериям оценивают.', 0.5],
      ['Собрать материал', 'Исследования, примеры, данные.', 1.5],
      ['Сделать прототип', 'Минимальная рабочая версия, без полировки.', 2],
      ['Оформить', 'Документ, презентация, приложения.', 1.5],
      ['Защита', 'Речь на 5 минут и ответы на вопросы.', 1]
    ],
    report: [
      ['Собрать материалы', 'Дневник, задания, подтверждающие документы.', 0.5],
      ['Сделать структуру', 'Введение → основная часть → выводы.', 0.5],
      ['Написать текст', 'По разделам, без редактирования по ходу.', 2],
      ['Оформить', 'Поля, шрифт, титул, нумерация.', 1],
      ['Финал', 'Проверить и сдать руководителю.', 0.5]
    ],
    other: [
      ['Понять, что сдаём', 'Выпиши критерии и формат сдачи.', 0.5],
      ['Собрать материалы', 'Всё, что понадобится.', 1],
      ['Сделать черновик', 'Минимальная версия.', 1.5],
      ['Довести', 'Проверить и оформить.', 1],
      ['Сдать', 'Отправить и сохранить подтверждение.', 0.5]
    ]
  };

  // ---------------------------------------------------------------- состояние
  function blankState() {
    return {
      v: 1,
      pro: false,
      proPlan: null,
      proSince: null,
      proSource: null,
      demoDismissed: false,
      usedPlan: false,
      subjects: [],
      tasks: [],
      days: [],
      ach: {},
      settings: { sound: true, aiKey: '', aiModel: '', aiEndpoint: '' }
    };
  }

  function dateKey(d = new Date()) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDaysISO(n, base = new Date()) {
    const d = new Date(base);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }
  function parseDue(t) {
    if (!t || !t.due || !/^\d{4}-\d{2}-\d{2}$/.test(t.due)) return null;
    return new Date(t.due + 'T23:59:00');
  }
  function subjectById(id) {
    return state.subjects.find((s) => s.id === id) || null;
  }
  function effectiveDue(t) {
    const own = parseDue(t);
    if (own) return own;
    const s = subjectById(t.subjectId);
    if (s && s.deadline) return new Date(s.deadline + 'T23:59:00');
    return null;
  }
  function fmtShort(d) {
    if (!(d instanceof Date) || isNaN(d)) return '—';
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b === 1) return one;
    if (b >= 2 && b <= 4) return few;
    return many;
  }
  function dueInfo(d) {
    if (!d) return { label: 'без даты', hot: false };
    const diff = d.getTime() - Date.now();
    if (diff < 0) return { label: 'просрочено', hot: true };
    const h = diff / 3.6e6;
    if (h < 24) return { label: Math.max(1, Math.round(h)) + ' ч', hot: true };
    const days = Math.floor(h / 24);
    return { label: days + ' ' + plural(days, 'день', 'дня', 'дней'), hot: days < 3 };
  }
  function tasksFor(subjectId) {
    return state.tasks.filter((t) => t.subjectId === subjectId);
  }
  function totalXp() {
    return state.tasks.reduce((a, t) => a + (t.doneAt ? t.xp : 0), 0);
  }
  function levelInfo(xp) {
    let i = LEVELS.length - 1;
    while (i > 0 && xp < LEVELS[i].xp) i--;
    const cur = LEVELS[i];
    const next = LEVELS[i + 1] || null;
    return {
      level: i + 1,
      title: cur.title,
      cur: cur.xp,
      next: next ? next.xp : null,
      pct: next ? clamp((xp - cur.xp) / (next.xp - cur.xp), 0, 1) : 1
    };
  }
  function calcStreak() {
    const days = Array.from(new Set(state.days)).sort();
    if (!days.length) return { cur: 0, best: 0 };
    const set = new Set(days);
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    if (!set.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let cur = 0;
    while (set.has(dateKey(cursor))) { cur++; cursor.setDate(cursor.getDate() - 1); }
    let best = 1;
    let run = 1;
    for (let i = 1; i < days.length; i++) {
      const a = new Date(days[i - 1] + 'T12:00');
      const b = new Date(days[i] + 'T12:00');
      if (Math.round((b - a) / DAY) === 1) { run++; best = Math.max(best, run); } else run = 1;
    }
    return { cur, best: Math.max(best, cur) };
  }
  function limitSubjects() { return cfg.freeSubjects || 3; }
  function limitTasks() { return cfg.freeTasks || 10; }
  function canAddSubject() { return state.pro || state.subjects.length < limitSubjects(); }
  function canAddTask() { return state.pro || state.tasks.length < limitTasks(); }

  function metrics() {
    const doneTasks = state.tasks.filter((t) => t.doneAt);
    const subjects = state.subjects.map((s) => {
      const list = tasksFor(s.id);
      return { s, total: list.length, done: list.filter((t) => t.doneAt).length };
    });
    return {
      doneTasks,
      doneCount: doneTasks.length,
      total: state.tasks.length,
      xp: totalXp(),
      streak: calcStreak(),
      subjects
    };
  }

  function seedState() {
    const s = blankState();
    s.subjects = [
      { id: 'demo-phil', name: 'Философия', emoji: '📜', color: COLORS[3], deadline: addDaysISO(16), demo: true },
      { id: 'demo-prog', name: 'Разработка программ', emoji: '💻', color: COLORS[1], deadline: addDaysISO(23), demo: true }
    ];
    s.tasks = [
      { id: 'demo-t1', subjectId: 'demo-phil', title: 'Эссе по «Федону»', type: 'essay', due: addDaysISO(14), effort: 'm', xp: 40, doneAt: null, notes: '', demo: true, createdAt: new Date().toISOString() },
      { id: 'demo-t2', subjectId: 'demo-phil', title: 'Эссе «Как достичь счастливой жизни?»', type: 'essay', due: addDaysISO(14), effort: 'm', xp: 40, doneAt: null, notes: '', demo: true, createdAt: new Date().toISOString() },
      { id: 'demo-t3', subjectId: 'demo-phil', title: 'Презентация с фото к творческой работе', type: 'presentation', due: addDaysISO(16), effort: 's', xp: 20, doneAt: null, notes: '', demo: true, createdAt: new Date().toISOString() },
      { id: 'demo-t4', subjectId: 'demo-prog', title: 'Программа в PDF', type: 'report', due: addDaysISO(22), effort: 'l', xp: 70, doneAt: null, notes: '', demo: true, createdAt: new Date().toISOString() },
      { id: 'demo-t5', subjectId: 'demo-prog', title: 'Аннотация + распечатать', type: 'other', due: addDaysISO(23), effort: 's', xp: 20, doneAt: null, notes: '', demo: true, createdAt: new Date().toISOString() }
    ];
    return s;
  }

  function normalizeState(raw) {
    const s = blankState();
    if (!raw || typeof raw !== 'object') return s;
    s.pro = !!raw.pro;
    s.proPlan = raw.proPlan === 'term' ? 'term' : raw.proPlan === 'month' ? 'month' : null;
    s.proSince = typeof raw.proSince === 'string' ? raw.proSince : null;
    s.proSource = raw.proSource === 'promo' ? 'promo' : raw.proSource === 'test' ? 'test' : null;
    s.demoDismissed = !!raw.demoDismissed;
    s.usedPlan = !!raw.usedPlan;
    s.subjects = (Array.isArray(raw.subjects) ? raw.subjects : []).filter((x) => x && x.id && x.name).slice(0, 100).map((x, i) => ({
      id: String(x.id),
      name: String(x.name).slice(0, 80),
      emoji: typeof x.emoji === 'string' && x.emoji ? x.emoji.slice(0, 4) : '📚',
      color: COLORS.indexOf(x.color) >= 0 ? x.color : COLORS[i % COLORS.length],
      deadline: typeof x.deadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.deadline) ? x.deadline : null,
      demo: !!x.demo
    }));
    const ids = new Set(s.subjects.map((x) => x.id));
    s.tasks = (Array.isArray(raw.tasks) ? raw.tasks : []).filter((t) => t && t.id && t.title && ids.has(t.subjectId)).slice(0, 1000).map((t) => {
      const doneAt = typeof t.doneAt === 'string' && !isNaN(new Date(t.doneAt)) ? t.doneAt : null;
      return {
        id: String(t.id),
        subjectId: String(t.subjectId),
        title: String(t.title).slice(0, 140),
        type: TYPES[t.type] ? t.type : 'other',
        due: typeof t.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : null,
        effort: EFFORTS[t.effort] ? t.effort : 'm',
        xp: clamp(Number(t.xp) || 40, 10, 200),
        doneAt,
        notes: typeof t.notes === 'string' ? t.notes.slice(0, 500) : '',
        demo: !!t.demo,
        createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString()
      };
    });
    s.days = (Array.isArray(raw.days) ? raw.days : []).filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
    if (raw.ach && typeof raw.ach === 'object') {
      Object.keys(raw.ach).forEach((id) => { if (ACHS.some((a) => a.id === id)) s.ach[id] = String(raw.ach[id] || new Date().toISOString()); });
    }
    const set = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    s.settings = {
      sound: set.sound !== false,
      aiKey: typeof set.aiKey === 'string' ? set.aiKey.slice(0, 200) : '',
      aiModel: typeof set.aiModel === 'string' ? set.aiModel.slice(0, 120) : '',
      aiEndpoint: typeof set.aiEndpoint === 'string' ? set.aiEndpoint.slice(0, 200) : ''
    };
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return normalizeState(JSON.parse(raw));
    } catch (e) {
      showError('Не удалось прочитать сохранение: ' + e.message);
      return null;
    }
  }
  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      showError('Прогресс не сохраняется: ' + e.message);
    }
  }

  let state = null;
  let lastFocus = null;
  let planCtx = null;
  let session = { combo: 0, lastAt: 0 };

  // ---------------------------------------------------------------- отрисовка
  function render() {
    renderHeader();
    renderStats();
    renderSubjects();
    renderAch();
    renderFocus();
    renderProBox();
    renderDemo();
    renderLimits();
  }

  function renderHeader() {
    $('#planPill').textContent = state.pro ? 'pro' : 'free';
    $('#planPill').classList.toggle('pro', state.pro);
    const xp = totalXp();
    const lvl = levelInfo(xp);
    $('#headLevel').textContent = lvl.level;
    $('#headXp').textContent = xp + ' XP';
    $('#headXpFill').style.width = (lvl.pct * 100).toFixed(1) + '%';
    $('#proBtn').hidden = state.pro;
    $('#todayLabel').textContent = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    $('#footYear').textContent = new Date().getFullYear();
  }

  function renderStats() {
    const m = metrics();
    const lvl = levelInfo(m.xp);
    $('#statLevel').textContent = lvl.level;
    $('#statLevelTitle').textContent = lvl.title;
    $('#statXp').textContent = lvl.next ? m.xp + ' / ' + lvl.next + ' XP' : m.xp + ' XP · максимум';
    $('#statXpFill').style.width = (lvl.pct * 100).toFixed(1) + '%';
    $('#statDone').textContent = m.doneCount + ' / ' + m.total;
    $('#statDoneSub').textContent = plural(m.total, 'задание', 'задания', 'заданий');
    $('#statStreak').textContent = m.streak.cur;
    $('#statStreakSub').textContent = plural(m.streak.cur, 'день', 'дня', 'дней') + ' подряд';

    const pending = state.tasks
      .filter((t) => !t.doneAt)
      .map((t) => ({ t, due: effectiveDue(t) }))
      .filter((x) => x.due)
      .sort((a, b) => a.due - b.due);
    if (!pending.length) {
      $('#statDays').textContent = state.tasks.length ? '🎉' : '0';
      $('#statDeadline').textContent = state.tasks.length ? 'всё закрыто' : 'добавь первый дедлайн';
    } else {
      const x = pending[0];
      const diff = x.due.getTime() - Date.now();
      const h = diff / 3.6e6;
      const s = subjectById(x.t.subjectId);
      if (diff < 0) {
        $('#statDays').textContent = '!';
        $('#statDeadline').textContent = 'просрочено · ' + (s ? s.name : '');
      } else if (h < 24) {
        $('#statDays').textContent = Math.max(1, Math.round(h));
        $('#statDeadline').textContent = (s ? s.name : '') + ' · часы';
      } else {
        const days = Math.floor(h / 24);
        $('#statDays').textContent = days;
        $('#statDeadline').textContent = (s ? s.name : '') + ' · до ' + fmtShort(x.due);
      }
    }
  }

  function taskSort(a, b) {
    const ad = !!a.doneAt;
    const bd = !!b.doneAt;
    if (ad !== bd) return ad ? 1 : -1;
    if (ad) return new Date(b.doneAt) - new Date(a.doneAt);
    const da = (effectiveDue(a) || new Date(8e15)).getTime();
    const db = (effectiveDue(b) || new Date(8e15)).getTime();
    return da - db;
  }

  function taskHTML(t) {
    const due = effectiveDue(t);
    const di = dueInfo(due);
    const type = TYPES[t.type] || TYPES.other;
    const done = !!t.doneAt;
    return '<div class="task' + (done ? ' done' : '') + '" data-id="' + t.id + '">' +
      '<button class="tcheck" type="button" data-act="toggle" data-id="' + t.id + '" aria-pressed="' + done + '" aria-label="Отметить: ' + esc(t.title) + '">✓</button>' +
      '<div class="tbody" data-act="edit" data-id="' + t.id + '">' +
        '<div class="ttitle">' + esc(t.title) + '</div>' +
        '<div class="tmeta">' +
          '<span class="type">' + type.emoji + ' ' + type.label + '</span>' +
          (due ? '<span class="' + (di.hot ? 'hot' : '') + '">до ' + fmtShort(due) + ' · ' + di.label + '</span>' : '<span>без даты</span>') +
          '<span>+' + t.xp + ' XP</span>' +
        '</div>' +
      '</div>' +
      '<button class="tplan" type="button" data-act="plan" data-id="' + t.id + '">🧠 план</button>' +
      '<button class="tdel" type="button" data-act="del" data-id="' + t.id + '" aria-label="Удалить задание">×</button>' +
      '</div>';
  }

  function subjectHTML(s) {
    const list = tasksFor(s.id).sort(taskSort);
    const done = list.filter((t) => t.doneAt).length;
    const total = list.length;
    const ratio = total ? done / total : 0;
    const C = 2 * Math.PI * 15.5;
    const due = s.deadline ? new Date(s.deadline + 'T23:59:00') : null;
    const di = dueInfo(due);
    const complete = total > 0 && done === total;
    return '<article class="subj' + (complete ? ' is-done' : '') + '" data-subject="' + s.id + '" style="--c:' + s.color + '">' +
      '<div class="subj-head">' +
        '<div class="subj-emoji">' + s.emoji + '</div>' +
        '<div class="subj-titles">' +
          '<h3>' + esc(s.name) + '</h3>' +
          '<div class="subj-meta"><b>' + total + ' ' + plural(total, 'задание', 'задания', 'заданий') + '</b> · закрыто ' + done + ' · ' + (due ? 'до ' + fmtShort(due) + ', ' + di.label : 'без дедлайна') + '</div>' +
        '</div>' +
        '<div class="subj-tools">' +
          '<svg class="subj-ring" viewBox="0 0 38 38" aria-hidden="true">' +
            '<circle cx="19" cy="19" r="15.5" fill="none" stroke="rgba(18,18,18,.15)" stroke-width="4"></circle>' +
            '<circle cx="19" cy="19" r="15.5" fill="none" stroke="' + s.color + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - ratio)).toFixed(1) + '" transform="rotate(-90 19 19)"></circle>' +
          '</svg>' +
          '<button class="icon-mini" type="button" data-act="edit-subject" data-id="' + s.id + '" aria-label="Изменить дисциплину">✎</button>' +
          '<button class="icon-mini danger" type="button" data-act="del-subject" data-id="' + s.id + '" aria-label="Удалить дисциплину">×</button>' +
        '</div>' +
      '</div>' +
      '<div class="subj-progress"><i style="width:' + (ratio * 100).toFixed(1) + '%"></i></div>' +
      '<div class="tasks">' +
        (list.length ? list.map(taskHTML).join('') : '<div class="subj-empty">Пока пусто. Добавь первое задание.</div>') +
      '</div>' +
      '<button class="add-task" type="button" data-act="add-task" data-subject="' + s.id + '">+ задание в «' + esc(s.name) + '»</button>' +
      '</article>';
  }

  function renderSubjects() {
    const host = $('#subjects');
    if (!state.subjects.length) {
      host.innerHTML = '<div class="subjects-empty">' +
        '<div class="big">🗂</div>' +
        '<h3>Пока ни одной дисциплины</h3>' +
        '<p>Добавь предмет и дедлайн — дальше станет понятнее.</p>' +
        '<button class="btn sm" type="button" data-act="add-subject">+ дисциплина</button> ' +
        '<button class="btn ghost sm" type="button" data-act="seed-demo">Показать пример</button>' +
        '</div>';
      return;
    }
    host.innerHTML = state.subjects.map(subjectHTML).join('');
  }

  function renderAch() {
    const unlocked = ACHS.filter((a) => state.ach[a.id]).length;
    $('#achCount').textContent = unlocked + ' / ' + ACHS.length;
    $('#achGrid').innerHTML = ACHS.map((a) => {
      const on = !!state.ach[a.id];
      return '<div class="ach' + (on ? ' unlocked' : '') + '" data-ach="' + a.id + '" title="' + esc(a.desc) + '">' +
        '<div class="ach-ic">' + a.icon + '</div>' +
        '<div><div class="ach-name">' + esc(a.name) + '</div><div class="ach-desc">' + esc(a.desc) + '</div></div>' +
        '</div>';
    }).join('');
  }

  function renderFocus() {
    const list = state.tasks
      .filter((t) => !t.doneAt)
      .map((t) => ({ t, due: effectiveDue(t) }))
      .sort((a, b) => (a.due ? a.due.getTime() : 8e15) - (b.due ? b.due.getTime() : 8e15))
      .slice(0, 3);
    $('#focusHint').textContent = list.length ? 'ближайшие ' + list.length : '';
    $('#focusList').innerHTML = list.length
      ? list.map((x) => {
        const s = subjectById(x.t.subjectId);
        const di = dueInfo(x.due);
        return '<div class="focus-item">' +
          '<button class="fcheck" type="button" data-act="toggle" data-id="' + x.t.id + '" aria-label="Отметить">✓</button>' +
          '<div class="fbody"><div class="ftitle">' + esc(x.t.title) + '</div><div class="fsub">' + esc(s ? s.name : '') + (x.due ? ' · до ' + fmtShort(x.due) + ' · ' + di.label : '') + '</div></div>' +
          '</div>';
      }).join('')
      : '<div class="focus-empty">' + (state.tasks.length ? 'Всё закрыто. Можно выдохнуть ☕' : 'Пока пусто. Добавь первое задание.') + '</div>';
  }

  function renderProBox() {
    const box = $('#proBox');
    box.classList.toggle('pro-on', state.pro);
    box.innerHTML = '<div class="pro-box-kicker">' + (state.pro ? 'pro активен' : 'pro') + '</div>' +
      '<h3>' + (state.pro ? 'Лимитов нет' : 'Снять лимиты') + '</h3>' +
      '<p>' + (state.pro ? 'AI-планы и экспорт в календарь включены. Спасибо, что поддерживаешь проект.' : 'AI-планы, экспорт в календарь и сколько угодно дисциплин.') + '</p>' +
      (state.pro ? '' :
        '<div class="pro-progress">' +
          '<span><i id="proSubjBar"></i></span>' +
          '<span><i id="proTaskBar"></i></span>' +
        '</div>') +
      '<button class="btn sm wide" type="button" data-act="pro-box">' + (state.pro ? 'Настройки' : 'Что в Pro') + '</button>';
    if (!state.pro) {
      const sBar = $('#proSubjBar');
      const tBar = $('#proTaskBar');
      if (sBar) sBar.style.width = clamp(state.subjects.length / limitSubjects() * 100, 0, 100).toFixed(1) + '%';
      if (tBar) tBar.style.width = clamp(state.tasks.length / limitTasks() * 100, 0, 100).toFixed(1) + '%';
    }
  }

  function renderDemo() {
    const hasDemo = state.subjects.some((s) => s.demo) || state.tasks.some((t) => t.demo);
    $('#demoBanner').hidden = !hasDemo || state.demoDismissed;
  }

  function renderLimits() {
    $('#limitsHint').textContent = state.pro
      ? 'без лимитов'
      : state.subjects.length + '/' + limitSubjects() + ' дисциплины · ' + state.tasks.length + '/' + limitTasks() + ' заданий';
  }

  // ---------------------------------------------------------------- модалки
  function openModal(html, opts) {
    const o = opts || {};
    lastFocus = document.activeElement;
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal' + (o.wide ? ' wide' : '') + (o.cls ? ' ' + o.cls : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.label || 'Окно') + '">' +
      '<button class="modal-x" type="button" data-close aria-label="Закрыть">×</button>' + html + '</div>';
    root.hidden = false;
    document.body.classList.add('modal-open');
    const first = root.querySelector('input:not([type=hidden]), select, textarea') || root.querySelector('.modal .btn');
    if (first) setTimeout(() => { try { first.focus(); } catch (e) { /* noop */ } }, 40);
  }

  function closeModal() {
    const root = $('#modalRoot');
    root.hidden = true;
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* noop */ } }
  }

  function openSubjectModal(id) {
    const s = id ? subjectById(id) : null;
    if (!s && !canAddSubject()) {
      openPaywall('subjects', () => openSubjectModal());
      return;
    }
    let picked = s ? s.emoji : EMOJIS[0];
    openModal(
      '<div class="modal-kicker">дисциплина</div>' +
      '<h2>' + (s ? 'Изменить дисциплину' : 'Новая дисциплина') + '</h2>' +
      '<form id="subjForm">' +
        '<div class="field"><label for="subjName">Название</label><input id="subjName" maxlength="60" placeholder="Философия" required value="' + (s ? esc(s.name) : '') + '"></div>' +
        '<div class="field"><label>Иконка</label><div class="emoji-row" id="emojiRow">' +
          EMOJIS.map((e) => '<button type="button" data-emoji="' + e + '" class="' + (e === picked ? 'on' : '') + '">' + e + '</button>').join('') +
        '</div></div>' +
        '<div class="field"><label for="subjDue">Дедлайн дисциплины</label><input id="subjDue" type="date" value="' + (s && s.deadline ? s.deadline : addDaysISO(14)) + '"></div>' +
        '<div class="form-actions"><button class="btn" type="submit">' + (s ? 'Сохранить' : 'Добавить') + '</button><button class="btn ghost" type="button" data-close>Отмена</button></div>' +
      '</form>',
      { label: 'Дисциплина' }
    );

    const row = $('#emojiRow');
    row.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-emoji]');
      if (!b) return;
      picked = b.dataset.emoji;
      $$('#emojiRow button').forEach((x) => x.classList.toggle('on', x === b));
    });

    $('#subjForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#subjName').value.trim();
      if (!name) { $('#subjName').focus(); return; }
      const deadline = $('#subjDue').value || null;
      if (s) {
        s.name = name;
        s.emoji = picked;
        s.deadline = deadline;
        s.demo = false;
        toast({ icon: '✏️', title: 'Дисциплина обновлена', sub: name });
      } else {
        state.subjects.push({ id: 's-' + Date.now() + '-' + rand(), name, emoji: picked, color: COLORS[state.subjects.length % COLORS.length], deadline, demo: false });
        toast({ icon: '📚', title: 'Дисциплина добавлена', sub: name });
      }
      saveState();
      render();
      closeModal();
    });
  }

  function openTaskModal(id, subjectId) {
    const task = id ? state.tasks.find((t) => t.id === id) : null;
    if (!state.subjects.length) {
      toast({ icon: '📚', title: 'Сначала добавь дисциплину', sub: 'Задание живёт внутри предмета' });
      openSubjectModal();
      return;
    }
    if (!task && !canAddTask()) {
      openPaywall('tasks', () => openTaskModal(null, subjectId));
      return;
    }
    const defaultSubject = task ? task.subjectId : (subjectId || state.subjects[0].id);
    const subj = subjectById(defaultSubject) || state.subjects[0];
    const effort = task ? task.effort : 'm';
    const due = task && task.due ? task.due : (subj.deadline || addDaysISO(7));
    openModal(
      '<div class="modal-kicker">задание</div>' +
      '<h2>' + (task ? 'Изменить задание' : 'Новое задание') + '</h2>' +
      '<form id="taskForm">' +
        '<div class="field"><label for="taskTitle">Что сдать</label><input id="taskTitle" maxlength="140" placeholder="Например: эссе по «Федону»" required value="' + (task ? esc(task.title) : '') + '"></div>' +
        '<div class="form-row">' +
          '<div class="field"><label for="taskSubject">Дисциплина</label><select id="taskSubject">' +
            state.subjects.map((s) => '<option value="' + s.id + '"' + (s.id === defaultSubject ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
          '</select></div>' +
          '<div class="field"><label for="taskType">Тип</label><select id="taskType">' +
            Object.keys(TYPES).map((k) => '<option value="' + k + '"' + ((task ? task.type : 'essay') === k ? ' selected' : '') + '>' + TYPES[k].emoji + ' ' + TYPES[k].label + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="form-row">' +
          '<div class="field"><label for="taskDue">Дедлайн</label><input id="taskDue" type="date" value="' + due + '"></div>' +
          '<div class="field"><label for="taskEffort">Сколько работы</label><select id="taskEffort">' +
            Object.keys(EFFORTS).map((k) => '<option value="' + k + '"' + (effort === k ? ' selected' : '') + '>' + EFFORTS[k].label + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field"><label for="taskNotes">Заметка</label><textarea id="taskNotes" maxlength="500" placeholder="Ссылки, требования, что не забыть">' + (task ? esc(task.notes) : '') + '</textarea></div>' +
        '<div class="form-actions">' +
          '<span class="xp-preview" id="xpPreview">+' + EFFORTS[effort].xp + ' XP</span>' +
          '<button class="btn" type="submit">' + (task ? 'Сохранить' : 'Добавить') + '</button>' +
          '<button class="btn ghost" type="button" data-close>Отмена</button>' +
        '</div>' +
      '</form>',
      { label: 'Задание' }
    );

    $('#taskEffort').addEventListener('change', (e) => {
      $('#xpPreview').textContent = '+' + EFFORTS[e.target.value].xp + ' XP';
    });

    $('#taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('#taskTitle').value.trim();
      if (!title) { $('#taskTitle').focus(); return; }
      const data = {
        subjectId: $('#taskSubject').value,
        title,
        type: $('#taskType').value,
        due: $('#taskDue').value || null,
        effort: $('#taskEffort').value,
        notes: $('#taskNotes').value.trim()
      };
      if (task) {
        Object.assign(task, data, { xp: EFFORTS[data.effort].xp, demo: false });
        toast({ icon: '✏️', title: 'Задание обновлено', sub: title });
      } else {
        state.tasks.push({
          id: 't-' + Date.now() + '-' + rand(),
          subjectId: data.subjectId,
          title: data.title,
          type: data.type,
          due: data.due,
          effort: data.effort,
          xp: EFFORTS[data.effort].xp,
          doneAt: null,
          notes: data.notes,
          demo: false,
          createdAt: new Date().toISOString()
        });
        toast({ icon: '📝', title: 'Задание добавлено', sub: title + ' · потенциал +' + EFFORTS[data.effort].xp + ' XP' });
      }
      saveState();
      render();
      closeModal();
    });
  }

  function confirmAction(title, text, okText, onOk) {
    openModal(
      '<div class="modal-kicker">подтверждение</div>' +
      '<h2>' + esc(title) + '</h2>' +
      '<p class="modal-sub">' + esc(text) + '</p>' +
      '<div class="form-actions"><button class="btn" type="button" id="confirmYes" style="background:var(--coral)">' + esc(okText) + '</button><button class="btn ghost" type="button" data-close>Отмена</button></div>',
      { label: 'Подтверждение' }
    );
    $('#confirmYes').addEventListener('click', () => { closeModal(); onOk(); });
  }

  // ---------------------------------------------------------------- paywall
  function openPaywall(reason, after, initialPlan) {
    if (state.pro) {
      toast({ icon: '👑', title: 'Pro уже активен', sub: 'Лимитов нет' });
      if (after) after();
      return;
    }
    const reasons = {
      subjects: 'На Free можно ' + limitSubjects() + ' дисциплины. В Pro — сколько нужно.',
      tasks: 'На Free можно ' + limitTasks() + ' заданий. В Pro — без ограничений.',
      ai: 'AI-планы и план на неделю — в Pro. Локальный план по заданию остаётся бесплатным.',
      export: 'Экспорт в календарь (.ics) — в Pro.',
      default: 'Сними лимиты и включи AI-планы.'
    };
    let plan = initialPlan === 'term' ? 'term' : 'month';
    const price = () => plan === 'term' ? cfg.priceTerm : cfg.priceMonth;
    const period = () => plan === 'term' ? '₽ / семестр' : '₽ / месяц';
    const note = () => plan === 'term'
      ? '≈ ' + Math.round(cfg.priceTerm / (cfg.termMonths || 5)) + ' ₽/мес · ' + (cfg.termMonths || 5) + ' месяцев доступа'
      : 'отменить можно в любой момент';
    const card = (p, name, noteText, badge) =>
      '<button type="button" class="plan-card' + (plan === p ? ' on' : '') + '" data-plan="' + p + '">' +
        (badge ? '<span class="pc-badge">' + badge + '</span>' : '') +
        '<span class="pc-name">' + name + '</span>' +
        '<span class="pc-price">' + (p === 'term' ? cfg.priceTerm : cfg.priceMonth) + ' <small>₽</small></span>' +
        '<span class="pc-note">' + noteText + '</span>' +
      '</button>';

    openModal(
      '<div class="modal-kicker">Pro · без лимитов</div>' +
      '<h2>Снять лимиты</h2>' +
      '<p class="modal-sub">' + esc(reasons[reason] || reasons.default) + '</p>' +
      '<ul class="features-mini">' +
        '<li>без лимита дисциплин и заданий</li>' +
        '<li>AI-планы по заданию</li>' +
        '<li>план на неделю</li>' +
        '<li>экспорт в календарь .ics</li>' +
        '<li>все будущие Pro-фичи</li>' +
        '<li>поддержка проекта</li>' +
      '</ul>' +
      '<div class="plans" id="plans">' +
        card('month', 'Месяц', 'оплата раз в месяц') +
        card('term', 'Семестр', (cfg.termMonths || 5) + ' месяцев · выгоднее', 'выгодно') +
      '</div>' +
      '<div class="paywall-note">Оплата через ЮKassa подключается на этапе запуска. На бете Pro включается промокодом — он есть у первых тестировщиков.</div>' +
      '<form class="promo-row" id="promoForm"><input id="promoInput" placeholder="Промокод" autocomplete="off" aria-label="Промокод"><button class="btn sm" type="submit">Включить</button></form>' +
      '<p class="paywall-fine" id="promoError"></p>' +
      '<p class="paywall-fine">Нет кода? <a href="mailto:' + esc(cfg.email) + '?subject=' + encodeURIComponent('Хочу Pro в Сдано') + '">Написать нам</a> — расскажем, как получить доступ.</p>',
      { wide: true, cls: 'paywall', label: 'Pro' }
    );

    const refresh = () => {
      $$('#plans .plan-card').forEach((b) => b.classList.toggle('on', b.dataset.plan === plan));
      const priceEl = $('#plans .plan-card.on .pc-price');
      if (priceEl) priceEl.innerHTML = price() + ' <small>₽</small>';
      $('.paywall h2').textContent = plan === 'term' ? 'Семестр целиком' : 'Снять лимиты';
    };
    $('#plans').addEventListener('click', (e) => {
      const b = e.target.closest('[data-plan]');
      if (!b) return;
      plan = b.dataset.plan;
      refresh();
    });
    // подписи цен в карточках уже верные; note обновим у выбранной
    const origCard = $('#plans .plan-card.on .pc-note');
    if (origCard) origCard.textContent = plan === 'term' ? note() : 'оплата раз в месяц';

    $('#promoForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#promoInput').value.trim().toUpperCase();
      if (!code) return;
      if (code === String(cfg.promo || '').toUpperCase()) {
        closeModal();
        activatePro(plan, 'promo');
        if (after) after();
      } else {
        $('#promoError').textContent = 'Код не подошёл. Проверь раскладку и попробуй ещё раз.';
        $('#promoError').style.color = '#c53b20';
        $('#promoInput').focus();
      }
    });
  }

  function activatePro(plan, source) {
    state.pro = true;
    state.proPlan = plan === 'term' ? 'term' : 'month';
    state.proSource = source || 'promo';
    state.proSince = new Date().toISOString();
    saveState();
    render();
    toast({ icon: '👑', title: 'Pro активирован', sub: 'Лимиты сняты. AI и календарь включены.' });
    sfxLevel();
    burstCenter(70);
    checkAchievements();
  }

  // ---------------------------------------------------------------- действия
  function toggleTask(id) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    const wasDone = !!t.doneAt;
    const beforeXp = totalXp();

    if (wasDone) {
      t.doneAt = null;
      sfxUndo();
    } else {
      t.doneAt = new Date().toISOString();
      if (!state.days.includes(dateKey())) state.days.push(dateKey());
      const now = Date.now();
      session.combo = now - session.lastAt < 5 * 60 * 1000 ? session.combo + 1 : 1;
      session.lastAt = now;
    }
    saveState();
    render();

    if (!wasDone) {
      const el = document.querySelector('.task[data-id="' + id + '"]');
      if (el) {
        el.classList.add('justdone');
        setTimeout(() => el.classList.remove('justdone'), 500);
      }
      const check = document.querySelector('.task[data-id="' + id + '"] .tcheck');
      if (check) {
        const r = check.getBoundingClientRect();
        floatXP(r.left + r.width / 2, r.top, '+' + t.xp + ' XP' + (session.combo > 1 ? ' · ×' + session.combo : ''));
        burst(r.left + r.width / 2, r.top + r.height / 2, 22, [subjectById(t.subjectId) ? subjectById(t.subjectId).color : '#c9f25b', '#ffffff', '#ff6b4a']);
      }
      sfxDone();
      const afterSubjectDone = (() => {
        const list = tasksFor(t.subjectId);
        return list.length > 0 && list.every((x) => !!x.doneAt);
      })();
      if (afterSubjectDone) {
        const s = subjectById(t.subjectId);
        toast({ icon: '🏁', title: 'Дисциплина закрыта', sub: (s ? s.name : '') + ' — все задания отмечены' });
        burstCenter(60);
      }
      checkAchievements();
      const beforeLvl = levelInfo(beforeXp);
      const afterLvl = levelInfo(totalXp());
      if (afterLvl.level > beforeLvl.level) {
        setTimeout(() => {
          toast({ icon: '⭐', title: 'Уровень ' + afterLvl.level, sub: afterLvl.title });
          sfxLevel();
          burstCenter(80);
        }, 380);
      }
    }
  }

  function deleteTask(id) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    confirmAction('Удалить задание?', '«' + t.title + '» исчезнет из списка. XP за неё не начисляется.', 'Удалить', () => {
      state.tasks = state.tasks.filter((x) => x.id !== id);
      saveState();
      render();
      toast({ icon: '🗑️', title: 'Задание удалено', sub: t.title });
    });
  }

  function deleteSubject(id) {
    const s = subjectById(id);
    if (!s) return;
    const count = tasksFor(id).length;
    confirmAction('Удалить дисциплину?', '«' + s.name + '» и ' + count + ' ' + plural(count, 'задание', 'задания', 'заданий') + ' исчезнут. Это нельзя отменить.', 'Удалить', () => {
      state.subjects = state.subjects.filter((x) => x.id !== id);
      state.tasks = state.tasks.filter((t) => t.subjectId !== id);
      if (!state.subjects.length) state.demoDismissed = false;
      saveState();
      render();
      toast({ icon: '🗑️', title: 'Дисциплина удалена', sub: s.name });
    });
  }

  function clearDemo() {
    const demoSubjects = state.subjects.filter((s) => s.demo);
    const demoTasks = state.tasks.filter((t) => t.demo);
    if (!demoSubjects.length && !demoTasks.length) return;
    state.tasks = state.tasks.filter((t) => !t.demo);
    state.subjects = state.subjects.filter((s) => {
      if (!s.demo) return true;
      const left = state.tasks.some((t) => t.subjectId === s.id);
      return left; // если в примере появились свои задания — оставляем дисциплину
    });
    state.subjects.forEach((s) => { if (s.demo && state.tasks.some((t) => t.subjectId === s.id)) s.demo = false; });
    state.demoDismissed = true;
    saveState();
    render();
    toast({ icon: '🧹', title: 'Пример убран', sub: 'Теперь можно добавлять свои дисциплины' });
  }

  // ---------------------------------------------------------------- настройки
  function openSettings() {
    const keySet = !!state.settings.aiKey;
    openModal(
      '<div class="modal-kicker">настройки</div>' +
      '<h2>Настройки</h2>' +
      '<div class="set-block">' +
        '<h3>тариф</h3>' +
        '<div class="pro-status"><span class="tag' + (state.pro ? '' : ' free') + '">' + (state.pro ? 'pro' : 'free') + '</span>' +
          '<span>' + (state.pro ? 'активен' + (state.proSource === 'promo' ? ' · промокод' : '') : 'лимиты Free') + '</span>' +
        '</div>' +
        (state.pro
          ? '<div class="set-actions" style="margin-top:8px"><button class="btn ghost sm" type="button" id="proOff">Выключить Pro (демо)</button></div>'
          : '<div class="set-actions" style="margin-top:8px"><button class="btn sm" type="button" id="openPaywall">Что в Pro</button></div>') +
      '</div>' +
      '<div class="set-block">' +
        '<h3>AI (необязательно)</h3>' +
        '<div class="field"><label for="aiKey">Ключ OpenRouter</label><input id="aiKey" type="password" autocomplete="off" placeholder="' + (keySet ? 'ключ сохранён — введи новый, чтобы заменить' : 'sk-or-v1-…') + '"></div>' +
        '<div class="form-row">' +
          '<div class="field"><label for="aiModel">Модель</label><input id="aiModel" value="' + esc(state.settings.aiModel || (cfg.ai && cfg.ai.model) || '') + '"></div>' +
          '<div class="field"><label for="aiEndpoint">Endpoint</label><input id="aiEndpoint" value="' + esc(state.settings.aiEndpoint || (cfg.ai && cfg.ai.endpoint) || '') + '"></div>' +
        '</div>' +
        '<div class="set-actions"><button class="btn sm" type="button" id="saveAi">Сохранить ключ</button>' +
          (keySet ? '<button class="btn ghost sm" type="button" id="dropAi">Удалить ключ</button>' : '') + '</div>' +
        '<p class="key-note">Ключ хранится только в этом браузере и уходит напрямую в OpenRouter. Для AI нужен Pro. Без ключа работает локальный план.</p>' +
      '</div>' +
      '<div class="set-block">' +
        '<h3>звук</h3>' +
        '<div class="set-row"><span>Звуки отметок и ачивок</span><label class="switch"><input type="checkbox" id="soundToggle"' + (state.settings.sound ? ' checked' : '') + '><span></span></label></div>' +
      '</div>' +
      '<div class="set-block">' +
        '<h3>данные</h3>' +
        '<div class="set-actions">' +
          '<button class="btn ghost sm" type="button" id="exportJson">Скачать JSON</button>' +
          '<label class="btn ghost sm" style="cursor:pointer">Загрузить JSON<input type="file" id="importFile" accept=".json,application/json" hidden></label>' +
          '<button class="btn ghost sm" type="button" id="exportIcs">Календарь .ics</button>' +
        '</div>' +
        '<p class="key-note">Данные лежат в localStorage этого браузера. Копия JSON переносит всё на другое устройство.</p>' +
      '</div>' +
      '<div class="set-block">' +
        '<h3>опасное</h3>' +
        '<button class="btn ghost sm" type="button" id="resetAll" style="color:#a52a12">Сбросить всё</button>' +
      '</div>',
      { wide: true, label: 'Настройки' }
    );

    const paywallBtn = $('#openPaywall');
    if (paywallBtn) paywallBtn.addEventListener('click', () => openPaywall('default'));
    const proOff = $('#proOff');
    if (proOff) proOff.addEventListener('click', () => {
      state.pro = false; state.proPlan = null; state.proSource = null; state.proSince = null;
      saveState(); render(); closeModal();
      toast({ icon: '🔓', title: 'Pro выключен', sub: 'Демо-режим для проверки лимитов' });
    });
    $('#saveAi').addEventListener('click', () => {
      const key = $('#aiKey').value.trim();
      if (key) state.settings.aiKey = key;
      state.settings.aiModel = $('#aiModel').value.trim();
      state.settings.aiEndpoint = $('#aiEndpoint').value.trim();
      saveState();
      toast({ icon: '🔑', title: 'Настройки AI сохранены', sub: state.settings.aiKey ? 'Ключ лежит только в этом браузере' : 'Без ключа работает локальный план' });
    });
    const dropAi = $('#dropAi');
    if (dropAi) dropAi.addEventListener('click', () => {
      state.settings.aiKey = '';
      saveState(); closeModal();
      toast({ icon: '🧹', title: 'Ключ удалён', sub: 'AI-планы отключены, локальные работают' });
    });
    $('#soundToggle').addEventListener('change', (e) => {
      state.settings.sound = e.target.checked;
      saveState();
    });
    $('#exportJson').addEventListener('click', exportJSON);
    $('#exportIcs').addEventListener('click', () => {
      if (!state.pro) { openPaywall('export', () => exportICS()); return; }
      exportICS();
    });
    $('#importFile').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          state = normalizeState(data);
          saveState(); render(); closeModal();
          toast({ icon: '📂', title: 'Копия загружена', sub: 'Прогресс восстановлен' });
          checkAchievements(true);
        } catch (err) {
          toast({ icon: '⚠️', title: 'Не удалось прочитать файл', sub: err.message });
        }
      };
      reader.readAsText(file);
    });
    $('#resetAll').addEventListener('click', () => {
      confirmAction('Сбросить всё?', 'Дисциплины, задания, XP и ачивки исчезнут. Копию можно было скачать выше.', 'Сбросить', () => {
        state = blankState();
        saveState(); render(); closeModal();
        toast({ icon: '♻️', title: 'Всё сброшено', sub: 'С чистого листа' });
      });
    });
  }

  // ---------------------------------------------------------------- планы
  function planDates(count, due) {
    const dates = [];
    const now = new Date();
    let days = 7;
    if (due) days = Math.max(1, Math.ceil((due.getTime() - now.getTime()) / DAY));
    for (let i = 0; i < count; i++) {
      const offset = count <= 1 ? 0 : Math.round(i * (days - 1) / (count - 1));
      const d = new Date(now);
      d.setDate(d.getDate() + offset);
      d.setHours(0, 0, 0, 0);
      dates.push(d);
    }
    return dates;
  }

  function dateLabel(d) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dd = new Date(d);
    dd.setHours(0, 0, 0, 0);
    const diff = Math.round((dd - today) / DAY);
    if (diff <= 0) return 'сегодня';
    if (diff === 1) return 'завтра';
    return fmtShort(dd);
  }

  function buildTaskPlan(task) {
    const steps = PLAN_STEPS[task.type] || PLAN_STEPS.other;
    const due = effectiveDue(task);
    const dates = planDates(steps.length, due);
    return {
      title: 'План: ' + task.title,
      steps: steps.map((st, i) => ({
        title: st[0],
        desc: st[1],
        hours: st[2],
        date: dates[i],
        label: dateLabel(dates[i])
      })),
      kind: 'task'
    };
  }

  function buildWeekPlan() {
    const pending = state.tasks
      .filter((t) => !t.doneAt)
      .map((t) => ({ t, due: effectiveDue(t) }))
      .sort((a, b) => (a.due ? a.due.getTime() : 8e15) - (b.due ? b.due.getTime() : 8e15))
      .slice(0, 6);
    const now = new Date();
    return {
      title: 'План на неделю',
      kind: 'week',
      steps: pending.map((x, i) => {
        const first = (PLAN_STEPS[x.t.type] || PLAN_STEPS.other)[0];
        const daysLeft = x.due ? Math.max(0, Math.ceil((x.due.getTime() - now.getTime()) / DAY)) : 7;
        const offset = clamp(daysLeft - 3, 0, 6);
        const d = new Date(now);
        d.setDate(d.getDate() + offset);
        d.setHours(0, 0, 0, 0);
        return {
          title: x.t.title,
          desc: first[1],
          hours: first[2],
          date: d,
          label: dateLabel(d)
        };
      })
    };
  }

  function stepsHTML(plan) {
    if (!plan.steps.length) return '<div class="plan-loading">Пока нечего планировать: все задания закрыты.</div>';
    return '<ol class="plan-steps">' + plan.steps.map((s) =>
      '<li><div class="plan-step-body"><b>' + esc(s.title) + '</b><span>' + esc(s.desc) + '</span></div>' +
      '<span class="plan-hours">~' + hoursLabel(s.hours) + ' ч</span>' +
      '<span class="plan-date">' + esc(s.label) + '</span></li>'
    ).join('') + '</ol>';
  }

  function hoursLabel(h) {
    return String(h).replace('.', ',');
  }

  function planToText(plan) {
    return plan.title + '\n\n' + plan.steps.map((s, i) => (i + 1) + '. ' + s.label + ' — ' + s.title + ': ' + s.desc + ' (~' + hoursLabel(s.hours) + ' ч)').join('\n');
  }

  function openPlanModal(taskId) {
    const task = taskId ? state.tasks.find((t) => t.id === taskId) : null;
    if (!task && !state.pro) {
      openPaywall('ai', () => openPlanModal(null));
      return;
    }
    if (!task && !state.tasks.filter((t) => !t.doneAt).length) {
      toast({ icon: '☕', title: 'Планировать нечего', sub: 'Все задания уже закрыты' });
      return;
    }
    if (task && !state.pro) {
      // бесплатный локальный план по заданию
    }
    state.usedPlan = true;
    saveState();
    const modeTitle = task ? task.title : 'План на неделю';
    openModal(
      '<div class="modal-kicker">' + (task ? 'разбор задания' : 'вся неделя') + '</div>' +
      '<h2 style="font-size:22px">' + esc(modeTitle) + '</h2>' +
      '<div class="plan-head"><span class="plan-badge local" id="planBadge">локальный план</span><span class="limits-hint" id="planMeta"></span></div>' +
      '<div id="planBody"></div>' +
      '<div class="plan-actions">' +
        '<button class="btn sm" type="button" data-plan-act="ai" id="planAiBtn">AI-план</button>' +
        '<button class="btn ghost sm" type="button" data-plan-act="copy">Скопировать</button>' +
        '<button class="btn ghost sm" type="button" data-plan-act="download">.md</button>' +
      '</div>' +
      '<p class="key-note" id="planHint"></p>',
      { wide: true, label: 'План' }
    );

    planCtx = { task, mode: task ? 'task' : 'week', source: 'local', text: '' };
    renderLocalPlan();
    checkAchievements(true);
  }

  function renderLocalPlan() {
    if (!planCtx) return;
    const plan = planCtx.mode === 'task' ? buildTaskPlan(planCtx.task) : buildWeekPlan();
    planCtx.source = 'local';
    planCtx.text = planToText(plan);
    const body = $('#planBody');
    if (!body) return;
    body.innerHTML = stepsHTML(plan);
    const badge = $('#planBadge');
    if (badge) { badge.className = 'plan-badge local'; badge.textContent = 'локальный план'; }
    const meta = $('#planMeta');
    if (meta) meta.textContent = plan.steps.length + ' шагов · ' + hoursLabel(plan.steps.reduce((a, s) => a + s.hours, 0)) + ' ч';
    const btn = $('#planAiBtn');
    if (btn) {
      if (!state.pro) btn.textContent = 'AI и неделя — в Pro';
      else if (!state.settings.aiKey) btn.textContent = 'Добавить ключ AI';
      else btn.textContent = '✨ Собрать AI-план';
    }
    const hint = $('#planHint');
    if (hint) {
      if (!state.pro) hint.textContent = 'Это бесплатный локальный план по типу задания и дедлайну. AI-версия и план на неделю — в Pro.';
      else if (!state.settings.aiKey) hint.textContent = 'Локальный план работает без ключа. Чтобы включить AI, добавь ключ OpenRouter в настройках.';
      else hint.textContent = 'Локальный план собран по типу задания. Нажми «AI-план», чтобы улучшить через OpenRouter.';
    }
  }

  async function runAIPlan() {
    if (!state.pro) { openPaywall('ai', () => openPlanModal(planCtx && planCtx.task ? planCtx.task.id : null)); return; }
    if (!state.settings.aiKey) {
      toast({ icon: '🔑', title: 'Нужен ключ AI', sub: 'Добавь OpenRouter-ключ в настройках' });
      openSettings();
      return;
    }
    const body = $('#planBody');
    if (!body) return;
    body.innerHTML = '<div class="plan-loading"><span class="spin"></span>Собираю план через AI…</div>';
    const btn = $('#planAiBtn');
    if (btn) btn.disabled = true;
    const isTask = planCtx.mode === 'task';
    const due = isTask ? effectiveDue(planCtx.task) : null;
    const prompt = isTask
      ? 'Составь план выполнения учебного задания.\n\n' +
        'Задание: ' + planCtx.task.title + '\n' +
        'Тип: ' + (TYPES[planCtx.task.type] || TYPES.other).label + '\n' +
        'Дисциплина: ' + ((subjectById(planCtx.task.subjectId) || {}).name || '') + '\n' +
        'Дедлайн: ' + (due ? fmtShort(due) : 'не указан') + '\n' +
        'Осталось дней: ' + (due ? Math.max(0, Math.ceil((due - Date.now()) / DAY)) : 'неизвестно') + '\n\n' +
        'Верни 5–7 шагов. Каждый шаг: дата (сегодня / завтра / ДД.ММ), короткое действие и оценка времени в часах. Без вступлений и воды, только план.'
      : 'Составь план на неделю для студента.\n\nНезакрытые задания:\n' +
        state.tasks.filter((t) => !t.doneAt).map((t) => '- ' + t.title + ' (' + ((subjectById(t.subjectId) || {}).name || '') + '), дедлайн: ' + (effectiveDue(t) ? fmtShort(effectiveDue(t)) : 'нет')).join('\n') +
        '\n\nРаспредели первые шаги по дням на 7 дней. Формат: день — задание — первое действие — время. Без вступлений и воды.';
    try {
      const text = await callAI(prompt);
      if (!text) throw new Error('Пустой ответ');
      planCtx.source = 'ai';
      planCtx.text = text;
      body.innerHTML = '<div class="plan-text">' + esc(text) + '</div>';
      const badge = $('#planBadge');
      if (badge) { badge.className = 'plan-badge ai'; badge.textContent = 'AI · OpenRouter'; }
      const hint = $('#planHint');
      if (hint) hint.textContent = 'AI-план через OpenRouter. Проверь шаги и подстрой под свой график.';
      toast({ icon: '✨', title: 'AI-план готов', sub: 'Проверь шаги и подстрой под себя' });
    } catch (err) {
      renderLocalPlan();
      const hint = $('#planHint');
      if (hint) hint.textContent = 'AI не ответил: ' + (err.message || 'ошибка') + '. Оставил локальный план.';
      toast({ icon: '⚠️', title: 'AI не ответил', sub: 'Показываю локальный план' });
    }
    if (btn) btn.disabled = false;
  }

  async function callAI(prompt) {
    const endpoint = (state.settings.aiEndpoint || (cfg.ai && cfg.ai.endpoint) || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
    const model = state.settings.aiModel || (cfg.ai && cfg.ai.model) || 'meta-llama/llama-3.3-70b-instruct:free';
    const res = await fetch(endpoint + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + state.settings.aiKey,
        'HTTP-Referer': location.origin,
        'X-Title': 'Sdano'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'Ты — академический коуч для студентов. Отвечай по-русски, коротко и по делу. Не пиши текст за студента, только план действий.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        max_tokens: 900
      })
    });
    if (!res.ok) {
      const raw = await res.text();
      const clean = raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
      throw new Error('HTTP ' + res.status + (clean ? ' · ' + clean : ''));
    }
    const data = await res.json();
    return ((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '').trim();
  }

  // ---------------------------------------------------------------- экспорт
  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function exportJSON() {
    download('sdano-backup-' + dateKey() + '.json', JSON.stringify(state, null, 2), 'application/json');
    toast({ icon: '💾', title: 'Копия сохранена', sub: 'JSON в загрузках' });
  }

  function icsDate(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  }
  function icsEscape(text) {
    return String(text).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }
  function buildICS() {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sdano//Study tracker//RU', 'CALSCALE:GREGORIAN'];
    const stamp = new Date();
    const dtstamp = stamp.getUTCFullYear() + pad(stamp.getUTCMonth() + 1) + pad(stamp.getUTCDate()) + 'T' + pad(stamp.getUTCHours()) + pad(stamp.getUTCMinutes()) + pad(stamp.getUTCSeconds()) + 'Z';
    state.tasks.filter((t) => !t.doneAt).forEach((t) => {
      const due = effectiveDue(t);
      if (!due) return;
      const end = new Date(due.getTime() + DAY);
      const s = subjectById(t.subjectId);
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + t.id + '@sdano');
      lines.push('DTSTAMP:' + dtstamp);
      lines.push('DTSTART;VALUE=DATE:' + icsDate(due));
      lines.push('DTEND;VALUE=DATE:' + icsDate(end));
      lines.push('SUMMARY:' + icsEscape('Сдать: ' + t.title));
      if (s) lines.push('DESCRIPTION:' + icsEscape(s.name));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  function exportICS() {
    if (!state.tasks.some((t) => !t.doneAt)) {
      toast({ icon: '☕', title: 'Нечего экспортировать', sub: 'Все задания закрыты' });
      return;
    }
    download('sdano-calendar.ics', buildICS(), 'text/calendar;charset=utf-8');
    toast({ icon: '📅', title: 'Календарь готов', sub: 'Импортируй .ics в Google или Apple Calendar' });
  }

  // ---------------------------------------------------------------- эффекты
  let AC = null;
  function audio() {
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') {
        const p = AC.resume();
        if (p && p.catch) p.catch(() => {});
      }
      return AC;
    } catch (e) { return null; }
  }
  function tone(freq, start, dur, type, gain) {
    if (TEST || !state.settings.sound) return;
    const a = audio();
    if (!a) return;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const t0 = a.currentTime + start;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain || 0.05, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function sfxDone() { tone(523.25, 0, 0.16, 'triangle', 0.05); tone(783.99, 0.06, 0.2, 'sine', 0.03); }
  function sfxAch() { [659.25, 880, 1174.66].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.04)); }
  function sfxLevel() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.1, 0.35, 'triangle', 0.045)); }
  function sfxUndo() { tone(300, 0, 0.1, 'sine', 0.025); tone(200, 0.06, 0.14, 'sine', 0.02); }

  const fxCanvas = $('#fx');
  const fx = fxCanvas.getContext('2d');
  let particles = [];
  let raf = 0;
  let W = 0;
  let H = 0;
  let DPR = 1;
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PALETTE = ['#c9f25b', '#ff6b4a', '#8ab6ff', '#c0a8ff', '#ffc95c', '#ffffff', '#121212'];

  function sizeFx() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    fxCanvas.width = Math.round(W * DPR);
    fxCanvas.height = Math.round(H * DPR);
    fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  sizeFx();
  window.addEventListener('resize', sizeFx);

  function burst(x, y, count, colors) {
    if (TEST || REDUCED) return;
    const cols = colors || PALETTE;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 7;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.5,
        g: 0.18 + Math.random() * 0.1,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        size: 4 + Math.random() * 7,
        color: cols[(Math.random() * cols.length) | 0],
        life: 1,
        decay: 0.01 + Math.random() * 0.008,
        shape: Math.random() < 0.4 ? 'circle' : 'rect'
      });
    }
    if (!raf) raf = requestAnimationFrame(stepFx);
  }
  function burstCenter(n) { burst(W / 2, H * 0.35, n || 80); }
  function stepFx() {
    raf = 0;
    fx.clearRect(0, 0, W, H);
    const alive = [];
    for (const p of particles) {
      p.vy += p.g; p.vx *= 0.995; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
      if (p.life > 0 && p.y < H + 40) {
        alive.push(p);
        fx.save();
        fx.globalAlpha = Math.max(0, Math.min(1, p.life));
        fx.translate(p.x, p.y);
        fx.rotate(p.rot);
        fx.fillStyle = p.color;
        if (p.shape === 'circle') { fx.beginPath(); fx.arc(0, 0, p.size / 2.5, 0, Math.PI * 2); fx.fill(); }
        else fx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        fx.restore();
      }
    }
    particles = alive;
    if (particles.length) raf = requestAnimationFrame(stepFx);
    else fx.clearRect(0, 0, W, H);
  }

  function floatXP(x, y, text) {
    if (TEST || REDUCED) return;
    const d = document.createElement('div');
    d.className = 'xp-float';
    d.textContent = text;
    d.style.left = (x - 20) + 'px';
    d.style.top = (y - 8) + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1050);
  }

  function toast(opts) {
    if (TEST) return;
    const host = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<div class="toast-ic">' + opts.icon + '</div><div><div class="toast-title">' + esc(opts.title) + '</div>' + (opts.sub ? '<div class="toast-sub">' + esc(opts.sub) + '</div>' : '') + '</div>';
    host.appendChild(el);
    while (host.children.length > 3) host.removeChild(host.firstChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3400);
  }

  function showError(msg) {
    try {
      const b = $('#errbox');
      b.hidden = false;
      b.textContent += msg + '\n';
    } catch (e) { /* noop */ }
  }

  // ---------------------------------------------------------------- ачивки
  function checkAchievements(silent) {
    const m = metrics();
    const unlocked = [];
    ACHS.forEach((a) => {
      if (state.ach[a.id]) return;
      let ok = false;
      try { ok = !!a.test(state, m); } catch (e) { console.warn(a.id, e); }
      if (ok) { state.ach[a.id] = new Date().toISOString(); unlocked.push(a); }
    });
    if (!unlocked.length) return;
    saveState();
    renderAch();
    unlocked.forEach((a, i) => {
      const el = document.querySelector('.ach[data-ach="' + a.id + '"]');
      if (el) { el.classList.add('new'); setTimeout(() => el.classList.remove('new'), 800); }
      if (silent || TEST) return;
      setTimeout(() => {
        toast({ icon: a.icon, title: 'Ачивка: ' + a.name, sub: a.desc });
        sfxAch();
        if (i === 0) burstCenter(70);
      }, 220 + i * 380);
    });
  }

  // ---------------------------------------------------------------- события
  function handleAction(el) {
    const act = el.dataset.act;
    const id = el.dataset.id;
    if (act === 'toggle') toggleTask(id);
    else if (act === 'edit') openTaskModal(id);
    else if (act === 'plan') openPlanModal(id);
    else if (act === 'del') deleteTask(id);
    else if (act === 'add-task') openTaskModal(null, el.dataset.subject);
    else if (act === 'add-subject') openSubjectModal();
    else if (act === 'edit-subject') openSubjectModal(id);
    else if (act === 'del-subject') deleteSubject(id);
    else if (act === 'seed-demo') {
      const demo = seedState();
      state.subjects.push.apply(state.subjects, demo.subjects);
      state.tasks.push.apply(state.tasks, demo.tasks);
      state.demoDismissed = false;
      saveState(); render();
      toast({ icon: '👀', title: 'Пример добавлен', sub: 'Убери его, когда добавишь свои' });
    } else if (act === 'pro-box') {
      if (state.pro) openSettings(); else openPaywall('default');
    }
  }

  function bind() {
    document.addEventListener('click', (e) => {
      const close = e.target.closest('[data-close]');
      if (close) { closeModal(); return; }
      const planAct = e.target.closest('[data-plan-act]');
      if (planAct) {
        const act = planAct.dataset.planAct;
        if (act === 'ai') runAIPlan();
        else if (act === 'copy') {
          const text = planCtx ? planCtx.text : '';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => toast({ icon: '📋', title: 'План скопирован', sub: 'Вставь в заметки' })).catch(() => toast({ icon: '⚠️', title: 'Не получилось скопировать' }));
          } else {
            toast({ icon: '📋', title: 'Скопируй вручную', sub: 'Буфер обмена недоступен' });
          }
        } else if (act === 'download') {
          if (planCtx) download('sdano-plan.md', planCtx.text, 'text/markdown;charset=utf-8');
        }
        return;
      }
      const el = e.target.closest('[data-act]');
      if (el) { handleAction(el); return; }
    });

    $('#modalRoot').addEventListener('click', (e) => {
      if (e.target === $('#modalRoot')) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#modalRoot').hidden) closeModal();
    });

    $('#addSubjectBtn').addEventListener('click', () => {
      if (!canAddSubject()) openPaywall('subjects', () => openSubjectModal());
      else openSubjectModal();
    });
    $('#addTaskBtn').addEventListener('click', () => {
      if (!state.subjects.length) { toast({ icon: '📚', title: 'Сначала добавь дисциплину', sub: 'Без неё заданию негде жить' }); openSubjectModal(); return; }
      if (!canAddTask()) { openPaywall('tasks', () => openTaskModal()); return; }
      openTaskModal();
    });
    $('#weekPlanBtn').addEventListener('click', () => openPlanModal(null));
    $('#settingsBtn').addEventListener('click', openSettings);
    $('#settingsBtn2').addEventListener('click', openSettings);
    $('#proBtn').addEventListener('click', () => openPaywall('default'));
    $('#planPill').addEventListener('click', () => { if (state.pro) openSettings(); else openPaywall('default'); });
    $('#demoClear').addEventListener('click', clearDemo);
    $('#demoHide').addEventListener('click', () => { state.demoDismissed = true; saveState(); renderDemo(); });

    window.addEventListener('error', (e) => showError('Ошибка: ' + e.message));
    window.addEventListener('unhandledrejection', (e) => showError('Ошибка: ' + (e.reason && e.reason.message ? e.reason.message : e.reason)));
  }

  // ---------------------------------------------------------------- самопроверка
  function runSelfTest() {
    const res = [];
    const add = (name, ok, extra) => res.push({ name, ok: !!ok, extra: extra === undefined ? '' : String(extra) });
    try {
      add('пример: 2 дисциплины', state.subjects.length === 2, state.subjects.length);
      add('пример: 5 заданий', state.tasks.length === 5, state.tasks.length);
      add('лимит дисциплин открыт', canAddSubject());
      add('лимит заданий открыт', canAddTask());
      add('уровень 1 при 0 XP', levelInfo(0).level === 1);
      add('уровень 3 при 250 XP', levelInfo(250).level === 3);
      add('формат даты', fmtShort(new Date(2026, 11, 17)) === '17 дек', fmtShort(new Date(2026, 11, 17)));

      const before = totalXp();
      toggleTask('demo-t1');
      add('отметка дала XP', totalXp() === before + 40, totalXp());
      add('ачивка «Первый шаг»', !!state.ach.first);

      const plan = buildTaskPlan(state.tasks.find((t) => t.id === 'demo-t2'));
      add('локальный план: 5+ шагов', plan.steps.length >= 5, plan.steps.length);
      add('план с датами', plan.steps.every((s) => s.label && s.date));

      const ics = buildICS();
      add('ICS: VEVENT', ics.includes('BEGIN:VEVENT'));
      add('ICS: all-day', ics.includes('DTSTART;VALUE=DATE:'));

      state.tasks.filter((t) => t.subjectId === 'demo-phil').forEach((t) => { if (!t.doneAt) toggleTask(t.id); });
      add('ачивка «Дисциплина закрыта»', !!state.ach.subject, Object.keys(state.ach).join(','));

      add('лимит: 2/3 дисциплины', state.subjects.length === 2);
      add('3-я дисциплина разрешена', canAddSubject());
      add('4-я дисциплина запрещена', (() => { state.subjects.push({ id: 'x1', name: 'X', emoji: '📚', color: COLORS[0], deadline: null }); return !canAddSubject(); })());
      state.subjects.pop();

      add('заданий 5, лимит открыт', canAddTask());
      add('10 заданий = лимит', (() => { while (state.tasks.length < 10) state.tasks.push({ id: 'x' + state.tasks.length, subjectId: 'demo-prog', title: 'X', type: 'other', due: null, effort: 's', xp: 20, doneAt: null, notes: '', demo: false }); return !canAddTask(); })());

      add('промокод-заглушка', typeof cfg.promo === 'string' && cfg.promo.length > 3);
      state.pro = false;
      activatePro('month', 'test');
      add('Pro активирован', state.pro && canAddSubject() && canAddTask());
      add('ачивка Pro', !!state.ach.pro);

      saveState();
      const loaded = loadState();
      add('сохранение в localStorage', loaded && loaded.tasks.length >= 10, loaded ? loaded.tasks.length : 'null');

      add('карточек дисциплин', $$('.subj').length === state.subjects.length, $$('.subj').length);
      add('карточек ачивок', $$('.ach').length === ACHS.length, $$('.ach').length);

      const fail = res.filter((r) => !r.ok);
      const pre = document.createElement('pre');
      pre.id = 'selftest';
      pre.textContent = (fail.length ? 'SELFTEST FAIL ' + fail.length + '/' + res.length : 'SELFTEST PASS ' + res.length + '/' + res.length) +
        '\n' + res.map((r) => (r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.extra ? ' · ' + r.extra : '')).join('\n');
      document.body.appendChild(pre);
      document.title = fail.length ? 'FAIL ' + fail.length : 'PASS';
    } catch (err) {
      const pre = document.createElement('pre');
      pre.id = 'selftest';
      pre.textContent = 'SELFTEST ERROR\n' + (err && err.stack ? err.stack : err) + '\n' + res.map((r) => (r.ok ? 'ok   ' : 'FAIL ') + r.name).join('\n');
      document.body.appendChild(pre);
      document.title = 'ERROR';
    }
  }

  // ---------------------------------------------------------------- старт
  if (TEST) {
    try { localStorage.removeItem(KEY); } catch (e) { /* noop */ }
  }
  state = loadState() || seedState();
  render();
  bind();
  if (TEST) setTimeout(runSelfTest, 80);
  else {
    const params = new URLSearchParams(location.search);
    if (params.get('upgrade') === '1') {
      setTimeout(() => openPaywall('default', null, params.get('plan')), 300);
    }
  }
})();
