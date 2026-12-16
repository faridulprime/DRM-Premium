# Profile

নিজের প্রোফাইল page + profile drawer + profile-complete bar-এর সব CSS এখানে (`profile.css`)। অন্য folder থেকে `.profile-*` style করা যাবে না (profile menu button header-এর)।

Profile menu design: Facebook-style account menu (2026-12-17) — 360px card (mobile-এ viewport−16px), #242526, radius 8, Segoe font stack। উপরে profile card: 36px avatar + নাম/@username/View-Setup Profile, divider, Inbox (unread badge-সহ)। Row গুলো 36px icon circle + chevron: Settings & privacy (Settings Sync popup), Help & support (Telegram/Inbox subpanel), Report a problem (Telegram, CTRL B), Display & accessibility (reduce-motion + larger-text toggle, DRMSettings-এ account-sync), Log out। নিচে আগের profile details (About/DOB/Gender/Location) আর ছোট email (tap = পুরোটা copy + DRMToast) রাখা আছে। Markup `homepage/homepage.html`-এ, logic `homepage/homepage.js`-এ, style শুধু `profile.css`-এ।
