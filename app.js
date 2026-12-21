/* إعدادات النشر — رابط خادم النظام */
window.EDARA_API_URL = 'https://edara-api.sanad-j09ttp.workers.dev';

/* أسماء سور القرآن الكريم */
window.SURAHS = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];

/* ============ نظام إدارة الأكاديمية — النواة ============ */
(function () {
  'use strict';

  var KEY = 'edara_data_v1';
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DAYS = [
    { k: 'sat', n: 'السبت' }, { k: 'sun', n: 'الأحد' }, { k: 'mon', n: 'الإثنين' },
    { k: 'tue', n: 'الثلاثاء' }, { k: 'wed', n: 'الأربعاء' }, { k: 'thu', n: 'الخميس' },
    { k: 'fri', n: 'الجمعة' }
  ];

  function blank() {
    return {
      version: 1, students: [], teachers: [], groups: [], attendance: [],
      teacherEvals: [], studentEvals: [], payments: [], seeded: false,
      hifz: [], plans: [], complaints: [], makeup: [], initialAssessments: [],
      parentLogs: [], certificates: [], dismissedAlerts: [], deletions: [],
      settings: {
        academyName: 'أكاديمية المتقن',
        subjects: ['اللغة العربية لغير الناطقين', 'نور البيان ومهارات القراءة', 'القرآن والتجويد', 'العلوم الشرعية', 'شرح مناهج المدرسة', 'العامية المصرية']
      }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return blank();
      if (!d.settings || typeof d.settings !== 'object') d.settings = blank().settings;
      if (!Array.isArray(d.settings.subjects) || !d.settings.subjects.length) d.settings.subjects = blank().settings.subjects;
      var b = blank();
      for (var k in b) if (!(k in d)) d[k] = b[k];
      ['students','teachers','groups','attendance','teacherEvals','studentEvals','payments',
       'hifz','plans','complaints','makeup','initialAssessments','parentLogs','certificates','dismissedAlerts','deletions'].forEach(function (k) {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      return d;
    } catch (e) { return blank(); }
  }

  var DB = load();

  function saveLocalOnly() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; }
    catch (e) { return false; }
  }

  function save() {
    var ok = saveLocalOnly();
    if (!ok) App.toast('تعذّر الحفظ على الجهاز');
    else if (window.Cloud && Cloud.isEnabled() && Cloud.isLoggedIn()) Cloud.schedulePush();
    return ok;
  }

  function afterLogin() {
    if (window.Cloud) Cloud.applyRoleToNav();
    if (window.Cloud && Cloud.checkSession) Cloud.checkSession();
    if (window.applyStorageNote) window.applyStorageNote();
    if (!App._booted) { boot(); if (window.applyStorageNote) window.applyStorageNote(); return; }
    route('home');
  }

  function uid(p) {
    return (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- تواريخ ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function monthOf(dateISO) { return String(dateISO).slice(0, 7); }
  function thisMonth() { return todayISO().slice(0, 7); }
  function monthName(m) {
    if (!m) return '';
    var p = String(m).split('-');
    return MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0];
  }
  function prettyDate(dateISO) {
    if (!dateISO) return '';
    var p = String(dateISO).split('-');
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    var day = DAYS[(d.getDay() + 1) % 7].n; /* 0=Sun -> 'sun' */
    return day + ' ' + parseInt(p[2], 10) + ' ' + MONTHS[parseInt(p[1], 10) - 1];
  }
  function addDays(iso, n) {
    var p = String(iso).split('-');
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    d.setDate(d.getDate() + n);
    return todayISO(d);
  }
  function monthDays(m) {
    var p = String(m).split('-'), y = parseInt(p[0], 10), mo = parseInt(p[1], 10);
    return new Date(y, mo, 0).getDate();
  }


  /* ---------- الحذف الآمن (tombstones) ----------
     أي حذف بيتسجل في DB.deletions كـ {id, tbl, rowId, at}.
     الشواهد بتتزامن مع السيرفر، والدمج بيتجاهل أي سجل ليه شاهد — فالسجل
     المحذوف ما بيرجعش من جهاز تاني. */
  function tomb(tbl, rowId) {
    if (!tbl || !rowId) return;
    if (!Array.isArray(DB.deletions)) DB.deletions = [];
    var exists = DB.deletions.some(function (d) { return d.tbl === tbl && d.rowId === rowId; });
    if (exists) return;
    DB.deletions.push({ id: 'del-' + tbl + '-' + rowId, tbl: tbl, rowId: rowId, at: new Date().toISOString() });
  }

  function purge(tbl, pred) {
    var arr = DB[tbl] || [];
    var keep = [], gone = [];
    arr.forEach(function (r) { (pred(r) ? gone : keep).push(r); });
    gone.forEach(function (r) { tomb(tbl, r.id); });
    DB[tbl] = keep;
    return gone;
  }

  function applyTombstones(db) {
    var DBx = db || DB;
    var dels = DBx.deletions || [];
    if (!dels.length) return;
    var set = {};
    dels.forEach(function (d) { if (d && d.tbl && d.rowId) set[d.tbl + '|' + d.rowId] = true; });
    ['students','teachers','groups','attendance','teacherEvals','studentEvals','payments',
     'hifz','plans','complaints','makeup','initialAssessments','parentLogs','certificates','dismissedAlerts']
      .forEach(function (t) {
        if (!Array.isArray(DBx[t])) return;
        DBx[t] = DBx[t].filter(function (r) { return !(r && set[t + '|' + r.id]); });
      });
  }

  /* ---------- toast + modal ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function closeModal() {
    var r = document.getElementById('modalRoot');
    if (r) r.innerHTML = '';
    document.body.style.overflow = '';
  }

  function openModal(opts) {
    var root = document.getElementById('modalRoot');
    var foot = '';
    if (opts.footer !== false) {
      foot = '<div class="modal-foot">' +
        (opts.footer || '<button class="btn" data-modal-close>إغلاق</button>') + '</div>';
    }
    root.innerHTML =
      '<div class="modal-back" data-modal-back>' +
        '<div class="modal" role="dialog" aria-modal="true">' +
          '<div class="modal-head"><h3>' + esc(opts.title || '') + '</h3>' +
            '<button class="x-btn" data-modal-close aria-label="إغلاق">✕</button></div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' + foot +
        '</div></div>';
    document.body.style.overflow = 'hidden';
    var back = root.querySelector('[data-modal-back]');
    if (back) back.addEventListener('click', function (e) { if (e.target === back) closeModal(); });
    root.querySelectorAll('[data-modal-close]').forEach(function (b) {
      b.addEventListener('click', closeModal);
    });
    if (opts.onMount) opts.onMount(root);
    var first = root.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
    if (first && window.matchMedia('(min-width:820px)').matches) first.focus();
    return root;
  }

  function confirmBox(msg, onYes, yesLabel) {
    openModal({
      title: 'تأكيد',
      body: '<p style="font-size:15.5px">' + esc(msg) + '</p>',
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="cfmYes">' + esc(yesLabel || 'تأكيد') + '</button>',
      onMount: function (root) {
        root.querySelector('#cfmYes').addEventListener('click', function () { closeModal(); onYes(); });
      }
    });
  }

  /* ---------- CSV / تنزيل ---------- */
  function csvCell(v) {
    var s = v == null ? '' : String(v);
    if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCSV(headers, rows) {
    var out = [headers.map(csvCell).join(',')];
    rows.forEach(function (r) { out.push(r.map(csvCell).join(',')); });
    return '\uFEFF' + out.join('\r\n') + '\r\n';
  }
  function download(filename, content, mime) {
    var blob = new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
  }

  /* ---------- استعلامات ---------- */
  function studentById(id) { return DB.students.filter(function (s) { return s.id === id; })[0] || null; }
  function teacherById(id) { return DB.teachers.filter(function (t) { return t.id === id; })[0] || null; }
  function teacherName(id) { var t = teacherById(id); return t ? t.name : '—'; }
  function activeStudents() { return DB.students.filter(function (s) { return s.status !== 'done'; }); }
  function settings() { return DB.settings || blank().settings; }
  function subjects() { return settings().subjects || []; }
  function academyName() { return settings().academyName || 'نظام إدارة الأكاديمية'; }
  function modeLabel(m) { return m === 'inperson' ? 'حضوري' : (m === 'online' ? 'أونلاين' : '—'); }
  function groupById(id) { return DB.groups.filter(function (g) { return g.id === id; })[0] || null; }
  function groupName(id) { var g = groupById(id); return g ? g.name : 'بدون مجموعة'; }
  function studentsOfGroup(gid) {
    return DB.students.filter(function (s) { return s.groupId === gid; });
  }
  function groupsOfTeacher(tid) {
    return DB.groups.filter(function (g) { return g.teacherId === tid; });
  }
  function toMin(t) {
    if (!t) return null;
    var p = String(t).split(':');
    return parseInt(p[0], 10) * 60 + parseInt(p[1] || '0', 10);
  }
  function fmtTime(t) {
    if (!t) return '';
    var p = String(t).split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    var ampm = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + m + ' ' + ampm;
  }
  function overlap(a, b) {
    var as = toMin(a.startTime), ae = as + (Number(a.duration) || 60);
    var bs = toMin(b.startTime), be = bs + (Number(b.duration) || 60);
    return as < be && bs < ae;
  }
  /* تعارضات الجدول: نفس المعلمة أو نفس القاعة في نفس الوقت */
  function conflicts() {
    var out = [];
    var gs = DB.groups.filter(function (g) { return g.status !== 'off'; });
    for (var i = 0; i < gs.length; i++) {
      for (var j = i + 1; j < gs.length; j++) {
        var a = gs[i], b = gs[j];
        if (!a.startTime || !b.startTime) continue;
        var sharedDay = (a.days || []).filter(function (d) { return (b.days || []).indexOf(d) > -1; });
        if (!sharedDay.length || !overlap(a, b)) continue;
        if (a.teacherId && a.teacherId === b.teacherId) {
          out.push({ type: 'teacher', a: a, b: b, days: sharedDay });
        } else if (a.room && b.room && a.room === b.room) {
          out.push({ type: 'room', a: a, b: b, days: sharedDay });
        }
      }
    }
    return out;
  }

  /* ---------- مدفوعات ---------- */
  function paymentsOfStudent(sid) {
    return DB.payments.filter(function (p) { return p.studentId === sid; });
  }
  function isPaid(sid, month) {
    return DB.payments.some(function (p) { return p.studentId === sid && p.month === month; });
  }
  /* المتأخرات: من بداية الاشتراك لحد الشهر الحالي، الشهور اللي مدفعتهاش */
  function overdueMonths(s) {
    if (!s || s.status === 'done' || s.status === 'paused') return [];
    var start = s.startMonth || thisMonth();
    if (!s.fee) return [];
    var out = [], cur = start, guard = 0;
    while (cur < thisMonth() && guard < 60) {
      if (!isPaid(s.id, cur)) out.push(cur);
      cur = nextMonth(cur); guard++;
    }
    return out;
  }
  function nextMonth(m) {
    var p = String(m).split('-'), y = parseInt(p[0], 10), mo = parseInt(p[1], 10) + 1;
    if (mo > 12) { mo = 1; y++; }
    return y + '-' + pad(mo);
  }
  function prevMonth(m) {
    var p = String(m).split('-'), y = parseInt(p[0], 10), mo = parseInt(p[1], 10) - 1;
    if (mo < 1) { mo = 12; y--; }
    return y + '-' + pad(mo);
  }
  function money(n) {
    var v = Number(n) || 0;
    return v.toLocaleString('en-US') + ' ج.م';
  }

  function attendanceFor(dateISO) {
    var map = {};
    DB.attendance.forEach(function (a) { if (a.date === dateISO) map[a.studentId] = a; });
    return map;
  }
  function attendanceOfMonth(m) {
    return DB.attendance.filter(function (a) { return monthOf(a.date) === m; });
  }
  function monthStats(m) {
    var recs = attendanceOfMonth(m);
    var present = 0, absent = 0, late = 0, dates = {};
    recs.forEach(function (r) {
      dates[r.date] = 1;
      if (r.status === 'present') present++;
      else if (r.status === 'absent') absent++;
      else if (r.status === 'late') late++;
    });
    var total = present + absent + late;
    return {
      present: present, absent: absent, late: late, total: total,
      sessions: Object.keys(dates).length,
      rate: total ? Math.round(((present + late) / total) * 100) : null
    };
  }
  function teacherEvalsOfMonth(m) { return DB.teacherEvals.filter(function (e) { return e.month === m; }); }
  function studentEvalsOfMonth(m) { return DB.studentEvals.filter(function (e) { return e.month === m; }); }
  function evalAvg(e) { return ((e.commitment + e.teaching + e.interaction) / 3); }

  function statusChip(status) {
    if (status === 'active') return '<span class="chip ok">منتظم</span>';
    if (status === 'paused') return '<span class="chip warn">متوقف</span>';
    if (status === 'done') return '<span class="chip">مكتمل</span>';
    return '<span class="chip">' + esc(status || '') + '</span>';
  }
  function teacherStatusChip(status) {
    if (status === 'active') return '<span class="chip ok">نشطة</span>';
    if (status === 'paused') return '<span class="chip bad">موقوفة</span>';
    return '';
  }
  function daysLabel(days) {
    if (!days || !days.length) return 'غير محدد';
    return days.map(function (k) {
      var d = DAYS.filter(function (x) { return x.k === k; })[0];
      return d ? d.n : '';
    }).join('، ');
  }

  /* ---------- مساعدات مشتركة للأقسام الجديدة ---------- */
  function exportRows(name, headers, rows) {
    if (!rows || !rows.length) { toast('مفيش بيانات للتصدير'); return; }
    download(name + '-' + todayISO() + '.csv', toCSV(headers, rows), 'text/csv');
    toast('تم تصدير ' + rows.length + ' صف');
  }
  function matches(obj, fields, q) {
    if (!q) return true;
    var s = String(q).trim().toLowerCase();
    if (!s) return true;
    for (var i = 0; i < fields.length; i++) {
      var v = obj[fields[i]];
      if (v != null && String(v).toLowerCase().indexOf(s) > -1) return true;
    }
    return false;
  }
  function studentOptions(includeDone) {
    return DB.students.filter(function (s) { return includeDone || s.status !== 'done'; })
      .slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
  }
  function monthOptions(n) {
    var out = [], m = thisMonth();
    for (var i = 0; i < (n || 12); i++) { out.push(m); m = prevMonth(m); }
    return out;
  }
  function yearOf(dateISO) { return String(dateISO || '').slice(0, 4); }

  /* ---------- router ---------- */
  var ROUTES = {};
  var current = 'home';
  function route(name) {
    current = name;
    document.querySelectorAll('.tab,.bnav').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-route') === name);
    });
    var app = document.getElementById('app');
    var fn = ROUTES[name] || ROUTES.home;
    app.innerHTML = '';
    fn(app);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }
  function rerender() { route(current); }

  function openSheet() {
    var s = document.getElementById('moreSheet');
    if (s) s.classList.remove('hidden');
  }
  function closeSheet() {
    var s = document.getElementById('moreSheet');
    if (s) s.classList.add('hidden');
  }

  /* ---------- التشغيل ---------- */
  function boot() {
    var tl = document.getElementById('todayLabel');
    if (tl) tl.textContent = prettyDate(todayISO());
    document.querySelectorAll('[data-route]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = b.getAttribute('data-route');
        closeSheet();
        if (r === 'logout') {
          if (window.Cloud && Cloud.isLoggedIn()) Cloud.logout();
          else App.toast('مش مسجّل دخول');
          return;
        }
        route(r);
      });
    });
    var mb = document.getElementById('moreBtn');
    if (mb) mb.addEventListener('click', openSheet);
    var sb = document.getElementById('moreSheet');
    if (sb) sb.addEventListener('click', function (e) { if (e.target === sb) closeSheet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });
    route('home');
    App._booted = true;
    if (window.applyStorageNote) window.applyStorageNote();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  window.App = {
    DB: function () { return DB; },
    setDB: function (d) { DB = d; },
    save: save, saveLocalOnly: saveLocalOnly, afterLogin: afterLogin, uid: uid, esc: esc, toast: toast,
    openModal: openModal, closeModal: closeModal, confirmBox: confirmBox,
    toCSV: toCSV, download: download,
    todayISO: todayISO, monthOf: monthOf, thisMonth: thisMonth, monthName: monthName,
    prettyDate: prettyDate, addDays: addDays, monthDays: monthDays,
    studentById: studentById, teacherById: teacherById, teacherName: teacherName,
    activeStudents: activeStudents, attendanceFor: attendanceFor,
    settings: settings, subjects: subjects, academyName: academyName, modeLabel: modeLabel,
    groupById: groupById, groupName: groupName, studentsOfGroup: studentsOfGroup,
    groupsOfTeacher: groupsOfTeacher, toMin: toMin, fmtTime: fmtTime, conflicts: conflicts,
    paymentsOfStudent: paymentsOfStudent, isPaid: isPaid, overdueMonths: overdueMonths,
    nextMonth: nextMonth, prevMonth: prevMonth, money: money,
    monthStats: monthStats, teacherEvalsOfMonth: teacherEvalsOfMonth,
    studentEvalsOfMonth: studentEvalsOfMonth, evalAvg: evalAvg,
    statusChip: statusChip, teacherStatusChip: teacherStatusChip, daysLabel: daysLabel,
    route: route, rerender: rerender, ROUTES: ROUTES, DAYS: DAYS, MONTHS: MONTHS,
    openSheet: openSheet, closeSheet: closeSheet,
    exportRows: exportRows, matches: matches, studentOptions: studentOptions,
    monthOptions: monthOptions, yearOf: yearOf,
    tomb: tomb, purge: purge, applyTombstones: applyTombstones,
    blank: blank, boot: boot, KEY: KEY
  };
})();

/* ============ لوحة رئيسية ============ */
(function () {
  'use strict';

  App.ROUTES.home = function (root) {
    var DB = App.DB();
    var today = App.todayISO();
    var month = App.thisMonth();
    var st = App.monthStats(month);
    var att = App.attendanceFor(today);

    var activeS = DB.students.filter(function (s) { return s.status === 'active'; });
    var activeT = DB.teachers.filter(function (t) { return t.status === 'active'; });
    var todayAbsent = activeS.filter(function (s) { return att[s.id] && att[s.id].status === 'absent'; });
    var todayLate = activeS.filter(function (s) { return att[s.id] && att[s.id].status === 'late'; });
    var todayMarked = activeS.filter(function (s) { return !!att[s.id]; }).length;

    var tev = App.teacherEvalsOfMonth(month);
    var avgT = tev.length ? tev.reduce(function (a, e) { return a + App.evalAvg(e); }, 0) / tev.length : null;
    var sev = App.studentEvalsOfMonth(month);
    var avgS = sev.length ? sev.reduce(function (a, e) { return a + (Number(e.progress) || 0); }, 0) / sev.length : null;

    var samples = DB.students.filter(function (s) { return s.sample; })
      .concat(DB.teachers.filter(function (t) { return t.sample; }))
      .concat(DB.groups.filter(function (g) { return g.sample; }));

    var html = '';

    if (samples.length) {
      html += '<div class="card" style="border-color:#e2c68d;background:#fdf8ec;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:14px">' +
        '<div><strong style="color:#8a6a1f">فيه ' + samples.length + ' أمثلة تجريبية في النظام</strong>' +
        '<div class="small muted">امسحها قبل ما تبدأ شغلك الحقيقي.</div></div>' +
        '<button class="btn btn-sm" id="clearSamples" style="border-color:#d9b45a;color:#8a6a1f">امسح الأمثلة</button></div>';
    }

    html += '<div class="page-head"><div><div class="page-title">أهلًا بك</div>' +
      '<div class="page-sub">نظرة سريعة على ' + App.monthName(month) + '</div></div>' +
      '<button class="btn btn-primary btn-sm" data-go="attendance">تسجيل حضور النهاردة</button></div>';

    html += '<div class="stats">' +
      stat(activeS.length, 'طالب منتظم', 'من ' + DB.students.length + ' طالب مسجّل', '') +
      stat(activeT.length, 'معلمة نشطة', 'من ' + DB.teachers.length + ' معلمة', 'gold') +
      stat(todayAbsent.length, 'غياب النهاردة', todayMarked ? 'اتسجل ' + todayMarked + ' من ' + activeS.length : 'لسه ما اتسجلش', todayAbsent.length ? 'bad' : 'ok') +
      stat(avgT == null ? '—' : avgT.toFixed(1) + '/5', 'متوسط تقييم المعلمات', tev.length ? tev.length + ' تقييم هذا الشهر' : 'مفيش تقييمات الشهر ده', 'ok') +
      '</div>';

    /* تنبيهات */
    var al = (App.alerts ? App.alerts() : []);
    if (al.length) {
      var hi = al.filter(function (a) { return a.level === 'high'; }).length;
      html += '<div class="section" style="margin-top:18px"><div class="section-head">' +
        '<div class="section-title">تنبيهات محتاجة تصرف</div>' +
        '<button class="btn btn-ghost btn-sm" data-go="alerts">كل التنبيهات (' + al.length + ')</button></div>' +
        '<div class="card">' +
        (hi ? '<div class="badbox" style="margin-bottom:10px">فيه ' + hi + ' تنبيه عاجل</div>' : '') +
        al.slice(0, 3).map(function (a) {
          return '<div class="kv"><span>' + App.esc(a.title) + '</span><b class="mini">' + App.esc(a.kind) + '</b></div>';
        }).join('') +
        '</div></div>';
    }

    /* حضور الشهر */
    html += '<div class="section" style="margin-top:18px"><div class="section-head">' +
      '<div class="section-title">حضور ' + App.monthName(month) + '</div>' +
      '<button class="btn btn-ghost btn-sm" data-go="reports">التقرير</button></div>' +
      '<div class="card">';
    if (st.total) {
      html += '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px">' +
        '<span class="muted small">نسبة الحضور</span>' +
        '<strong style="font-size:20px;color:#0f2a4d">' + st.rate + '%</strong></div>' +
        '<div class="bar"><i style="width:' + st.rate + '%"></i></div>' +
        '<div class="row-meta" style="margin-top:10px">' +
        '<span>حضر ' + st.present + '</span><span>تأخر ' + st.late + '</span><span>غاب ' + st.absent + '</span>' +
        '<span>' + st.sessions + ' يوم دراسي</span></div>';
    } else {
      html += '<p class="muted small">لسه مفيش حضور مسجّل الشهر ده. ابدأ من شاشة الحضور.</p>';
    }
    html += '</div></div>';

    /* غياب النهاردة */
    html += '<div class="section"><div class="section-head"><div class="section-title">غياب النهاردة</div>' +
      '<span class="chip ' + (todayAbsent.length ? 'bad' : 'ok') + '">' + todayAbsent.length + ' غايب</span></div>';
    if (!todayMarked) {
      html += '<div class="empty"><strong>الحضور لسه ما اتسجلش</strong>' +
        '<button class="btn btn-primary btn-sm" data-go="attendance" style="margin-top:10px">سجّل حضور النهاردة</button></div>';
    } else if (!todayAbsent.length && !todayLate.length) {
      html += '<div class="card" style="text-align:center;color:#1c7a4d;font-weight:600">كل الطلاب حضور النهاردة 👌</div>';
    } else {
      html += '<div class="list">';
      todayAbsent.forEach(function (s) {
        html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(s.name) + '</div>' +
          '<div class="row-meta"><span>' + App.esc(s.level || 'بدون مستوى') + '</span><span>' + App.esc(App.teacherName(s.teacherId)) + '</span></div></div>' +
          '<span class="chip bad">غايب</span></div></div>';
      });
      todayLate.forEach(function (s) {
        html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(s.name) + '</div>' +
          '<div class="row-meta"><span>' + App.esc(s.level || 'بدون مستوى') + '</span><span>' + App.esc(App.teacherName(s.teacherId)) + '</span></div></div>' +
          '<span class="chip warn">متأخر</span></div></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    /* تقييمات الشهر */
    html += '<div class="section"><div class="section-head"><div class="section-title">تقييمات ' + App.monthName(month) + '</div>' +
      '<button class="btn btn-ghost btn-sm" data-go="evals">إضافة تقييم</button></div>';
    if (!tev.length && !sev.length) {
      html += '<div class="empty"><strong>مفيش تقييمات الشهر ده</strong>قيّمي المعلمات وتقدم الطلاب من شاشة التقييمات.</div>';
    } else {
      html += '<div class="card">';
      if (avgT != null) {
        html += '<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span class="small muted">متوسط تقييم المعلمات</span><strong>' + avgT.toFixed(1) + '/5</strong></div>' +
          '<div class="bar gold"><i style="width:' + (avgT / 5 * 100) + '%"></i></div>';
      }
      if (avgS != null) {
        html += '<div style="display:flex;justify-content:space-between;margin:12px 0 6px"><span class="small muted">متوسط تقدم الطلاب</span><strong>' + avgS.toFixed(1) + '/5</strong></div>' +
          '<div class="bar"><i style="width:' + (avgS / 5 * 100) + '%"></i></div>';
      }
      html += '</div>';
    }
    html += '</div>';

    root.innerHTML = html;

    root.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { App.route(b.getAttribute('data-go')); });
    });
    var cs = root.querySelector('#clearSamples');
    if (cs) cs.addEventListener('click', function () {
      App.confirmBox('هتمسح الأمثلة التجريبية بس. بياناتك الحقيقية مش هتتأثر.', function () {
        var DB2 = App.DB();
        ['students', 'teachers', 'groups', 'attendance', 'teacherEvals', 'studentEvals', 'payments'].forEach(function (tbl) {
          DB2[tbl] = DB2[tbl].filter(function (r) { return !r.sample; });
        });
        DB2.seeded = true;
        App.save(); App.rerender(); App.toast('تم مسح الأمثلة');
      }, 'امسح الأمثلة');
    });
  };

  function stat(num, label, foot, tone) {
    return '<div class="stat ' + (tone || '') + '">' +
      '<div class="stat-num">' + App.esc(String(num)) + '</div>' +
      '<div class="stat-lbl">' + App.esc(label) + '</div>' +
      (foot ? '<div class="stat-foot">' + App.esc(foot) + '</div>' : '') + '</div>';
  }
})();

/* ============ الطلاب ============ */
(function () {
  'use strict';

  var state = { q: '', status: 'all' };

  App.ROUTES.students = function (root) {
    var DB = App.DB();

    var html = '<div class="page-head"><div><div class="page-title">الطلاب</div>' +
      '<div class="page-sub">' + DB.students.length + ' طالب مسجّل · ' +
      DB.students.filter(function (s) { return s.status === 'active'; }).length + ' منتظم</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addStudent">+ طالب جديد</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="q" type="search" placeholder="ابحث بالاسم أو المستوى أو اسم المعلمة" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="filters" id="filters">' +
      chip('all', 'الكل') + chip('active', 'منتظم') + chip('paused', 'متوقف') + chip('done', 'مكتمل') +
      '</div>';

    var list = DB.students.slice().sort(function (a, b) {
      var sa = a.status === 'active' ? 0 : 1, sb = b.status === 'active' ? 0 : 1;
      return sa - sb || String(a.name).localeCompare(String(b.name), 'ar');
    });
    if (state.status !== 'all') list = list.filter(function (s) { return s.status === state.status; });
    if (state.q) {
      var q = state.q.trim().toLowerCase();
      list = list.filter(function (s) {
        return (s.name || '').toLowerCase().indexOf(q) > -1 ||
          (s.level || '').toLowerCase().indexOf(q) > -1 ||
          App.teacherName(s.teacherId).toLowerCase().indexOf(q) > -1;
      });
    }

    if (!DB.students.length) {
      html += '<div class="empty"><strong>مفيش طلاب لسه</strong>ابدأ بإضافة أول طالب، أو امسح الأمثلة من الرئيسية.</div>';
    } else if (!list.length) {
      html += '<div class="empty"><strong>مفيش نتائج</strong>جرّب كلمة بحث تانية أو غيّر الفلتر.</div>';
    } else {
      html += '<div class="list">';
      list.forEach(function (s) {
        var od = App.overdueMonths(s);
        html += '<div class="row" data-id="' + s.id + '">' +
          '<div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(s.name) + '</div>' +
          '<div class="row-meta">' +
            (s.subject ? '<span>' + App.esc(s.subject) + '</span>' : '') +
            (s.level ? '<span>' + App.esc(s.level) + '</span>' : '') +
            '<span>' + App.esc(App.modeLabel(s.mode)) + '</span>' +
            '<span>' + App.esc(App.groupName(s.groupId)) + '</span>' +
            '<span>' + App.esc(App.teacherName(s.teacherId)) + '</span>' +
            (s.age ? '<span>' + App.esc(s.age) + ' سنة</span>' : '') +
          '</div>' +
          '<div style="margin-top:6px">' + App.statusChip(s.status) +
            (od.length ? ' <span class="chip bad">متأخر ' + od.length + ' شهر</span>' : '') +
          '</div></div>' +
          '<div class="row-actions">' +
            '<button class="icon-btn" data-edit="' + s.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + s.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;

    root.querySelector('#addStudent').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#q');
    qEl.addEventListener('input', function () {
      state.q = qEl.value;
      var pos = qEl.selectionStart;
      App.rerender();
      var nq = document.querySelector('#q');
      if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-status]').forEach(function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-status'); App.rerender(); });
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { form(App.studentById(b.getAttribute('data-edit'))); });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = App.studentById(b.getAttribute('data-del'));
        if (!s) return;
        App.confirmBox('هتمسح «' + s.name + '» وكل سجلات حضوره وتقييماته ومدفوعاته.', function () {
          var DB2 = App.DB();
          App.purge('students', function (x) { return !(x.id !== s.id); });
          App.purge('attendance', function (x) { return !(x.studentId !== s.id); });
          App.purge('studentEvals', function (x) { return !(x.studentId !== s.id); });
          App.purge('payments', function (x) { return !(x.studentId !== s.id); });
          App.save(); App.rerender(); App.toast('تم حذف الطالب');
        }, 'احذف');
      });
    });
  };

  function chip(k, label) {
    return '<button class="fchip' + (state.status === k ? ' active' : '') + '" data-status="' + k + '">' + label + '</button>';
  }

  /* ---------- نموذج الطالب ---------- */
  function form(s) {
    var DB = App.DB();
    var isNew = !s;
    s = s || { status: 'active', startMonth: App.thisMonth(), fee: '', mode: 'online' };
    var teachers = DB.teachers.slice();
    var groups = DB.groups.slice();

    var body =
      '<div class="field"><label for="fName">اسم الطالب *</label>' +
        '<input class="input" id="fName" value="' + App.esc(s.name || '') + '" placeholder="الاسم بالكامل"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="fAge">السن</label>' +
          '<input class="input" id="fAge" type="number" inputmode="numeric" min="3" max="80" value="' + App.esc(s.age || '') + '" placeholder="مثال: 12"></div>' +
        '<div class="field"><label for="fLevel">المستوى</label>' +
          '<input class="input" id="fLevel" list="levelsList" value="' + App.esc(s.level || '') + '" placeholder="مثال: المستوى الثاني">' +
          '<datalist id="levelsList">' + ['تمهيدي','المستوى الأول','المستوى الثاني','المستوى الثالث','المستوى الرابع','المستوى الخامس'].map(function (v) { return '<option value="' + v + '">'; }).join('') + '</datalist></div>' +
      '</div>' +
      '<div class="field"><label for="fSubject">المجال / المادة</label>' +
        '<select class="select" id="fSubject"><option value="">غير محدد</option>' +
        App.subjects().map(function (sj) {
          return '<option value="' + App.esc(sj) + '"' + (s.subject === sj ? ' selected' : '') + '>' + App.esc(sj) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="fGroup">المجموعة</label>' +
          '<select class="select" id="fGroup"><option value="">بدون مجموعة</option>' +
          groups.map(function (g) {
            return '<option value="' + g.id + '"' + (s.groupId === g.id ? ' selected' : '') + '>' + App.esc(g.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="fTeacher">المعلمة المسؤولة</label>' +
          '<select class="select" id="fTeacher"><option value="">غير محددة</option>' +
          teachers.map(function (t) {
            return '<option value="' + t.id + '"' + (s.teacherId === t.id ? ' selected' : '') + '>' + App.esc(t.name) + '</option>';
          }).join('') + '</select></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="fMode">نوع الحصة</label>' +
          '<select class="select" id="fMode">' +
            '<option value="online"' + (s.mode === 'online' ? ' selected' : '') + '>أونلاين</option>' +
            '<option value="inperson"' + (s.mode === 'inperson' ? ' selected' : '') + '>حضوري (بيت الطالب)</option>' +
          '</select></div>' +
        '<div class="field"><label for="fAddr">العنوان (لو حضوري)</label>' +
          '<input class="input" id="fAddr" value="' + App.esc(s.address || '') + '" placeholder="المنطقة / العنوان"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="fStatus">الحالة</label>' +
          '<select class="select" id="fStatus">' +
            '<option value="active"' + (s.status === 'active' ? ' selected' : '') + '>منتظم</option>' +
            '<option value="paused"' + (s.status === 'paused' ? ' selected' : '') + '>متوقف</option>' +
            '<option value="done"' + (s.status === 'done' ? ' selected' : '') + '>مكتمل</option>' +
          '</select></div>' +
        '<div class="field"><label for="fGuardian">هاتف ولي الأمر</label>' +
          '<input class="input" id="fGuardian" type="tel" inputmode="tel" value="' + App.esc(s.guardian || '') + '" placeholder="01xxxxxxxxx"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="fFee">الاشتراك الشهري (ج.م)</label>' +
          '<input class="input" id="fFee" type="number" inputmode="numeric" min="0" step="50" value="' + App.esc(s.fee || '') + '" placeholder="مثال: 400"></div>' +
        '<div class="field"><label for="fStart">بداية الاشتراك</label>' +
          '<input class="input" id="fStart" type="month" value="' + App.esc(s.startMonth || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label for="fNotes">ملاحظات</label>' +
        '<textarea class="textarea" id="fNotes" placeholder="أي ملاحظة عن الطالب">' + App.esc(s.notes || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'طالب جديد' : 'تعديل بيانات الطالب',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveStudent">' + (isNew ? 'إضافة' : 'حفظ') + '</button>'
    });

    var gSel = root.querySelector('#fGroup'), tSel = root.querySelector('#fTeacher');
    gSel.addEventListener('change', function () {
      var g = App.groupById(gSel.value);
      if (g && g.teacherId) tSel.value = g.teacherId;
    });

    root.querySelector('#saveStudent').addEventListener('click', function () {
      var name = root.querySelector('#fName').value.trim();
      if (!name) { App.toast('اكتب اسم الطالب'); root.querySelector('#fName').focus(); return; }
      var DB2 = App.DB();
      var rec;
      if (isNew) {
        rec = { id: App.uid('st'), createdAt: App.todayISO() };
        DB2.students.push(rec);
      } else {
        rec = DB2.students.filter(function (x) { return x.id === s.id; })[0];
      }
      rec.name = name;
      rec.age = root.querySelector('#fAge').value.trim();
      rec.level = root.querySelector('#fLevel').value.trim();
      rec.subject = root.querySelector('#fSubject').value || '';
      rec.mode = root.querySelector('#fMode').value || 'online';
      rec.address = root.querySelector('#fAddr').value.trim();
      rec.groupId = gSel.value || '';
      rec.teacherId = tSel.value || '';
      rec.status = root.querySelector('#fStatus').value;
      rec.guardian = root.querySelector('#fGuardian').value.trim();
      rec.fee = root.querySelector('#fFee').value.trim();
      rec.startMonth = root.querySelector('#fStart').value || '';
      rec.notes = root.querySelector('#fNotes').value.trim();
      rec.sample = false;
      App.save(); App.closeModal(); App.rerender();
      App.toast(isNew ? 'تمت إضافة الطالب' : 'تم حفظ التعديلات');
    });
  }

  App.studentForm = form;
})();

/* ============ المعلمات ============ */
(function () {
  'use strict';

  App.ROUTES.teachers = function (root) {
    var DB = App.DB();

    var html = '<div class="page-head"><div><div class="page-title">المعلمات</div>' +
      '<div class="page-sub">' + DB.teachers.length + ' معلمة · ' +
      DB.teachers.filter(function (t) { return t.status === 'active'; }).length + ' نشطة</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addTeacher">+ معلمة جديدة</button></div>';

    if (!DB.teachers.length) {
      html += '<div class="empty"><strong>مفيش معلمات لسه</strong>ضيف أول معلمة عشان تربطيها بالطلاب والمجموعات.</div>';
    } else {
      html += '<div class="list">';
      DB.teachers.forEach(function (t) {
        var gs = App.groupsOfTeacher(t.id);
        var students = DB.students.filter(function (s) { return s.teacherId === t.id && s.status === 'active'; });
        html += '<div class="row">' +
          '<div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(t.name) + '</div>' +
          '<div class="row-meta">' +
            (t.phone ? '<span dir="ltr">' + App.esc(t.phone) + '</span>' : '<span>بدون رقم</span>') +
            '<span>' + App.esc(App.daysLabel(t.days)) + '</span>' +
            (t.load ? '<span>النصاب ' + App.esc(t.load) + ' حصة</span>' : '') +
            ((t.modes || []).length ? '<span>' + t.modes.map(function (m) { return App.modeLabel(m); }).join(' / ') + '</span>' : '') +
          '</div>' +
          ((t.subjects || []).length ? '<div class="row-meta" style="margin-top:2px"><span>' + t.subjects.map(function (x) { return App.esc(x); }).join(' · ') + '</span></div>' : '') +
          '<div style="margin-top:6px">' + App.teacherStatusChip(t.status) +
            ' <span class="tag">' + gs.length + ' مجموعة</span>' +
            ' <span class="tag">' + students.length + ' طالب</span></div>' +
          '</div>' +
          '<div class="row-actions">' +
            '<button class="icon-btn" data-edit="' + t.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + t.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;
    root.querySelector('#addTeacher').addEventListener('click', function () { form(null); });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { form(App.teacherById(b.getAttribute('data-edit'))); });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = App.teacherById(b.getAttribute('data-del'));
        if (!t) return;
        var gs = App.groupsOfTeacher(t.id).length;
        var ss = App.DB().students.filter(function (s) { return s.teacherId === t.id; }).length;
        App.confirmBox('هتمسح «' + t.name + '». مرتبط بيها ' + gs + ' مجموعة و ' + ss + ' طالب (هيفضلوا بدون معلمة).', function () {
          var DB2 = App.DB();
          App.purge('teachers', function (x) { return !(x.id !== t.id); });
          DB2.groups.forEach(function (g) { if (g.teacherId === t.id) g.teacherId = ''; });
          DB2.students.forEach(function (s) { if (s.teacherId === t.id) s.teacherId = ''; });
          App.purge('teacherEvals', function (e) { return !(e.teacherId !== t.id); });
          App.save(); App.rerender(); App.toast('تم حذف المعلمة');
        }, 'احذف');
      });
    });
  };

  function form(t) {
    var isNew = !t;
    t = t || { status: 'active', days: [] };

    var body =
      '<div class="field"><label for="tName">اسم المعلمة *</label>' +
        '<input class="input" id="tName" value="' + App.esc(t.name || '') + '" placeholder="الاسم بالكامل"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="tPhone">رقم التواصل</label>' +
          '<input class="input" id="tPhone" type="tel" inputmode="tel" value="' + App.esc(t.phone || '') + '" placeholder="01xxxxxxxxx"></div>' +
        '<div class="field"><label for="tLoad">النصاب الأسبوعي (حصص)</label>' +
          '<input class="input" id="tLoad" type="number" inputmode="numeric" min="0" value="' + App.esc(t.load || '') + '" placeholder="مثال: 12"></div>' +
      '</div>' +
      '<div class="field"><label>التخصصات (أكتر من واحدة)</label><div class="days-check" id="tSubj">' +
        App.subjects().map(function (sj) {
          return '<label><input type="checkbox" value="' + App.esc(sj) + '"' +
            ((t.subjects || []).indexOf(sj) > -1 ? ' checked' : '') + '><span>' + App.esc(sj) + '</span></label>';
        }).join('') + '</div></div>' +
      '<div class="field"><label>نوع الحصص اللي تقدر تعملها</label><div class="days-check" id="tModes">' +
        '<label><input type="checkbox" value="online"' + ((t.modes || []).indexOf('online') > -1 || !(t.modes || []).length ? ' checked' : '') + '><span>أونلاين</span></label>' +
        '<label><input type="checkbox" value="inperson"' + ((t.modes || []).indexOf('inperson') > -1 ? ' checked' : '') + '><span>حضوري (بيت الطالب)</span></label>' +
        '</div></div>' +
      '<div class="field"><label>أيام العمل</label><div class="days-check" id="tDays">' +
        App.DAYS.map(function (d) {
          return '<label><input type="checkbox" value="' + d.k + '"' +
            ((t.days || []).indexOf(d.k) > -1 ? ' checked' : '') + '><span>' + d.n + '</span></label>';
        }).join('') + '</div></div>' +
      '<div class="field"><label for="tStatus">الحالة</label>' +
        '<select class="select" id="tStatus">' +
          '<option value="active"' + (t.status === 'active' ? ' selected' : '') + '>نشطة</option>' +
          '<option value="paused"' + (t.status === 'paused' ? ' selected' : '') + '>موقوفة</option>' +
        '</select></div>' +
      '<div class="field"><label for="tNotes">ملاحظات</label>' +
        '<textarea class="textarea" id="tNotes" placeholder="تخصص، خبرة، أي ملاحظة">' + App.esc(t.notes || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'معلمة جديدة' : 'تعديل بيانات المعلمة',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveTeacher">' + (isNew ? 'إضافة' : 'حفظ') + '</button>'
    });

    root.querySelector('#saveTeacher').addEventListener('click', function () {
      var name = root.querySelector('#tName').value.trim();
      if (!name) { App.toast('اكتب اسم المعلمة'); root.querySelector('#tName').focus(); return; }
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('tc') }; DB2.teachers.push(rec); }
      else rec = DB2.teachers.filter(function (x) { return x.id === t.id; })[0];
      rec.name = name;
      rec.phone = root.querySelector('#tPhone').value.trim();
      rec.load = root.querySelector('#tLoad').value.trim();
      rec.days = Array.prototype.slice.call(root.querySelectorAll('#tDays input:checked')).map(function (i) { return i.value; });
      rec.subjects = Array.prototype.slice.call(root.querySelectorAll('#tSubj input:checked')).map(function (i) { return i.value; });
      rec.modes = Array.prototype.slice.call(root.querySelectorAll('#tModes input:checked')).map(function (i) { return i.value; });
      rec.status = root.querySelector('#tStatus').value;
      rec.notes = root.querySelector('#tNotes').value.trim();
      rec.sample = false;
      App.save(); App.closeModal(); App.rerender();
      App.toast(isNew ? 'تمت إضافة المعلمة' : 'تم حفظ التعديلات');
    });
  }

  App.teacherForm = form;
})();

/* ============ المجموعات والجدول ============ */
(function () {
  'use strict';

  var view = 'list'; /* list | week */

  App.ROUTES.groups = function (root) {
    var DB = App.DB();
    var cf = App.conflicts();

    var html = '<div class="page-head"><div><div class="page-title">المجموعات والجدول</div>' +
      '<div class="page-sub">' + DB.groups.length + ' مجموعة · ' + DB.groups.filter(function (g) { return g.status !== 'off'; }).length + ' شغّالة</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addGroup">+ مجموعة جديدة</button></div>';

    html += '<div class="seg"><button data-view="list" class="' + (view === 'list' ? 'on' : '') + '">المجموعات</button>' +
      '<button data-view="week" class="' + (view === 'week' ? 'on' : '') + '">الجدول الأسبوعي</button></div>';

    if (cf.length) {
      html += '<div class="badbox" style="margin-bottom:12px"><strong>تعارض في الجدول (' + cf.length + ')</strong><br>' +
        cf.map(function (c) {
          return '«' + App.esc(c.a.name) + '» و«' + App.esc(c.b.name) + '» في نفس الوقت يوم ' +
            App.esc(App.daysLabel(c.days)) + ' — ' + (c.type === 'teacher' ? 'نفس المعلمة' : 'نفس القاعة');
        }).join('<br>') + '</div>';
    }

    if (!DB.groups.length) {
      html += '<div class="empty"><strong>مفيش مجموعات لسه</strong>اعمل مجموعة، حدد لها أيامها ووقتها، وضيف فيها الطلاب.</div>';
    } else if (view === 'list') {
      html += '<div class="list">';
      DB.groups.forEach(function (g) {
        var n = App.studentsOfGroup(g.id).filter(function (s) { return s.status === 'active'; }).length;
        var cap = Number(g.capacity) || 0;
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(g.name) + (g.status === 'off' ? ' <span class="chip">موقوفة</span>' : '') + '</div>' +
          '<div class="row-meta">' +
            '<span>' + App.esc(App.teacherName(g.teacherId)) + '</span>' +
            '<span>' + App.esc(App.daysLabel(g.days)) + '</span>' +
            (g.startTime ? '<span>' + App.esc(App.fmtTime(g.startTime)) + ' · ' + App.esc(g.duration || 60) + ' د</span>' : '<span>بدون وقت</span>') +
            (g.room ? '<span>قاعة ' + App.esc(g.room) + '</span>' : '') +
          '</div>' +
          '<div style="margin-top:6px">' +
            '<span class="chip ' + (cap && n >= cap ? 'warn' : 'gold') + '">' + n + (cap ? ' / ' + cap : '') + ' طالب</span>' +
            (g.level ? ' <span class="tag">' + App.esc(g.level) + '</span>' : '') +
          '</div></div>' +
          '<div class="row-actions">' +
            '<button class="icon-btn" data-edit="' + g.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + g.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="list">';
      App.DAYS.forEach(function (d) {
        var dayGroups = DB.groups.filter(function (g) {
          return g.status !== 'off' && (g.days || []).indexOf(d.k) > -1;
        }).sort(function (a, b) { return (App.toMin(a.startTime) || 0) - (App.toMin(b.startTime) || 0); });
        if (!dayGroups.length) return;
        html += '<div class="list-sep">' + d.n + '</div>';
        dayGroups.forEach(function (g) {
          var n = App.studentsOfGroup(g.id).length;
          html += '<div class="row"><div class="row-main"><div>' +
            '<div class="row-title">' + App.esc(g.startTime ? App.fmtTime(g.startTime) : 'بدون وقت') +
              ' — ' + App.esc(g.name) + '</div>' +
            '<div class="row-meta"><span>' + App.esc(App.teacherName(g.teacherId)) + '</span>' +
            '<span>' + App.esc(g.duration || 60) + ' دقيقة</span><span>' + n + ' طالب</span>' +
            (g.room ? '<span>قاعة ' + App.esc(g.room) + '</span>' : '') + '</div>' +
            '</div></div></div>';
        });
      });
      html += '</div>';
    }

    root.innerHTML = html;
    root.querySelector('#addGroup').addEventListener('click', function () { form(null); });
    root.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { view = b.getAttribute('data-view'); App.rerender(); });
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { form(App.groupById(b.getAttribute('data-edit'))); });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = App.groupById(b.getAttribute('data-del'));
        if (!g) return;
        var n = App.studentsOfGroup(g.id).length;
        App.confirmBox('هتمسح مجموعة «' + g.name + '». ' + n + ' طالب فيها هيفضلوا بدون مجموعة.', function () {
          var DB2 = App.DB();
          App.purge('groups', function (x) { return !(x.id !== g.id); });
          DB2.students.forEach(function (s) { if (s.groupId === g.id) s.groupId = ''; });
          App.save(); App.rerender(); App.toast('تم حذف المجموعة');
        }, 'احذف');
      });
    });
  };

  function form(g) {
    var DB = App.DB();
    var isNew = !g;
    g = g || { status: 'on', days: [], duration: 60 };

    var body =
      '<div class="field"><label for="gName">اسم المجموعة *</label>' +
        '<input class="input" id="gName" value="' + App.esc(g.name || '') + '" placeholder="مثال: مجموعة تحفيظ أ"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="gTeacher">المعلمة</label>' +
          '<select class="select" id="gTeacher"><option value="">غير محددة</option>' +
          DB.teachers.map(function (t) {
            return '<option value="' + t.id + '"' + (g.teacherId === t.id ? ' selected' : '') + '>' + App.esc(t.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="gLevel">المستوى</label>' +
          '<input class="input" id="gLevel" value="' + App.esc(g.level || '') + '" placeholder="مثال: المستوى الأول"></div>' +
      '</div>' +
      '<div class="field"><label>أيام المجموعة</label><div class="days-check" id="gDays">' +
        App.DAYS.map(function (d) {
          return '<label><input type="checkbox" value="' + d.k + '"' +
            ((g.days || []).indexOf(d.k) > -1 ? ' checked' : '') + '><span>' + d.n + '</span></label>';
        }).join('') + '</div></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="gTime">وقت البداية</label>' +
          '<input class="input" id="gTime" type="time" value="' + App.esc(g.startTime || '') + '"></div>' +
        '<div class="field"><label for="gDur">المدة (دقيقة)</label>' +
          '<input class="input" id="gDur" type="number" inputmode="numeric" min="15" step="15" value="' + App.esc(g.duration || 60) + '"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="gRoom">القاعة / المكان</label>' +
          '<input class="input" id="gRoom" value="' + App.esc(g.room || '') + '" placeholder="مثال: قاعة ١ أو أونلاين"></div>' +
        '<div class="field"><label for="gCap">الحد الأقصى للطلاب</label>' +
          '<input class="input" id="gCap" type="number" inputmode="numeric" min="1" value="' + App.esc(g.capacity || '') + '" placeholder="مثال: 15"></div>' +
      '</div>' +
      '<div class="field"><label for="gStatus">الحالة</label>' +
        '<select class="select" id="gStatus">' +
          '<option value="on"' + (g.status !== 'off' ? ' selected' : '') + '>شغّالة</option>' +
          '<option value="off"' + (g.status === 'off' ? ' selected' : '') + '>موقوفة</option>' +
        '</select></div>';

    var root = App.openModal({
      title: isNew ? 'مجموعة جديدة' : 'تعديل المجموعة',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveGroup">' + (isNew ? 'إضافة' : 'حفظ') + '</button>'
    });

    root.querySelector('#saveGroup').addEventListener('click', function () {
      var name = root.querySelector('#gName').value.trim();
      if (!name) { App.toast('اكتب اسم المجموعة'); root.querySelector('#gName').focus(); return; }
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('gr') }; DB2.groups.push(rec); }
      else rec = DB2.groups.filter(function (x) { return x.id === g.id; })[0];
      rec.name = name;
      rec.teacherId = root.querySelector('#gTeacher').value || '';
      rec.level = root.querySelector('#gLevel').value.trim();
      rec.days = Array.prototype.slice.call(root.querySelectorAll('#gDays input:checked')).map(function (i) { return i.value; });
      rec.startTime = root.querySelector('#gTime').value || '';
      rec.duration = root.querySelector('#gDur').value || 60;
      rec.room = root.querySelector('#gRoom').value.trim();
      rec.capacity = root.querySelector('#gCap').value.trim();
      rec.status = root.querySelector('#gStatus').value;
      rec.sample = false;
      App.save(); App.closeModal(); App.rerender();
      var cf = App.conflicts();
      App.toast(cf.length ? 'تم الحفظ — فيه تعارض في الجدول' : (isNew ? 'تمت إضافة المجموعة' : 'تم حفظ التعديلات'));
    });
  }

  App.groupForm = form;
})();

/* ============ الحضور والغياب ============ */
(function () {
  'use strict';

  var state = { date: App.todayISO(), group: 'all', mode: 'online', address: '' };

  App.ROUTES.attendance = function (root) {
    var DB = App.DB();
    var date = state.date;
    var att = App.attendanceFor(date);

    var students = DB.students.filter(function (s) { return s.status === 'active'; });
    if (state.group !== 'all') students = students.filter(function (s) { return s.groupId === state.group; });
    students.sort(function (a, b) {
      var ga = App.groupName(a.groupId), gb = App.groupName(b.groupId);
      return ga.localeCompare(gb, 'ar') || String(a.name).localeCompare(String(b.name), 'ar');
    });

    var marked = students.filter(function (s) { return !!att[s.id]; });
    var absent = students.filter(function (s) { return att[s.id] && att[s.id].status === 'absent'; });
    var late = students.filter(function (s) { return att[s.id] && att[s.id].status === 'late'; });
    var present = students.filter(function (s) { return att[s.id] && att[s.id].status === 'present'; });

    var html = '<div class="page-head"><div><div class="page-title">الحضور والغياب</div>' +
      '<div class="page-sub">' + App.prettyDate(date) + ' · ' + App.modeLabel(state.mode) + ' · اتسجل ' + marked.length + ' من ' + students.length + '</div></div></div>';

    html += '<div class="card" style="margin-bottom:12px">' +
      '<div class="month-pick" style="margin-bottom:0">' +
        '<button class="btn btn-sm" id="prevDay">‹ اليوم السابق</button>' +
        '<div style="text-align:center"><strong>' + App.prettyDate(date) + '</strong>' +
          '<div class="mini">' + (date === App.todayISO() ? 'النهاردة' : '<button class="btn-ghost" id="todayBtn" style="border:0;background:none;color:#1b4477;font-size:12px;font-weight:600;padding:0">رجوع للنهاردة</button>') + '</div></div>' +
        '<button class="btn btn-sm" id="nextDay">اليوم التالي ›</button>' +
      '</div>' +
      '<input class="input" id="datePick" type="date" value="' + date + '" style="margin-top:10px">' +
      '<div class="grid-2" style="margin-top:10px">' +
        '<div class="field" style="margin:0"><label for="sessMode">نوع الجلسة</label>' +
          '<select class="select" id="sessMode">' +
            '<option value="online"' + (state.mode === 'online' ? ' selected' : '') + '>أونلاين</option>' +
            '<option value="inperson"' + (state.mode === 'inperson' ? ' selected' : '') + '>حضوري (بيت الطالب)</option>' +
          '</select></div>' +
        '<div class="field" style="margin:0"><label for="sessAddr">العنوان (لو حضوري)</label>' +
          '<input class="input" id="sessAddr" value="' + App.esc(state.address || '') + '" placeholder="اختياري"></div>' +
      '</div></div>';

    if (DB.groups.length) {
      html += '<div class="filters" id="gFilters">' +
        '<button class="fchip' + (state.group === 'all' ? ' active' : '') + '" data-g="all">كل المجموعات</button>' +
        DB.groups.map(function (g) {
          return '<button class="fchip' + (state.group === g.id ? ' active' : '') + '" data-g="' + g.id + '">' + App.esc(g.name) + '</button>';
        }).join('') + '</div>';
    }

    html += '<div class="stats" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">' +
      mini(present.length, 'حاضر', 'ok') + mini(late.length, 'متأخر', 'gold') + mini(absent.length, 'غايب', 'bad') + '</div>';

    if (!students.length) {
      html += '<div class="empty"><strong>مفيش طلاب منتظمين</strong>ضيف طلاب أو رجّع حالة الطالب لـ«منتظم».</div>';
    } else {
      html += '<div class="btn-row" style="margin-bottom:12px">' +
        '<button class="btn btn-sm" id="allPresent">تحديد الكل حاضر</button>' +
        (marked.length ? '<button class="btn btn-sm btn-danger" id="clearAll">مسح تسجيل اليوم</button>' : '') + '</div>';

      var lastGroup = null;
      html += '<div class="list">';
      students.forEach(function (s) {
        var gname = App.groupName(s.groupId);
        if (gname !== lastGroup) {
          html += '<div class="list-sep">' + App.esc(gname) + '</div>';
          lastGroup = gname;
        }
        var cur = att[s.id] ? att[s.id].status : '';
        html += '<div class="att-row" data-sid="' + s.id + '">' +
          '<div class="att-name">' + App.esc(s.name) + '</div>' +
          '<div class="att-sub">' + App.esc(App.teacherName(s.teacherId)) + (s.level ? ' · ' + App.esc(s.level) : '') + '</div>' +
          '<div class="att-btns">' +
            btn(s.id, 'present', 'حضر', cur) + btn(s.id, 'absent', 'غاب', cur) + btn(s.id, 'late', 'تأخر', cur) +
          '</div></div>';
      });
      html += '</div>';
    }

    /* غياب اليوم */
    if (absent.length || late.length) {
      html += '<div class="section" style="margin-top:18px"><div class="section-title" style="margin-bottom:10px">غياب وتأخير ' + App.prettyDate(date) + '</div><div class="card">';
      absent.concat(late).forEach(function (s) {
        var st = att[s.id].status;
        html += '<div class="kv"><span>' + App.esc(s.name) + ' <span class="mini">' + App.esc(App.groupName(s.groupId)) + '</span></span>' +
          '<b style="color:' + (st === 'absent' ? '#ab3327' : '#a9761b') + '">' + (st === 'absent' ? 'غايب' : 'متأخر') + '</b></div>';
      });
      html += '</div></div>';
    }

    root.innerHTML = html;

    var sm = root.querySelector('#sessMode'), sa = root.querySelector('#sessAddr');
    sm.addEventListener('change', function () {
      state.mode = sm.value;
      var DBx = App.DB();
      DBx.attendance.forEach(function (a) { if (a.date === date) { a.mode = state.mode; a.address = state.address; } });
      App.save(); App.rerender();
    });
    sa.addEventListener('change', function () {
      state.address = sa.value.trim();
      var DBx = App.DB();
      DBx.attendance.forEach(function (a) { if (a.date === date) { a.mode = state.mode; a.address = state.address; } });
      App.save(); App.toast('تم حفظ العنوان');
    });
    root.querySelector('#prevDay').addEventListener('click', function () { state.date = App.addDays(state.date, -1); App.rerender(); });
    root.querySelector('#nextDay').addEventListener('click', function () { state.date = App.addDays(state.date, 1); App.rerender(); });
    root.querySelector('#datePick').addEventListener('change', function (e) {
      if (e.target.value) { state.date = e.target.value; App.rerender(); }
    });
    var tb = root.querySelector('#todayBtn');
    if (tb) tb.addEventListener('click', function () { state.date = App.todayISO(); App.rerender(); });
    root.querySelectorAll('[data-g]').forEach(function (b) {
      b.addEventListener('click', function () { state.group = b.getAttribute('data-g'); App.rerender(); });
    });
    root.querySelectorAll('.att-btns button').forEach(function (b) {
      b.addEventListener('click', function () {
        setStatus(b.getAttribute('data-sid'), b.getAttribute('data-state'));
      });
    });
    root.querySelector('#allPresent').addEventListener('click', function () {
      students.forEach(function (s) { if (!att[s.id]) setStatus(s.id, 'present', true); });
      App.rerender(); App.toast('تم تسجيل الكل حاضر');
    });
    var ca = root.querySelector('#clearAll');
    if (ca) ca.addEventListener('click', function () {
      App.confirmBox('هتمسح تسجيل حضور ' + App.prettyDate(state.date) + ' لكل الطلاب.', function () {
        var DB2 = App.DB();
        App.purge('attendance', function (a) { return !(a.date !== state.date); });
        App.save(); App.rerender(); App.toast('تم مسح التسجيل');
      }, 'امسح');
    });
  };

  function setStatus(sid, status, quiet) {
    var DB = App.DB();
    var date = state.date;
    var rec = DB.attendance.filter(function (a) { return a.date === date && a.studentId === sid; })[0];
    if (rec && rec.status === status) {
      App.purge('attendance', function (a) { return !(a !== rec); });
    } else if (rec) {
      rec.status = status;
    } else {
      var s = App.studentById(sid);
      DB.attendance.push({
        id: App.uid('at'), date: date, studentId: sid,
        groupId: s ? s.groupId : '', status: status, mode: state.mode, address: state.address,
        at: new Date().toISOString()
      });
    }
    App.save();
    if (!quiet) App.rerender();
  }

  function btn(sid, st, label, cur) {
    return '<button data-sid="' + sid + '" data-state="' + st + '" class="' + (cur === st ? 'on' : '') + '">' + label + '</button>';
  }
  function mini(n, label, tone) {
    return '<div class="stat ' + tone + '"><div class="stat-num">' + n + '</div><div class="stat-lbl">' + label + '</div></div>';
  }
})();

/* ============ التقييمات ============ */
(function () {
  'use strict';

  var state = { tab: 'teachers', month: App.thisMonth() };

  var CRITERIA = [
    { k: 'commitment', n: 'الالتزام بالمواعيد' },
    { k: 'teaching', n: 'جودة الشرح' },
    { k: 'interaction', n: 'التفاعل مع الطلاب' }
  ];

  App.ROUTES.evals = function (root) {
    var DB = App.DB();
    var m = state.month;

    var html = '<div class="page-head"><div><div class="page-title">التقييمات</div>' +
      '<div class="page-sub">' + App.monthName(m) + '</div></div></div>';

    html += '<div class="card" style="margin-bottom:12px"><div class="month-pick" style="margin-bottom:0">' +
      '<button class="btn btn-sm" id="prevM">‹ الشهر السابق</button>' +
      '<strong>' + App.monthName(m) + '</strong>' +
      '<button class="btn btn-sm" id="nextM">الشهر التالي ›</button></div></div>';

    html += '<div class="seg"><button data-tab="teachers" class="' + (state.tab === 'teachers' ? 'on' : '') + '">تقييم المعلمات</button>' +
      '<button data-tab="students" class="' + (state.tab === 'students' ? 'on' : '') + '">تقدم الطلاب</button></div>';

    if (state.tab === 'teachers') {
      var evs = App.teacherEvalsOfMonth(m);
      html += '<div class="btn-row" style="margin-bottom:12px"><button class="btn btn-primary btn-sm" id="addEval">+ تقييم معلمة</button></div>';
      if (!evs.length) {
        html += '<div class="empty"><strong>مفيش تقييمات لـ' + App.monthName(m) + '</strong>قيّمي المعلمات على ٣ معايير وحطي خطة تطوير قصيرة.</div>';
      } else {
        html += '<div class="list">';
        evs.forEach(function (e) {
          var t = App.teacherById(e.teacherId);
          var avg = App.evalAvg(e);
          html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
            '<div class="row-title">' + App.esc(t ? t.name : 'معلمة محذوفة') + '</div>' +
            '<div class="row-meta"><span>' + App.monthName(e.month) + '</span><span>المتوسط ' + avg.toFixed(1) + '/5</span></div>' +
            '<div style="margin-top:8px;display:grid;gap:5px">' +
            CRITERIA.map(function (c) {
              return '<div><div class="mini" style="display:flex;justify-content:space-between"><span>' + c.n + '</span><span>' + e[c.k] + '/5</span></div>' +
                '<div class="bar gold" style="margin-top:2px"><i style="width:' + (e[c.k] / 5 * 100) + '%"></i></div></div>';
            }).join('') + '</div>' +
            ((e.strengths || e.weaknesses) ?
              '<div class="note" style="margin-top:8px">' +
              (e.strengths ? '<div><strong>قوة:</strong> ' + App.esc(e.strengths) + '</div>' : '') +
              (e.weaknesses ? '<div><strong>ضعف:</strong> ' + App.esc(e.weaknesses) + '</div>' : '') + '</div>' : '') +
            (e.plan ? '<div class="note" style="margin-top:8px"><strong>خطة التطوير والتدريب:</strong> ' + App.esc(e.plan) + '</div>' : '') +
            ((e.beforeScore || e.afterScore) ?
              '<div class="mini" style="margin-top:6px">قبل التطوير: ' + (e.beforeScore || '—') + '/5 ← بعد التطوير: ' + (e.afterScore || '—') + '/5' +
              (e.beforeScore && e.afterScore ? ' <span class="chip ' + (Number(e.afterScore) >= Number(e.beforeScore) ? 'ok' : 'bad') + '">' +
                (Number(e.afterScore) - Number(e.beforeScore) >= 0 ? '+' : '') + (Number(e.afterScore) - Number(e.beforeScore)) + '</span>' : '') +
              '</div>' : '') +
            '</div><div class="row-actions">' +
              '<button class="icon-btn" data-edit="' + e.id + '" aria-label="تعديل">✎</button>' +
              '<button class="icon-btn danger" data-del="' + e.id + '" aria-label="حذف">🗑</button>' +
            '</div></div></div>';
        });
        html += '</div>';
      }
    } else {
      var sevs = App.studentEvalsOfMonth(m);
      html += '<div class="btn-row" style="margin-bottom:12px"><button class="btn btn-primary btn-sm" id="addEval">+ تقييم طالب</button></div>';
      if (!sevs.length) {
        html += '<div class="empty"><strong>مفيش تقييمات تقدم لـ' + App.monthName(m) + '</strong>سجّلي مستوى تقدم كل طالب في الشهر.</div>';
      } else {
        html += '<div class="list">';
        sevs.forEach(function (e) {
          var s = App.studentById(e.studentId);
          html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
            '<div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
            '<div class="row-meta"><span>' + App.esc(s ? App.groupName(s.groupId) : '') + '</span><span>التقدم ' + e.progress + '/5</span></div>' +
            '<div class="bar" style="margin-top:8px"><i style="width:' + (e.progress / 5 * 100) + '%"></i></div>' +
            (e.notes ? '<div class="note" style="margin-top:8px">' + App.esc(e.notes) + '</div>' : '') +
            '</div><div class="row-actions">' +
              '<button class="icon-btn" data-edit-s="' + e.id + '" aria-label="تعديل">✎</button>' +
              '<button class="icon-btn danger" data-del-s="' + e.id + '" aria-label="حذف">🗑</button>' +
            '</div></div></div>';
        });
        html += '</div>';
      }
    }

    root.innerHTML = html;

    root.querySelector('#prevM').addEventListener('click', function () { state.month = App.prevMonth(state.month); App.rerender(); });
    root.querySelector('#nextM').addEventListener('click', function () { state.month = App.nextMonth(state.month); App.rerender(); });
    root.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { state.tab = b.getAttribute('data-tab'); App.rerender(); });
    });
    var add = root.querySelector('#addEval');
    if (add) add.addEventListener('click', function () {
      if (state.tab === 'teachers') teacherEvalForm(null);
      else studentEvalForm(null);
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        teacherEvalForm(App.DB().teacherEvals.filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]);
      });
    });
    root.querySelectorAll('[data-edit-s]').forEach(function (b) {
      b.addEventListener('click', function () {
        studentEvalForm(App.DB().studentEvals.filter(function (x) { return x.id === b.getAttribute('data-edit-s'); })[0]);
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح التقييم ده؟', function () {
          var DB2 = App.DB();
          App.purge('teacherEvals', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
    root.querySelectorAll('[data-del-s]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح التقييم ده؟', function () {
          var DB2 = App.DB();
          App.purge('studentEvals', function (x) { return !(x.id !== b.getAttribute('data-del-s')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  /* ---------- تقييم معلمة ---------- */
  function teacherEvalForm(e) {
    var DB = App.DB();
    if (!DB.teachers.length) { App.toast('ضيف معلمات الأول'); return; }
    var isNew = !e;
    e = e || { month: state.month, commitment: 4, teaching: 4, interaction: 4, plan: '' };

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="eTeacher">المعلمة</label><select class="select" id="eTeacher">' +
          DB.teachers.map(function (t) {
            return '<option value="' + t.id + '"' + (e.teacherId === t.id ? ' selected' : '') + '>' + App.esc(t.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="eMonth">الشهر</label>' +
          '<input class="input" id="eMonth" type="month" value="' + App.esc(e.month || state.month) + '"></div>' +
      '</div>' +
      CRITERIA.map(function (c) {
        return '<div class="field"><label>' + c.n + '</label>' +
          '<div class="scale" data-crit="' + c.k + '">' +
          [1, 2, 3, 4, 5].map(function (n) {
            return '<button type="button" data-v="' + n + '" class="' + (Number(e[c.k]) === n ? 'on' : '') + '">' + n + '</button>';
          }).join('') + '</div></div>';
      }).join('') +
      '<div class="field"><label for="eStrengths">نقاط القوة</label>' +
        '<textarea class="textarea" id="eStrengths" placeholder="مثال: شرح واضح، صبر مع الأطفال">' + App.esc(e.strengths || '') + '</textarea></div>' +
      '<div class="field"><label for="eWeaknesses">نقاط الضعف</label>' +
        '<textarea class="textarea" id="eWeaknesses" placeholder="مثال: إدارة وقت الحصة، متابعة الواجبات">' + App.esc(e.weaknesses || '') + '</textarea></div>' +
      '<div class="field"><label for="ePlan">خطة التطوير والتدريب</label>' +
        '<textarea class="textarea" id="ePlan" placeholder="مثال: تدريب على إدارة الوقت + متابعة أسبوعية">' + App.esc(e.plan || '') + '</textarea></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="eBefore">التقييم قبل التطوير</label>' +
          '<select class="select" id="eBefore"><option value="">—</option>' +
          [1,2,3,4,5].map(function (n) { return '<option value="' + n + '"' + (Number(e.beforeScore) === n ? ' selected' : '') + '>' + n + '/5</option>'; }).join('') +
          '</select></div>' +
        '<div class="field"><label for="eAfter">التقييم بعد التطوير</label>' +
          '<select class="select" id="eAfter"><option value="">—</option>' +
          [1,2,3,4,5].map(function (n) { return '<option value="' + n + '"' + (Number(e.afterScore) === n ? ' selected' : '') + '>' + n + '/5</option>'; }).join('') +
          '</select></div>' +
      '</div>';

    var root = App.openModal({
      title: isNew ? 'تقييم معلمة' : 'تعديل التقييم',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveEval">حفظ</button>'
    });

    var picked = { commitment: e.commitment, teaching: e.teaching, interaction: e.interaction };
    root.querySelectorAll('.scale').forEach(function (sc) {
      var k = sc.getAttribute('data-crit');
      sc.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          picked[k] = Number(b.getAttribute('data-v'));
          sc.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        });
      });
    });

    root.querySelector('#saveEval').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('te') }; DB2.teacherEvals.push(rec); }
      else rec = DB2.teacherEvals.filter(function (x) { return x.id === e.id; })[0];
      rec.teacherId = root.querySelector('#eTeacher').value;
      rec.month = root.querySelector('#eMonth').value || state.month;
      rec.commitment = picked.commitment; rec.teaching = picked.teaching; rec.interaction = picked.interaction;
      rec.plan = root.querySelector('#ePlan').value.trim();
      rec.strengths = root.querySelector('#eStrengths').value.trim();
      rec.weaknesses = root.querySelector('#eWeaknesses').value.trim();
      rec.beforeScore = root.querySelector('#eBefore').value;
      rec.afterScore = root.querySelector('#eAfter').value;
      rec.sample = false;
      rec.at = new Date().toISOString();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم حفظ التقييم');
    });
  }

  /* ---------- تقييم طالب ---------- */
  function studentEvalForm(e) {
    var DB = App.DB();
    var students = DB.students.filter(function (s) { return s.status !== 'done'; });
    if (!students.length) { App.toast('ضيف طلاب الأول'); return; }
    var isNew = !e;
    e = e || { month: state.month, progress: 4, notes: '' };

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="sStudent">الطالب</label><select class="select" id="sStudent">' +
          students.map(function (s) {
            return '<option value="' + s.id + '"' + (e.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="sMonth">الشهر</label>' +
          '<input class="input" id="sMonth" type="month" value="' + App.esc(e.month || state.month) + '"></div>' +
      '</div>' +
      '<div class="field"><label>مستوى التقدم</label>' +
        '<div class="scale" id="progressScale">' +
        [1, 2, 3, 4, 5].map(function (n) {
          return '<button type="button" data-v="' + n + '" class="' + (Number(e.progress) === n ? 'on' : '') + '">' + n + '</button>';
        }).join('') + '</div>' +
        '<div class="mini" style="margin-top:6px">1 = ضعيف · 5 = ممتاز</div></div>' +
      '<div class="field"><label for="sNotes">ملاحظات ولي الأمر / خطة الشهر القادم</label>' +
        '<textarea class="textarea" id="sNotes" placeholder="نقاط القوة، اللي محتاج شغل عليه">' + App.esc(e.notes || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'تقييم تقدم طالب' : 'تعديل تقييم الطالب',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveSEval">حفظ</button>'
    });

    var prog = Number(e.progress) || 4;
    root.querySelectorAll('#progressScale button').forEach(function (b) {
      b.addEventListener('click', function () {
        prog = Number(b.getAttribute('data-v'));
        root.querySelectorAll('#progressScale button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });

    root.querySelector('#saveSEval').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('se') }; DB2.studentEvals.push(rec); }
      else rec = DB2.studentEvals.filter(function (x) { return x.id === e.id; })[0];
      rec.studentId = root.querySelector('#sStudent').value;
      rec.month = root.querySelector('#sMonth').value || state.month;
      rec.progress = prog;
      rec.notes = root.querySelector('#sNotes').value.trim();
      rec.sample = false;
      rec.at = new Date().toISOString();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم حفظ التقييم');
    });
  }

  App.evalState = state;
})();

/* ============ المدفوعات والاشتراكات ============ */
(function () {
  'use strict';

  var state = { month: App.thisMonth(), view: 'month' };

  App.ROUTES.payments = function (root) {
    var DB = App.DB();
    var m = state.month;

    var active = DB.students.filter(function (s) { return s.status === 'active'; });
    var paying = active.filter(function (s) { return Number(s.fee) > 0; });
    var monthPays = DB.payments.filter(function (p) { return p.month === m; });
    var collected = monthPays.reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
    var due = paying.reduce(function (a, s) { return a + (Number(s.fee) || 0); }, 0);
    var unpaid = paying.filter(function (s) { return !App.isPaid(s.id, m); });
    var overdueTotal = 0, overdueCount = 0;
    active.forEach(function (s) {
      var od = App.overdueMonths(s);
      if (od.length) { overdueCount++; overdueTotal += od.length * (Number(s.fee) || 0); }
    });

    var html = '<div class="page-head"><div><div class="page-title">المدفوعات</div>' +
      '<div class="page-sub">' + App.monthName(m) + '</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addPay">+ تسجيل دفع</button></div>';

    html += '<div class="card" style="margin-bottom:12px"><div class="month-pick" style="margin-bottom:0">' +
      '<button class="btn btn-sm" id="prevM">‹ الشهر السابق</button>' +
      '<strong>' + App.monthName(m) + '</strong>' +
      '<button class="btn btn-sm" id="nextM">الشهر التالي ›</button></div></div>';

    html += '<div class="stats" style="margin-bottom:14px">' +
      '<div class="stat ok"><div class="stat-num" style="font-size:20px">' + App.money(collected) + '</div><div class="stat-lbl">محصّل هذا الشهر</div></div>' +
      '<div class="stat"><div class="stat-num" style="font-size:20px">' + App.money(due) + '</div><div class="stat-lbl">المستحق على الطلاب</div></div>' +
      '<div class="stat ' + (unpaid.length ? 'gold' : 'ok') + '"><div class="stat-num" style="font-size:20px">' + unpaid.length + '</div><div class="stat-lbl">لسه ما دفعوش الشهر ده</div></div>' +
      '<div class="stat ' + (overdueCount ? 'bad' : 'ok') + '"><div class="stat-num" style="font-size:20px">' + App.money(overdueTotal) + '</div><div class="stat-lbl">إجمالي المتأخرات (' + overdueCount + ' طالب)</div></div>' +
      '</div>';

    html += '<div class="seg"><button data-view="month" class="' + (state.view === 'month' ? 'on' : '') + '">اشتراك الشهر</button>' +
      '<button data-view="overdue" class="' + (state.view === 'overdue' ? 'on' : '') + '">المتأخرات</button>' +
      '<button data-view="all" class="' + (state.view === 'all' ? 'on' : '') + '">كل الدفعات</button></div>';

    if (state.view === 'all') {
      var all = DB.payments.slice().sort(function (a, b) { return String(b.paidAt || b.month).localeCompare(String(a.paidAt || a.month)); });
      if (!all.length) {
        html += '<div class="empty"><strong>مفيش دفعات مسجلة</strong>سجّلي أول دفعة واربطيها بشهر.</div>';
      } else {
        html += '<div class="list">';
        all.forEach(function (p) {
          var s = App.studentById(p.studentId);
          html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
            '<div class="row-meta"><span>' + App.monthName(p.month) + '</span><span>' + App.money(p.amount) + '</span>' +
            (p.method ? '<span>' + App.esc(p.method) + '</span>' : '') +
            (p.paidAt ? '<span>' + App.prettyDate(p.paidAt) + '</span>' : '') + '</div></div>' +
            '<div class="row-actions"><button class="icon-btn danger" data-delp="' + p.id + '" aria-label="حذف">🗑</button></div></div></div>';
        });
        html += '</div>';
      }
    } else if (state.view === 'overdue') {
      var ods = active.filter(function (s) { return App.overdueMonths(s).length; });
      if (!ods.length) {
        html += '<div class="okbox">مفيش متأخرات 👌 كل الاشتراكات مسددة.</div>';
      } else {
        html += '<div class="list">';
        ods.forEach(function (s) {
          var od = App.overdueMonths(s);
          html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(s.name) + '</div>' +
            '<div class="row-meta"><span>' + App.esc(App.groupName(s.groupId)) + '</span><span>الاشتراك ' + App.money(s.fee) + '</span></div>' +
            '<div style="margin-top:6px"><span class="chip bad">متأخر ' + od.length + ' شهر · ' + App.money(od.length * Number(s.fee)) + '</span></div>' +
            '<div class="mini" style="margin-top:4px">' + od.map(function (x) { return App.monthName(x); }).join(' · ') + '</div>' +
            '</div><div class="row-actions"><button class="btn btn-sm" data-pay="' + s.id + '">تسجيل دفع</button></div></div></div>';
        });
        html += '</div>';
      }
    } else {
      if (!paying.length) {
        html += '<div class="empty"><strong>مفيش اشتراكات محددة</strong>افتحي بيانات الطالب وحطي «الاشتراك الشهري».</div>';
      } else {
        html += '<div class="list">';
        paying.slice().sort(function (a, b) {
          return (App.isPaid(a.id, m) ? 1 : 0) - (App.isPaid(b.id, m) ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'ar');
        }).forEach(function (s) {
          var paid = App.isPaid(s.id, m);
          html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(s.name) + '</div>' +
            '<div class="row-meta"><span>' + App.esc(App.groupName(s.groupId)) + '</span><span>' + App.money(s.fee) + '</span></div>' +
            '<div style="margin-top:6px">' + (paid ? '<span class="chip ok">مدفوع</span>' : '<span class="chip warn">لم يُدفع</span>') + '</div></div>' +
            '<div class="row-actions">' + (paid ? '' : '<button class="btn btn-sm" data-pay="' + s.id + '">تسجيل دفع</button>') + '</div></div></div>';
        });
        html += '</div>';
      }
    }

    root.innerHTML = html;

    root.querySelector('#prevM').addEventListener('click', function () { state.month = App.prevMonth(state.month); App.rerender(); });
    root.querySelector('#nextM').addEventListener('click', function () { state.month = App.nextMonth(state.month); App.rerender(); });
    root.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { state.view = b.getAttribute('data-view'); App.rerender(); });
    });
    root.querySelector('#addPay').addEventListener('click', function () { payForm(null, null); });
    root.querySelectorAll('[data-pay]').forEach(function (b) {
      b.addEventListener('click', function () { payForm(b.getAttribute('data-pay'), m); });
    });
    root.querySelectorAll('[data-delp]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح الدفعة دي؟', function () {
          var DB2 = App.DB();
          App.purge('payments', function (x) { return !(x.id !== b.getAttribute('data-delp')); });
          App.save(); App.rerender(); App.toast('تم حذف الدفعة');
        }, 'احذف');
      });
    });
  };

  function payForm(studentId, month) {
    var DB = App.DB();
    var students = DB.students.filter(function (s) { return s.status !== 'done'; });
    if (!students.length) { App.toast('ضيف طلاب الأول'); return; }
    var s0 = App.studentById(studentId) || students[0];

    var body =
      '<div class="field"><label for="pStudent">الطالب</label><select class="select" id="pStudent">' +
        students.map(function (s) {
          return '<option value="' + s.id + '"' + (s0.id === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="pMonth">شهر الاشتراك</label>' +
          '<input class="input" id="pMonth" type="month" value="' + App.esc(month || state.month) + '"></div>' +
        '<div class="field"><label for="pAmount">المبلغ (ج.م)</label>' +
          '<input class="input" id="pAmount" type="number" inputmode="numeric" min="0" step="10" value="' + App.esc(s0.fee || '') + '"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="pDate">تاريخ الدفع</label>' +
          '<input class="input" id="pDate" type="date" value="' + App.todayISO() + '"></div>' +
        '<div class="field"><label for="pMethod">طريقة الدفع</label>' +
          '<select class="select" id="pMethod"><option>فودافون كاش</option><option>كاش</option><option>تحويل بنكي</option><option>إنستاباي</option><option>أخرى</option></select></div>' +
      '</div>' +
      '<div class="field"><label for="pNote">ملاحظات</label>' +
        '<input class="input" id="pNote" placeholder="اختياري"></div>';

    var root = App.openModal({
      title: 'تسجيل دفع',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="savePay">حفظ الدفع</button>'
    });

    root.querySelector('#pStudent').addEventListener('change', function (e) {
      var s = App.studentById(e.target.value);
      if (s && s.fee) root.querySelector('#pAmount').value = s.fee;
    });

    root.querySelector('#savePay').addEventListener('click', function () {
      var DB2 = App.DB();
      var sid = root.querySelector('#pStudent').value;
      var mo = root.querySelector('#pMonth').value || state.month;
      var amount = root.querySelector('#pAmount').value;
      if (!amount) { App.toast('اكتب المبلغ'); return; }
      if (DB2.payments.some(function (p) { return p.studentId === sid && p.month === mo; })) {
        App.toast('الشهر ده متسجل مدفوع بالفعل');
        return;
      }
      DB2.payments.push({
        id: App.uid('pm'), studentId: sid, month: mo,
        amount: Number(amount) || 0,
        paidAt: root.querySelector('#pDate').value || App.todayISO(),
        method: root.querySelector('#pMethod').value,
        note: root.querySelector('#pNote').value.trim(),
        sample: false
      });
      App.save(); App.closeModal(); App.rerender(); App.toast('تم تسجيل الدفع');
    });
  }

  App.paymentState = state;
})();

/* ============ متابعة حفظ القرآن ============ */
(function () {
  'use strict';

  var state = { type: 'all', student: 'all', q: '' };
  var TYPES = [
    { k: 'new', n: 'حفظ جديد' },
    { k: 'near', n: 'مراجعة قريبة' },
    { k: 'far', n: 'مراجعة بعيدة' }
  ];
  function typeName(k) {
    var t = TYPES.filter(function (x) { return x.k === k; })[0];
    return t ? t.n : '—';
  }
  function typeChip(k) {
    if (k === 'new') return '<span class="chip ok">حفظ جديد</span>';
    if (k === 'near') return '<span class="chip gold">مراجعة قريبة</span>';
    if (k === 'far') return '<span class="chip">مراجعة بعيدة</span>';
    return '<span class="chip">—</span>';
  }
  function stars(n) {
    n = Number(n) || 0;
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= n ? '★' : '☆');
    return '<span style="color:#b8912f;letter-spacing:1px">' + s + '</span>';
  }

  App.ROUTES.hifz = function (root) {
    var DB = App.DB();
    var rows = (DB.hifz || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (state.type !== 'all') rows = rows.filter(function (r) { return r.type === state.type; });
    if (state.student !== 'all') rows = rows.filter(function (r) { return r.studentId === state.student; });
    if (state.q) {
      var q = state.q;
      rows = rows.filter(function (r) {
        var s = App.studentById(r.studentId);
        return App.matches(r, ['surah', 'note', 'tilawaErrors', 'tajweedErrors'], q) ||
          (s && s.name.toLowerCase().indexOf(q.trim().toLowerCase()) > -1);
      });
    }

    var last7 = (DB.hifz || []).filter(function (r) { return r.date >= App.addDays(App.todayISO(), -7); });
    var avg = last7.length ? last7.reduce(function (a, r) { return a + (Number(r.mastery) || 0); }, 0) / last7.length : null;

    var html = '<div class="page-head"><div><div class="page-title">متابعة حفظ القرآن</div>' +
      '<div class="page-sub">' + (DB.hifz || []).length + ' تسجيل · ' + last7.length + ' في آخر ٧ أيام' +
      (avg != null ? ' · متوسط الإتقان ' + avg.toFixed(1) + '/5' : '') + '</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addHifz">+ تسجيل جديد</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="hq" type="search" placeholder="ابحث باسم الطالب أو السورة أو الملاحظات" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="filters" id="hTypes">' +
      '<button class="fchip' + (state.type === 'all' ? ' active' : '') + '" data-t="all">الكل</button>' +
      TYPES.map(function (t) {
        return '<button class="fchip' + (state.type === t.k ? ' active' : '') + '" data-t="' + t.k + '">' + t.n + '</button>';
      }).join('') + '</div>';

    if (DB.students.length) {
      html += '<div class="field" style="margin-bottom:12px"><select class="select" id="hStudent">' +
        '<option value="all">كل الطلاب</option>' +
        App.studentOptions(true).map(function (s) {
          return '<option value="' + s.id + '"' + (state.student === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>';
    }

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expHifz">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printHifz">طباعة</button></div>';

    if (!rows.length) {
      html += '<div class="empty"><strong>مفيش تسجيلات</strong>' +
        ((DB.hifz || []).length ? 'جرّبي تغيير الفلتر أو البحث.' : 'سجّلي أول حفظ جديد أو مراجعة لطالب.') + '</div>';
    } else {
      html += '<div class="list">';
      rows.slice(0, 200).forEach(function (r) {
        var s = App.studentById(r.studentId);
        var range = App.esc(r.surah || '—') +
          ((r.fromAyah || r.toAyah) ? ' · آية ' + App.esc(r.fromAyah || '؟') + (r.toAyah ? '–' + App.esc(r.toAyah) : '') : '');
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
          '<div class="row-meta"><span>' + App.prettyDate(r.date) + '</span><span>' + range + '</span></div>' +
          '<div style="margin-top:6px">' + typeChip(r.type) + ' ' + stars(r.mastery) + '</div>' +
          ((r.tilawaErrors || r.tajweedErrors) ?
            '<div class="mini" style="margin-top:4px">' +
            (r.tilawaErrors ? 'أخطاء تلاوة: ' + App.esc(r.tilawaErrors) + ' ' : '') +
            (r.tajweedErrors ? '· تجويد: ' + App.esc(r.tajweedErrors) : '') + '</div>' : '') +
          (r.note ? '<div class="note" style="margin-top:6px">' + App.esc(r.note) + '</div>' : '') +
          '</div><div class="row-actions">' +
            '<button class="icon-btn" data-edit="' + r.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + r.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
      if (rows.length > 200) html += '<p class="mini" style="text-align:center;margin-top:10px">بيظهر آخر ٢٠٠ تسجيل — استخدمي البحث للوصول لغيرهم.</p>';
    }

    root.innerHTML = html;

    root.querySelector('#addHifz').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#hq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value;
      var pos = qEl.selectionStart;
      App.rerender();
      var nq = document.querySelector('#hq');
      if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-t]').forEach(function (b) {
      b.addEventListener('click', function () { state.type = b.getAttribute('data-t'); App.rerender(); });
    });
    var sel = root.querySelector('#hStudent');
    if (sel) sel.addEventListener('change', function () { state.student = sel.value; App.rerender(); });
    root.querySelector('#printHifz').addEventListener('click', function () { window.print(); });
    root.querySelector('#expHifz').addEventListener('click', function () {
      App.exportRows('hifz', ['التاريخ', 'الطالب', 'النوع', 'السورة', 'من آية', 'إلى آية', 'الإتقان', 'أخطاء التلاوة', 'أخطاء التجويد', 'ملاحظات المعلمة'],
        rows.map(function (r) {
          var s = App.studentById(r.studentId);
          return [r.date, s ? s.name : '', typeName(r.type), r.surah || '', r.fromAyah || '', r.toAyah || '',
            r.mastery || '', r.tilawaErrors || '', r.tajweedErrors || '', r.note || ''];
        }));
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        form((App.DB().hifz || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]);
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح التسجيل ده؟', function () {
          var DB2 = App.DB();
          App.purge('hifz', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function form(r) {
    var DB = App.DB();
    var students = App.studentOptions(true);
    if (!students.length) { App.toast('ضيفي طلاب الأول'); return; }
    var isNew = !r;
    r = r || { date: App.todayISO(), type: 'new', mastery: 4 };

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="hfStudent">الطالب</label><select class="select" id="hfStudent">' +
          students.map(function (s) {
            return '<option value="' + s.id + '"' + (r.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="hfDate">التاريخ</label>' +
          '<input class="input" id="hfDate" type="date" value="' + App.esc(r.date || App.todayISO()) + '"></div>' +
      '</div>' +
      '<div class="field"><label>نوع التسجيل</label><div class="seg" id="hfType">' +
        TYPES.map(function (t) {
          return '<button type="button" data-v="' + t.k + '" class="' + ((r.type || 'new') === t.k ? 'on' : '') + '">' + t.n + '</button>';
        }).join('') + '</div></div>' +
      '<div class="field"><label for="hfSurah">السورة</label><select class="select" id="hfSurah">' +
        '<option value="">اختر السورة</option>' +
        (window.SURAHS || []).map(function (s) {
          return '<option value="' + App.esc(s) + '"' + (r.surah === s ? ' selected' : '') + '>' + App.esc(s) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="hfFrom">من آية</label>' +
          '<input class="input" id="hfFrom" type="number" inputmode="numeric" min="1" value="' + App.esc(r.fromAyah || '') + '"></div>' +
        '<div class="field"><label for="hfTo">إلى آية</label>' +
          '<input class="input" id="hfTo" type="number" inputmode="numeric" min="1" value="' + App.esc(r.toAyah || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>مستوى الإتقان</label><div class="scale" id="hfMastery">' +
        [1, 2, 3, 4, 5].map(function (n) {
          return '<button type="button" data-v="' + n + '" class="' + (Number(r.mastery) === n ? 'on' : '') + '">' + n + '</button>';
        }).join('') + '</div></div>' +
      '<div class="field"><label for="hfTilawa">أخطاء التلاوة</label>' +
        '<input class="input" id="hfTilawa" value="' + App.esc(r.tilawaErrors || '') + '" placeholder="مثال: مد، تشكيل، حروف"></div>' +
      '<div class="field"><label for="hfTajweed">أخطاء التجويد</label>' +
        '<input class="input" id="hfTajweed" value="' + App.esc(r.tajweedErrors || '') + '" placeholder="مثال: غنة، إخفاء، قلقلة"></div>' +
      '<div class="field"><label for="hfNote">ملاحظات المعلمة</label>' +
        '<textarea class="textarea" id="hfNote" placeholder="توجيه للطالب للجلسة القادمة">' + App.esc(r.note || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'تسجيل حفظ / مراجعة' : 'تعديل التسجيل',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveHifz">حفظ</button>'
    });

    var type = r.type || 'new', mastery = Number(r.mastery) || 4;
    root.querySelectorAll('#hfType button').forEach(function (b) {
      b.addEventListener('click', function () {
        type = b.getAttribute('data-v');
        root.querySelectorAll('#hfType button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    root.querySelectorAll('#hfMastery button').forEach(function (b) {
      b.addEventListener('click', function () {
        mastery = Number(b.getAttribute('data-v'));
        root.querySelectorAll('#hfMastery button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });

    root.querySelector('#saveHifz').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('hf') }; DB2.hifz.push(rec); }
      else rec = DB2.hifz.filter(function (x) { return x.id === r.id; })[0];
      rec.studentId = root.querySelector('#hfStudent').value;
      rec.date = root.querySelector('#hfDate').value || App.todayISO();
      rec.type = type;
      rec.surah = root.querySelector('#hfSurah').value;
      rec.fromAyah = root.querySelector('#hfFrom').value.trim();
      rec.toAyah = root.querySelector('#hfTo').value.trim();
      rec.mastery = mastery;
      rec.tilawaErrors = root.querySelector('#hfTilawa').value.trim();
      rec.tajweedErrors = root.querySelector('#hfTajweed').value.trim();
      rec.note = root.querySelector('#hfNote').value.trim();
      rec.at = new Date().toISOString();
      App.save(); App.closeModal(); App.rerender(); App.toast(isNew ? 'تم تسجيل الحفظ' : 'تم حفظ التعديلات');
    });
  }

  App.hifzForm = form;
})();

/* ============ الخطط التعليمية الفردية ============ */
(function () {
  'use strict';

  var state = { status: 'all', q: '' };
  var STATUS = { active: 'سارية', done: 'منتهية', paused: 'متوقفة' };

  function statusChip(st) {
    if (st === 'done') return '<span class="chip ok">منتهية</span>';
    if (st === 'paused') return '<span class="chip warn">متوقفة</span>';
    return '<span class="chip gold">سارية</span>';
  }
  function lastReview(p) {
    var rv = (p.reviews || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    return rv[0] || null;
  }

  App.ROUTES.plans = function (root) {
    var DB = App.DB();
    var rows = (DB.plans || []).slice();
    if (state.status !== 'all') rows = rows.filter(function (p) { return (p.status || 'active') === state.status; });
    if (state.q) {
      rows = rows.filter(function (p) {
        var s = App.studentById(p.studentId);
        return App.matches(p, ['goal', 'steps', 'level'], state.q) ||
          (s && s.name.toLowerCase().indexOf(state.q.trim().toLowerCase()) > -1);
      });
    }
    rows.sort(function (a, b) {
      var sa = (a.status || 'active') === 'active' ? 0 : 1, sb = (b.status || 'active') === 'active' ? 0 : 1;
      return sa - sb || String(b.startDate || '').localeCompare(String(a.startDate || ''));
    });

    var html = '<div class="page-head"><div><div class="page-title">الخطط التعليمية الفردية</div>' +
      '<div class="page-sub">' + (DB.plans || []).length + ' خطة · ' +
      (DB.plans || []).filter(function (p) { return (p.status || 'active') === 'active'; }).length + ' سارية</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addPlan">+ خطة جديدة</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="pq" type="search" placeholder="ابحث باسم الطالب أو الهدف" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="filters" id="pStatus">' +
      '<button class="fchip' + (state.status === 'all' ? ' active' : '') + '" data-s="all">الكل</button>' +
      Object.keys(STATUS).map(function (k) {
        return '<button class="fchip' + (state.status === k ? ' active' : '') + '" data-s="' + k + '">' + STATUS[k] + '</button>';
      }).join('') + '</div>';

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expPlans">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printPlans">طباعة</button></div>';

    if (!rows.length) {
      html += '<div class="empty"><strong>مفيش خطط</strong>اعملي خطة لكل طالب: هدف واضح، خطوات، ومتابعة شهرية.</div>';
    } else {
      html += '<div class="list">';
      rows.forEach(function (p) {
        var s = App.studentById(p.studentId);
        var lr = lastReview(p);
        var prog = lr ? Number(lr.progress) || 0 : 0;
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
          '<div class="row-meta"><span>' + App.esc(p.goal || 'بدون هدف') + '</span>' +
          ((p.startDate || p.endDate) ? '<span>' + App.esc(p.startDate || '') + ' ← ' + App.esc(p.endDate || '') + '</span>' : '') + '</div>' +
          '<div style="margin-top:6px">' + statusChip(p.status) +
            ' <span class="tag">' + (p.reviews || []).length + ' مراجعة</span></div>' +
          '<div class="bar" style="margin-top:8px"><i style="width:' + (prog / 5 * 100) + '%"></i></div>' +
          '<div class="mini" style="margin-top:4px">آخر تقدم: ' + (lr ? prog + '/5 · ' + App.prettyDate(lr.date) : 'لسه مفيش مراجعة') + '</div>' +
          (lr && lr.note ? '<div class="note" style="margin-top:6px">' + App.esc(lr.note) + '</div>' : '') +
          '</div><div class="row-actions">' +
            '<button class="icon-btn" data-rev="' + p.id + '" aria-label="إضافة مراجعة" title="إضافة مراجعة">＋</button>' +
            '<button class="icon-btn" data-edit="' + p.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + p.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;

    root.querySelector('#addPlan').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#pq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value; var pos = qEl.selectionStart; App.rerender();
      var nq = document.querySelector('#pq'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-s]').forEach(function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-s'); App.rerender(); });
    });
    root.querySelector('#printPlans').addEventListener('click', function () { window.print(); });
    root.querySelector('#expPlans').addEventListener('click', function () {
      App.exportRows('plans', ['الطالب', 'الهدف', 'المستوى', 'من', 'إلى', 'الحالة', 'عدد المراجعات', 'آخر تقدم', 'آخر ملاحظة'],
        rows.map(function (p) {
          var s = App.studentById(p.studentId), lr = lastReview(p);
          return [s ? s.name : '', p.goal || '', p.level || '', p.startDate || '', p.endDate || '',
            STATUS[p.status || 'active'], (p.reviews || []).length, lr ? lr.progress : '', lr ? lr.note || '' : ''];
        }));
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        form((App.DB().plans || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]);
      });
    });
    root.querySelectorAll('[data-rev]').forEach(function (b) {
      b.addEventListener('click', function () {
        review((App.DB().plans || []).filter(function (x) { return x.id === b.getAttribute('data-rev'); })[0]);
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح الخطة وكل مراجعاتها؟', function () {
          var DB2 = App.DB();
          App.purge('plans', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function form(p) {
    var students = App.studentOptions(true);
    if (!students.length) { App.toast('ضيفي طلاب الأول'); return; }
    var isNew = !p;
    p = p || { status: 'active', startDate: App.todayISO(), reviews: [] };

    var body =
      '<div class="field"><label for="plStudent">الطالب</label><select class="select" id="plStudent">' +
        students.map(function (s) {
          return '<option value="' + s.id + '"' + (p.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="plGoal">الهدف التعليمي</label>' +
        '<input class="input" id="plGoal" value="' + App.esc(p.goal || '') + '" placeholder="مثال: إتمام حفظ جزء عم مع إتقان التجويد"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="plLevel">المستوى الحالي</label>' +
          '<input class="input" id="plLevel" value="' + App.esc(p.level || '') + '" placeholder="مثال: المستوى الثاني"></div>' +
        '<div class="field"><label for="plStatus">حالة الخطة</label>' +
          '<select class="select" id="plStatus">' +
            Object.keys(STATUS).map(function (k) {
              return '<option value="' + k + '"' + ((p.status || 'active') === k ? ' selected' : '') + '>' + STATUS[k] + '</option>';
            }).join('') + '</select></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="plStart">من تاريخ</label>' +
          '<input class="input" id="plStart" type="date" value="' + App.esc(p.startDate || '') + '"></div>' +
        '<div class="field"><label for="plEnd">إلى تاريخ</label>' +
          '<input class="input" id="plEnd" type="date" value="' + App.esc(p.endDate || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label for="plSteps">خطة السير والخطوات</label>' +
        '<textarea class="textarea" id="plSteps" placeholder="مثال: ٥ آيات جديدة يوميًا + مراجعة ١٠ آيات + تدريب تجويد أسبوعي">' + App.esc(p.steps || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'خطة تعليمية جديدة' : 'تعديل الخطة',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="savePlan">حفظ</button>'
    });

    root.querySelector('#savePlan').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('pl'), reviews: [], createdAt: App.todayISO() }; DB2.plans.push(rec); }
      else rec = DB2.plans.filter(function (x) { return x.id === p.id; })[0];
      rec.studentId = root.querySelector('#plStudent').value;
      rec.goal = root.querySelector('#plGoal').value.trim();
      rec.level = root.querySelector('#plLevel').value.trim();
      rec.status = root.querySelector('#plStatus').value;
      rec.startDate = root.querySelector('#plStart').value;
      rec.endDate = root.querySelector('#plEnd').value;
      rec.steps = root.querySelector('#plSteps').value.trim();
      App.save(); App.closeModal(); App.rerender(); App.toast(isNew ? 'تمت إضافة الخطة' : 'تم حفظ التعديلات');
    });
  }

  function review(p) {
    if (!p) return;
    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="rvDate">تاريخ المراجعة</label>' +
          '<input class="input" id="rvDate" type="date" value="' + App.todayISO() + '"></div>' +
        '<div class="field"><label for="rvProgress">التقدم</label>' +
          '<select class="select" id="rvProgress">' +
          [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '">' + n + '/5</option>'; }).join('') +
          '</select></div>' +
      '</div>' +
      '<div class="field"><label for="rvNote">ملاحظات المراجعة</label>' +
        '<textarea class="textarea" id="rvNote" placeholder="إيه اللي اتحقق؟ وإيه الخطوة الجاية؟"></textarea></div>' +
      ((p.reviews || []).length ? '<div class="note">مراجعات سابقة: ' + (p.reviews || []).length + '</div>' : '');

    var root = App.openModal({
      title: 'إضافة مراجعة للخطة',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveRev">حفظ المراجعة</button>'
    });
    root.querySelector('#saveRev').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec = DB2.plans.filter(function (x) { return x.id === p.id; })[0];
      if (!rec.reviews) rec.reviews = [];
      rec.reviews.push({
        date: root.querySelector('#rvDate').value || App.todayISO(),
        progress: Number(root.querySelector('#rvProgress').value) || 3,
        note: root.querySelector('#rvNote').value.trim()
      });
      App.save(); App.closeModal(); App.rerender(); App.toast('تمت إضافة المراجعة');
    });
  }

  App.planForm = form;
})();

/* ============ الشكاوى والملاحظات ============ */
(function () {
  'use strict';

  var state = { status: 'all', q: '' };
  var SRC = { student: 'طالب', parent: 'ولي أمر', teacher: 'معلمة', other: 'أخرى' };
  var ST = { open: 'مفتوحة', progress: 'قيد المعالجة', closed: 'تم الحل' };

  function stChip(k) {
    if (k === 'closed') return '<span class="chip ok">تم الحل</span>';
    if (k === 'progress') return '<span class="chip warn">قيد المعالجة</span>';
    return '<span class="chip bad">مفتوحة</span>';
  }
  function personName(c) {
    if (c.source === 'teacher') return App.teacherName(c.personId);
    var s = App.studentById(c.personId);
    return s ? s.name : '—';
  }

  App.ROUTES.complaints = function (root) {
    var DB = App.DB();
    var rows = (DB.complaints || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (state.status !== 'all') rows = rows.filter(function (c) { return (c.status || 'open') === state.status; });
    if (state.q) {
      rows = rows.filter(function (c) {
        return App.matches(c, ['subject', 'description', 'action'], state.q) ||
          personName(c).toLowerCase().indexOf(state.q.trim().toLowerCase()) > -1;
      });
    }
    var open = (DB.complaints || []).filter(function (c) { return (c.status || 'open') !== 'closed'; }).length;

    var html = '<div class="page-head"><div><div class="page-title">الشكاوى والملاحظات</div>' +
      '<div class="page-sub">' + (DB.complaints || []).length + ' سجل · ' + open + ' لسه مفتوح</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addComplaint">+ تسجيل شكوى</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="cq" type="search" placeholder="ابحث بالموضوع أو الاسم أو الإجراء" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="filters" id="cStatus">' +
      '<button class="fchip' + (state.status === 'all' ? ' active' : '') + '" data-s="all">الكل</button>' +
      Object.keys(ST).map(function (k) {
        return '<button class="fchip' + (state.status === k ? ' active' : '') + '" data-s="' + k + '">' + ST[k] + '</button>';
      }).join('') + '</div>';

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expC">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printC">طباعة</button></div>';

    if (!rows.length) {
      html += '<div class="empty"><strong>مفيش شكاوى مسجلة</strong>أي شكوى أو ملاحظة تتسجل هنا بمشكلتها والإجراء اللي اتاخد.</div>';
    } else {
      html += '<div class="list">';
      rows.forEach(function (c) {
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(c.subject || 'بدون موضوع') + '</div>' +
          '<div class="row-meta"><span>' + App.prettyDate(c.date) + '</span><span>' +
            App.esc(SRC[c.source] || 'أخرى') + ': ' + App.esc(personName(c)) + '</span></div>' +
          '<div style="margin-top:6px">' + stChip(c.status) + '</div>' +
          (c.description ? '<div class="note" style="margin-top:6px">' + App.esc(c.description) + '</div>' : '') +
          (c.action ? '<div class="note" style="margin-top:6px"><strong>الإجراء:</strong> ' + App.esc(c.action) + '</div>' : '') +
          '</div><div class="row-actions">' +
            ((c.status || 'open') !== 'closed' ? '<button class="icon-btn" data-close="' + c.id + '" title="تم الحل" aria-label="تم الحل">✓</button>' : '') +
            '<button class="icon-btn" data-edit="' + c.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + c.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;
    root.querySelector('#addComplaint').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#cq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value; var pos = qEl.selectionStart; App.rerender();
      var nq = document.querySelector('#cq'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-s]').forEach(function (b) {
      b.addEventListener('click', function () { state.status = b.getAttribute('data-s'); App.rerender(); });
    });
    root.querySelector('#printC').addEventListener('click', function () { window.print(); });
    root.querySelector('#expC').addEventListener('click', function () {
      App.exportRows('complaints', ['التاريخ', 'من', 'الاسم', 'الموضوع', 'المشكلة', 'الإجراء', 'الحالة'],
        rows.map(function (c) { return [c.date, SRC[c.source] || '', personName(c), c.subject || '', c.description || '', c.action || '', ST[c.status || 'open']]; }));
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { form((App.DB().complaints || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]); });
    });
    root.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        var DB2 = App.DB();
        var c = DB2.complaints.filter(function (x) { return x.id === b.getAttribute('data-close'); })[0];
        if (!c) return;
        c.status = 'closed';
        c.closedAt = App.todayISO();
        App.save(); App.rerender(); App.toast('اتقفلت كـ«تم الحل»');
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح السجل ده؟', function () {
          var DB2 = App.DB();
          App.purge('complaints', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function form(c) {
    var DB = App.DB();
    var isNew = !c;
    c = c || { date: App.todayISO(), source: 'parent', status: 'open' };
    var students = App.studentOptions(true);
    var teachers = DB.teachers.slice();

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="cDate">التاريخ</label>' +
          '<input class="input" id="cDate" type="date" value="' + App.esc(c.date || App.todayISO()) + '"></div>' +
        '<div class="field"><label for="cSource">مقدّم الشكوى</label>' +
          '<select class="select" id="cSource">' +
            Object.keys(SRC).map(function (k) {
              return '<option value="' + k + '"' + ((c.source || 'parent') === k ? ' selected' : '') + '>' + SRC[k] + '</option>';
            }).join('') + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="cPerson">الاسم</label><select class="select" id="cPerson">' +
        students.map(function (s) { return '<option value="' + s.id + '" data-k="student">' + App.esc(s.name) + '</option>'; }).join('') +
        teachers.map(function (t) { return '<option value="' + t.id + '" data-k="teacher">' + App.esc(t.name) + ' (معلمة)</option>'; }).join('') +
        '</select></div>' +
      '<div class="field"><label for="cSubject">الموضوع</label>' +
        '<input class="input" id="cSubject" value="' + App.esc(c.subject || '') + '" placeholder="مثال: تأخر المعلمة أو شكوى ولي أمر"></div>' +
      '<div class="field"><label for="cDesc">المشكلة / الملاحظة</label>' +
        '<textarea class="textarea" id="cDesc" placeholder="تفاصيل المشكلة">' + App.esc(c.description || '') + '</textarea></div>' +
      '<div class="field"><label for="cAction">الإجراء المتخذ</label>' +
        '<textarea class="textarea" id="cAction" placeholder="مثال: كلمت المعلمة، واتفقت على تعويض الحصة">' + App.esc(c.action || '') + '</textarea></div>' +
      '<div class="field"><label for="cStatus">الحالة</label>' +
        '<select class="select" id="cStatus">' +
          Object.keys(ST).map(function (k) {
            return '<option value="' + k + '"' + ((c.status || 'open') === k ? ' selected' : '') + '>' + ST[k] + '</option>';
          }).join('') + '</select></div>';

    var root = App.openModal({
      title: isNew ? 'تسجيل شكوى / ملاحظة' : 'تعديل السجل',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveC">حفظ</button>'
    });

    if (!isNew && c.personId) {
      var opt = root.querySelector('#cPerson option[value="' + c.personId + '"]');
      if (opt) opt.selected = true;
    }

    root.querySelector('#saveC').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('cp') }; DB2.complaints.push(rec); }
      else rec = DB2.complaints.filter(function (x) { return x.id === c.id; })[0];
      rec.date = root.querySelector('#cDate').value || App.todayISO();
      rec.source = root.querySelector('#cSource').value;
      var sel = root.querySelector('#cPerson');
      rec.personId = sel.value;
      rec.subject = root.querySelector('#cSubject').value.trim();
      rec.description = root.querySelector('#cDesc').value.trim();
      rec.action = root.querySelector('#cAction').value.trim();
      var prevStatus = rec.status;
      rec.status = root.querySelector('#cStatus').value;
      if (rec.status === 'closed' && prevStatus !== 'closed') rec.closedAt = App.todayISO();
      App.save(); App.closeModal(); App.rerender(); App.toast(isNew ? 'تم تسجيل الشكوى' : 'تم حفظ التعديلات');
    });
  }

  App.complaintForm = form;
})();

/* ============ الحصص التعويضية والتأجيلات وتوثيق الدروس ============ */
(function () {
  'use strict';

  var state = { type: 'all', q: '' };
  var TYPES = { makeup: 'حصة تعويضية', postpone: 'تأجيل', log: 'توثيق درس' };

  function typeChip(k) {
    if (k === 'makeup') return '<span class="chip ok">حصة تعويضية</span>';
    if (k === 'postpone') return '<span class="chip warn">تأجيل</span>';
    return '<span class="chip gold">توثيق درس</span>';
  }

  App.ROUTES.makeup = function (root) {
    var DB = App.DB();
    var rows = (DB.makeup || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (state.type !== 'all') rows = rows.filter(function (r) { return r.type === state.type; });
    if (state.q) {
      rows = rows.filter(function (r) {
        var s = App.studentById(r.studentId);
        return App.matches(r, ['covered', 'note'], state.q) ||
          (s && s.name.toLowerCase().indexOf(state.q.trim().toLowerCase()) > -1);
      });
    }
    var counts = { makeup: 0, postpone: 0, log: 0 };
    (DB.makeup || []).forEach(function (r) { counts[r.type] = (counts[r.type] || 0) + 1; });

    var html = '<div class="page-head"><div><div class="page-title">التعويض والتوثيق</div>' +
      '<div class="page-sub">' + counts.makeup + ' تعويض · ' + counts.postpone + ' تأجيل · ' + counts.log + ' توثيق درس</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addMk">+ تسجيل جديد</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="mq" type="search" placeholder="ابحث باسم الطالب أو الدرس" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="filters" id="mTypes">' +
      '<button class="fchip' + (state.type === 'all' ? ' active' : '') + '" data-t="all">الكل</button>' +
      Object.keys(TYPES).map(function (k) {
        return '<button class="fchip' + (state.type === k ? ' active' : '') + '" data-t="' + k + '">' + TYPES[k] + '</button>';
      }).join('') + '</div>';

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expM">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printM">طباعة</button></div>';

    if (!rows.length) {
      html += '<div class="empty"><strong>مفيش سجلات</strong>سجّلي الحصص التعويضية والتأجيلات، ووثّقي اللي اتدريس في كل حصة.</div>';
    } else {
      html += '<div class="list">';
      rows.forEach(function (r) {
        var s = App.studentById(r.studentId);
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(s ? s.name : (r.groupId ? App.groupName(r.groupId) : '—')) + '</div>' +
          '<div class="row-meta"><span>' + App.prettyDate(r.date) + '</span>' +
            (r.type === 'postpone' && r.originalDate ? '<span>الأصل: ' + App.prettyDate(r.originalDate) + '</span>' : '') +
            '<span>' + App.esc(App.teacherName(r.teacherId)) + '</span></div>' +
          '<div style="margin-top:6px">' + typeChip(r.type) + '</div>' +
          (r.covered ? '<div class="note" style="margin-top:6px"><strong>اللي اتدريس:</strong> ' + App.esc(r.covered) + '</div>' : '') +
          (r.note ? '<div class="mini" style="margin-top:4px">' + App.esc(r.note) + '</div>' : '') +
          '</div><div class="row-actions">' +
            '<button class="icon-btn" data-edit="' + r.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + r.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;
    root.querySelector('#addMk').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#mq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value; var pos = qEl.selectionStart; App.rerender();
      var nq = document.querySelector('#mq'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelectorAll('[data-t]').forEach(function (b) {
      b.addEventListener('click', function () { state.type = b.getAttribute('data-t'); App.rerender(); });
    });
    root.querySelector('#printM').addEventListener('click', function () { window.print(); });
    root.querySelector('#expM').addEventListener('click', function () {
      App.exportRows('makeup', ['التاريخ', 'النوع', 'الطالب/المجموعة', 'المعلمة', 'تاريخ الأصل', 'اللي اتدريس', 'ملاحظات'],
        rows.map(function (r) {
          var s = App.studentById(r.studentId);
          return [r.date, TYPES[r.type] || '', s ? s.name : App.groupName(r.groupId), App.teacherName(r.teacherId),
            r.originalDate || '', r.covered || '', r.note || ''];
        }));
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { form((App.DB().makeup || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]); });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح السجل ده؟', function () {
          var DB2 = App.DB();
          App.purge('makeup', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function form(r) {
    var DB = App.DB();
    var isNew = !r;
    r = r || { type: 'makeup', date: App.todayISO() };
    var students = App.studentOptions(true);

    var body =
      '<div class="field"><label>النوع</label><div class="seg" id="mkType">' +
        Object.keys(TYPES).map(function (k) {
          return '<button type="button" data-v="' + k + '" class="' + ((r.type || 'makeup') === k ? 'on' : '') + '">' + TYPES[k] + '</button>';
        }).join('') + '</div></div>' +
      '<div class="field"><label for="mkStudent">الطالب</label><select class="select" id="mkStudent">' +
        '<option value="">— بدون —</option>' +
        students.map(function (s) {
          return '<option value="' + s.id + '"' + (r.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="mkGroup">المجموعة (اختياري)</label><select class="select" id="mkGroup">' +
        '<option value="">—</option>' +
        DB.groups.map(function (g) {
          return '<option value="' + g.id + '"' + (r.groupId === g.id ? ' selected' : '') + '>' + App.esc(g.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="mkDate">تاريخ الحصة</label>' +
          '<input class="input" id="mkDate" type="date" value="' + App.esc(r.date || App.todayISO()) + '"></div>' +
        '<div class="field"><label for="mkOrig">تاريخ الحصة الأصلية</label>' +
          '<input class="input" id="mkOrig" type="date" value="' + App.esc(r.originalDate || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label for="mkTeacher">المعلمة</label><select class="select" id="mkTeacher">' +
        '<option value="">—</option>' +
        DB.teachers.map(function (t) {
          return '<option value="' + t.id + '"' + (r.teacherId === t.id ? ' selected' : '') + '>' + App.esc(t.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="mkCovered">اللي اتدريس في الحصة</label>' +
        '<textarea class="textarea" id="mkCovered" placeholder="مثال: سورة الملك ١–١٠ حفظ جديد + مراجعة جزء عم">' + App.esc(r.covered || '') + '</textarea></div>' +
      '<div class="field"><label for="mkNote">ملاحظات</label>' +
        '<input class="input" id="mkNote" value="' + App.esc(r.note || '') + '" placeholder="سبب التأجيل أو أي ملاحظة"></div>';

    var root = App.openModal({
      title: isNew ? 'تسجيل تعويض / تأجيل / توثيق' : 'تعديل السجل',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveMk">حفظ</button>'
    });

    var type = r.type || 'makeup';
    root.querySelectorAll('#mkType button').forEach(function (b) {
      b.addEventListener('click', function () {
        type = b.getAttribute('data-v');
        root.querySelectorAll('#mkType button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });

    root.querySelector('#saveMk').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('mk') }; DB2.makeup.push(rec); }
      else rec = DB2.makeup.filter(function (x) { return x.id === r.id; })[0];
      rec.type = type;
      rec.studentId = root.querySelector('#mkStudent').value;
      rec.groupId = root.querySelector('#mkGroup').value;
      rec.date = root.querySelector('#mkDate').value || App.todayISO();
      rec.originalDate = root.querySelector('#mkOrig').value;
      rec.teacherId = root.querySelector('#mkTeacher').value;
      rec.covered = root.querySelector('#mkCovered').value.trim();
      rec.note = root.querySelector('#mkNote').value.trim();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم الحفظ');
    });
  }

  App.makeupForm = form;
})();

/* ============ التقييم الأولي للطلاب ============ */
(function () {
  'use strict';

  var state = { q: '' };
  var SKILLS = [
    { k: 'reading', n: 'القراءة' },
    { k: 'memorization', n: 'الحفظ' },
    { k: 'tajweed', n: 'التجويد' },
    { k: 'arabic', n: 'اللغة العربية' }
  ];
  function avg(a) {
    var v = SKILLS.map(function (s) { return Number(a[s.k]) || 0; }).filter(function (x) { return x > 0; });
    return v.length ? v.reduce(function (x, y) { return x + y; }, 0) / v.length : 0;
  }

  App.ROUTES.assessment = function (root) {
    var DB = App.DB();
    var rows = (DB.initialAssessments || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (state.q) {
      rows = rows.filter(function (a) {
        var s = App.studentById(a.studentId);
        return App.matches(a, ['recommendedLevel', 'notes'], state.q) ||
          (s && s.name.toLowerCase().indexOf(state.q.trim().toLowerCase()) > -1);
      });
    }

    var html = '<div class="page-head"><div><div class="page-title">التقييم الأولي</div>' +
      '<div class="page-sub">' + (DB.initialAssessments || []).length + ' تقييم · لتحديد مستوى الطالب قبل البدء</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addAssess">+ تقييم جديد</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="aq" type="search" placeholder="ابحث باسم الطالب أو المستوى المقترح" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expA">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printA">طباعة</button></div>';

    if (!rows.length) {
      html += '<div class="empty"><strong>مفيش تقييمات أولية</strong>سجّلي مستوى الطالب في القراءة والحفظ والتجويد قبل ما يبدأ، وحددي المستوى المناسب.</div>';
    } else {
      html += '<div class="list">';
      rows.forEach(function (a) {
        var s = App.studentById(a.studentId);
        html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
          '<div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
          '<div class="row-meta"><span>' + App.prettyDate(a.date) + '</span>' +
            (a.recommendedLevel ? '<span>المستوى المقترح: ' + App.esc(a.recommendedLevel) + '</span>' : '') +
            '<span>المتوسط ' + avg(a).toFixed(1) + '/5</span></div>' +
          '<div style="margin-top:8px;display:grid;gap:5px">' +
          SKILLS.map(function (sk) {
            var v = Number(a[sk.k]) || 0;
            return '<div><div class="mini" style="display:flex;justify-content:space-between"><span>' + sk.n + '</span><span>' + v + '/5</span></div>' +
              '<div class="bar" style="margin-top:2px"><i style="width:' + (v / 5 * 100) + '%"></i></div></div>';
          }).join('') + '</div>' +
          (a.notes ? '<div class="note" style="margin-top:8px">' + App.esc(a.notes) + '</div>' : '') +
          '</div><div class="row-actions">' +
            (a.recommendedLevel && s && s.level !== a.recommendedLevel ?
              '<button class="icon-btn" data-apply="' + a.id + '" title="تطبيق المستوى على الطالب" aria-label="تطبيق المستوى">⇩</button>' : '') +
            '<button class="icon-btn" data-edit="' + a.id + '" aria-label="تعديل">✎</button>' +
            '<button class="icon-btn danger" data-del="' + a.id + '" aria-label="حذف">🗑</button>' +
          '</div></div></div>';
      });
      html += '</div>';
    }

    root.innerHTML = html;
    root.querySelector('#addAssess').addEventListener('click', function () { form(null); });
    var qEl = root.querySelector('#aq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value; var pos = qEl.selectionStart; App.rerender();
      var nq = document.querySelector('#aq'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelector('#printA').addEventListener('click', function () { window.print(); });
    root.querySelector('#expA').addEventListener('click', function () {
      App.exportRows('initial-assessment', ['التاريخ', 'الطالب', 'القراءة', 'الحفظ', 'التجويد', 'اللغة العربية', 'المتوسط', 'المستوى المقترح', 'ملاحظات'],
        rows.map(function (a) {
          var s = App.studentById(a.studentId);
          return [a.date, s ? s.name : '', a.reading || '', a.memorization || '', a.tajweed || '', a.arabic || '',
            avg(a).toFixed(1), a.recommendedLevel || '', a.notes || ''];
        }));
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        form((App.DB().initialAssessments || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]);
      });
    });
    root.querySelectorAll('[data-apply]').forEach(function (b) {
      b.addEventListener('click', function () {
        var DB2 = App.DB();
        var a = DB2.initialAssessments.filter(function (x) { return x.id === b.getAttribute('data-apply'); })[0];
        var s = App.studentById(a.studentId);
        if (!a || !s) return;
        App.confirmBox('هيتم تحويل مستوى «' + s.name + '» إلى «' + a.recommendedLevel + '».', function () {
          s.level = a.recommendedLevel;
          App.save(); App.rerender(); App.toast('تم تحديث مستوى الطالب');
        }, 'طبّق');
      });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح التقييم ده؟', function () {
          var DB2 = App.DB();
          App.purge('initialAssessments', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function form(a) {
    var students = App.studentOptions(true);
    if (!students.length) { App.toast('ضيفي طلاب الأول'); return; }
    var isNew = !a;
    a = a || { date: App.todayISO(), reading: 3, memorization: 3, tajweed: 3, arabic: 3 };

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label for="aStudent">الطالب</label><select class="select" id="aStudent">' +
          students.map(function (s) {
            return '<option value="' + s.id + '"' + (a.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="aDate">التاريخ</label>' +
          '<input class="input" id="aDate" type="date" value="' + App.esc(a.date || App.todayISO()) + '"></div>' +
      '</div>' +
      SKILLS.map(function (sk) {
        return '<div class="field"><label>' + sk.n + '</label><div class="scale" data-sk="' + sk.k + '">' +
          [1, 2, 3, 4, 5].map(function (n) {
            return '<button type="button" data-v="' + n + '" class="' + (Number(a[sk.k]) === n ? 'on' : '') + '">' + n + '</button>';
          }).join('') + '</div></div>';
      }).join('') +
      '<div class="field"><label for="aLevel">المستوى المقترح</label>' +
        '<input class="input" id="aLevel" list="levelsList2" value="' + App.esc(a.recommendedLevel || '') + '" placeholder="مثال: المستوى الأول">' +
        '<datalist id="levelsList2">' + ['تمهيدي', 'المستوى الأول', 'المستوى الثاني', 'المستوى الثالث', 'المستوى الرابع', 'المستوى الخامس'].map(function (v) { return '<option value="' + v + '">'; }).join('') + '</datalist></div>' +
      '<div class="field"><label for="aNotes">ملاحظات</label>' +
        '<textarea class="textarea" id="aNotes" placeholder="نقاط تحتاج متابعة، خطة البداية">' + App.esc(a.notes || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'تقييم أولي لطالب' : 'تعديل التقييم',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveA">حفظ</button>'
    });

    var picked = {};
    SKILLS.forEach(function (sk) { picked[sk.k] = Number(a[sk.k]) || 3; });
    root.querySelectorAll('.scale').forEach(function (sc) {
      var k = sc.getAttribute('data-sk');
      sc.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          picked[k] = Number(b.getAttribute('data-v'));
          sc.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
          b.classList.add('on');
        });
      });
    });

    root.querySelector('#saveA').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('ia') }; DB2.initialAssessments.push(rec); }
      else rec = DB2.initialAssessments.filter(function (x) { return x.id === a.id; })[0];
      rec.studentId = root.querySelector('#aStudent').value;
      rec.date = root.querySelector('#aDate').value || App.todayISO();
      SKILLS.forEach(function (sk) { rec[sk.k] = picked[sk.k]; });
      rec.recommendedLevel = root.querySelector('#aLevel').value.trim();
      rec.notes = root.querySelector('#aNotes').value.trim();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم حفظ التقييم');
    });
  }

  App.assessForm = form;
})();

/* ============ التواصل مع أولياء الأمور + أرشيف الشهادات ============ */
(function () {
  'use strict';

  var state = { tab: 'logs', q: '' };
  var CH = { whatsapp: 'واتساب', call: 'مكالمة', meeting: 'مقابلة', message: 'رسالة', other: 'أخرى' };

  App.ROUTES.parents = function (root) {
    var DB = App.DB();
    var logs = (DB.parentLogs || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var certs = (DB.certificates || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

    var html = '<div class="page-head"><div><div class="page-title">أولياء الأمور والشهادات</div>' +
      '<div class="page-sub">' + logs.length + ' تواصل · ' + certs.length + ' شهادة</div></div>' +
      '<button class="btn btn-primary btn-sm" id="addItem">+ ' + (state.tab === 'logs' ? 'تواصل جديد' : 'شهادة جديدة') + '</button></div>';

    html += '<div class="seg"><button data-tab="logs" class="' + (state.tab === 'logs' ? 'on' : '') + '">سجل التواصل</button>' +
      '<button data-tab="certs" class="' + (state.tab === 'certs' ? 'on' : '') + '">أرشيف الشهادات</button></div>';

    html += '<div class="searchbar"><span class="s-ico">⌕</span>' +
      '<input class="input" id="pq" type="search" placeholder="ابحث بالاسم أو التفاصيل" value="' + App.esc(state.q) + '"></div>';

    html += '<div class="btn-row no-print" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" id="expP">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printP">طباعة</button></div>';

    var q = state.q.trim().toLowerCase();
    if (state.tab === 'logs') {
      var lrows = q ? logs.filter(function (l) {
        var s = App.studentById(l.studentId);
        return App.matches(l, ['summary', 'nextStep', 'with'], state.q) || (s && s.name.toLowerCase().indexOf(q) > -1);
      }) : logs;
      if (!lrows.length) {
        html += '<div class="empty"><strong>مفيش سجل تواصل</strong>سجّلي كل مكالمة أو رسالة مع ولي الأمر، والخطوة الجاية.</div>';
      } else {
        html += '<div class="list">';
        lrows.forEach(function (l) {
          var s = App.studentById(l.studentId);
          html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
            '<div class="row-title">' + App.esc(s ? s.name : 'طالب محذوف') + '</div>' +
            '<div class="row-meta"><span>' + App.prettyDate(l.date) + '</span>' +
              '<span>' + App.esc(CH[l.channel] || 'أخرى') + '</span>' +
              (l.with ? '<span>مع: ' + App.esc(l.with) + '</span>' : '') + '</div>' +
            (l.summary ? '<div class="note" style="margin-top:6px">' + App.esc(l.summary) + '</div>' : '') +
            (l.nextStep ? '<div class="mini" style="margin-top:4px"><strong>الخطوة الجاية:</strong> ' + App.esc(l.nextStep) + '</div>' : '') +
            '</div><div class="row-actions">' +
              '<button class="icon-btn" data-edit="' + l.id + '" aria-label="تعديل">✎</button>' +
              '<button class="icon-btn danger" data-del="' + l.id + '" aria-label="حذف">🗑</button>' +
            '</div></div></div>';
        });
        html += '</div>';
      }
    } else {
      var crows = q ? certs.filter(function (c) {
        var s = App.studentById(c.studentId);
        return App.matches(c, ['title', 'note', 'level'], state.q) || (s && s.name.toLowerCase().indexOf(q) > -1);
      }) : certs;
      if (!crows.length) {
        html += '<div class="empty"><strong>مفيش شهادات مؤرشفة</strong>سجّلي كل شهادة بتمنحيها لطالب: الاسم والتاريخ والمستوى.</div>';
      } else {
        html += '<div class="list">';
        crows.forEach(function (c) {
          var s = App.studentById(c.studentId);
          html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
            '<div class="row-title">' + App.esc(c.title || 'شهادة') + '</div>' +
            '<div class="row-meta"><span>' + App.esc(s ? s.name : 'طالب محذوف') + '</span>' +
              '<span>' + App.prettyDate(c.date) + '</span>' +
              (c.level ? '<span>' + App.esc(c.level) + '</span>' : '') + '</div>' +
            (c.note ? '<div class="note" style="margin-top:6px">' + App.esc(c.note) + '</div>' : '') +
            '</div><div class="row-actions">' +
              '<button class="icon-btn" data-edit-c="' + c.id + '" aria-label="تعديل">✎</button>' +
              '<button class="icon-btn danger" data-del-c="' + c.id + '" aria-label="حذف">🗑</button>' +
            '</div></div></div>';
        });
        html += '</div>';
      }
    }

    root.innerHTML = html;

    root.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { state.tab = b.getAttribute('data-tab'); App.rerender(); });
    });
    root.querySelector('#addItem').addEventListener('click', function () {
      if (state.tab === 'logs') logForm(null); else certForm(null);
    });
    var qEl = root.querySelector('#pq');
    qEl.addEventListener('input', function () {
      state.q = qEl.value; var pos = qEl.selectionStart; App.rerender();
      var nq = document.querySelector('#pq'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
    });
    root.querySelector('#printP').addEventListener('click', function () { window.print(); });
    root.querySelector('#expP').addEventListener('click', function () {
      if (state.tab === 'logs') {
        App.exportRows('parent-logs', ['التاريخ', 'الطالب', 'الوسيلة', 'مع', 'ملخص', 'الخطوة الجاية'],
          logs.map(function (l) {
            var s = App.studentById(l.studentId);
            return [l.date, s ? s.name : '', CH[l.channel] || '', l.with || '', l.summary || '', l.nextStep || ''];
          }));
      } else {
        App.exportRows('certificates', ['التاريخ', 'الطالب', 'اسم الشهادة', 'المستوى', 'ملاحظات'],
          certs.map(function (c) {
            var s = App.studentById(c.studentId);
            return [c.date, s ? s.name : '', c.title || '', c.level || '', c.note || ''];
          }));
      }
    });
    root.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { logForm((App.DB().parentLogs || []).filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0]); });
    });
    root.querySelectorAll('[data-edit-c]').forEach(function (b) {
      b.addEventListener('click', function () { certForm((App.DB().certificates || []).filter(function (x) { return x.id === b.getAttribute('data-edit-c'); })[0]); });
    });
    root.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح السجل ده؟', function () {
          var DB2 = App.DB();
          App.purge('parentLogs', function (x) { return !(x.id !== b.getAttribute('data-del')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
    root.querySelectorAll('[data-del-c]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح الشهادة من الأرشيف؟', function () {
          var DB2 = App.DB();
          App.purge('certificates', function (x) { return !(x.id !== b.getAttribute('data-del-c')); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
  };

  function logForm(l) {
    var students = App.studentOptions(true);
    if (!students.length) { App.toast('ضيفي طلاب الأول'); return; }
    var isNew = !l;
    l = l || { date: App.todayISO(), channel: 'whatsapp' };

    var body =
      '<div class="field"><label for="plStudent">الطالب</label><select class="select" id="plStudent">' +
        students.map(function (s) {
          return '<option value="' + s.id + '"' + (l.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="plDate">التاريخ</label>' +
          '<input class="input" id="plDate" type="date" value="' + App.esc(l.date || App.todayISO()) + '"></div>' +
        '<div class="field"><label for="plChannel">وسيلة التواصل</label>' +
          '<select class="select" id="plChannel">' +
            Object.keys(CH).map(function (k) {
              return '<option value="' + k + '"' + ((l.channel || 'whatsapp') === k ? ' selected' : '') + '>' + CH[k] + '</option>';
            }).join('') + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="plWith">مع مين</label>' +
        '<input class="input" id="plWith" value="' + App.esc(l.with || '') + '" placeholder="مثال: والدة الطالب"></div>' +
      '<div class="field"><label for="plSummary">ملخص التواصل</label>' +
        '<textarea class="textarea" id="plSummary" placeholder="إيه اللي اتقال؟">' + App.esc(l.summary || '') + '</textarea></div>' +
      '<div class="field"><label for="plNext">الخطوة الجاية</label>' +
        '<input class="input" id="plNext" value="' + App.esc(l.nextStep || '') + '" placeholder="مثال: متابعة الحضور الأسبوع الجاي"></div>';

    var root = App.openModal({
      title: isNew ? 'تسجيل تواصل مع ولي أمر' : 'تعديل السجل',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="savePL">حفظ</button>'
    });
    root.querySelector('#savePL').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('plg') }; DB2.parentLogs.push(rec); }
      else rec = DB2.parentLogs.filter(function (x) { return x.id === l.id; })[0];
      rec.studentId = root.querySelector('#plStudent').value;
      rec.date = root.querySelector('#plDate').value || App.todayISO();
      rec.channel = root.querySelector('#plChannel').value;
      rec.with = root.querySelector('#plWith').value.trim();
      rec.summary = root.querySelector('#plSummary').value.trim();
      rec.nextStep = root.querySelector('#plNext').value.trim();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم حفظ التواصل');
    });
  }

  function certForm(c) {
    var students = App.studentOptions(true);
    if (!students.length) { App.toast('ضيفي طلاب الأول'); return; }
    var isNew = !c;
    c = c || { date: App.todayISO() };

    var body =
      '<div class="field"><label for="cStudent">الطالب</label><select class="select" id="cStudent">' +
        students.map(function (s) {
          return '<option value="' + s.id + '"' + (c.studentId === s.id ? ' selected' : '') + '>' + App.esc(s.name) + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="cTitle">اسم الشهادة</label>' +
        '<input class="input" id="cTitle" value="' + App.esc(c.title || '') + '" placeholder="مثال: شهادة إتمام جزء عم"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label for="cDate">التاريخ</label>' +
          '<input class="input" id="cDate" type="date" value="' + App.esc(c.date || App.todayISO()) + '"></div>' +
        '<div class="field"><label for="cLevel">المستوى / التقدير</label>' +
          '<input class="input" id="cLevel" value="' + App.esc(c.level || '') + '" placeholder="مثال: ممتاز"></div>' +
      '</div>' +
      '<div class="field"><label for="cNote">ملاحظات</label>' +
        '<textarea class="textarea" id="cNote" placeholder="مكان الشهادة الورقية أو رقمها أو أي ملاحظة">' + App.esc(c.note || '') + '</textarea></div>';

    var root = App.openModal({
      title: isNew ? 'أرشفة شهادة' : 'تعديل الشهادة',
      body: body,
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="saveCert">حفظ</button>'
    });
    root.querySelector('#saveCert').addEventListener('click', function () {
      var DB2 = App.DB();
      var rec;
      if (isNew) { rec = { id: App.uid('crt') }; DB2.certificates.push(rec); }
      else rec = DB2.certificates.filter(function (x) { return x.id === c.id; })[0];
      rec.studentId = root.querySelector('#cStudent').value;
      rec.title = root.querySelector('#cTitle').value.trim();
      rec.date = root.querySelector('#cDate').value || App.todayISO();
      rec.level = root.querySelector('#cLevel').value.trim();
      rec.note = root.querySelector('#cNote').value.trim();
      App.save(); App.closeModal(); App.rerender(); App.toast('تم حفظ الشهادة');
    });
  }
})();

/* ============ التنبيهات والإشعارات ============ */
(function () {
  'use strict';

  var LEVEL = { high: 'عاجل', med: 'مهم', low: 'للمتابعة' };

  function dismissed() { return App.DB().dismissedAlerts || []; }
  function isDismissed(id) { return dismissed().indexOf(id) > -1; }

  function build() {
    var DB = App.DB();
    var out = [];
    var month = App.thisMonth();
    var today = App.todayISO();
    var active = DB.students.filter(function (s) { return s.status === 'active'; });

    /* ١. اشتراكات متأخرة */
    active.forEach(function (s) {
      var od = App.overdueMonths(s);
      if (od.length) {
        out.push({
          id: 'overdue:' + s.id + ':' + od.join(','),
          level: od.length >= 2 ? 'high' : 'med',
          kind: 'اشتراك متأخر',
          title: s.name + ' — متأخر ' + od.length + ' شهر',
          detail: 'المستحق: ' + App.money(od.length * Number(s.fee || 0)) + ' · الشهور: ' +
            od.map(function (m) { return App.monthName(m); }).join('، '),
          route: 'payments',
          studentId: s.id
        });
      }
    });

    /* ٢. تجديد الشهر الحالي */
    active.forEach(function (s) {
      if (Number(s.fee) > 0 && !App.isPaid(s.id, month) && !App.overdueMonths(s).length) {
        out.push({
          id: 'renew:' + s.id + ':' + month,
          level: 'med',
          kind: 'تجديد الشهر',
          title: s.name + ' — اشتراك ' + App.monthName(month) + ' لسه ما اتدفعش',
          detail: 'المطلوب: ' + App.money(s.fee),
          route: 'payments',
          studentId: s.id
        });
      }
    });

    /* ٣. غياب متكرر (٣ غياب أو أكتر في آخر ٣٠ يوم) */
    var from = App.addDays(today, -30);
    active.forEach(function (s) {
      var abs = (DB.attendance || []).filter(function (a) {
        return a.studentId === s.id && a.status === 'absent' && a.date >= from;
      });
      if (abs.length >= 3) {
        out.push({
          id: 'absent:' + s.id + ':' + month,
          level: abs.length >= 5 ? 'high' : 'med',
          kind: 'غياب متكرر',
          title: s.name + ' — غاب ' + abs.length + ' مرات في آخر ٣٠ يوم',
          detail: 'آخر غياب: ' + App.prettyDate(abs.map(function (a) { return a.date; }).sort().pop()),
          route: 'attendance',
          studentId: s.id
        });
      }
    });

    /* ٤. تقييمات مستحقة */
    var tev = App.teacherEvalsOfMonth(month);
    DB.teachers.filter(function (t) { return t.status === 'active'; }).forEach(function (t) {
      if (!tev.some(function (e) { return e.teacherId === t.id; })) {
        out.push({
          id: 'teval:' + t.id + ':' + month,
          level: 'low',
          kind: 'تقييم مستحق',
          title: 'تقييم ' + App.monthName(month) + ' لسه فاضل: ' + t.name,
          detail: 'قيّميها على الالتزام وجودة الشرح والتفاعل + خطة تطوير.',
          route: 'evals',
          teacherId: t.id
        });
      }
    });

    /* ٥. خطط محتاجة مراجعة */
    (DB.plans || []).forEach(function (p) {
      if ((p.status || 'active') !== 'active') return;
      var rv = (p.reviews || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })[0];
      var lastDate = rv ? rv.date : p.startDate;
      if (lastDate && lastDate <= App.addDays(today, -30)) {
        var s = App.studentById(p.studentId);
        out.push({
          id: 'planrev:' + p.id + ':' + (lastDate || ''),
          level: 'low',
          kind: 'مراجعة خطة',
          title: 'خطة ' + (s ? s.name : 'طالب') + ' محتاجة مراجعة',
          detail: 'آخر مراجعة: ' + (lastDate ? App.prettyDate(lastDate) : 'لسه مفيش'),
          route: 'plans',
          studentId: p.studentId
        });
      }
    });

    /* ٦. شكاوى مفتوحة قديمة */
    (DB.complaints || []).forEach(function (c) {
      if ((c.status || 'open') === 'closed') return;
      if (c.date && c.date <= App.addDays(today, -7)) {
        out.push({
          id: 'complaint:' + c.id + ':' + c.date,
          level: 'med',
          kind: 'شكوى مفتوحة',
          title: 'شكوى من ' + App.prettyDate(c.date) + ': ' + (c.subject || 'بدون موضوع'),
          detail: 'لسه مفتوحة — محتاجة إجراء أو قفل.',
          route: 'complaints'
        });
      }
    });

    /* ٧. تأجيل محتاج تعويض */
    var mk = DB.makeup || [];
    mk.filter(function (r) { return r.type === 'postpone'; }).forEach(function (r) {
      var done = mk.some(function (x) {
        return x.type === 'makeup' && x.studentId === r.studentId && x.date >= r.date;
      });
      if (!done) {
        var s = App.studentById(r.studentId);
        out.push({
          id: 'makeup:' + r.id,
          level: 'med',
          kind: 'محتاج تعويض',
          title: 'حصة مؤجلة محتاجة تعويض' + (s ? ': ' + s.name : ''),
          detail: 'تاريخ التأجيل: ' + App.prettyDate(r.date),
          route: 'makeup'
        });
      }
    });

    return out.filter(function (a) { return !isDismissed(a.id); });
  }

  App.alerts = build;

  App.ROUTES.alerts = function (root) {
    var all = build();
    var counts = { high: 0, med: 0, low: 0 };
    all.forEach(function (a) { counts[a.level]++; });

    var html = '<div class="page-head"><div><div class="page-title">التنبيهات</div>' +
      '<div class="page-sub">' + all.length + ' تنبيه · ' + counts.high + ' عاجل</div></div></div>';

    html += '<div class="stats" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">' +
      '<div class="stat bad"><div class="stat-num">' + counts.high + '</div><div class="stat-lbl">عاجل</div></div>' +
      '<div class="stat gold"><div class="stat-num">' + counts.med + '</div><div class="stat-lbl">مهم</div></div>' +
      '<div class="stat"><div class="stat-num">' + counts.low + '</div><div class="stat-lbl">للمتابعة</div></div></div>';

    if (!all.length) {
      html += '<div class="okbox">مفيش تنبيهات دلوقتي 👌 كل حاجة متظبطة.</div>';
    } else {
      ['high', 'med', 'low'].forEach(function (lvl) {
        var group = all.filter(function (a) { return a.level === lvl; });
        if (!group.length) return;
        html += '<div class="list-sep" style="margin-top:10px">' + LEVEL[lvl] + ' (' + group.length + ')</div><div class="list">';
        group.forEach(function (a) {
          html += '<div class="row"><div class="row-main"><div style="min-width:0">' +
            '<div class="row-title">' + App.esc(a.title) + '</div>' +
            '<div class="row-meta"><span>' + App.esc(a.kind) + '</span></div>' +
            '<div class="mini" style="margin-top:4px">' + App.esc(a.detail) + '</div>' +
            '</div><div class="row-actions" style="flex-direction:column;gap:6px">' +
              '<button class="btn btn-sm" data-go="' + a.route + '">افتح</button>' +
              '<button class="btn btn-sm btn-ghost" data-done="' + a.id + '">تم</button>' +
            '</div></div></div>';
        });
        html += '</div>';
      });
    }

    html += '<div class="btn-row no-print" style="margin-top:14px">' +
      '<button class="btn btn-sm" id="expAlerts">تصدير CSV</button>' +
      '<button class="btn btn-sm" id="printAlerts">طباعة</button>' +
      ((App.DB().dismissedAlerts || []).length ? '<button class="btn btn-sm btn-ghost" id="resetAlerts">رجّع كل التنبيهات المخفية</button>' : '') + '</div>';

    root.innerHTML = html;

    root.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { App.route(b.getAttribute('data-go')); });
    });
    root.querySelectorAll('[data-done]').forEach(function (b) {
      b.addEventListener('click', function () {
        var DB2 = App.DB();
        if (!DB2.dismissedAlerts) DB2.dismissedAlerts = [];
        DB2.dismissedAlerts.push(b.getAttribute('data-done'));
        App.save(); App.rerender(); App.toast('تم إخفاء التنبيه');
      });
    });
    root.querySelector('#printAlerts').addEventListener('click', function () { window.print(); });
    root.querySelector('#expAlerts').addEventListener('click', function () {
      App.exportRows('alerts', ['الأولوية', 'النوع', 'التنبيه', 'التفاصيل'],
        all.map(function (a) { return [LEVEL[a.level], a.kind, a.title, a.detail]; }));
    });
    var rs = root.querySelector('#resetAlerts');
    if (rs) rs.addEventListener('click', function () {
      var DB2 = App.DB();
      DB2.dismissedAlerts = [];
      App.save(); App.rerender(); App.toast('رجّعت التنبيهات');
    });
  };
})();

/* ============ التقارير التحليلية ============ */
(function () {
  'use strict';

  function monthsBack(n) {
    var out = [], m = App.thisMonth();
    for (var i = 0; i < n; i++) { out.unshift(m); m = App.prevMonth(m); }
    return out;
  }

  function bar(pct, gold) {
    pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    return '<div class="bar' + (gold ? ' gold' : '') + '" style="margin-top:4px"><i style="width:' + pct + '%"></i></div>';
  }

  App.ROUTES.analytics = function (root) {
    var DB = App.DB();
    var months = monthsBack(6);
    var active = DB.students.filter(function (s) { return s.status === 'active'; });

    /* حضور شهري */
    var att = months.map(function (m) {
      var st = App.monthStats(m);
      return { m: m, rate: st.rate, sessions: st.sessions, total: st.total };
    });

    /* حفظ شهري */
    var hifz = months.map(function (m) {
      var recs = (DB.hifz || []).filter(function (r) { return App.monthOf(r.date) === m; });
      var avg = recs.length ? recs.reduce(function (a, r) { return a + (Number(r.mastery) || 0); }, 0) / recs.length : 0;
      return { m: m, count: recs.length, avg: avg };
    });

    /* أداء المعلمات */
    var tperf = DB.teachers.map(function (t) {
      var evs = (DB.teacherEvals || []).filter(function (e) { return e.teacherId === t.id; });
      var avg = evs.length ? evs.reduce(function (a, e) { return a + App.evalAvg(e); }, 0) / evs.length : null;
      var improved = evs.filter(function (e) { return e.beforeScore && e.afterScore && Number(e.afterScore) > Number(e.beforeScore); }).length;
      return { t: t, avg: avg, count: evs.length, improved: improved };
    }).filter(function (x) { return x.avg != null; })
      .sort(function (a, b) { return b.avg - a.avg; });

    /* نسب الإنجاز */
    var withPlan = active.filter(function (s) {
      return (DB.plans || []).some(function (p) { return p.studentId === s.id && (p.status || 'active') === 'active'; });
    }).length;
    var overdueCount = active.filter(function (s) { return App.overdueMonths(s).length; }).length;
    var st = App.monthStats(App.thisMonth());
    var due = active.reduce(function (a, s) { return a + (Number(s.fee) || 0); }, 0);
    var collected = (DB.payments || []).filter(function (p) { return p.month === App.thisMonth(); })
      .reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
    var collectRate = due ? Math.round(collected / due * 100) : 0;

    /* طلاب محتاجين متابعة */
    var from = App.addDays(App.todayISO(), -30);
    var watch = active.map(function (s) {
      var abs = (DB.attendance || []).filter(function (a) { return a.studentId === s.id && a.status === 'absent' && a.date >= from; }).length;
      var hz = (DB.hifz || []).filter(function (r) { return r.studentId === s.id; });
      var lastM = hz.length ? hz.map(function (r) { return Number(r.mastery) || 0; }).reduce(function (a, b) { return a + b; }, 0) / hz.length : null;
      return { s: s, abs: abs, mastery: lastM };
    }).filter(function (x) { return x.abs >= 2 || (x.mastery != null && x.mastery < 3); })
      .sort(function (a, b) { return b.abs - a.abs; }).slice(0, 8);

    var html = '<div class="page-head"><div><div class="page-title">تقارير تحليلية</div>' +
      '<div class="page-sub">آخر ٦ شهور · ' + App.monthName(App.thisMonth()) + '</div></div></div>';

    html += '<div class="stats" style="margin-bottom:14px">' +
      '<div class="stat ok"><div class="stat-num">' + (st.rate == null ? '—' : st.rate + '%') + '</div><div class="stat-lbl">حضور الشهر</div></div>' +
      '<div class="stat gold"><div class="stat-num">' + collectRate + '%</div><div class="stat-lbl">نسبة التحصيل</div></div>' +
      '<div class="stat"><div class="stat-num">' + (active.length ? Math.round(withPlan / active.length * 100) : 0) + '%</div><div class="stat-lbl">طلاب عندهم خطة</div></div>' +
      '<div class="stat ' + (overdueCount ? 'bad' : 'ok') + '"><div class="stat-num">' + overdueCount + '</div><div class="stat-lbl">طلاب متأخرين</div></div>' +
      '</div>';

    /* حضور شهري */
    html += '<div class="section"><div class="section-title" style="margin-bottom:10px">نسبة الحضور شهريًا</div><div class="card">';
    if (!att.some(function (a) { return a.total; })) {
      html += '<p class="muted small">لسه مفيش حضور مسجّل في الشهور دي.</p>';
    } else {
      att.forEach(function (a) {
        html += '<div style="margin-bottom:10px"><div class="mini" style="display:flex;justify-content:space-between">' +
          '<span>' + App.monthName(a.m) + '</span><span>' + (a.rate == null ? '—' : a.rate + '%') +
          ' <span class="muted">(' + a.sessions + ' يوم)</span></span></div>' + bar(a.rate) + '</div>';
      });
    }
    html += '</div></div>';

    /* حفظ */
    html += '<div class="section"><div class="section-title" style="margin-bottom:10px">متابعة الحفظ شهريًا</div><div class="card">';
    if (!hifz.some(function (h) { return h.count; })) {
      html += '<p class="muted small">لسه مفيش تسجيلات حفظ. سجّليها من قسم «متابعة الحفظ».</p>';
    } else {
      var maxC = Math.max.apply(null, hifz.map(function (h) { return h.count; })) || 1;
      hifz.forEach(function (h) {
        html += '<div style="margin-bottom:10px"><div class="mini" style="display:flex;justify-content:space-between">' +
          '<span>' + App.monthName(h.m) + '</span><span>' + h.count + ' تسجيل · إتقان ' + (h.count ? h.avg.toFixed(1) : '—') + '/5</span></div>' +
          bar(h.count / maxC * 100, true) + '</div>';
      });
    }
    html += '</div></div>';

    /* أداء المعلمات */
    html += '<div class="section"><div class="section-title" style="margin-bottom:10px">أداء المعلمات</div>';
    if (!tperf.length) {
      html += '<div class="empty"><strong>مفيش تقييمات معلمات</strong>قيّمي المعلمات عشان يظهر أداء كل واحدة هنا.</div>';
    } else {
      html += '<div class="card">';
      tperf.forEach(function (x) {
        html += '<div style="margin-bottom:10px"><div class="mini" style="display:flex;justify-content:space-between">' +
          '<span>' + App.esc(x.t.name) + '</span><span>' + x.avg.toFixed(1) + '/5 · ' + x.count + ' تقييم' +
          (x.improved ? ' · ' + x.improved + ' تحسّن بعد التطوير' : '') + '</span></div>' + bar(x.avg / 5 * 100, true) + '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    /* طلاب محتاجين متابعة */
    html += '<div class="section"><div class="section-title" style="margin-bottom:10px">طلاب محتاجين متابعة</div>';
    if (!watch.length) {
      html += '<div class="okbox">مفيش طالب عليه علامة خطر دلوقتي.</div>';
    } else {
      html += '<div class="list">';
      watch.forEach(function (w) {
        html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(w.s.name) + '</div>' +
          '<div class="row-meta"><span>' + App.esc(App.groupName(w.s.groupId)) + '</span>' +
          (w.abs ? '<span>غياب ' + w.abs + ' في ٣٠ يوم</span>' : '') +
          (w.mastery != null ? '<span>متوسط الإتقان ' + w.mastery.toFixed(1) + '/5</span>' : '') + '</div></div></div></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    html += '<div class="btn-row no-print" style="margin-top:14px">' +
      '<button class="btn btn-sm" id="expAn">تصدير الملخص CSV</button>' +
      '<button class="btn btn-sm" id="printAn">طباعة</button></div>';

    root.innerHTML = html;

    root.querySelector('#printAn').addEventListener('click', function () { window.print(); });
    root.querySelector('#expAn').addEventListener('click', function () {
      var rows = [];
      att.forEach(function (a) { rows.push(['حضور ' + App.monthName(a.m), a.rate == null ? '' : a.rate + '%', a.sessions + ' يوم']); });
      hifz.forEach(function (h) { rows.push(['حفظ ' + App.monthName(h.m), h.count + ' تسجيل', h.count ? h.avg.toFixed(1) + '/5' : '']); });
      tperf.forEach(function (x) { rows.push(['أداء ' + x.t.name, x.avg.toFixed(1) + '/5', x.count + ' تقييم']); });
      rows.push(['نسبة التحصيل', collectRate + '%', '']);
      rows.push(['طلاب عندهم خطة', (active.length ? Math.round(withPlan / active.length * 100) : 0) + '%', '']);
      App.exportRows('analytics', ['البند', 'القيمة', 'تفاصيل'], rows);
    });
  };
})();

/* ============ التقارير والنسخ الاحتياطي ============ */
(function () {
  'use strict';

  var state = { month: App.thisMonth() };

  App.ROUTES.reports = function (root) {
    var DB = App.DB();
    var m = state.month;
    var st = App.monthStats(m);
    var tev = App.teacherEvalsOfMonth(m);
    var sev = App.studentEvalsOfMonth(m);
    var active = DB.students.filter(function (s) { return s.status === 'active'; });
    var monthPays = DB.payments.filter(function (p) { return p.month === m; });
    var collected = monthPays.reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
    var overdueTotal = 0, overdueCount = 0;
    active.forEach(function (s) {
      var od = App.overdueMonths(s);
      if (od.length) { overdueCount++; overdueTotal += od.length * (Number(s.fee) || 0); }
    });
    var avgT = tev.length ? tev.reduce(function (a, e) { return a + App.evalAvg(e); }, 0) / tev.length : null;
    var avgS = sev.length ? sev.reduce(function (a, e) { return a + Number(e.progress || 0); }, 0) / sev.length : null;

    var html = '<div class="page-head"><div><div class="page-title">التقارير</div>' +
      '<div class="page-sub">تقرير ' + App.monthName(m) + ' جاهز للعرض أو الطباعة</div></div>' +
      '<button class="btn btn-sm no-print" id="printBtn">طباعة / PDF</button></div>';

    html += '<div class="card no-print" style="margin-bottom:12px"><div class="month-pick" style="margin-bottom:0">' +
      '<button class="btn btn-sm" id="prevM">‹ الشهر السابق</button>' +
      '<strong>' + App.monthName(m) + '</strong>' +
      '<button class="btn btn-sm" id="nextM">الشهر التالي ›</button></div></div>';

    /* ملخص */
    html += '<div class="card" style="margin-bottom:14px">' +
      '<div class="section-title" style="margin-bottom:10px">ملخص ' + App.monthName(m) + '</div>' +
      '<div class="kv"><span>الطلاب المنتظمون</span><b>' + active.length + '</b></div>' +
      '<div class="kv"><span>المعلمات النشطات</span><b>' + DB.teachers.filter(function (t) { return t.status === 'active'; }).length + '</b></div>' +
      '<div class="kv"><span>أيام الدراسة المسجلة</span><b>' + st.sessions + '</b></div>' +
      '<div class="kv"><span>نسبة الحضور</span><b>' + (st.rate == null ? '—' : st.rate + '%') + '</b></div>' +
      '<div class="kv"><span>حضور / تأخير / غياب</span><b>' + st.present + ' / ' + st.late + ' / ' + st.absent + '</b></div>' +
      '<div class="kv"><span>متوسط تقييم المعلمات</span><b>' + (avgT == null ? '—' : avgT.toFixed(1) + '/5') + '</b></div>' +
      '<div class="kv"><span>متوسط تقدم الطلاب</span><b>' + (avgS == null ? '—' : avgS.toFixed(1) + '/5') + '</b></div>' +
      '<div class="kv"><span>المحصّل هذا الشهر</span><b>' + App.money(collected) + '</b></div>' +
      '<div class="kv"><span>المتأخرات</span><b style="color:' + (overdueTotal ? '#ab3327' : '#1c7a4d') + '">' + App.money(overdueTotal) + (overdueCount ? ' (' + overdueCount + ' طالب)' : '') + '</b></div>' +
      '</div>';

    /* التزام المعلمات */
    html += '<div class="section"><div class="section-head"><div class="section-title">التزام المعلمات</div></div>';
    if (!DB.teachers.length) {
      html += '<div class="empty"><strong>مفيش معلمات</strong></div>';
    } else {
      html += '<div class="table-wrap"><table><thead><tr><th>المعلمة</th><th>الالتزام</th><th>الشرح</th><th>التفاعل</th><th>المتوسط</th></tr></thead><tbody>';
      DB.teachers.forEach(function (t) {
        var e = tev.filter(function (x) { return x.teacherId === t.id; })[0];
        html += '<tr><td>' + App.esc(t.name) + '</td>' +
          (e ? '<td>' + e.commitment + '/5</td><td>' + e.teaching + '/5</td><td>' + e.interaction + '/5</td><td><b>' + App.evalAvg(e).toFixed(1) + '</b></td>'
             : '<td colspan="4" class="muted">مفيش تقييم الشهر ده</td>') + '</tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    /* تقدم الطلاب */
    html += '<div class="section"><div class="section-head"><div class="section-title">تقدم الطلاب</div></div>';
    if (!sev.length) {
      html += '<div class="empty"><strong>مفيش تقييمات تقدم الشهر ده</strong>سجّليها من شاشة التقييمات.</div>';
    } else {
      html += '<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>المجموعة</th><th>التقدم</th><th>ملاحظات</th></tr></thead><tbody>';
      sev.forEach(function (e) {
        var s = App.studentById(e.studentId);
        html += '<tr><td>' + App.esc(s ? s.name : '—') + '</td><td>' + App.esc(s ? App.groupName(s.groupId) : '—') + '</td>' +
          '<td><b>' + e.progress + '/5</b></td><td style="white-space:normal;min-width:180px">' + App.esc(e.notes || '—') + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    /* تصدير */
    html += '<div class="section no-print"><div class="section-head"><div class="section-title">تصدير Excel / CSV</div></div>' +
      '<div class="card"><div class="btn-row">' +
      '<button class="btn btn-sm" data-export="students">الطلاب</button>' +
      '<button class="btn btn-sm" data-export="teachers">المعلمات</button>' +
      '<button class="btn btn-sm" data-export="groups">المجموعات</button>' +
      '<button class="btn btn-sm" data-export="attendance">الحضور (الشهر)</button>' +
      '<button class="btn btn-sm" data-export="teacherevals">تقييمات المعلمات</button>' +
      '<button class="btn btn-sm" data-export="studentevals">تقييمات الطلاب</button>' +
      '<button class="btn btn-sm" data-export="payments">المدفوعات</button>' +
      '</div><div class="mini" style="margin-top:10px">الملف بينزل بصيغة CSV بترميز UTF-8 يفتح في Excel بالعربي مباشرة.</div></div></div>';

    root.innerHTML = html;

    root.querySelector('#prevM').addEventListener('click', function () { state.month = App.prevMonth(state.month); App.rerender(); });
    root.querySelector('#nextM').addEventListener('click', function () { state.month = App.nextMonth(state.month); App.rerender(); });
    root.querySelector('#printBtn').addEventListener('click', function () { window.print(); });
    root.querySelectorAll('[data-export]').forEach(function (b) {
      b.addEventListener('click', function () { exportCSV(b.getAttribute('data-export'), m); });
    });
  };

  function exportCSV(kind, m) {
    var DB = App.DB();
    var name = 'edara-' + kind + '-' + (m || App.todayISO());
    var headers = [], rows = [];

    if (kind === 'students') {
      headers = ['الاسم', 'السن', 'المجال', 'المستوى', 'نوع الحصة', 'العنوان', 'المجموعة', 'المعلمة', 'الحالة', 'هاتف ولي الأمر', 'الاشتراك الشهري', 'بداية الاشتراك', 'ملاحظات'];
      rows = DB.students.map(function (s) {
        return [s.name, s.age || '', s.subject || '', s.level || '', App.modeLabel(s.mode), s.address || '', App.groupName(s.groupId), App.teacherName(s.teacherId),
          s.status === 'active' ? 'منتظم' : s.status === 'paused' ? 'متوقف' : 'مكتمل',
          s.guardian || '', s.fee || '', s.startMonth || '', s.notes || ''];
      });
    } else if (kind === 'teachers') {
      headers = ['الاسم', 'الهاتف', 'التخصصات', 'نوع الحصص', 'أيام العمل', 'النصاب الأسبوعي', 'الحالة', 'عدد المجموعات', 'عدد الطلاب', 'ملاحظات'];
      rows = DB.teachers.map(function (t) {
        return [t.name, t.phone || '', (t.subjects || []).join(' · '), (t.modes || []).map(function (m) { return App.modeLabel(m); }).join(' / '), App.daysLabel(t.days), t.load || '',
          t.status === 'active' ? 'نشطة' : 'موقوفة',
          App.groupsOfTeacher(t.id).length,
          DB.students.filter(function (s) { return s.teacherId === t.id && s.status === 'active'; }).length,
          t.notes || ''];
      });
    } else if (kind === 'groups') {
      headers = ['المجموعة', 'المعلمة', 'المستوى', 'الأيام', 'وقت البداية', 'المدة', 'القاعة', 'عدد الطلاب', 'الحد الأقصى', 'الحالة'];
      rows = DB.groups.map(function (g) {
        return [g.name, App.teacherName(g.teacherId), g.level || '', App.daysLabel(g.days),
          App.fmtTime(g.startTime), g.duration || '', g.room || '',
          App.studentsOfGroup(g.id).length, g.capacity || '',
          g.status === 'off' ? 'موقوفة' : 'شغّالة'];
      });
    } else if (kind === 'attendance') {
      headers = ['التاريخ', 'اليوم', 'نوع الجلسة', 'العنوان', 'الطالب', 'المجموعة', 'المعلمة', 'الحالة'];
      rows = DB.attendance.filter(function (a) { return App.monthOf(a.date) === m; })
        .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
        .map(function (a) {
          var s = App.studentById(a.studentId);
          return [a.date, App.prettyDate(a.date), App.modeLabel(a.mode || 'online'), a.address || '', s ? s.name : '—', s ? App.groupName(s.groupId) : '—',
            s ? App.teacherName(s.teacherId) : '—',
            a.status === 'present' ? 'حاضر' : a.status === 'absent' ? 'غائب' : 'متأخر'];
        });
    } else if (kind === 'teacherevals') {
      headers = ['الشهر', 'المعلمة', 'الالتزام', 'جودة الشرح', 'التفاعل', 'المتوسط', 'خطة التطوير'];
      rows = App.teacherEvalsOfMonth(m).map(function (e) {
        var t = App.teacherById(e.teacherId);
        return [App.monthName(e.month), t ? t.name : '—', e.commitment, e.teaching, e.interaction,
          App.evalAvg(e).toFixed(2), e.plan || ''];
      });
    } else if (kind === 'studentevals') {
      headers = ['الشهر', 'الطالب', 'المجموعة', 'التقدم', 'ملاحظات'];
      rows = App.studentEvalsOfMonth(m).map(function (e) {
        var s = App.studentById(e.studentId);
        return [App.monthName(e.month), s ? s.name : '—', s ? App.groupName(s.groupId) : '—', e.progress, e.notes || ''];
      });
    } else if (kind === 'payments') {
      headers = ['الشهر', 'الطالب', 'المبلغ', 'تاريخ الدفع', 'طريقة الدفع', 'ملاحظات'];
      rows = DB.payments.filter(function (p) { return p.month === m; }).map(function (p) {
        var s = App.studentById(p.studentId);
        return [App.monthName(p.month), s ? s.name : '—', p.amount, p.paidAt || '', p.method || '', p.note || ''];
      });
    }

    if (!rows.length) { App.toast('مفيش بيانات للتصدير'); return; }
    App.download(name + '.csv', App.toCSV(headers, rows), 'text/csv');
    App.toast('تم تصدير ' + rows.length + ' صف');
  }

  /* ---------- النسخ الاحتياطي ---------- */
  App.ROUTES.backup = function (root) {
    var DB = App.DB();
    var size = 0;
    try { size = new Blob([JSON.stringify(DB)]).size; } catch (e) {}
    var counts = [
      ['الطلاب', DB.students.length], ['المعلمات', DB.teachers.length], ['المجموعات', DB.groups.length],
      ['سجلات الحضور', DB.attendance.length], ['تقييمات المعلمات', DB.teacherEvals.length],
      ['تقييمات الطلاب', DB.studentEvals.length], ['المدفوعات', DB.payments.length]
    ];

    var cloudOn = !!(window.Cloud && Cloud.isEnabled() && Cloud.isLoggedIn());
    var html = '<div class="page-head"><div><div class="page-title">النسخ الاحتياطي</div>' +
      '<div class="page-sub">' + (cloudOn
        ? 'البيانات محفوظة على السيرفر — خدي نسخة كل فترة'
        : 'البيانات محفوظة على هذا الجهاز — خدي نسخة كل فترة') + '</div></div></div>';

    if (cloudOn && Cloud.role() === 'owner') {
      html += '<div class="card" style="margin-bottom:12px;border-color:#8fc4a9;background:#f4fbf7">' +
        '<div class="section-title" style="margin-bottom:8px">نسخة كاملة من السيرفر</div>' +
        '<p class="small muted" style="margin-bottom:10px">ملف JSON فيه كل الجداول من قاعدة البيانات على السيرفر (طلاب، معلمات، مجموعات، حضور، تقييمات، مدفوعات، حفظ، خطط، شكاوى، تعويض، تقييم أولي، أولياء أمور، شهادات).</p>' +
        '<button class="btn btn-primary btn-block" id="expServer">تنزيل نسخة السيرفر (JSON)</button></div>';
    }

    html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:8px">اللي عندك دلوقتي</div>' +
      counts.map(function (c) { return '<div class="kv"><span>' + c[0] + '</span><b>' + c[1] + '</b></div>'; }).join('') +
      '<div class="kv"><span>حجم البيانات</span><b>' + Math.max(1, Math.round(size / 1024)) + ' كيلوبايت</b></div></div>';

    html += '<div class="card" style="margin-bottom:12px">' +
      '<div class="section-title" style="margin-bottom:8px">تصدير نسخة</div>' +
      '<p class="small muted" style="margin-bottom:10px">ملف JSON واحد فيه كل البيانات. احفظيه على واتساب أو درايف، وترجعي تستورديه على أي جهاز.</p>' +
      '<button class="btn btn-primary btn-block" id="expJson">تنزيل نسخة احتياطية (JSON)</button></div>';

    html += '<div class="card" style="margin-bottom:12px">' +
      '<div class="section-title" style="margin-bottom:8px">استيراد نسخة</div>' +
      '<p class="small muted" style="margin-bottom:10px">اختاري الملف (JSON) وبعدها حدّدي: استبدال كل البيانات، أو إضافة السجلات الجديدة للموجود.</p>' +
      App.importWidgetHtml() + '</div>';

    html += '<div class="card"><div class="section-title" style="margin-bottom:8px">مسح كل البيانات</div>' +
      '<p class="small muted" style="margin-bottom:10px">يمسح كل الطلاب والمعلمات والمجموعات والحضور والتقييمات والمدفوعات من هذا الجهاز.</p>' +
      '<button class="btn btn-danger btn-block" id="wipeBtn">مسح كل البيانات</button></div>';

    root.innerHTML = html;

    var es = root.querySelector('#expServer');
    if (es) es.addEventListener('click', function () { Cloud.downloadServerBackup(); });

    root.querySelector('#expJson').addEventListener('click', function () {
      var data = JSON.stringify(App.DB(), null, 2);
      App.download('edara-backup-' + App.todayISO() + '.json', data, 'application/json');
      App.toast('تم تنزيل النسخة');
    });

    App.wireImport(root);

    root.querySelector('#wipeBtn').addEventListener('click', function () {
      App.confirmBox('هتمسح كل البيانات نهائيًا من الجهاز. متأكدة؟', function () {
        App.setDB(App.blank()); App.save(); App.rerender(); App.toast('تم مسح كل البيانات');
      }, 'امسح الكل');
    });
  };

  /* ---------- استيراد مشترك (النسخ الاحتياطي + الإعدادات) ---------- */
  var TABLES = [
    ['students', 'طالب'], ['teachers', 'معلمة'], ['groups', 'مجموعة'],
    ['attendance', 'سجل حضور'], ['teacherEvals', 'تقييم معلمة'],
    ['studentEvals', 'تقييم طالب'], ['payments', 'دفعة']
  ];

  App.importWidgetHtml = function () {
    return '<div class="seg" id="impMode">' +
        '<button type="button" data-mode="replace" class="on">استبدال البيانات</button>' +
        '<button type="button" data-mode="merge">إضافة للموجود</button></div>' +
      '<input type="file" id="impFile" accept="application/json,.json" class="input" style="padding:9px">' +
      '<button class="btn btn-primary btn-block" id="impBtn" style="margin-top:10px">استيراد من الملف</button>' +
      '<div id="impResult" class="mini" style="margin-top:8px"></div>';
  };

  App.wireImport = function (root) {
    var mode = 'replace';
    root.querySelectorAll('#impMode button').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mode');
        root.querySelectorAll('#impMode button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    root.querySelector('#impBtn').addEventListener('click', function () {
      var f = root.querySelector('#impFile').files[0];
      var out = root.querySelector('#impResult');
      if (!f) { App.toast('اختاري ملف الأول'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var d;
        try { d = JSON.parse(reader.result); } catch (e) { App.toast('الملف مش JSON صالح'); return; }
        if (!d || typeof d !== 'object' || Array.isArray(d)) { App.toast('الملف مش نسخة صحيحة'); return; }
        var present = TABLES.filter(function (t) { return Array.isArray(d[t[0]]); });
        if (!present.length) { App.toast('الملف مش نسخة صحيحة'); return; }
        var preview = present.map(function (t) { return d[t[0]].length + ' ' + t[1]; }).join('، ');
        var msg = mode === 'replace'
          ? 'هيتم استبدال كل البيانات الحالية بمحتوى الملف (' + preview + '). متأكدة؟'
          : 'هيتم إضافة السجلات الجديدة من الملف للموجود (' + preview + ').';
        App.confirmBox(msg, function () {
          var res = applyImport(d, mode);
          App.rerender();
          var out2 = document.querySelector('#impResult');
          if (out2) out2.innerHTML = '<strong style="color:#1c7a4d">تم الاستيراد: ' + App.esc(res.text) + '</strong>';
          App.toast('تم الاستيراد: ' + res.text);
        }, mode === 'replace' ? 'استبدل' : 'أضف');
      };
      reader.readAsText(f);
    });
  };

  function applyImport(d, mode) {
    var cur = App.DB();
    var target = mode === 'replace' ? App.blank() : cur;
    var added = [];

    if (mode === 'replace') {
      if (d.settings && typeof d.settings === 'object') {
        var subj = Array.isArray(d.settings.subjects) && d.settings.subjects.length ? d.settings.subjects : null;
        target.settings = {
          academyName: d.settings.academyName || App.blank().settings.academyName,
          subjects: subj || App.blank().settings.subjects
        };
      }
      target.seeded = true;
    }

    TABLES.forEach(function (t) {
      var key = t[0];
      if (!Array.isArray(d[key])) return;
      if (mode === 'replace') {
        target[key] = d[key].map(sanitize);
        added.push([d[key].length, t[1]]);
      } else {
        var ids = {};
        target[key].forEach(function (r) { ids[r.id] = 1; });
        var n = 0;
        d[key].forEach(function (r) {
          var rec = sanitize(r);
          if (!ids[rec.id]) { target[key].push(rec); ids[rec.id] = 1; n++; }
        });
        added.push([n, t[1]]);
      }
    });

    App.setDB(target);
    App.save();
    var text = added.filter(function (a) { return a[0] > 0; })
      .map(function (a) { return a[0] + ' ' + a[1]; }).join('، ');
    return { text: text || 'مفيش سجلات جديدة' };
  }

  function sanitize(r) {
    var o = (r && typeof r === 'object') ? r : {};
    if (!o.id) o.id = App.uid('imp');
    if (typeof o.name === 'string') o.name = o.name.trim();
    return o;
  }

  App.reportState = state;
})();

/* ============ وضع السحابة: دخول + مزامنة + صلاحيات ============ */
(function () {
  'use strict';

  var KEY = 'edara_cloud_session';
  var CLOUD_TABLES = ['students', 'teachers', 'groups', 'attendance', 'teacherEvals', 'studentEvals',
    'payments', 'hifz', 'plans', 'complaints', 'makeup', 'initialAssessments',
    'parentLogs', 'certificates', 'dismissedAlerts', 'deletions'];

  var state = { url: '', token: '', user: null, busy: false, lastSync: null, error: '' };

  /* ---------- إعدادات ---------- */
  function cfg() {
    var s = App.settings();
    var c = (s && s.cloud) || {};
    if (!c.url && window.EDARA_API_URL) return { url: window.EDARA_API_URL };
    if (c.url === 'off') return {};
    return c;
  }
  function isEnabled() { return !!cfg().url; }
  function apiBase() { return String(cfg().url || '').replace(/\/+$/, ''); }
  function isLoggedIn() { return !!state.token && !!state.user; }
  function role() { return state.user ? state.user.role : null; }

  function saveSession() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ token: state.token, user: state.user }));
    } catch (e) {}
  }
  function loadSession() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && d.token && d.user) { state.token = d.token; state.user = d.user; }
    } catch (e) {}
  }
  function clearSession() {
    state.token = ''; state.user = null;
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  /* ---------- نداءات ---------- */
  function request(path, opts, retries) {
    opts = opts || {};
    var headers = { 'content-type': 'application/json' };
    if (state.token) headers.authorization = 'Bearer ' + state.token;
    var left = (typeof retries === 'number') ? retries : 2;
    return fetch(apiBase() + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { status: res.status, data: data };
      });
    }).catch(function (err) {
      if (left > 0) {
        return new Promise(function (r) { setTimeout(r, 500); }).then(function () {
          return request(path, opts, left - 1);
        });
      }
      return { status: 0, data: { error: 'network' } };
    });
  }

  function login(username, password) {
    state.error = '';
    return request('/api/login', { method: 'POST', body: { username: username, password: password } })
      .then(function (r) {
        if (r.status !== 200 || !r.data.token) {
          var d = r.data || {};
          if (r.status === 0) state.error = 'مفيش اتصال بالخادم — اتأكدي من الإنترنت';
          else if (d.error === 'locked') {
            state.error = 'محاولات دخول كتير على الحساب ده. استني ' + (d.retryAfter || 60) + ' ثانية وحاولي تاني.';
          } else if (d.error === 'bad_credentials') {
            state.error = 'اليوزر أو الباسورد غلط' + (d.attempts ? ' (محاولة ' + d.attempts + ' من 5)' : '');
          } else state.error = 'تعذّر الدخول، جرّبي تاني';
          return false;
        }
        state.token = r.data.token;
        state.user = r.data.user;
        saveSession();
        return afterLoginSync();
      });
  }

  /* الأمثلة التجريبية (sample: true) مش بيانات حقيقية: مش بترحّل ومش بتتحسب */
  function realRows(arr) {
    return (arr || []).filter(function (r) { return r && !r.sample; });
  }

  function hasLocalData() {
    var DB = App.DB();
    return ['students', 'teachers', 'groups', 'attendance', 'payments', 'hifz', 'plans',
      'complaints', 'makeup', 'initialAssessments', 'parentLogs', 'certificates']
      .some(function (t) { return realRows(DB[t]).length > 0; });
  }

  function localPayload() {
    var DB = App.DB(), out = {};
    CLOUD_TABLES.forEach(function (t) { out[t] = realRows(DB[t]); });
    return out;
  }

  /* أول دخول: مين مصدر الحقيقة؟ السيرفر ولا الجهاز؟ */
  function afterLoginSync() {
    return request('/api/data').then(function (r) {
      var serverHas = r.status === 200 && r.data.tables &&
        CLOUD_TABLES.some(function (t) { return (r.data.tables[t] || []).length > 0; });
      var localHas = hasLocalData();
      var samplesOnly = !localHas && !!(App.DB().students || []).concat(App.DB().teachers || []).concat(App.DB().groups || []).some(function (r) { return r && r.sample; });
      if (samplesOnly) return pull(true);
      if (!serverHas && localHas) {
        return migrate(localPayload()).then(function () { return pull(false); });
      }
      if (!localHas) return pull(true);
      if (!serverHas && !localHas) return true;
      /* الاتنين فيهم بيانات → اختيار صريح */
      return new Promise(function (resolve) {
        App.openModal({
          title: 'فيه بيانات في الاتنين',
          body: '<p style="font-size:15px">على الجهاز ده فيه بيانات، وعلى السيرفر كمان فيه بيانات. تحبي نفتح بيانات السيرفر (بيانات الجهاز هتتغيّر وتتبدّل ببيانات السيرفر)، ولا نرفع بيانات الجهاز للسيرفر؟</p>' +
            '<p class="mini">لو اخترتِ «بيانات السيرفر»، سجلات الجهاز اللي مش على السيرفر هتتشال من على الجهاز — القرار ده بتاخديه بنفسك. خدي نسخة احتياطية الأول من شاشة «النسخ الاحتياطي».</p>',
          footer: '<button class="btn" id="useServer">افتحي بيانات السيرفر</button>' +
                  '<button class="btn btn-primary" id="useLocal">ارفعي بيانات الجهاز</button>',
          onMount: function (root) {
            root.querySelector('#useServer').addEventListener('click', function () {
              App.closeModal(); pull(true).then(function () { resolve(true); });
            });
            root.querySelector('#useLocal').addEventListener('click', function () {
              App.closeModal();
              migrate(localPayload()).then(function () { return pull(true); }).then(function () { resolve(true); });
            });
          }
        });
      });
    });
  }

  function doLogout(wipeLocal) {
    var t = state.token;
    clearSession();
    if (wipeLocal) {
      try { App.setDB(App.blank()); App.saveLocalOnly(); } catch (e) {}
    }
    var done = function () { location.reload(); };
    if (!t) { done(); return; }
    var call = request('/api/logout', { method: 'POST' }, 0);
    Promise.race([call, new Promise(function (r) { setTimeout(r, 1500); })]).then(done, done);
  }

  function logout() {
    App.openModal({
      title: 'تسجيل الخروج',
      body: '<p style="font-size:15.5px">تحبي تمسحي بيانات الجهاز كمان؟</p>' +
        '<p class="mini">النظام عمره ما بيمسح بياناتك من نفسه. المسح هنا يدوي بقرارك. لو البيانات اترحّلت للسيرفر، مسحها من الجهاز آمن — ولو مش متأكدة، سيبها.</p>',
      footer: '<button class="btn" data-modal-close>إلغاء</button>' +
              '<button class="btn btn-primary" id="lgKeep">خروج وأسيب البيانات</button>' +
              '<button class="btn btn-danger" id="lgWipe">خروج وامسح بيانات الجهاز</button>',
      onMount: function (root) {
        root.querySelector('#lgKeep').addEventListener('click', function () { App.closeModal(); doLogout(false); });
        root.querySelector('#lgWipe').addEventListener('click', function () {
          App.openModal({
            title: 'تأكيد المسح',
            body: '<p style="font-size:15.5px">متأكدة؟ بيانات الجهاز هتتمسح نهائيًا ومش هترجع إلا من نسخة احتياطية.</p>',
            footer: '<button class="btn" data-modal-close>رجوع</button>' +
                    '<button class="btn btn-danger" id="lgYes">امسحي واخرجي</button>',
            onMount: function (r2) {
              r2.querySelector('#lgYes').addEventListener('click', function () { App.closeModal(); doLogout(true); });
            }
          });
        });
      }
    });
  }

  /* ---------- مزامنة ----------
     القاعدة: مفيش حذف تلقائي لبيانات الجهاز.
     الافتراضي «دمج»: سجلات السيرفر بتيجي، وأي سجل موجود على الجهاز وبس بيفضل مكانه.
     الاستبدال الكامل (replaceAll) بيحصل بس لما صاحبة الأكاديمية تختاره بنفسها. */
  function mergeRows(local, remote) {
    var map = {}, order = [];
    (local || []).forEach(function (r) {
      if (!r || !r.id) return;
      if (!map[r.id]) order.push(r.id);
      map[r.id] = r;
    });
    (remote || []).forEach(function (r) {
      if (!r || !r.id) return;
      if (!map[r.id]) order.push(r.id);
      map[r.id] = r;
    });
    return order.map(function (id) { return map[id]; });
  }

  function pull(replaceAll) {
    return request('/api/data').then(function (r) {
      if (r.status === 401) { clearSession(); return false; }
      if (r.status !== 200 || !r.data.tables) return false;
      var DB = App.DB();
      CLOUD_TABLES.forEach(function (t) {
        if (!Array.isArray(r.data.tables[t])) return;
        DB[t] = replaceAll ? r.data.tables[t] : mergeRows(DB[t], r.data.tables[t]);
      });
      if (App.applyTombstones) App.applyTombstones(DB);
      state.lastSync = new Date();
      App.saveLocalOnly();
      return true;
    });
  }

  var pushTimer = null;
  function schedulePush() {
    if (!isEnabled() || !isLoggedIn()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushNow(); }, 900);
  }

  var WRITE_BY_ROLE = {
    owner: CLOUD_TABLES,
    supervisor: CLOUD_TABLES.filter(function (t) { return t !== 'payments'; }).concat(['deletions']),
    accountant: ['payments', 'deletions'],
    teacher: ['attendance', 'hifz', 'plans', 'initialAssessments', 'makeup', 'studentEvals', 'deletions']
  };

  function pushNow() {
    if (!isEnabled() || !isLoggedIn()) return Promise.resolve(false);
    var DB = App.DB();
    var payload = {};
    var allowed = WRITE_BY_ROLE[role()] || [];
    CLOUD_TABLES.forEach(function (t) {
      if (allowed.indexOf(t) > -1 && Array.isArray(DB[t])) {
        payload[t] = (t === 'deletions') ? DB[t] : realRows(DB[t]);
      }
    });
    state.busy = true;
    return request('/api/push', { method: 'POST', body: { tables: payload } })
      .then(function (r) {
        state.busy = false;
        if (r.status === 401) {
          clearSession();
          state.error = (r.data && r.data.error === 'session_idle')
            ? 'جلستك اتقفلت بعد ٧ أيام من غير استخدام — سجّلي الدخول تاني'
            : 'الجلسة اتقفلت (٧ أيام خمول أو ٣٠ يوم حد أقصى) — سجّلي الدخول تاني';
          try { localStorage.setItem('edara_session_note', state.error); } catch (e) {}
          return false;
        }
        state.lastSync = new Date();
        if (r.data && r.data.rejected && r.data.rejected.length) {
          state.rejected = r.data.rejected.length;
        }
        return true;
      })
      .catch(function () { state.busy = false; return false; });
  }

  /* ---------- شاشة الدخول ---------- */
  function renderLogin(root) {
    var body =
      '<div class="card" style="max-width:420px;margin:6vh auto 0">' +
      '<div style="text-align:center;margin-bottom:14px">' +
        '<div class="brand-mark" style="margin:0 auto 10px">إ</div>' +
        '<div style="font-size:18px;font-weight:700;color:#0f2a4d">' + App.esc(App.academyName()) + '</div>' +
        '<div class="mini">تسجيل الدخول للنظام</div></div>' +
      '<div class="field"><label for="lgUser">اسم المستخدم</label>' +
        '<input class="input" id="lgUser" autocomplete="username" placeholder="اسم المستخدم"></div>' +
      '<div class="field"><label for="lgPass">كلمة المرور</label>' +
        '<input class="input" id="lgPass" type="password" autocomplete="current-password" placeholder="كلمة المرور"></div>' +
      (state.error ? '<div class="badbox" style="margin-bottom:10px">' + App.esc(state.error) + '</div>' : '') +
      ((function () { try { var n = localStorage.getItem('edara_session_note'); if (n) { localStorage.removeItem('edara_session_note'); return '<div class="warnbox" style="margin-bottom:10px">' + App.esc(n) + '</div>'; } } catch (e) {} return ''; })()) +
      '<button class="btn btn-primary btn-block" id="lgBtn">دخول</button>' +
      '<div class="mini" style="text-align:center;margin-top:10px">لو مش عارفة بيانات الدخول، كلّمي صاحبة الأكاديمية.</div>' +
      '<div class="mini" style="text-align:center;margin-top:4px">الجلسة بتفضل مفتوحة ٣٠ يوم، وبتتقفل تلقائي بعد ٧ أيام من غير استخدام.</div>' +
      '</div>';

    root.innerHTML = body;
    var btn = root.querySelector('#lgBtn');
    var doLogin = function () {
      var u = root.querySelector('#lgUser').value.trim();
      var p = root.querySelector('#lgPass').value;
      if (!u || !p) { App.toast('اكتبي اليوزر والباسورد'); return; }
      btn.textContent = 'بندخل…';
      btn.disabled = true;
      login(u, p).then(function (ok) {
        btn.textContent = 'دخول'; btn.disabled = false;
        if (ok) { App.toast('أهلًا ' + (state.user.name || '')); App.afterLogin(); }
        else { renderLogin(document.getElementById('app')); }
      });
    };
    btn.addEventListener('click', doLogin);
    root.querySelector('#lgPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
  }

  /* ---------- لوحة حالة النظام (للمالكة) ---------- */
  var TBL_LABEL = {
    students: 'الطالبات', teachers: 'المعلمات', groups: 'الحلقات', attendance: 'الحضور',
    teacherEvals: 'تقييم المعلمات', studentEvals: 'تقييم الطالبات', payments: 'المدفوعات',
    hifz: 'الحفظ', plans: 'الخطط', complaints: 'الشكاوى', makeup: 'التعويضات',
    initialAssessments: 'التقييم المبدئي', parentLogs: 'تواصل أولياء الأمور',
    certificates: 'الشهادات', dismissedAlerts: 'تنبيهات مغلقة'
  };
  var ACTION_LABEL = {
    login: 'دخول ناجح', login_failed: 'محاولة فاشلة', user_create: 'إنشاء حساب',
    user_update: 'تعديل حساب', restore: 'استعادة نسخة', push: 'رفع بيانات'
  };

  function fmtTime(iso) {
    try {
      var d = new Date(iso);
      var p = function (n) { return (n < 10 ? '0' : '') + n; };
      return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    } catch (e) { return iso; }
  }

  function loadSystemPanels(root) {
    var stats = root.querySelector('#sysStats');
    request('/api/stats').then(function (r) {
      if (!stats) return;
      if (r.status !== 200 || !r.data.records) { stats.innerHTML = 'تعذّر جلب الأرقام'; return; }
      var d = r.data, total = 0;
      var rows = Object.keys(TBL_LABEL).map(function (t) {
        var n = d.records[t] || 0; total += n;
        return '<div class="kv"><span>' + TBL_LABEL[t] + '</span><b style="font-variant-numeric:tabular-nums">' + n + '</b></div>';
      }).join('');
      stats.innerHTML = '<div class="kv"><span><b>إجمالي السجلات</b></span><b>' + total + '</b></div>' + rows +
        '<div class="kv"><span>حسابات الدخول</span><b>' + d.users + '</b></div>' +
        '<div class="kv"><span>جلسات مفتوحة</span><b>' + d.sessions + '</b></div>' +
        '<div class="mini" style="margin-top:6px">آخر تحديث: ' + fmtTime(d.serverTime) + '</div>';
    });

    var audit = root.querySelector('#sysAudit');
    request('/api/audit').then(function (r) {
      if (!audit) return;
      var evs = (r.data && r.data.events) || [];
      if (r.status !== 200) { audit.innerHTML = 'تعذّر جلب السجل'; return; }
      if (!evs.length) { audit.innerHTML = 'مفيش محاولات مسجّلة.'; return; }
      audit.innerHTML = evs.slice(0, 12).map(function (e) {
        var bad = e.action === 'login_failed';
        var det = String(e.detail || '');
        if (e.action === 'push' || e.action === 'restore') det = '';
        else if (det.length > 40) det = det.slice(0, 40) + '…';
        return '<div class="kv"><span style="color:' + (bad ? '#b42318' : '#067647') + ';overflow-wrap:anywhere">' +
          (ACTION_LABEL[e.action] || e.action) + (det ? ' · ' + App.esc(det) : '') + '</span>' +
          '<span class="mini">' + fmtTime(e.at) + '</span></div>';
      }).join('') + '<div class="mini" style="margin-top:6px">آخر ' + Math.min(12, evs.length) + ' من ' + evs.length + ' حدث.</div>';
    });

    var sess = root.querySelector('#sysSessions');
    request('/api/sessions').then(function (r) {
      if (!sess) return;
      var list = (r.data && r.data.sessions) || [];
      if (r.status !== 200) { sess.innerHTML = 'تعذّر جلب الجلسات'; return; }
      if (!list.length) { sess.innerHTML = 'مفيش جلسات مفتوحة.'; return; }
      sess.innerHTML = list.map(function (x) {
        return '<div class="kv"><span>' + App.esc(x.name || x.username || x.user_id) + ' · ' + x.n + ' جلسة</span>' +
          '<button class="btn btn-sm btn-ghost" data-revoke="' + App.esc(x.user_id) + '">إلغاء الجلسات</button></div>';
      }).join('');
      sess.querySelectorAll('[data-revoke]').forEach(function (b) {
        b.addEventListener('click', function () {
          var uid = b.getAttribute('data-revoke');
          App.confirmBox('هتطلع كل الأجهزة المفتوحة على الحساب ده. تحبي نكمل؟', function () {
            request('/api/revoke-sessions', { method: 'POST', body: { userId: uid } }).then(function (res) {
              App.toast(res.status === 200 ? 'اتلغت ' + (res.data.removed || 0) + ' جلسة' : 'تعذّر الإلغاء');
              loadSystemPanels(root);
            });
          }, 'إلغاء الجلسات');
        });
      });
    });
  }

  /* ---------- إدارة المستخدمين (للمالكة) ---------- */
  function renderUsers(root) {
    request('/api/users').then(function (r) {
      var users = (r.data && r.data.users) || [];
      var html = '<div class="page-head"><div><div class="page-title">حسابات النظام</div>' +
        '<div class="page-sub">' + users.length + ' حساب · كل دور بيشوف بياناته بس</div></div></div>';
      html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:8px">إضافة / تعديل حساب</div>' +
        '<p class="mini" style="margin-bottom:10px">كتابة يوزر موجود + كلمة سر جديدة = <b>تغيير كلمة السر</b> للحساب ده (من غير ما يتغير دوره). يوزر جديد = حساب جديد.</p>' +
        '<div class="grid-2">' +
        '<div class="field"><label for="uName">اسم المستخدم</label><input class="input" id="uName" placeholder="مثال: super"></div>' +
        '<div class="field"><label for="uPass">كلمة المرور</label><input class="input" id="uPass" placeholder="8 حروف على الأقل"></div>' +
        '</div>' +
        '<div class="grid-2">' +
        '<div class="field"><label for="uFull">الاسم الظاهر</label><input class="input" id="uFull" placeholder="مثال: أ. هدى"></div>' +
        '<div class="field"><label for="uRole">الدور</label><select class="select" id="uRole">' +
        '<option value="supervisor">مشرفة</option><option value="teacher">معلمة</option>' +
        '<option value="accountant">محاسبة</option><option value="owner">صاحبة الأكاديمية</option></select></div>' +
        '</div>' +
        '<div class="field"><label for="uTeacher">ربط بحساب معلمة موجودة (للدور «معلمة»)</label>' +
        '<select class="select" id="uTeacher"><option value="">—</option>' +
        App.DB().teachers.map(function (t) { return '<option value="' + t.id + '">' + App.esc(t.name) + '</option>'; }).join('') +
        '</select></div>' +
        '<button class="btn btn-primary btn-block" id="uSave">حفظ الحساب</button></div>';

      html += '<div class="list">';
      users.forEach(function (u) {
        var roleName = { owner: 'صاحبة الأكاديمية', supervisor: 'مشرفة', teacher: 'معلمة', accountant: 'محاسبة' }[u.role] || u.role;
        var self = state.user && state.user.id === u.id;
        html += '<div class="row"><div class="row-main"><div><div class="row-title">' + App.esc(u.name || u.username) + '</div>' +
          '<div class="row-meta"><span dir="ltr">' + App.esc(u.username) + '</span><span>' + roleName + '</span>' +
          (u.active ? '' : '<span>موقوف</span>') + '</div></div></div>' +
          (self ? '<span class="mini">حسابك</span>' :
            '<button class="icon-btn danger" data-deluser="' + App.esc(u.id) + '" aria-label="حذف الحساب">🗑</button>') +
          '</div>';
      });
      html += '</div>';

      html += '<div class="card" style="margin-top:12px"><div class="section-title" style="margin-bottom:8px">حالة قاعدة البيانات على السيرفر</div>' +
        '<div id="sysStats" class="mini">بنجيب الأرقام…</div></div>';
      html += '<div class="card" style="margin-top:12px"><div class="section-title" style="margin-bottom:8px">آخر محاولات الدخول</div>' +
        '<div id="sysAudit" class="mini">بنجيب السجل…</div></div>';
      html += '<div class="card" style="margin-top:12px"><div class="section-title" style="margin-bottom:8px">الجلسات المفتوحة</div>' +
        '<div id="sysSessions" class="mini">بنجيب الجلسات…</div>' +
        '<div class="mini" style="margin-top:8px">الجلسة بتقعد ٣٠ يوم وبتتجدد تلقائيًا مع كل استخدام. «إلغاء الجلسات» بيطلّع الحساب من كل الأجهزة.</div></div>';

      root.innerHTML = html;
      loadSystemPanels(root);
      root.querySelectorAll('[data-deluser]').forEach(function (b) {
        b.addEventListener('click', function () {
          var uid = b.getAttribute('data-deluser');
          App.confirmBox('حذف الحساب ده نهائيًا؟ الجلسات المفتوحة بتاعته هتتقفل.', function () {
            request('/api/users/delete', { method: 'POST', body: { userId: uid } }).then(function (res) {
              App.toast(res.status === 200 ? 'اتحذف الحساب' : 'تعذّر الحذف');
              renderUsers(root);
            });
          }, 'احذفي الحساب');
        });
      });
      root.querySelector('#uSave').addEventListener('click', function () {
        var body = {
          username: root.querySelector('#uName').value.trim(),
          password: root.querySelector('#uPass').value,
          name: root.querySelector('#uFull').value.trim(),
          role: root.querySelector('#uRole').value,
          teacherId: root.querySelector('#uTeacher').value || null
        };
        if (!body.username) { App.toast('اكتبي اسم المستخدم'); return; }
        var me = state.user || {};
        if (me.username && body.username.toLowerCase() === String(me.username).toLowerCase()) {
          /* تعديل حسابك إنتي: الدور وربط المعلمة بيفضلوا زي ما هما */
          body.role = me.role;
          body.teacherId = me.teacherId || null;
          if (!body.password) App.toast('تعديل حسابك — الدور محفوظ زي ما هو');
        }
        request('/api/users', { method: 'POST', body: body }).then(function (res) {
          if (res.status === 200) { App.toast('تم حفظ الحساب'); renderUsers(root); }
          else if (res.data && res.data.error === 'cannot_change_own_role') App.toast('مش مسموح تغيّري دور حسابك إنتي');
          else App.toast(res.data && res.data.error === 'weak_password' ? 'كلمة المرور قصيرة (٨ حروف على الأقل)' : 'تعذّر الحفظ');
        });
      });
    });
  }

  /* ---------- نسخة احتياطية من السيرفر ---------- */
  function downloadServerBackup() {
    return request('/api/backup').then(function (r) {
      if (r.status !== 200 || !r.data || !r.data.tables) {
        App.toast(r.status === 403 ? 'النسخة من السيرفر للمالكة بس' : 'تعذّر تنزيل النسخة');
        return false;
      }
      App.download('edara-server-backup-' + App.todayISO() + '.json', JSON.stringify(r.data, null, 2), 'application/json');
      App.toast('تم تنزيل نسخة السيرفر');
      return true;
    });
  }

  /* ---------- ترحيل البيانات المحلية للسيرفر ---------- */
  function migrate(localTables) {
    var payload = {};
    Object.keys(localTables).forEach(function (t) {
      if (CLOUD_TABLES.indexOf(t) > -1 && Array.isArray(localTables[t])) payload[t] = realRows(localTables[t]);
    });
    return request('/api/push', { method: 'POST', body: { tables: payload } }).then(function (r) {
      return request('/api/data').then(function (after) {
        var counts = {};
        Object.keys(payload).forEach(function (t) {
          counts[t] = {
            before: payload[t].length,
            after: (after.data && after.data.tables && after.data.tables[t] || []).length
          };
        });
        return { ok: r.status === 200, rejected: (r.data && r.data.rejected) || [], counts: counts };
      });
    });
  }

  /* ---------- تحذير قبل انتهاء الجلسة بالخمول ---------- */
  function checkSession() {
    if (!isLoggedIn()) return;
    request('/api/me').then(function (r) {
      if (r.status !== 200 || !r.data.session) return;
      var idle = new Date(r.data.session.idleExpiresAt).getTime() - Date.now();
      if (idle > 0 && idle < 24 * 3600 * 1000) {
        var hrs = Math.max(1, Math.round(idle / 3600000));
        App.toast('جلستك هتقفل بعد ' + hrs + ' ساعة من غير استخدام');
      }
    });
  }

  /* ---------- الصلاحيات في الواجهة ---------- */
  var ROUTE_TABLE = {
    students: 'students', teachers: 'teachers', groups: 'groups', attendance: 'attendance',
    evals: 'teacherEvals', payments: 'payments', hifz: 'hifz', plans: 'plans',
    assessment: 'initialAssessments', complaints: 'complaints', makeup: 'makeup',
    parents: 'parentLogs', alerts: null, analytics: null, reports: null,
    settings: 'owner', backup: 'owner', users: 'owner'
  };

  function canSee(route) {
    if (!isEnabled() || !isLoggedIn()) return true;
    var need = ROUTE_TABLE[route];
    if (need === null || need === undefined) return true;
    if (need === 'owner') return role() === 'owner';
    var r = role();
    if (r === 'owner') return true;
    if (r === 'supervisor') return need !== 'payments';
    if (r === 'accountant') return ['payments', 'students', 'teachers', 'groups'].indexOf(need) > -1;
    if (r === 'teacher') {
      return ['students', 'groups', 'attendance', 'hifz', 'plans', 'initialAssessments',
        'makeup', 'studentEvals', 'certificates', 'teacherEvals'].indexOf(need) > -1;
    }
    return false;
  }

  function applyRoleToNav() {
    document.querySelectorAll('[data-route]').forEach(function (b) {
      var r = b.getAttribute('data-route');
      if (!canSee(r)) b.classList.add('hidden');
      else b.classList.remove('hidden');
    });
  }

  window.Cloud = {
    state: state,
    isEnabled: isEnabled, isLoggedIn: isLoggedIn, role: role,
    apiBase: apiBase, cfg: cfg,
    login: login, logout: logout, pull: pull, pushNow: pushNow,
    schedulePush: schedulePush, loadSession: loadSession, clearSession: clearSession,
    renderLogin: renderLogin, renderUsers: renderUsers, migrate: migrate, mergeRows: mergeRows, realRows: realRows,
    downloadServerBackup: downloadServerBackup,
    canSee: canSee, applyRoleToNav: applyRoleToNav, checkSession: checkSession,
    request: request
  };
})();

/* ============ الإعدادات ============ */
(function () {
  'use strict';

  App.ROUTES.users = function (root) {
    if (!window.Cloud || !Cloud.isLoggedIn()) {
      root.innerHTML = '<div class="empty"><strong>محتاج تسجيل دخول</strong>حسابات النظام بتتدار من وضع السحابة.</div>';
      return;
    }
    Cloud.renderUsers(root);
  };

  App.ROUTES.settings = function (root) {
    var st = App.settings();

    var html = '<div class="page-head"><div><div class="page-title">الإعدادات</div>' +
      '<div class="page-sub">اسم الأكاديمية والمجالات الدراسية</div></div></div>';

    html += '<div class="card" style="margin-bottom:12px">' +
      '<div class="field" style="margin-bottom:0"><label for="setName">اسم الأكاديمية</label>' +
      '<input class="input" id="setName" value="' + App.esc(st.academyName || '') + '" placeholder="اسم الأكاديمية">' +
      '<div class="mini" style="margin-top:6px">بيظهر في عنوان النظام فوق.</div></div></div>';

    html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:10px">المجالات والمواد</div>' +
      '<div id="subjList">' + (st.subjects || []).map(function (sj, i) {
        return '<div class="kv"><span>' + App.esc(sj) + '</span>' +
          '<button class="icon-btn danger" data-del-subj="' + i + '" aria-label="حذف">🗑</button></div>';
      }).join('') + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
        '<input class="input" id="newSubj" placeholder="أضيفي مجال جديد" style="flex:1">' +
        '<button class="btn" id="addSubj">إضافة</button></div>' +
      '<div class="mini" style="margin-top:8px">أي أكاديمية تقدر تعدّل المجالات دي وتستخدم النظام.</div></div>';

    html += '<div class="card" style="margin-bottom:12px"><button class="btn btn-primary btn-block" id="saveSettings">حفظ الإعدادات</button></div>';

    var c = (st.cloud || {});
    var logged = window.Cloud && Cloud.isLoggedIn();
    html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:8px">وضع السحابة (دخول ومزامنة)</div>' +
      '<p class="small muted" style="margin-bottom:10px">لو النظام متصل بسيرفر، كل البيانات بتتحفظ على السيرفر وكل دور بيشوف اللي يخصه. من غير الرابط ده النظام بيشتغل محلي زي الأول.</p>' +
      '<div class="field"><label for="cloudUrl">رابط الخادم</label>' +
        '<input class="input" id="cloudUrl" dir="ltr" value="' + App.esc(c.url || '') + '" placeholder="https://edara-api.xxxx.workers.dev"></div>' +
      '<div class="btn-row"><button class="btn btn-sm" id="saveCloud">حفظ الرابط</button>' +
      (c.url ? '<button class="btn btn-sm btn-ghost" id="clearCloud">تعطيل وضع السحابة</button>' : '') +
      '</div>' +
      (logged
        ? '<div class="okbox" style="margin-top:10px">داخل باسم: <b>' + App.esc(Cloud.state.user.name || Cloud.state.user.username) + '</b> · الدور: ' +
          App.esc({ owner: 'صاحبة الأكاديمية', supervisor: 'مشرفة', teacher: 'معلمة', accountant: 'محاسبة' }[Cloud.role()] || Cloud.role()) +
          '</div><button class="btn btn-sm btn-danger btn-block" id="logoutBtn" style="margin-top:8px">تسجيل الخروج</button>'
        : (c.url ? '<div class="warnbox" style="margin-top:10px">مش مسجّل دخول.</div><button class="btn btn-sm btn-primary btn-block" id="toLogin" style="margin-top:8px">تسجيل الدخول</button>' : '')) +
      '</div>';

    if (logged && Cloud.role() === 'owner') {
      html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:8px">ترحيل البيانات المحلية للسيرفر</div>' +
        '<p class="small muted" style="margin-bottom:10px">يرفع كل البيانات اللي على الجهاز ده للسيرفر ويقارن الأعداد قبل وبعد.</p>' +
        '<button class="btn btn-sm btn-primary btn-block" id="migrateBtn">ابدأ الترحيل</button>' +
        '<div id="migrateOut" class="mini" style="margin-top:8px"></div></div>';
    }

    var _db = App.DB();
    var _localRows = ['students','teachers','groups','attendance','payments','hifz','plans',
      'complaints','makeup','initialAssessments','parentLogs','certificates'].reduce(function (n, t) {
      return n + (_db[t] || []).length;
    }, 0);
    html += '<div class="card" style="margin-bottom:12px"><div class="section-title" style="margin-bottom:8px">بيانات الجهاز</div>' +
      '<div class="kv"><span>سجلات محفوظة على الجهاز ده</span><b>' + _localRows + '</b></div>' +
      '<div class="mini" style="margin:8px 0 10px">النظام عمره ما بيمسح بياناتك من نفسه — لا بعد الترحيل ولا بعد الدخول. المسح هنا يدوي بقرارك، والأفضل تعمليه بعد ما تتأكدي إن البيانات على السيرفر.</div>' +
      '<button class="btn btn-sm btn-danger btn-block" id="wipeLocal">امسحي بيانات الجهاز</button></div>';

    html += '<div class="card"><div class="section-title" style="margin-bottom:8px">استيراد بيانات</div>' +
      '<p class="small muted" style="margin-bottom:10px">لو عندك ملف بيانات جاهز (JSON) تقدري تدخليه هنا بدل الكتابة بالإيد.</p>' +
      App.importWidgetHtml() + '</div>';

    root.innerHTML = html;

    root.querySelectorAll('[data-del-subj]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-del-subj'));
        var DB2 = App.DB();
        DB2.settings.subjects.splice(i, 1);
        App.save(); App.rerender(); App.toast('تم حذف المجال');
      });
    });
    root.querySelector('#addSubj').addEventListener('click', function () {
      var v = root.querySelector('#newSubj').value.trim();
      if (!v) { App.toast('اكتبي اسم المجال'); return; }
      var DB2 = App.DB();
      if (DB2.settings.subjects.indexOf(v) > -1) { App.toast('المجال موجود بالفعل'); return; }
      DB2.settings.subjects.push(v);
      App.save(); App.rerender(); App.toast('تمت الإضافة');
    });
    App.wireImport(root);

    var sc = root.querySelector('#saveCloud');
    if (sc) sc.addEventListener('click', function () {
      var DB2 = App.DB();
      if (!DB2.settings.cloud) DB2.settings.cloud = {};
      DB2.settings.cloud.url = root.querySelector('#cloudUrl').value.trim();
      App.saveLocalOnly(); App.toast('تم حفظ الرابط'); location.reload();
    });
    var cc = root.querySelector('#clearCloud');
    if (cc) cc.addEventListener('click', function () {
      var DB2 = App.DB();
      DB2.settings.cloud = { url: '' };
      if (window.Cloud) Cloud.clearSession();
      App.saveLocalOnly(); App.toast('اتعطّل وضع السحابة'); location.reload();
    });
    var lb = root.querySelector('#logoutBtn');
    if (lb) lb.addEventListener('click', function () { Cloud.logout(); });
    var tl = root.querySelector('#toLogin');
    if (tl) tl.addEventListener('click', function () { Cloud.renderLogin(document.getElementById('app')); });
    var mb = root.querySelector('#migrateBtn');
    if (mb) mb.addEventListener('click', function () {
      var DB2 = App.DB();
      var payload = {};
      ['students','teachers','groups','attendance','teacherEvals','studentEvals','payments',
       'hifz','plans','complaints','makeup','initialAssessments','parentLogs','certificates','dismissedAlerts']
        .forEach(function (t) { payload[t] = DB2[t] || []; });
      mb.disabled = true; mb.textContent = 'بترحّل…';
      Cloud.migrate(payload).then(function (res) {
        mb.disabled = false; mb.textContent = 'ابدأ الترحيل';
        var out = root.querySelector('#migrateOut');
        var lines = Object.keys(res.counts).map(function (t) {
          var x = res.counts[t];
          var ok = x.before === x.after;
          return '<div>' + t + ': قبل ' + x.before + ' · بعد ' + x.after + (ok ? ' ✓' : ' ✗') + '</div>';
        }).join('');
        out.innerHTML = '<div class="' + (res.ok && !res.rejected.length ? 'okbox' : 'badbox') + '">' +
          (res.ok ? 'تم الترحيل' : 'الترحيل فيه مشاكل') +
          (res.rejected.length ? ' · سجلات مرفوضة: ' + res.rejected.length : '') + '</div>' + lines +
          '<div class="mini" style="margin-top:8px">بيانات الجهاز زي ما هي — مفيش حاجة اتمسحت. تقدر ترفعي نفس البيانات تاني ومش هتتكرر (النظام بيحدّث بنفس المعرّف).</div>';
        App.toast('خلص الترحيل');
      });
    });

    var wl = root.querySelector('#wipeLocal');
    if (wl) wl.addEventListener('click', function () {
      App.confirmBox('ده هيمسح كل البيانات المحفوظة على الجهاز ده. لو لسه ما اترحّلتش للسيرفر هتضيع. تحبي نكمل؟', function () {
        App.confirmBox('تأكيد أخير: امسحي بيانات الجهاز نهائيًا؟', function () {
          App.setDB(App.blank());
          App.saveLocalOnly();
          App.toast('اتمسحت بيانات الجهاز');
          location.reload();
        }, 'امسحي نهائيًا');
      }, 'امسحي');
    });

    root.querySelector('#saveSettings').addEventListener('click', function () {
      var DB2 = App.DB();
      DB2.settings.academyName = root.querySelector('#setName').value.trim() || 'نظام إدارة الأكاديمية';
      App.save(); App.rerender(); App.toast('تم حفظ الإعدادات');
    });
  };
})();

/* ============ بدء التشغيل + الأمثلة ============ */
(function () {
  'use strict';

  function seed() {
    var DB = App.DB();
    if (DB.seeded || DB.students.length || DB.teachers.length || DB.groups.length) return;
    var m = App.thisMonth();
    DB.teachers.push({
      id: 'tc-sample', name: 'أ. مريم حسن', phone: '', days: ['sat', 'mon', 'wed'],
      load: '8', status: 'active', notes: 'مثال — امسحيه من الرئيسية', sample: true
    });
    DB.groups.push({
      id: 'gr-sample', name: 'مجموعة تحفيظ أ', teacherId: 'tc-sample', level: 'المستوى الأول',
      days: ['sat', 'mon'], startTime: '17:00', duration: '60', room: 'أونلاين', capacity: '15',
      status: 'on', sample: true
    });
    DB.students.push({
      id: 'st-sample', name: 'سارة أحمد', age: '10', level: 'المستوى الأول',
      teacherId: 'tc-sample', groupId: 'gr-sample', status: 'active', guardian: '',
      fee: '400', startMonth: m, notes: 'مثال — امسحيه من الرئيسية', sample: true
    });
    DB.seeded = true;
    App.save();
  }

  function applyBrand() {
    var el = document.getElementById('brandTitle');
    if (el) el.textContent = App.academyName();
    applyStorageNote();
  }

  function applyStorageNote() {
    var f = document.getElementById('footerStorage');
    if (!f) return;
    var enabled = !!(window.Cloud && Cloud.isEnabled());
    var logged = !!(window.Cloud && Cloud.isLoggedIn());
    f.textContent = !enabled
      ? 'البيانات محفوظة على هذا الجهاز'
      : (logged ? 'البيانات محفوظة على السيرفر وتظهر من أي جهاز'
                : 'بيانات الأكاديمية محفوظة على السيرفر — سجّلي الدخول');
  }

  function start() {
    seed();
    applyBrand();
    if (window.Cloud) {
      Cloud.loadSession();
      if (Cloud.isEnabled() && !Cloud.isLoggedIn()) {
        Cloud.renderLogin(document.getElementById('app'));
        return;
      }
    }
    App.boot();
    if (window.Cloud) {
      Cloud.applyRoleToNav();
      applyStorageNote();
      if (Cloud.isEnabled() && Cloud.isLoggedIn()) {
        Cloud.pull(true).then(function (ok) { if (ok) App.rerender(); });
      }
    }
  }

  window.applyStorageNote = applyStorageNote;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else { start(); }
})();


/* build-marker: edara-ownrole-2026-12-22 */
