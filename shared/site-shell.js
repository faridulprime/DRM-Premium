/* Shared site shell helpers for every DRM Premium page.
   UI Customization deleted 2026-12-15 (owner): preference schema/applying,
   sidebar/profile builders (already dead behind the schema guard) removed.
   What remains: the shared Patel motion (window.DRMAnim, used by homepage
   dialogs) and the title-always-home / search-dispatch click handling.
   Settings Sync lives in shared/user-settings.js and is untouched. */
(() => {
  "use strict";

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

})();
