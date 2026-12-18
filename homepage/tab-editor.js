/* Add Tab — owner-only strip tab editor (2026-12-05, Maria's call).
   Version: tab-01. Loaded on index.html + movies.html only (the two pages with
   the strip). See site-shell.css site-shell-76 for the Add Tab button, tab
   pens, hidden-tab and dialog styles, and CODEMAP.md §13 for the decisions.
   HOW IT WORKS
   - Tabs are DATA (D1 `tabs`, GET /api/tabs); app.js renderCategoryTabs()
     renders All + custom tabs (sort_order) + Movies. This file adds the
     edit-mode UI on top: the black "Add Tab" button at the end of the strip
     (after Movies) and a small pen on every custom tab.
   - Both appear ONLY when the owner is logged in AND edit mode is on (pen
     clicked — body .section-editing on the homepage, .tab-editor-editing on /movies).
   - Clicking "Add Tab" opens the dialog in create mode; clicking a tab's pen
     opens the SAME dialog in edit mode (rename, type, target, icon, order,
     visible, delete). Patel open/close via window.DRMAnim; feedback via DRM Toast.
   - A filter tab also creates its category (server-side, INSERT OR IGNORE),
     so videos can be assigned to it in Upload Studio right away. Deleting a
     tab NEVER deletes videos — the dialog says so, with the live count. */
(() => {
  "use strict";

  /* ---------- Icon choices (keywords understood by app.js categoryTabIcon) ---------- */
  const ICON_OPTIONS = [
    {key: null, label: "Auto"},
    {key: "film", label: "Film"},
    {key: "video", label: "Video"},
    {key: "reference", label: "Reference"},
    {key: "book", label: "Book"},
    {key: "science", label: "Science"},
    {key: "folder", label: "Folder"},
    {key: "default", label: "Generic"},
  ];

  /* ---------- State ---------- */
  let addBtn = null;
  let dialog = null, dialogBuilt = false;
  let editingTab = null; /* null = create mode */
  let currentIcon = null; /* override keyword, or null = auto */
  let currentKind = "filter";
  let tabsFetchPending = false;
  let tabToast = null, tabToastTimer = null;
  /* dialog element refs (set in buildDialog) */
  let elTitle, elSub, elName, elChipPreview, elTypeFilter, elTypeLink, elTypeRow,
      elTargetLabel, elTarget, elPreview, elIconRow, elOrderRow, elMoveUp, elMoveDown,
      elVisible, elStatus, elDelete, elSave;

  const $ = (s, r) => (r || document).querySelector(s);

  /* Icon SVG (app.js categoryTabIcon, trusted markup — no user data inside). */
  function tabIcon(v){
    if(typeof window.categoryTabIcon === "function"){
      try{ return window.categoryTabIcon(v); }catch(e){}
    }
    return '<span class="tab-icon" aria-hidden="true"></span>';
  }
  function linkOK(v){
    const s = String(v || "").trim();
    if(!s || s.length > 500) return false;
    if(s.startsWith("/")) return s.length >= 2 && !/\s/.test(s);
    try{
      const u = new URL(s);
      return u.protocol === "http:" || u.protocol === "https:";
    }catch(e){ return false; }
  }
  function categoryPreview(name){
    if(typeof window.DRMCategoryPreview === "function"){
      try{ return window.DRMCategoryPreview(name) || {count: 0, posters: []}; }catch(e){}
    }
    return {count: 0, posters: []};
  }

  /* ---------- DRM Toast (same design as TOAST-DESIGN.md, own element/text) ---------- */
  function tabShowToast(title, detail, anchorEl){
    if(!tabToast){
      tabToast = document.createElement("div");
      tabToast.id = "tabEditorToast";
      tabToast.className = "drm-copy-toast";
      tabToast.setAttribute("role", "status");
      tabToast.setAttribute("aria-live", "polite");
      tabToast.innerHTML = '<span class="drm-copy-check" aria-hidden="true">✓</span><span class="drm-copy-text"><span class="drm-copy-title"></span><span class="drm-copy-addr"></span></span>';
      document.body.appendChild(tabToast);
    }
    tabToast.querySelector(".drm-copy-title").textContent = title;
    tabToast.querySelector(".drm-copy-addr").textContent = detail;
    if(anchorEl){
      const r = anchorEl.getBoundingClientRect(), gap = 10;
      const tw = tabToast.offsetWidth, th = tabToast.offsetHeight;
      let cx = r.left + r.width / 2;
      cx = Math.max(tw / 2 + 16, Math.min(cx, window.innerWidth - tw / 2 - 16));
      let top = r.bottom + gap;
      if(top + th > window.innerHeight - 16) top = r.top - th - gap;
      tabToast.style.left = Math.round(cx) + "px";
      tabToast.style.top = Math.max(16, Math.round(top)) + "px";
    }else{
      tabToast.style.left = "50%";
      tabToast.style.top = "22px";
    }
    tabToast.classList.remove("drm-show");
    void tabToast.offsetWidth;
    tabToast.classList.add("drm-show");
    clearTimeout(tabToastTimer);
    tabToastTimer = setTimeout(() => tabToast.classList.remove("drm-show"), 2600);
  }

  /* ---------- Owner + edit mode (same checks as Color Hacker) ---------- */
  function isOwner(){
    if(window.DRMOwner === true) return true;
    const pen = $("#visualEditorToggle");
    return !!pen && pen.dataset.owner === "true";
  }
  function isEditMode(){
    if(document.body.classList.contains("section-editing")) return true; /* homepage (app.js) */
    if(document.body.classList.contains("tab-editor-editing")) return true;    /* /movies (tab editor) */
    if(window.DRMTabEditor && window.DRMTabEditor.editing) return true;
    return false;
  }
  function getTabs(){
    if(Array.isArray(window.DRMTabs)) return window.DRMTabs;
    return [];
  }
  async function ensureTabs(){
    /* Fallback if app.js has not populated window.DRMTabs yet (its init fetch
       is async). Runs at most once; the normal path is window.DRMTabs. */
    if(Array.isArray(window.DRMTabs) || tabsFetchPending) return;
    tabsFetchPending = true;
    try{
      const r = await fetch("/api/tabs", {cache: "no-store"});
      if(r.ok){
        const list = await r.json();
        if(Array.isArray(list)){ window.DRMTabs = list; syncEditUI(); }
      }
    }catch(e){/* the strip still renders; the pens just wait for app.js */}
    finally{ tabsFetchPending = false; }
  }

  /* ---------- "Add Tab" button + per-tab pens (owner + edit mode only) ---------- */
  function syncEditUI(){
    const host = $("#categoryTabs");
    const show = isOwner() && isEditMode();
    if(!show){
      if(addBtn) addBtn.remove();
      addBtn = null;
      document.querySelectorAll(".tab-pen").forEach(el => el.remove());
      return;
    }
    if(!host) return;
    /* Add Tab button — always the last child, after Movies. */
    if(!addBtn || !addBtn.isConnected){
      addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "category-chip tab-add-btn";
      addBtn.setAttribute("aria-label", "Add Tab — create a new tab");
      addBtn.innerHTML = '<span class="tab-add-pen" aria-hidden="true">✎</span><span class="tab-label">Add Tab</span>';
      addBtn.addEventListener("click", () => openTabEditor(null));
    }
    if(host.lastElementChild !== addBtn) host.appendChild(addBtn);
    /* Small pen on every custom tab (not All / Movies). The pen is a <span>
       (valid inside a <button> or <a>); its own listener stops the click so
       the tab itself is not activated / navigated. */
    if(!Array.isArray(window.DRMTabs)){ ensureTabs(); return; }
    const tabs = getTabs();
    for(const t of tabs){
      const chip = host.querySelector('[data-tab-id="' + String(t.id).replace(/"/g, "") + '"]');
      if(!chip) continue;
      if(chip.querySelector(".tab-pen")) continue;
      const pen = document.createElement("span");
      pen.className = "tab-pen";
      pen.setAttribute("role", "button");
      pen.setAttribute("tabindex", "0");
      pen.setAttribute("aria-label", "Edit tab " + t.label);
      pen.textContent = "✎";
      pen.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        openTabEditor(t);
      });
      pen.addEventListener("keydown", e => {
        if(e.key === "Enter" || e.key === " "){
          e.preventDefault();
          e.stopPropagation();
          openTabEditor(t);
        }
      });
      chip.appendChild(pen);
    }
    /* Remove pens for tabs that no longer exist (stale after a delete). */
    const liveIds = new Set(tabs.map(t => String(t.id)));
    document.querySelectorAll(".tab-pen").forEach(pen => {
      const chip = pen.closest("[data-tab-id]");
      if(chip && !liveIds.has(chip.dataset.tabId)) pen.remove();
    });
  }
  function watchEditMode(){
    const pen = $("#visualEditorToggle");
    if(pen){
      pen.addEventListener("click", () => setTimeout(syncEditUI, 0));
      const penObs = new MutationObserver(syncEditUI);
      penObs.observe(pen, {attributes: true, attributeFilter: ["hidden", "data-owner", "aria-pressed", "class"]});
    }
    const bodyObs = new MutationObserver(syncEditUI);
    bodyObs.observe(document.body, {attributes: true, attributeFilter: ["class"]});
    /* renderCategoryTabs() rebuilds the strip's innerHTML on every render(),
       which wipes the button + pens — re-add them whenever the strip changes. */
    const host = $("#categoryTabs");
    if(host){
      const hostObs = new MutationObserver(syncEditUI);
      hostObs.observe(host, {childList: true, subtree: false});
    }
    /* The owner flag arrives with the async /api/auth/me call, so re-check a few
       times after load; the observers above keep it in sync after that. */
    setTimeout(syncEditUI, 500);
    setTimeout(syncEditUI, 1500);
    setTimeout(syncEditUI, 3000);
  }

  /* ---------- Dialog ---------- */
  function buildDialog(){
    if(dialogBuilt) return;
    dialog = document.createElement("dialog");
    dialog.id = "tabEditorDialog";
    dialog.className = "sec-dialog";
    dialog.setAttribute("aria-labelledby", "tabEditorTitle");
    dialog.innerHTML =
      '<div class="sec-dialog-card">' +
        '<button class="sec-close" type="button" aria-label="Close">×</button>' +
        '<h2 id="tabEditorTitle">Add Tab</h2>' +
        '<p class="sec-sub">A new tab in the All / Movies strip — a filter or a link.</p>' +
        '<label class="sec-field" for="tabName">Tab name</label>' +
        '<input id="tabName" type="text" maxlength="50" required placeholder="e.g. Action" autocomplete="off">' +
        '<div class="tab-chip-preview" id="tabChipPreview" aria-live="polite"></div>' +
        '<span class="sec-field">What should this tab do?</span>' +
        '<div class="tab-type-row" id="tabTypeRow" role="radiogroup" aria-label="Tab type">' +
          '<label class="tab-type"><input type="radio" name="tabKind" value="filter" checked> <span>Filter — show videos from a category</span></label>' +
          '<label class="tab-type"><input type="radio" name="tabKind" value="link"> <span>Link — go to a page or URL</span></label>' +
        '</div>' +
        '<label class="sec-field" id="tabTargetLabel" for="tabTarget">Category name</label>' +
        '<input id="tabTarget" type="text" maxlength="50" placeholder="e.g. Action" autocomplete="off">' +
        '<div class="tab-preview" id="tabPreview" aria-live="polite"></div>' +
        '<span class="sec-field">Icon</span>' +
        '<div class="tab-icon-row" id="tabIconRow"></div>' +
        '<div class="sec-row">' +
          '<div class="sec-col" id="tabOrderRow">' +
            '<span class="sec-field">Order</span>' +
            '<div class="sec-order-row">' +
              '<button id="tabMoveUp" type="button">↑ Move up</button>' +
              '<button id="tabMoveDown" type="button">↓ Move down</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<label class="sec-visible-row"><input id="tabVisible" type="checkbox" checked> Show this tab to visitors</label>' +
        '<p id="tabStatus" class="sec-status" role="status" aria-live="polite"></p>' +
        '<div class="sec-actions">' +
          '<button id="tabSave" class="sec-primary" type="button">Save</button>' +
          '<button id="tabCancel" class="sec-ghost" type="button">Cancel</button>' +
          '<button id="tabDelete" class="sec-delete" type="button" hidden>Delete</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);
    elTitle = $("#tabEditorTitle", dialog);
    elSub = $(".sec-sub", dialog);
    elName = $("#tabName", dialog);
    elChipPreview = $("#tabChipPreview", dialog);
    elTypeFilter = $('input[name="tabKind"][value="filter"]', dialog);
    elTypeLink = $('input[name="tabKind"][value="link"]', dialog);
    elTypeRow = $("#tabTypeRow", dialog);
    elTargetLabel = $("#tabTargetLabel", dialog);
    elTarget = $("#tabTarget", dialog);
    elPreview = $("#tabPreview", dialog);
    elIconRow = $("#tabIconRow", dialog);
    elOrderRow = $("#tabOrderRow", dialog);
    elMoveUp = $("#tabMoveUp", dialog);
    elMoveDown = $("#tabMoveDown", dialog);
    elVisible = $("#tabVisible", dialog);
    elStatus = $("#tabStatus", dialog);
    elDelete = $("#tabDelete", dialog);
    elSave = $("#tabSave", dialog);

    elName.addEventListener("input", () => { refreshChipPreview(); refreshIconRow(); });
    elTarget.addEventListener("input", refreshTargetPreview);
    elTypeFilter.addEventListener("change", () => setKind("filter"));
    elTypeLink.addEventListener("change", () => setKind("link"));
    elMoveUp.addEventListener("click", () => moveTabEditor(-1));
    elMoveDown.addEventListener("click", () => moveTabEditor(1));
    elSave.addEventListener("click", saveTabEditor);
    elDelete.addEventListener("click", deleteTabEditor);
    $(".sec-close", dialog).addEventListener("click", () => requestClose());
    $("#tabCancel", dialog).addEventListener("click", () => requestClose());
    dialog.addEventListener("click", e => { if(e.target === dialog) requestClose(); });
    /* Escape: stop app.js from exiting edit mode behind the dialog. */
    dialog.addEventListener("keydown", e => { if(e.key === "Escape") e.stopPropagation(); }, true);
    dialog.addEventListener("cancel", e => { e.preventDefault(); requestClose(); });
    dialogBuilt = true;
  }
  function setStatus(msg, isError){
    if(!elStatus) return;
    elStatus.textContent = msg || "";
    elStatus.classList.toggle("is-error", !!isError);
  }
  function setKind(kind, opts){
    currentKind = kind === "link" ? "link" : "filter";
    if(elTypeFilter) elTypeFilter.checked = currentKind === "filter";
    if(elTypeLink) elTypeLink.checked = currentKind === "link";
    if(elTypeRow){
      elTypeRow.querySelectorAll(".tab-type").forEach(lab => {
        lab.classList.toggle("is-selected", lab.querySelector('input[type="radio"]').checked);
      });
    }
    const isFilter = currentKind === "filter";
    if(elTargetLabel) elTargetLabel.textContent = isFilter ? "Category name" : "Link URL";
    if(elTarget){
      elTarget.maxLength = isFilter ? 50 : 500;
      elTarget.placeholder = isFilter ? "e.g. Action" : "https://… or /movies";
      if(!opts || !opts.keepValue) elTarget.value = "";
    }
    refreshTargetPreview();
  }
  function refreshChipPreview(){
    if(!elChipPreview) return;
    const name = (elName.value || "").trim() || "Tab name";
    elChipPreview.innerHTML = '<span class="category-chip tab-preview-chip">' + tabIcon(currentIcon || name) + '<span class="tab-label"></span></span>';
    elChipPreview.querySelector(".tab-label").textContent = name;
  }
  function refreshIconRow(){
    if(!elIconRow) return;
    elIconRow.innerHTML = "";
    for(const opt of ICON_OPTIONS){
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-icon-opt" + (currentIcon === opt.key ? " is-selected" : "");
      btn.setAttribute("aria-pressed", currentIcon === opt.key ? "true" : "false");
      /* Auto shows the icon the name would pick; the rest show their own icon. */
      const iconKey = opt.key === null ? ((elName.value || "").trim() || "Tab") : opt.key;
      btn.innerHTML = tabIcon(iconKey);
      const lab = document.createElement("span");
      lab.textContent = opt.label;
      btn.appendChild(lab);
      btn.addEventListener("click", () => {
        currentIcon = opt.key;
        refreshIconRow();
        refreshChipPreview();
      });
      elIconRow.appendChild(btn);
    }
  }
  function refreshTargetPreview(){
    if(!elPreview) return;
    const target = (elTarget.value || "").trim();
    elPreview.innerHTML = "";
    if(currentKind === "filter"){
      if(!target){
        const hint = document.createElement("div");
        hint.className = "tab-count";
        hint.textContent = "Type a category name to see how many videos it has.";
        elPreview.appendChild(hint);
        return;
      }
      const pv = categoryPreview(target);
      const countEl = document.createElement("div");
      countEl.className = "tab-count";
      countEl.textContent = pv.count + (pv.count === 1 ? " video" : " videos") + " in this category";
      elPreview.appendChild(countEl);
      if(pv.count === 0){
        const warn = document.createElement("div");
        warn.className = "tab-warn";
        warn.textContent = "No videos yet — the tab will look empty until you add videos to this category.";
        elPreview.appendChild(warn);
      }else{
        const posters = document.createElement("div");
        posters.className = "tab-posters";
        for(const p of pv.posters){
          if(!p.src) continue;
          const img = document.createElement("img");
          img.src = p.src;
          img.alt = p.title || "";
          img.title = p.title || "";
          img.loading = "lazy";
          posters.appendChild(img);
        }
        elPreview.appendChild(posters);
      }
    }else{
      const line = document.createElement("div");
      if(!target){
        line.className = "tab-count";
        line.textContent = "Enter a URL — https://… or a site page like /movies.";
      }else if(linkOK(target)){
        line.className = "tab-count";
        line.textContent = "Goes to: " + target;
      }else{
        line.className = "tab-warn";
        line.textContent = "That URL does not look valid. Use https://… or a site page like /movies.";
      }
      elPreview.appendChild(line);
    }
  }
  function refreshTabOrderButtons(){
    if(!elMoveUp || !elMoveDown) return;
    if(!editingTab){ if(elOrderRow) elOrderRow.hidden = true; return; }
    if(elOrderRow) elOrderRow.hidden = false;
    /* All tabs (visible + hidden) in strip order — the owner sees hidden tabs
       dimmed in the strip, so they can be moved too. */
    const list = getTabs().slice().sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
    const idx = list.findIndex(t => t.id === editingTab.id);
    elMoveUp.disabled = idx <= 0;
    elMoveDown.disabled = idx < 0 || idx >= list.length - 1;
  }
  function tabFormValues(){
    return {
      label: (elName.value || "").trim(),
      kind: currentKind,
      target: (elTarget.value || "").trim(),
      icon: currentIcon,
      visible: elVisible.checked ? 1 : 0
    };
  }
  function openTabEditor(tab){
    buildDialog();
    editingTab = tab || null;
    const isNew = !tab;
    elTitle.textContent = isNew ? "Add Tab" : "Edit Tab";
    elSub.textContent = isNew
      ? "A new tab in the All / Movies strip — a filter or a link."
      : "Change this tab — it updates for every visitor on Save.";
    currentKind = tab ? (tab.kind === "link" ? "link" : "filter") : "filter";
    currentIcon = tab ? (tab.icon || null) : null;
    elName.value = tab ? tab.label : "";
    elTarget.value = tab ? tab.target : "";
    elVisible.checked = tab ? Number(tab.visible) !== 0 : true;
    elDelete.hidden = isNew;
    setKind(currentKind, {keepValue: true});
    refreshIconRow();
    refreshChipPreview();
    refreshTabOrderButtons();
    setStatus("");
    if(window.DRMAnim) window.DRMAnim.dialogOpen(dialog);
    else if(window.drmDialogOpen) window.drmDialogOpen(dialog);
    else if(!dialog.open) dialog.showModal();
    elName.focus();
  }
  function requestClose(){
    if(!dialog) return;
    editingTab = null;
    if(window.DRMAnim) window.DRMAnim.dialogClose(dialog);
    else if(window.drmDialogClose) window.drmDialogClose(dialog);
    else if(dialog.open) dialog.close();
  }
  async function saveTabEditor(){
    setStatus("");
    const v = tabFormValues();
    if(!v.label){ setStatus("ট্যাবের নাম দিন।", true); elName.focus(); return; }
    if(v.kind === "filter" && !v.target){ setStatus("ক্যাটাগরির নাম দিন।", true); elTarget.focus(); return; }
    if(v.kind === "link" && !linkOK(v.target)){ setStatus("সঠিক URL দিন (https://… অথবা /page)।", true); elTarget.focus(); return; }
    elSave.disabled = true;
    try{
      const isNew = !editingTab;
      const url = isNew ? "/api/tabs" : "/api/tabs/" + encodeURIComponent(editingTab.id);
      const body = {label: v.label, kind: v.kind, target: v.target, icon: v.icon, visible: v.visible};
      if(!isNew) body.sort_order = editingTab.sort_order;
      const r = await fetch(url, {method: isNew ? "POST" : "PUT", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body)});
      const d = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(r.status === 403 ? "শুধু Owner এই কাজটি করতে পারবেন।" : (d.error || "সংরক্ষণ করা যায়নি।"));
      if(window.DRMReloadTabData) await window.DRMReloadTabData();
      requestClose();
      tabShowToast(isNew ? "Tab added" : "Tab updated", v.label, elSave);
    }catch(e){
      setStatus(e.message || "সংরক্ষণ করা যায়নি।", true);
    }finally{ elSave.disabled = false; }
  }
  async function deleteTabEditor(){
    if(!editingTab) return;
    const t = editingTab;
    let msg = 'Delete tab "' + t.label + '"?';
    if(t.kind === "filter"){
      const pv = categoryPreview(t.target);
      msg += "\n\n" + pv.count + (pv.count === 1 ? " video" : " videos") +
        " in this category — they will still appear under All. No videos are deleted.";
    }else{
      msg += "\n\nThis only removes the tab — nothing else changes.";
    }
    if(!confirm(msg)) return;
    setStatus("");
    try{
      const r = await fetch("/api/tabs/" + encodeURIComponent(t.id), {method: "DELETE", credentials: "same-origin"});
      const d = await r.json().catch(() => ({}));
      if(!r.ok) throw new Error(r.status === 403 ? "শুধু Owner এই কাজটি করতে পারবেন।" : (d.error || "ডিলিট করা যায়নি।"));
      if(window.DRMReloadTabData) await window.DRMReloadTabData();
      requestClose();
      tabShowToast("Tab deleted", t.label, elDelete);
    }catch(e){ setStatus(e.message || "ডিলিট করা যায়নি।", true); }
  }
  async function moveTabEditor(dir){
    if(!editingTab) return;
    const list = getTabs().slice().sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));
    const idx = list.findIndex(t => t.id === editingTab.id);
    const other = list[idx + dir];
    if(!other) return;
    setStatus("");
    try{
      const a = await fetch("/api/tabs/" + encodeURIComponent(editingTab.id), {method: "PUT", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({...editingTab, sort_order: other.sort_order})});
      if(!a.ok) throw new Error("সরানো যায়নি।");
      const b = await fetch("/api/tabs/" + encodeURIComponent(other.id), {method: "PUT", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify({...other, sort_order: editingTab.sort_order})});
      if(!b.ok) throw new Error("সরানো যায়নি।");
      if(window.DRMReloadTabData) await window.DRMReloadTabData();
      editingTab = (getTabs() || []).find(t => t.id === editingTab.id) || editingTab;
      refreshTabOrderButtons();
    }catch(e){ setStatus(e.message || "সরানো যায়নি।", true); }
  }

  /* ---------- Boot ---------- */
  function boot(){
    if(document.readyState === "loading"){
      document.addEventListener("DOMContentLoaded", () => { syncEditUI(); watchEditMode(); });
    }else{
      syncEditUI();
      watchEditMode();
    }
  }
  boot();
})();
