/* Mobile Signup — Design 04 Aurora Glass field icons / valid check / ready glow.
   Presentation only: real signup logic, ids and OTP stay in signup.js untouched. */
(function () {
  'use strict';
  var dialog = document.getElementById('signupDialog');
  if (!dialog) return;
  var ICONS = {
    email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4 3.2-6 8-6s7.5 2 8 6"/></svg>',
    pass: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>'
  };
  var OK = '<svg viewBox="0 0 24 24"><path d="m4.5 12.5 5 5 10-11"/></svg>';
  var FIELDS = [
    { id: 'suRegEmail', icon: 'email', valid: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); } },
    { id: 'suRegUsername', icon: 'user', valid: function (v) { return /^[A-Za-z0-9_]{3,30}$/.test(v.trim()); } },
    { id: 'suRegPassword', icon: 'pass', valid: function (v) { return v.length >= 8; } },
    { id: 'suRegPasswordRepeat', icon: 'pass', valid: function (v) { var p = document.getElementById('suRegPassword'); return p && p.value.length >= 8 && v === p.value; } },
    { id: 'suLoginEmail', icon: 'email', valid: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); } },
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
  function refresh() {
    var regReady = true, loginReady = true;
    wrapped.forEach(function (f) {
      var ok = f.spec.valid(f.input.value);
      f.wrap.classList.toggle('su-valid', ok && f.input.value.length > 0);
      if (ok) f.wrap.classList.remove('su-bad');
      if (f.spec.id.indexOf('suReg') === 0 && !ok) regReady = false;
      if (f.spec.id.indexOf('suLogin') === 0 && !ok) loginReady = false;
    });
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
