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
  /* Mobile drag: hold anywhere except a field and push the panel
     up/down — essential once the keyboard is open. A gesture that
     starts inside the form (or Telegram strip) scrolls it first (touch-action:
     none on the container used to block that entirely); only the
     movement the form cannot consume at its edge drags the panel.
     Keyboard itself only opens on a field tap (openSignup focuses
     the dialog, and signup.js does not autofocus fields on mobile).
     Tap on buttons/links still works: drag starts only after an
     8px vertical move, then the following click is suppressed. */
  var mq = window.matchMedia('(max-width:760px)');
  var offsetY = 0, drag = null, suppressClick = false;
  function applyY() { dialog.style.setProperty('--su-drag-y', offsetY + 'px'); }
  function clampY(y) {
    var vv = window.visualViewport;
    var top = vv ? vv.offsetTop : 0;
    var bottom = top + (vv ? vv.height : window.innerHeight);
    var rect = dialog.getBoundingClientRect();
    var baseTop = rect.top - offsetY; /* top with no drag offset */
    /* Keep at least 120px of the panel inside the visible viewport
       (above the keyboard), so it can always be dragged back. */
    var minTop = top - rect.height + 120;
    var maxTop = bottom - 120;
    return Math.min(maxTop, Math.max(minTop, baseTop + y)) - baseTop;
  }
  dialog.addEventListener('pointerdown', function (e) {
    if (!mq.matches || !dialog.open || drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target === dialog) return; /* backdrop tap closes */
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    drag = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, active: false,
             form: e.target.closest ? e.target.closest('form,.su-toggle-panel') : null };
  });
  dialog.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dy = e.clientY - drag.startY;
    if (!drag.active) {
      if (Math.abs(dy) < 8) return;
      drag.active = true;
      /* Open/close WAAPI animation (fill both) would override the
         CSS drag transform — cancel it once dragging starts. */
      if (dialog.getAnimations) dialog.getAnimations().forEach(function (a) { a.cancel(); });
      dialog.classList.add('su-dragging');
      try { dialog.setPointerCapture(e.pointerId); } catch (err) {}
      drag.lastY = drag.startY + (dy > 0 ? 8 : -8); /* eat the threshold */
    }
    var step = e.clientY - drag.lastY;
    drag.lastY = e.clientY;
    if (drag.form && step) {
      var before = drag.form.scrollTop;
      drag.form.scrollTop = before - step;
      step += drag.form.scrollTop - before; /* leftover the form could not take */
    }
    if (step) { offsetY = clampY(offsetY + step); applyY(); }
    e.preventDefault();
  }, { passive: false });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.active) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 350);
      dialog.classList.remove('su-dragging');
    }
    drag = null;
  }
  dialog.addEventListener('pointerup', endDrag);
  dialog.addEventListener('pointercancel', endDrag);
  dialog.addEventListener('click', function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
  }, true);
  /* Fresh position every open; re-clamp when keyboard/viewport changes.
     --su-visible-h tracks the visual viewport so the panel height
     fits above the keyboard instead of centring behind it (100dvh
     does not shrink for the keyboard on every browser). */
  function syncVisible() {
    if (mq.matches && window.visualViewport) {
      dialog.style.setProperty('--su-visible-h', window.visualViewport.height + 'px');
    } else {
      dialog.style.removeProperty('--su-visible-h');
    }
  }
  new MutationObserver(function () {
    if (dialog.open) { offsetY = 0; applyY(); syncVisible(); }
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  function reclamp() {
    syncVisible();
    if (dialog.open && mq.matches) { offsetY = clampY(offsetY); applyY(); }
  }
  window.addEventListener('resize', reclamp);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', reclamp);
    window.visualViewport.addEventListener('scroll', reclamp);
  }
  syncVisible();
}());
