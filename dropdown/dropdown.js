/* DRM-Premium dropdown component — design 02 Apple Frosted.
   Replaces native <select> (its opened list cannot be styled) at the root.
   API:
     const dd = DRMDropdown.create(rootEl, {label, name, options:[{value,label}], value, onChange});
     dd.value            get current value
     dd.value = "x"      set silently (like native select, no change event)
     dd.setOptions(options, value)
     rootEl fires a bubbling "change" event on user pick.
   Free-text combobox (typing stays, e.g. Upload Category):
     const combo = DRMDropdown.combobox(inputEl, {label});
     combo.setSuggestions(["Movie", ...]);
     Picking a suggestion sets input.value and fires input + change. */
(function () {
  "use strict";
  var CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHECK = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 6.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var uid = 0;
  var openRoots = new Set();
  var allRoots = new Set();

  function closeAll(except) {
    openRoots.forEach(function (r) { if (r !== except) r._drmClose(); });
  }
  document.addEventListener("pointerdown", function (e) {
    openRoots.forEach(function (r) {
      if (!r.contains(e.target) && !(r._drmMenu && r._drmMenu.contains(e.target))) r._drmClose();
    });
  }, true);
  /* Portal menus live on <body>; when a host panel re-renders and its
     dropdown root leaves the DOM, remove the orphaned menu too. */
  new MutationObserver(function () {
    allRoots.forEach(function (r) {
      if (!r.isConnected) {
        if (r._drmMenu) r._drmMenu.remove();
        openRoots.delete(r); allRoots.delete(r);
      }
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* The menu is portalled to <body> and fixed-positioned: an absolutely
     positioned menu inside a scrollable/clipped panel (Sections panel
     .sm-rows overflow, upload cards) was cut off below/outside the
     panel. Fixed + viewport clamping keeps it fully visible, flipping
     above the field when there is more room there. */
  function place(root, menu) {
    var rect = root.getBoundingClientRect();
    menu.style.minWidth = Math.min(rect.width, Math.max(0, window.innerWidth - 16)) + "px";
    menu.style.maxHeight = "";
    var menuW = menu.offsetWidth;
    var menuH = Math.min(menu.scrollHeight, 352);
    var below = window.innerHeight - rect.bottom - 16;
    var above = rect.top - 16;
    var flip = menuH > below && above > below;
    var avail = Math.max(0, flip ? above : below);
    menu.style.maxHeight = Math.min(352, avail) + "px";
    menuH = Math.min(menu.scrollHeight, avail, 352);
    root.classList.toggle("flip-up", flip);
    menu.classList.toggle("flip-up", flip);
    var left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - menuW - 8));
    var top = flip ? rect.top - menuH - 8 : rect.bottom + 8;
    menu.style.left = left + "px";
    menu.style.top = Math.max(8, top) + "px";
  }
  function portal(root, menu, setOpen) {
    menu.classList.add("drm-dd-portal");
    document.body.appendChild(menu);
    root._drmMenu = menu;
    allRoots.add(root);
    var reposition = function (e) {
      if (e && e.type === "scroll" && menu.contains(e.target)) return;
      if (!root.isConnected) { setOpen(false); return; }
      place(root, menu);
    };
    root._drmReposition = reposition;
  }
  function trackOpen(root, menu, open) {
    menu.classList.toggle("is-open", open);
    if (open) {
      place(root, menu);
      addEventListener("scroll", root._drmReposition, true);
      addEventListener("resize", root._drmReposition);
    } else {
      removeEventListener("scroll", root._drmReposition, true);
      removeEventListener("resize", root._drmReposition);
    }
  }

  function rowHTML(opt, selected) {
    return '<button type="button" class="drm-dd-row' + (selected ? " selected" : "") +
      '" role="option" tabindex="-1" aria-selected="' + selected +
      '" data-value="' + DRMUtils.esc(opt.value) + '"><span class="drm-dd-lbl">' + DRMUtils.esc(opt.label) +
      '</span><span class="drm-dd-check" aria-hidden="true">' + CHECK + "</span></button>";
  }

  function create(root, opts) {
    opts = opts || {};
    var options = (opts.options || []).slice();
    var value = opts.value != null ? String(opts.value)
      : (options.length ? String(options[0].value) : "");
    var id = "drm-dd-" + (++uid);
    root.classList.add("drm-dd");
    root.innerHTML =
      '<button type="button" class="drm-dd-field" aria-haspopup="listbox" aria-expanded="false"' +
      ' aria-controls="' + id + '-menu"' +
      (opts.label ? ' aria-label="' + DRMUtils.esc(opts.label) + '"' : "") + ">" +
      '<span class="drm-dd-value"></span><span class="drm-dd-chev" aria-hidden="true">' + CHEV + "</span></button>" +
      '<div class="drm-dd-menu" role="listbox" id="' + id + '-menu"' +
      (opts.label ? ' aria-label="' + DRMUtils.esc(opts.label) + '"' : "") + "></div>" +
      (opts.name ? '<input type="hidden" name="' + DRMUtils.esc(opts.name) + '">' : "");
    var field = root.querySelector(".drm-dd-field");
    var valueEl = root.querySelector(".drm-dd-value");
    var menu = root.querySelector(".drm-dd-menu");
    var hidden = root.querySelector('input[type="hidden"]');
    portal(root, menu, function (o) { setOpen(o); });

    function labelFor(v) {
      for (var i = 0; i < options.length; i++) {
        if (String(options[i].value) === v) return options[i].label;
      }
      return v;
    }
    function paint() {
      valueEl.textContent = labelFor(value);
      if (hidden) hidden.value = value;
      menu.innerHTML = options.map(function (o) {
        return rowHTML(o, String(o.value) === value);
      }).join("");
    }
    function setOpen(open, focusSelected) {
      if (open) closeAll(root);
      root.classList.toggle("open", open);
      field.setAttribute("aria-expanded", String(open));
      if (open) {
        openRoots.add(root);
        trackOpen(root, menu, true);
        if (focusSelected) {
          var sel = menu.querySelector(".drm-dd-row.selected") || menu.querySelector(".drm-dd-row");
          if (sel) sel.focus();
        }
      } else {
        openRoots.delete(root);
        trackOpen(root, menu, false);
      }
    }
    root._drmClose = function () { setOpen(false); };
    function pick(v) {
      var changed = v !== value;
      value = v;
      paint();
      setOpen(false);
      field.focus();
      if (changed) {
        if (opts.onChange) opts.onChange(value);
        root.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    field.addEventListener("click", function () {
      setOpen(!root.classList.contains("open"));
    });
    field.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true, true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    });
    menu.addEventListener("click", function (e) {
      var row = e.target.closest(".drm-dd-row");
      if (row) pick(row.getAttribute("data-value"));
    });
    menu.addEventListener("keydown", function (e) {
      var rows = Array.prototype.slice.call(menu.querySelectorAll(".drm-dd-row"));
      var idx = rows.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        var next = e.key === "ArrowDown"
          ? Math.min(idx + 1, rows.length - 1)
          : Math.max(idx - 1, 0);
        if (rows[next]) rows[next].focus();
      } else if (e.key === "Home") {
        e.preventDefault(); if (rows[0]) rows[0].focus();
      } else if (e.key === "End") {
        e.preventDefault(); if (rows.length) rows[rows.length - 1].focus();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (idx >= 0) pick(rows[idx].getAttribute("data-value"));
      } else if (e.key === "Escape") {
        e.preventDefault(); setOpen(false); field.focus();
      } else if (e.key === "Tab") {
        setOpen(false);
      }
    });
    paint();
    var controller = {
      root: root,
      setOptions: function (next, nextValue) {
        options = (next || []).slice();
        if (nextValue != null) value = String(nextValue);
        else if (!options.some(function (o) { return String(o.value) === value; })) {
          value = options.length ? String(options[0].value) : "";
        }
        paint();
      },
      close: function () { setOpen(false); }
    };
    Object.defineProperty(controller, "value", {
      get: function () { return value; },
      set: function (v) { value = String(v == null ? "" : v); paint(); }
    });
    return controller;
  }

  function combobox(input, opts) {
    opts = opts || {};
    var suggestions = [];
    var active = -1;
    var id = "drm-dd-" + (++uid);
    var root = document.createElement("div");
    root.className = "drm-dd";
    input.parentNode.insertBefore(root, input);
    root.appendChild(input);
    input.classList.add("drm-dd-combo-input");
    input.removeAttribute("list");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", id + "-menu");
    input.setAttribute("aria-autocomplete", "list");
    var menu = document.createElement("div");
    menu.className = "drm-dd-menu";
    menu.id = id + "-menu";
    menu.setAttribute("role", "listbox");
    if (opts.label) menu.setAttribute("aria-label", opts.label);
    portal(root, menu, function (o) { setOpen(o); });

    function filtered() {
      var q = input.value.trim().toLowerCase();
      return suggestions.filter(function (s) {
        return !q || s.toLowerCase().indexOf(q) !== -1;
      });
    }
    function paint() {
      var list = filtered();
      active = Math.min(active, list.length - 1);
      menu.innerHTML = list.map(function (s, i) {
        var selected = s === input.value.trim();
        return '<button type="button" class="drm-dd-row' + (selected ? " selected" : "") +
          (i === active ? " active" : "") + '" role="option" tabindex="-1" aria-selected="' +
          selected + '" data-value="' + DRMUtils.esc(s) + '"><span class="drm-dd-lbl">' + DRMUtils.esc(s) +
          '</span><span class="drm-dd-check" aria-hidden="true">' + CHECK + "</span></button>";
      }).join("");
      return list;
    }
    function setOpen(open) {
      if (open) {
        if (!paint().length) open = false;
        else closeAll(root);
      }
      root.classList.toggle("open", open);
      input.setAttribute("aria-expanded", String(open));
      if (open) { openRoots.add(root); trackOpen(root, menu, true); }
      else { openRoots.delete(root); trackOpen(root, menu, false); active = -1; }
    }
    root._drmClose = function () { setOpen(false); };
    function pick(v) {
      input.value = v;
      setOpen(false);
      input.focus();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    input.addEventListener("focus", function () { setOpen(true); });
    input.addEventListener("input", function () { active = -1; setOpen(true); });
    input.addEventListener("keydown", function (e) {
      var list = filtered();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!root.classList.contains("open")) { setOpen(true); return; }
        active = e.key === "ArrowDown"
          ? Math.min(active + 1, list.length - 1)
          : Math.max(active - 1, 0);
        paint();
      } else if (e.key === "Enter") {
        if (root.classList.contains("open") && active >= 0 && list[active]) {
          e.preventDefault();
          pick(list[active]);
        }
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    });
    menu.addEventListener("pointerdown", function (e) { e.preventDefault(); });
    menu.addEventListener("click", function (e) {
      var row = e.target.closest(".drm-dd-row");
      if (row) pick(row.getAttribute("data-value"));
    });
    return {
      root: root,
      setSuggestions: function (list) {
        suggestions = (list || []).map(String);
        if (root.classList.contains("open")) paint();
      },
      close: function () { setOpen(false); }
    };
  }

  window.DRMDropdown = { create: create, combobox: combobox };
})();
