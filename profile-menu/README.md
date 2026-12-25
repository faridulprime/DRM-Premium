# Profile Menu

Header profile menu component (moved from `profile/` 2026-12-25).
Middleware injects `profile-menu.html` at the profile-menu placeholder;
pages load `profile-menu.css` + `profile-menu.js` and talk to it only
through `window.DRMProfileMenu` and the `drm-profile-menu:logout` event.
No other folder may style `.profile-drawer` / `#profileDrawer`.
Never write a placeholder marker literally inside an HTML comment in
the fragment.
