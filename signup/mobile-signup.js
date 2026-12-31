/* Mobile Signup/Login — Design 02 Horizontal Curtain presentation only:
   accent the Sign In / Sign Up part of the switch line in Patel red.
   Real signup/login logic, ids and OTP stay in signup.js untouched. */
(function () {
  'use strict';
  var dialog = document.getElementById('signupDialog');
  if (!dialog) return;
  dialog.querySelectorAll('.su-switch').forEach(function (btn) {
    var text = btn.textContent, cut = text.indexOf('? ');
    if (cut < 0 || btn.querySelector('.su-switch-accent')) return;
    btn.textContent = text.slice(0, cut + 2);
    var accent = document.createElement('span');
    accent.className = 'su-switch-accent';
    accent.textContent = text.slice(cut + 2);
    btn.appendChild(accent);
  });
}());
