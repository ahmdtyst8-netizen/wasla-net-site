(function () {
  'use strict';
  var LS_AUTH = 'wasla_admin_auth';
  var LS_TOKEN = 'wasla_gh_token';
  var SS_UNLOCK = 'wasla_unlocked';
  var app = document.getElementById('app');

  var host = location.hostname;
  var q = new URLSearchParams(location.search);
  var OWNER = q.get('owner') || (host.endsWith('.github.io') ? host.split('.')[0] : '');
  var REPO = q.get('repo') || (location.pathname.split('/').filter(Boolean)[0] || 'wasla-net-site');

  var ESCMAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESCMAP[c]; }); }
  function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function ls(k, v) {
    if (v === undefined) {
      var raw = localStorage.getItem(k);
      if (raw === null) return null;
      try { return JSON.parse(raw); } catch (e) { return raw; }
    }
    localStorage.setItem(k, JSON.stringify(v));
  }
  function ss(k, v) { if (v === undefined) { try { return sessionStorage.getItem(k) === '1'; } catch (e) { return false; } } sessionStorage.setItem(k, v ? '1' : '0'); }

  async function hashPw(pw, saltB64, iter) {
    var enc = new TextEncoder();
    var salt = Uint8Array.from(atob(saltB64), function (c) { return c.charCodeAt(0); });
    var base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, base, 256);
    return btoa(String.fromCharCode.apply(null, new Uint8Array(bits)));
  }
  async function setPassword(pw) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var saltB64 = btoa(String.fromCharCode.apply(null, salt));
    ls(LS_AUTH, { salt: saltB64, hash: await hashPw(pw, saltB64, 150000), iter: 150000 });
  }
  async function checkPassword(pw) {
    var a = ls(LS_AUTH);
    if (!a) return false;
    return (await hashPw(pw, a.salt, a.iter)) === a.hash;
  }

  function token() { return ls(LS_TOKEN) || ''; }
  function gh(path, opts) {
    opts = opts || {};
    return fetch('https://api.github.com' + path, {
      method: opts.method || 'GET',
      headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    });
  }
  function readFile(path) {
    return gh('/repos/' + OWNER + '/' + REPO + '/contents/' + path + '?ref=main').then(function (r) {
      if (!r.ok) throw new Error(r.body.message || 'تعذّر قراءة الملف');
      var txt = decodeURIComponent(escape(atob(r.body.content.replace(/\n/g, ''))));
      return { text: txt, sha: r.body.sha };
    });
  }
  function writeFile(path, text, sha, message) {
    return gh('/repos/' + OWNER + '/' + REPO + '/contents/' + path, {
      method: 'PUT',
      body: { message: message || ('تحديث ' + path), content: btoa(unescape(encodeURIComponent(text))), sha: sha, branch: 'main' }
    });
  }
  function parseJs(code, name) {
    var w = {};
    try { new Function('window', code)(w); } catch (e) { throw new Error('الملف ' + name + ' فيه خطأ في الصياغة'); }
    return w;
  }

  var PKG_HEADER = '// ═══════════════════════════════════════════════════════════════\n' +
    '//  عدّل الباقات من هنا وبس.\n' +
    '//  غيّر الاسم أو السعر أو المدة، واحفظ الملف (Commit)، والموقع\n' +
    '//  بيتحدّث لوحده في خلال دقيقة تقريبًا.\n' +
    '//  لو سبت السعر فاضي (""), الكارت هيقول "السعر على واتساب".\n' +
    '// ═══════════════════════════════════════════════════════════════\n\n';
  function buildPackages(list) {
    var rows = list.map(function (p) {
      return '  { name: ' + JSON.stringify(String(p.name || '')) + ', price: ' + JSON.stringify(String(p.price || '')) + ', duration: ' + JSON.stringify(String(p.duration || '')) + ' }';
    });
    return PKG_HEADER + 'window.PACKAGES = [\n' + rows.join(',\n') + '\n];\n';
  }
  var SITE_HEADER = '// ═══════════════════════════════════════════════════════════════\n' +
    '//  نصوص الموقع وبيانات الدعم.\n' +
    '//  تقدر تعدّلها من صفحة /admin.html وهي هتتحفظ هنا تلقائيًا.\n' +
    '// ═══════════════════════════════════════════════════════════════\n\n';
  function buildSite(obj) {
    var order = ['site_name', 'site_tagline', 'hero_badge', 'hero_title', 'hero_subtitle', 'support_phone', 'support_whatsapp', 'support_hours', 'support_text', 'footer_note'];
    var lines = order.filter(function (k) { return obj[k] != null; }).map(function (k) { return '  ' + k + ': ' + JSON.stringify(String(obj[k])); });
    return SITE_HEADER + 'window.SITE = {\n' + lines.join(',\n') + '\n};\n';
  }

  function screenSetup() {
    app.innerHTML = '<div class="card" style="max-width:460px;margin:0 auto">' +
      '<h2>إعداد كلمة سر اللوحة</h2>' +
      '<p style="color:var(--muted);font-size:.9rem">أول مرة تفتح اللوحة من الجهاز ده. اختار كلمة سر (8 حروف على الأقل). بتتحفظ مشفّرة على جهازك بس، ومش بتتبعت لأي مكان.</p>' +
      '<div class="field"><label for="p1">كلمة السر</label><input type="password" id="p1" minlength="8"></div>' +
      '<div class="field"><label for="p2">تأكيد كلمة السر</label><input type="password" id="p2" minlength="8"></div>' +
      '<button class="btn btn-block" id="btn-set">حفظ والدخول</button></div>';
    document.getElementById('btn-set').addEventListener('click', function () {
      var p1 = document.getElementById('p1').value, p2 = document.getElementById('p2').value;
      if (p1.length < 8) return toast('كلمة السر لازم 8 حروف على الأقل');
      if (p1 !== p2) return toast('كلمتا السر مش متطابقتين');
      setPassword(p1).then(function () { ss(SS_UNLOCK, true); render(); });
    });
  }

  function screenLogin() {
    app.innerHTML = '<div class="card" style="max-width:420px;margin:0 auto">' +
      '<h2>تسجيل الدخول</h2>' +
      '<div class="field"><label for="p1">كلمة السر</label><input type="password" id="p1"></div>' +
      '<button class="btn btn-block" id="btn-in">دخول</button>' +
      '<p style="font-size:.8rem;color:var(--muted);margin-top:12px">نسيت كلمة السر؟ امسح بيانات الموقع من إعدادات المتصفح وأعد الإعداد.</p></div>';
    document.getElementById('btn-in').addEventListener('click', function () {
      checkPassword(document.getElementById('p1').value).then(function (ok) {
        if (!ok) return toast('كلمة السر غير صحيحة');
        ss(SS_UNLOCK, true); render();
      });
    });
  }

  function screenToken() {
    app.innerHTML = '<div class="card" style="max-width:620px;margin:0 auto">' +
      '<h2>ربط اللوحة بحساب جيت هوب</h2>' +
      '<div class="hint-box" style="margin-bottom:14px">' +
        '<strong>اعمل توكن خاص بالمستودع ده بس (مش التوكن العام):</strong><br>' +
        '1) افتح <span class="mono">github.com/settings/personal-access-tokens/new</span><br>' +
        '2) Repository access ← <strong>Only select repositories</strong> ← <span class="mono">' + esc(REPO) + '</span><br>' +
        '3) Repository permissions ← <strong>Contents: Read and write</strong><br>' +
        '4) Generate token وانسخه هنا.' +
      '</div>' +
      '<div class="field"><label for="tok">التوكن</label><input type="password" id="tok" placeholder="github_pat_..." dir="ltr"></div>' +
      '<button class="btn btn-block" id="btn-tok">حفظ والتوصيل</button>' +
      '<p style="font-size:.82rem;color:var(--muted);margin-top:12px">التوكن بيتخزن على جهازك بس (في متصفحك) ومش بيتحفظ في الموقع. عايز تمسحه؟ اضغط «خروج» فوق.</p></div>';
    document.getElementById('btn-tok').addEventListener('click', function () {
      var t = document.getElementById('tok').value.trim();
      if (!t) return toast('الصق التوكن الأول');
      ls(LS_TOKEN, t);
      gh('/repos/' + OWNER + '/' + REPO).then(function (r) {
        if (!r.ok) { ls(LS_TOKEN, ''); return toast('التوكن مش مقبول: ' + (r.body.message || r.status)); }
        render();
      });
    });
  }

  function screenEditor() {
    app.innerHTML = '<div class="card"><div class="ok-note" id="ok"></div><div class="err-note" id="err"></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
      '<div><strong>المستودع:</strong> <span class="mono">' + esc(OWNER + '/' + REPO) + '</span><br>' +
      '<span style="font-size:.82rem;color:var(--muted)">اتحفظ؟ الموقع هيتحدث خلال دقيقة.</span></div>' +
      '<a class="btn btn-sm btn-ghost" href="./" target="_blank" rel="noopener">فتح الموقع</a></div></div>' +
      '<div class="card"><h2>الباقات</h2><div id="pkg-list"></div>' +
      '<button class="btn btn-ghost btn-sm" id="btn-add" style="margin-top:6px">+ إضافة باقة</button>' +
      '<div style="margin-top:14px"><button class="btn" id="btn-save-pkg">حفظ الباقات</button></div></div>' +
      '<div class="card"><h2>نصوص الموقع وبيانات الدعم</h2><div id="site-fields"></div>' +
      '<div style="margin-top:14px"><button class="btn" id="btn-save-site">حفظ النصوص</button></div></div>' +
      '<div class="card"><h2>الجهاز</h2><p style="font-size:.85rem;color:var(--muted)">التوكن محفوظ على جهازك بس. عايز تمسحه؟ اضغط «خروج» فوق — الموقع هيفضل شغال عادي.</p></div>';

    var pkgs = [], siteObj = {}, pkgSha = null, siteSha = null;

    function pkgRow(p, i) {
      return '<div class="pkg-row" data-i="' + i + '">' +
        '<div><label>اسم الباقة</label><input data-f="name" value="' + esc(p.name) + '"></div>' +
        '<div><label>السعر (ج.م)</label><input data-f="price" value="' + esc(p.price) + '" inputmode="decimal"></div>' +
        '<div><label>المدة</label><input data-f="duration" value="' + esc(p.duration) + '"></div>' +
        '<div><button class="btn-mini" data-del="' + i + '">حذف</button></div></div>';
    }
    function renderPkgs() {
      document.getElementById('pkg-list').innerHTML = pkgs.map(pkgRow).join('') || '<p style="color:var(--muted)">مفيش باقات. اضغط «إضافة باقة».</p>';
    }
    function collectPkgs() {
      var out = [];
      document.querySelectorAll('#pkg-list .pkg-row').forEach(function (r) {
        out.push({
          name: r.querySelector('[data-f=name]').value.trim(),
          price: r.querySelector('[data-f=price]').value.trim(),
          duration: r.querySelector('[data-f=duration]').value.trim()
        });
      });
      return out;
    }

    var SITE_FIELDS = [
      ['site_name', 'اسم الموقع'], ['site_tagline', 'العبارة تحت الاسم'],
      ['hero_title', 'عنوان البانر'], ['hero_subtitle', 'نص البانر'],
      ['support_phone', 'رقم الدعم (اللي بيتصل بيه العميل)'],
      ['support_whatsapp', 'رقم الواتساب (بصيغة دولية بدون +)'],
      ['support_hours', 'مواعيد الدعم'], ['support_text', 'نص قسم الدعم']
    ];
    function renderSite() {
      document.getElementById('site-fields').innerHTML = SITE_FIELDS.map(function (f) {
        return '<div class="field"><label>' + f[1] + '</label><input data-s="' + f[0] + '" value="' + esc(siteObj[f[0]] || '') + '"></div>';
      }).join('');
    }

    document.getElementById('btn-add').addEventListener('click', function () {
      pkgs = collectPkgs(); pkgs.push({ name: '', price: '', duration: '' }); renderPkgs();
    });
    document.getElementById('pkg-list').addEventListener('click', function (ev) {
      var d = ev.target.closest('[data-del]');
      if (!d) return;
      pkgs = collectPkgs(); pkgs.splice(Number(d.getAttribute('data-del')), 1); renderPkgs();
    });

    function showOk(msg) { var o = document.getElementById('ok'); o.textContent = msg; o.classList.add('show'); setTimeout(function () { o.classList.remove('show'); }, 6000); }
    function showErr(msg) { var e = document.getElementById('err'); e.textContent = msg; e.classList.add('show'); }

    document.getElementById('btn-save-pkg').addEventListener('click', function () {
      var list = collectPkgs().filter(function (p) { return p.name; });
      if (!list.length) return showErr('لازم باقة واحدة على الأقل باسم.');
      var btn = this; btn.disabled = true;
      writeFile('packages.js', buildPackages(list), pkgSha, 'تحديث الباقات').then(function (r) {
        btn.disabled = false;
        if (!r.ok) return showErr('مقدرتش أحفظ: ' + (r.body.message || r.status));
        pkgSha = r.body.content.sha;
        showOk('اتحفظ، الموقع هيتحدث خلال دقيقة.');
      }).catch(function (e) { btn.disabled = false; showErr(e.message); });
    });

    document.getElementById('btn-save-site').addEventListener('click', function () {
      var obj = {};
      document.querySelectorAll('[data-s]').forEach(function (i) { obj[i.getAttribute('data-s')] = i.value.trim(); });
      var btn = this; btn.disabled = true;
      writeFile('site.js', buildSite(obj), siteSha, 'تحديث نصوص الموقع').then(function (r) {
        btn.disabled = false;
        if (!r.ok) return showErr('مقدرتش أحفظ: ' + (r.body.message || r.status));
        siteSha = r.body.content.sha;
        showOk('اتحفظ، الموقع هيتحدث خلال دقيقة.');
      }).catch(function (e) { btn.disabled = false; showErr(e.message); });
    });

    Promise.all([readFile('packages.js'), readFile('site.js')]).then(function (res) {
      var p = parseJs(res[0].text, 'packages.js');
      var s = parseJs(res[1].text, 'site.js');
      pkgs = (p.PACKAGES || []).map(function (x) { return { name: x.name || '', price: x.price == null ? '' : String(x.price), duration: x.duration || x.duration_label || '' }; });
      siteObj = s.SITE || {};
      pkgSha = res[0].sha; siteSha = res[1].sha;
      renderPkgs(); renderSite();
    }).catch(function (e) { showErr(e.message); });
  }

  function render() {
    var auth = ls(LS_AUTH);
    document.getElementById('btn-logout').style.display = auth ? 'inline-block' : 'none';
    if (!auth) return screenSetup();
    if (!ss(SS_UNLOCK)) return screenLogin();
    if (!token()) return screenToken();
    gh('/repos/' + OWNER + '/' + REPO).then(function (r) {
      if (!r.ok) { ls(LS_TOKEN, ''); return screenToken(); }
      screenEditor();
    });
  }

  document.getElementById('btn-logout').addEventListener('click', function () {
    ls(LS_TOKEN, ''); ss(SS_UNLOCK, false); render();
  });

  if (!OWNER) {
    app.innerHTML = '<div class="card"><h2>تعذّر تحديد المستودع</h2><p>افتح الصفحة من رابط جيت هوب بيدجز، أو ضيف <span class="mono">?owner=USERNAME&repo=REPO</span> في آخر اللينك.</p></div>';
    return;
  }
  render();
})();
