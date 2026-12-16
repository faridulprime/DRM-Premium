# Mobile Sidebar

Mobile (≤760px) navigation drawer, Design 02 Frosted Glass: floating,
**230px** wide, `top:58px` below the menu button, left/bottom inset
10px, radius 24px, 34px frosted-glass close disc tucked into the
top-right corner. Menu: Home / Movies / Settings Sync / Follow Us /
DRM– Backup — nothing else (no profile row, Videos, References,
Articles, Books, YOU heading or About; those were deleted).
`mobile-sidebar.html` (brand header) is middleware-injected at
`<!--DRM-MOBILE-SIDEBAR-->` inside
`../desktop-sidebar/desktop-sidebar.html`; CSS is scoped to the
homepage and public-profile pages. See `../README.md`.
