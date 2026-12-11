(function () {
  'use strict';
  var DEFAULTS = {
    site_name: 'وصلة نت',
    site_tagline: 'اتصل بالإنترنت بسهولة وسرعة',
    hero_badge: 'كروت واي فاي أصلية · دفع فودافون كاش',
    hero_title: 'اتصل بالإنترنت بسهولة وسرعة',
    hero_subtitle: 'كروت واي فاي جاهزة للتشغيل. اختار الباقة، حوّل على فودافون كاش، وابعت الطلب على واتساب، وهنرد عليك بالكود بعد ما نتأكد من التحويل.',
    about_text: 'بنبيع كروت إنترنت جاهزة لأي شبكة واي فاي محلية.',
    footer_note: 'جميع الحقوق محفوظة',
    support_phone: '01007442974',
    support_whatsapp: '201007442974',
    support_hours: 'يوميًا من 10 صباحًا حتى 12 منتصف الليل',
    support_text: 'لو حصلت أي مشكلة في الكود أو الدفع، كلّمنا على واتساب وهنساعدك على طول.'
  };
  var SITE = Object.assign({}, DEFAULTS, window.SITE || {});
  var PACKAGES = (window.PACKAGES || []).map(function (p, i) {
    return {
      slug: p.slug || ('pkg' + (i + 1)),
      name: p.name || ('باقة ' + (i + 1)),
      duration_label: p.duration || p.duration_label || '',
      price: p.price == null ? '' : String(p.price).trim()
    };
  });
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function bind() {
    document.querySelectorAll('[data-set]').forEach(function (n) {
      var k = n.getAttribute('data-set');
      if (SITE[k]) n.textContent = SITE[k];
    });
    var wa = el('support-wa');
    if (wa) {
      wa.href = 'https://wa.me/' + SITE.support_whatsapp + '?text=' + encodeURIComponent('مرحبًا، محتاج مساعدة في وصلة نت');
      var n1 = el('support-wa-number'); if (n1) n1.textContent = '+' + SITE.support_whatsapp;
    }
    var call = el('support-call');
    if (call) { call.href = 'tel:' + SITE.support_phone; var n2 = el('support-call-number'); if (n2) n2.textContent = SITE.support_phone; }
    var y = el('year'); if (y) y.textContent = new Date().getFullYear();
    var vp = el('visual-duration'); if (vp) vp.textContent = 'ساعتان';
  }

  function cards() {
    var grid = el('packages-grid');
    if (!grid) return;
    grid.innerHTML = PACKAGES.map(function (p, i) {
      return '' +
        '<div class="pkg' + (i === 1 ? ' featured' : '') + '">' +
          '<div class="pkg-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>' +
          '<h3>' + esc(p.name) + '</h3>' +
          '<div class="dur">' + esc(p.duration_label) + '</div>' +
          (p.price
            ? '<div class="price">' + esc(p.price) + ' <small>ج.م</small></div>'
            : '<div class="price" style="font-size:1.15rem;color:var(--navy-900)">السعر على واتساب</div>') +
          '<ul>' +
            '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg> مدة الاستخدام ' + esc(p.duration_label) + '</li>' +
            '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg> كود واحد لمرة واحدة</li>' +
            '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg> استلام بعد تأكيد الدفع</li>' +
          '</ul>' +
          '<a class="btn btn-block" href="order.html?pkg=' + p.slug + '">اطلب الكارت</a>' +
          '<div class="stock-note ok">تسليم على واتساب</div>' +
        '</div>';
    }).join('');
  }

  function orderPage() {
    var form = el('form-order');
    if (!form) return;
    var sel = el('pkg');
    sel.innerHTML = PACKAGES.map(function (p) { return '<option value="' + p.slug + '">' + esc(p.name) + ' — ' + esc(p.duration_label) + '</option>'; }).join('');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var box = el('err-choose');
      box.classList.remove('show');
      box.style.cssText = '';

      var name = el('name').value.trim();
      var phone = el('phone').value.trim().replace(/[\s-]/g, '');
      var ref = el('payer_ref') ? el('payer_ref').value.trim() : '';
      var pkgText = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : '';

      if (name.length < 3) { box.textContent = 'اكتب اسمك بشكل صحيح.'; box.classList.add('show'); return; }
      if (!/^(\+?20)?0?1[0125][0-9]{8}$/.test(phone)) { box.textContent = 'رقم الموبايل غير صحيح. اكتبه بالشكل 01xxxxxxxxx.'; box.classList.add('show'); return; }

      var lines = ['طلب كارت واي فاي — وصلة نت', 'الباقة: ' + pkgText, 'الاسم: ' + name, 'الموبايل: ' + phone];
      if (ref) lines.push('رقم عملية التحويل: ' + ref);
      lines.push('التاريخ: ' + new Date().toLocaleString('ar-EG'));
      var url = 'https://wa.me/' + SITE.support_whatsapp + '?text=' + encodeURIComponent(lines.join('\n'));

      var win = window.open(url, '_blank');
      box.style.cssText = 'background:#ecfdf5;color:#065f46;border:1px solid #6ee7b7';
      box.innerHTML = 'تم تجهيز طلبك. لو واتساب ما فتحش لوحده اضغط <a href="' + url.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener">هنا لإرسال الطلب</a>. حوّل المبلغ على فودافون كاش <strong dir="ltr">' + SITE.support_phone + '</strong> وهنرد عليك بالكود على نفس المحادثة.';
      box.classList.add('show');
      if (!win) window.location.href = url;
    });
  }

  document.addEventListener('DOMContentLoaded', function () { bind(); cards(); orderPage(); });
})();
