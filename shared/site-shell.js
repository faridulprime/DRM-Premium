/* Shared site shell helpers for every DRM Premium page.
   UI Customization deleted 2026-12-15 (owner): preference schema/applying,
   sidebar/profile builders (already dead behind the schema guard) removed.
   What remains: the shared Patel motion (window.DRMAnim, used by homepage
   dialogs) and the title-always-home / search-dispatch click handling.
   Settings Sync lives in shared/user-settings.js and is untouched. */
(() => {
  "use strict";

  /* 9A (2027-01-01): the third-party push service worker is removed.
     Nothing on this site registers a service worker; unregister any
     registration an existing visitor still carries (and clear its
     caches) so no remote script keeps control of the origin. Runs
     every load — a no-op once clean, and it also undoes any ad tag
     that tries to re-register one. /sw.js is the matching
     self-unregistering kill switch for the worker update path. */
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then(async (regs) => {
        if (!regs.length) return;
        await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
        if ("caches" in window) {
          const keys = await caches.keys().catch(() => []);
          await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
        }
      }).catch(() => {});
    }
  } catch (e) { /* cleanup must never break the page */ }

  /* ================= Shared Patel open/close motion (2026-12-04) ================= */
  /* One motion language for every menu/drawer/dialog on the site, copied from the
     /signup "Patel window" (signup.js openSignup/closeSignup): open = 700ms expo-out
     (fade + rise + scale), close = 350ms ease-in (fade + sink + scale). Side drawers
     slide horizontally instead of rising, with the same durations/easings. Dialogs
     and popups call popOpen/popClose (or dialogOpen/dialogClose); side drawers call
     drawerOpen/drawerClose. Reduced-motion users get no animation (instant). */
  const DRMAnim = {
    EASE_OPEN: "cubic-bezier(.16,1,.3,1)",
    EASE_CLOSE: "cubic-bezier(.4,0,1,1)",
    DUR_OPEN: 700,
    DUR_CLOSE: 350,
    // Owner explicitly requested the Patel animation (2026-12-04): her Windows/
    // Chrome has prefers-reduced-motion on, which was suppressing every animation
    // (sidebar + playlist panel snapped in her browser while animating fine in the
    // cloud browser). Animations now always run, regardless of the setting.
    reduced(){ return false; },
    popOpen(el){
      if(!el||!el.animate||this.reduced())return null;
      return el.animate(
        [{opacity:0,transform:"translateY(22px) scale(.965)"},{opacity:1,transform:"translateY(0) scale(1)"}],
        {duration:700,easing:this.EASE_OPEN,fill:"both"}
      );
    },
    popClose(el,done){
      if(!el||!el.animate||this.reduced()){ if(done)done(); return null; }
      const a=el.animate(
        [{opacity:1,transform:"translateY(0) scale(1)"},{opacity:0,transform:"translateY(14px) scale(.975)"}],
        {duration:350,easing:this.EASE_CLOSE,fill:"forwards"}
      );
      a.onfinish=()=>{ if(done)done(); };
      return a;
    },
    drawerOpen(el,side){
      if(!el||!el.animate||this.reduced())return null;
      const from=side==="left"?"translateX(-24px)":"translateX(24px)";
      return el.animate(
        [{opacity:0,transform:from+" scale(.98)"},{opacity:1,transform:"translateX(0) scale(1)"}],
        {duration:700,easing:this.EASE_OPEN,fill:"both"}
      );
    },
    drawerClose(el,side,done){
      if(!el||!el.animate||this.reduced()){ if(done)done(); return null; }
      const to=side==="left"?"translateX(-14px)":"translateX(14px)";
      const a=el.animate(
        [{opacity:1,transform:"translateX(0) scale(1)"},{opacity:0,transform:to+" scale(.985)"}],
        {duration:350,easing:this.EASE_CLOSE,fill:"forwards"}
      );
      a.onfinish=()=>{ if(done)done(); };
      return a;
    },
    dialogOpen(dialog){
      if(!dialog||dialog.open)return;
      dialog.showModal();
      this.popOpen(dialog);
    },
    dialogClose(dialog,done){
      if(!dialog||!dialog.open){ if(done)done(); return; }
      this.popClose(dialog,()=>{ if(dialog.open)dialog.close(); if(done)done(); });
    }
  };
  window.DRMAnim = DRMAnim;

  /* Presence heartbeat (2026-12-26): from the shared shell so every
     page keeps the visitor "online", not only the homepage. The
     server still enforces Active Status OFF from account settings. */
  const presenceBeat = () => {
    const off = window.DRMSettings && window.DRMSettings.get("chatActiveStatus") === false;
    fetch("/api/presence", {method:"POST", headers:{"Content-Type":"application/json"}, credentials:"same-origin", body:JSON.stringify(off ? {active:false} : {})}).catch(()=>{});
  };
  presenceBeat();
  setInterval(presenceBeat, 10000);

  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const searchAction = target && target.closest("[data-global-search-dispatch]");
    if (searchAction) {
      const input = searchAction.closest(".global-search")?.querySelector('input[type="search"]');
      if (input) {
        input.focus();
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    // Main title: always go to the homepage, from any page.
    const brand = target && target.closest("header a.brand, header a.profile-brand");
    if (!brand || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.location.assign("/");
  });

  /* ================= 2A Dismiss Shield (gallery uiux-errors-10c) =================
     Site-wide: the outside click that closes a menu/panel must not
     also activate whatever is beneath it (a card opening, a link
     navigating). Gallery design is a scrim swallowing the first
     click; here one capture shield in the shared shell does the
     same for every menu, instead of a scrim element per component.
     How: window-capture pointerdown runs BEFORE every component's
     own outside-click/pointerdown closer, so it snapshots "a menu
     was open and this press is outside it" even when that closer
     fires on pointerdown (profile drawer, sidebar, dropdowns).
     The matching trusted click is then swallowed whole
     (preventDefault + stopPropagation at window capture, before any
     card/link handler), and a synthetic click on <body> is
     re-dispatched so the components' existing document-level
     closers still close their menus exactly as before — the shield
     adds no second close implementation. Header toggles are exempt
     so switching panels (bell <-> messenger <-> profile <-> menu)
     stays one click; each toggle/closer pair already closes the
     previous panel. Modals with their own backdrop (dialogs,
     settings, compose, cast) are not listed: their backdrop is the
     top element, so nothing beneath can activate. */
  const SHIELD_MENUS = [
    // [open-state selector, "inside" selector (menu + its toggle/backdrop)]
    ["#profileDrawer.is-open", "#profileDrawer,#profileDrawerBackdrop"],
    ["#notificationPanel:not([hidden])", "#notificationPanel,#notifDetail,.notif-row-menu-portal"],
    [".notif-row-menu-portal", ".notif-row-menu-portal,[data-notif-more]"],
    ["#messengerPanel:not([hidden])", "#messengerPanel"],
    ["#msgRowMenu:not([hidden]),#msgDockHeadMenu:not([hidden]),#msgDockMenu:not([hidden]),#msgForwardPop:not([hidden]),#msgGifPop:not([hidden]),#dockReactPop:not([hidden]),#msgPanelOptionsMenu:not([hidden]),#msgPeerMenu:not([hidden]),#msgMsgMenu:not([hidden]),#msgReactPop:not([hidden])",
     "#msgRowMenu,#msgDockHeadMenu,#msgDockMenu,#msgForwardPop,#msgGifPop,#dockReactPop,#msgPanelOptionsMenu,#msgPeerMenu,#msgMsgMenu,#msgReactPop,#msgPanelOptions,.msg-panel-rowmenu,#dockHeadPeer,#msgThreadHead,[data-hctl],[data-tool='gif'],#msgGifBtn"],
    [".folder-nav-panel:not([hidden])", "#movieLibraryDirectoryLayout"],
    [".card-ctx-menu", ".card-ctx-menu"],
    [".drm-dd.open", ".drm-dd.open"],
    [".emoji-picker:not([hidden])", ".emoji-picker"],
    ["#dapVolumeWrap.is-open", "#dapVolumeWrap"],
  ];
  const SHIELD_TOGGLES = "#menuToggle,#profileMenuToggle,#notificationButton,#messengerButton,.slim-bar-btn";
  const shieldOpenMenus = () => {
    const open = SHIELD_MENUS.filter(([sel]) => document.querySelector(sel));
    // Main menu (sidebar): open state lives on <body>/the drawer,
    // the rail itself is always in the DOM.
    if (document.body.classList.contains("sidebar-open") || document.querySelector("#ytSidebar.mobile-open"))
      open.push(["#ytSidebar", "#ytSidebar,#sidebarBackdrop"]);
    return open;
  };
  let shieldArmedAt = 0;
  window.addEventListener("pointerdown", event => {
    shieldArmedAt = 0;
    if (!event.isTrusted || event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(SHIELD_TOGGLES)) return;
    const open = shieldOpenMenus();
    if (!open.length) return;
    if (open.some(([, inside]) => target.closest(inside))) return;
    shieldArmedAt = performance.now();
  }, true);
  window.addEventListener("pointercancel", () => { shieldArmedAt = 0; }, true);
  window.addEventListener("click", event => {
    if (!event.isTrusted || !shieldArmedAt) return;
    const armedFor = performance.now() - shieldArmedAt;
    shieldArmedAt = 0;
    if (armedFor > 1000) return;
    // Swallow the dismiss click whole: nothing beneath activates.
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    // Let every component's own outside-click closer run (target is
    // <body>, outside every menu, inside no card) so menus close
    // through their one existing implementation. Twice: the folder
    // panel's capture closer stopImmediatePropagation()s the first
    // synthetic click, which would starve the other closers when
    // two menus are open; by the second pass it is already closed
    // and every closer is idempotent.
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }, true);

})();
