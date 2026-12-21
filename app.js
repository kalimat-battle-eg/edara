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
      ['students','teachers','groups','attendance','teacherEvals','studentEvals','payments'].forEach(function (k) {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      return d;
    } catch (e) { return blank(); }
  }

  var DB = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); return true; }
    catch (e) { App.toast('تعذّر الحفظ على الجهاز'); return false; }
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
        closeSheet();
        route(b.getAttribute('data-route'));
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
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  window.App = {
    DB: function () { return DB; },
    setDB: function (d) { DB = d; },
    save: save, uid: uid, esc: esc, toast: toast,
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
          DB2.students = DB2.students.filter(function (x) { return x.id !== s.id; });
          DB2.attendance = DB2.attendance.filter(function (x) { return x.studentId !== s.id; });
          DB2.studentEvals = DB2.studentEvals.filter(function (x) { return x.studentId !== s.id; });
          DB2.payments = DB2.payments.filter(function (x) { return x.studentId !== s.id; });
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
          DB2.teachers = DB2.teachers.filter(function (x) { return x.id !== t.id; });
          DB2.groups.forEach(function (g) { if (g.teacherId === t.id) g.teacherId = ''; });
          DB2.students.forEach(function (s) { if (s.teacherId === t.id) s.teacherId = ''; });
          DB2.teacherEvals = DB2.teacherEvals.filter(function (e) { return e.teacherId !== t.id; });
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
          DB2.groups = DB2.groups.filter(function (x) { return x.id !== g.id; });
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
        DB2.attendance = DB2.attendance.filter(function (a) { return a.date !== state.date; });
        App.save(); App.rerender(); App.toast('تم مسح التسجيل');
      }, 'امسح');
    });
  };

  function setStatus(sid, status, quiet) {
    var DB = App.DB();
    var date = state.date;
    var rec = DB.attendance.filter(function (a) { return a.date === date && a.studentId === sid; })[0];
    if (rec && rec.status === status) {
      DB.attendance = DB.attendance.filter(function (a) { return a !== rec; });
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
            (e.plan ? '<div class="note" style="margin-top:8px"><strong>خطة التطوير:</strong> ' + App.esc(e.plan) + '</div>' : '') +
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
          DB2.teacherEvals = DB2.teacherEvals.filter(function (x) { return x.id !== b.getAttribute('data-del'); });
          App.save(); App.rerender(); App.toast('تم الحذف');
        }, 'احذف');
      });
    });
    root.querySelectorAll('[data-del-s]').forEach(function (b) {
      b.addEventListener('click', function () {
        App.confirmBox('هتمسح التقييم ده؟', function () {
          var DB2 = App.DB();
          DB2.studentEvals = DB2.studentEvals.filter(function (x) { return x.id !== b.getAttribute('data-del-s'); });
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
      '<div class="field"><label for="ePlan">خطة تطوير قصيرة</label>' +
        '<textarea class="textarea" id="ePlan" placeholder="مثال: تدريب على إدارة الوقت + متابعة أسبوعية">' + App.esc(e.plan || '') + '</textarea></div>';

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
          DB2.payments = DB2.payments.filter(function (x) { return x.id !== b.getAttribute('data-delp'); });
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

    var html = '<div class="page-head"><div><div class="page-title">النسخ الاحتياطي</div>' +
      '<div class="page-sub">البيانات محفوظة على هذا الجهاز — خدي نسخة كل فترة</div></div></div>';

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
/* ============ الإعدادات ============ */
(function () {
  'use strict';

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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { seed(); applyBrand(); App.boot(); });
  } else { seed(); applyBrand(); App.boot(); }
})();
