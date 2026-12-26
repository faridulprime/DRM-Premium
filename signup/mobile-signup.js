/* Mobile Signup — Design 07 Midnight Orbit field icons / valid check / progress / strength / ready glow.
   Presentation only: real signup logic, ids and OTP stay in signup.js untouched. */
(function () {
  'use strict';
  var dialog = document.getElementById('signupDialog');
  if (!dialog) return;
  var ICONS = {
    email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/></svg>',
    pass: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
  };
  var OK = '<svg viewBox="0 0 24 24"><path d="m4 12.5 5 5L20 6.5"/></svg>';
  var FIELDS = [
    { id: 'suRegEmail', icon: 'email', valid: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); } },
    { id: 'suRegUsername', icon: 'user', valid: function (v) { return /^[A-Za-z0-9_]{3,30}$/.test(v.trim()); } },
    { id: 'suRegPassword', icon: 'pass', valid: function (v) { return v.length >= 8; } },
    { id: 'suRegPasswordRepeat', icon: 'pass', valid: function (v) { var p = document.getElementById('suRegPassword'); return p && p.value.length >= 8 && v === p.value; } },
    { id: 'suLoginIdentifier', icon: 'user', valid: function (v) { v = v.trim(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || /^@?[A-Za-z0-9_]{3,30}$/.test(v); } },
    { id: 'suLoginPassword', icon: 'pass', valid: function (v) { return v.length > 0; } }
  ];
  var wrapped = [];
  FIELDS.forEach(function (spec) {
    var input = document.getElementById(spec.id);
    if (!input || input.closest('.su-mobile-field')) return;
    var target = input.closest('.su-password-wrap') || input;
    var wrap = document.createElement('label');
    wrap.className = 'su-mobile-field';
    target.parentNode.insertBefore(wrap, target);
    var icon = document.createElement('span');
    icon.className = 'su-field-icon'; icon.setAttribute('aria-hidden', 'true'); icon.innerHTML = ICONS[spec.icon];
    var ok = document.createElement('span');
    ok.className = 'su-field-ok'; ok.setAttribute('aria-hidden', 'true'); ok.innerHTML = OK;
    wrap.appendChild(icon); wrap.appendChild(target); wrap.appendChild(ok);
    wrapped.push({ spec: spec, input: input, wrap: wrap });
    input.addEventListener('input', refresh);
  });

  /* Progress dots (register 4 / login 2) + register password strength bar,
     from the design's shared base. Presentation only, hidden on desktop. */
  var dots = { reg: [], login: [] };
  [['suRegisterForm', 'reg', 4], ['suLoginForm', 'login', 2]].forEach(function (cfg) {
    var form = document.getElementById(cfg[0]);
    if (!form || form.querySelector('.su-mobile-progress')) return;
    var bar = document.createElement('div');
    bar.className = 'su-mobile-progress'; bar.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < cfg[2]; i++) bar.appendChild(document.createElement('i'));
    var sub = form.querySelector('.su-mobile-sub');
    if (sub && sub.parentNode === form) form.insertBefore(bar, sub.nextSibling);
    else form.insertBefore(bar, form.firstChild);
    dots[cfg[1]] = Array.prototype.slice.call(bar.children);
  });
  var strengthFill = null;
  (function () {
    var btn = document.getElementById('suRegSendCode');
    if (!btn || document.querySelector('.su-mobile-strength')) return;
    var track = document.createElement('div');
    track.className = 'su-mobile-strength'; track.setAttribute('aria-hidden', 'true');
    strengthFill = document.createElement('i');
    track.appendChild(strengthFill);
    btn.parentNode.insertBefore(track, btn);
  }());
  /* Accent the Sign In / Sign Up part of the switch line, as in the design. */
  dialog.querySelectorAll('.su-switch').forEach(function (btn) {
    var text = btn.textContent, cut = text.indexOf('? ');
    if (cut < 0 || btn.querySelector('.su-switch-accent')) return;
    btn.textContent = text.slice(0, cut + 2);
    var accent = document.createElement('span');
    accent.className = 'su-switch-accent';
    accent.textContent = text.slice(cut + 2);
    btn.appendChild(accent);
  });
  function refresh() {
    var regReady = true, loginReady = true, regIdx = 0, loginIdx = 0;
    wrapped.forEach(function (f) {
      var ok = f.spec.valid(f.input.value);
      f.wrap.classList.toggle('su-valid', ok && f.input.value.length > 0);
      if (ok) f.wrap.classList.remove('su-bad');
      if (f.spec.id.indexOf('suReg') === 0) {
        if (!ok) regReady = false;
        if (dots.reg[regIdx]) dots.reg[regIdx].classList.toggle('su-on', ok);
        regIdx++;
      }
      if (f.spec.id.indexOf('suLogin') === 0) {
        if (!ok) loginReady = false;
        if (dots.login[loginIdx]) dots.login[loginIdx].classList.toggle('su-on', ok);
        loginIdx++;
      }
    });
    if (strengthFill) {
      var pwEl = document.getElementById('suRegPassword');
      var pw = pwEl ? pwEl.value : '', score = 0;
      if (pw.length >= 6) score += 40;
      if (pw.length >= 10) score += 25;
      if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 20;
      if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 15;
      strengthFill.style.width = (pw ? Math.max(score, 12) : 0) + '%';
    }
    var reg = document.getElementById('suRegSendCode');
    var login = document.getElementById('suLoginButton');
    if (reg) reg.classList.toggle('su-ready', regReady);
    if (login) login.classList.toggle('su-ready', loginReady);
  }
  ['suRegSendCode', 'suLoginButton'].forEach(function (id) {
    var btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('click', function () {
      wrapped.forEach(function (f) {
        var mine = id === 'suRegSendCode' ? f.spec.id.indexOf('suReg') === 0 : f.spec.id.indexOf('suLogin') === 0;
        if (!mine || f.spec.valid(f.input.value)) return;
        f.wrap.classList.remove('su-bad'); void f.wrap.offsetWidth; f.wrap.classList.add('su-bad');
      });
    });
  });
  refresh();
}());
