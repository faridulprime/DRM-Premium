# Desktop Sidebar

Desktop navigation drawer: Home / Movies / Settings Sync / Follow Us /
Copyright-DMCA (`/dmca`) / Terms (`/terms`) / Privacy (`/privacy`) /
DRM– Backup. `desktop-sidebar.html` is middleware-injected at
`<!--DRM-SIDEBAR-->` (homepage + public profile) and contains the
`<!--DRM-MOBILE-SIDEBAR-->` placeholder for the mobile brand header.
`desktop-sidebar.css` is loaded by homepage, public profile and
signup (messages/profile have no drawer and do not load it); `desktop-sidebar.js` wires the drawer on pages
other than the homepage (homepage wiring is in `homepage/homepage.js`).
The mobile form lives in `../mobile-sidebar/`. See `../README.md`.
