-- 0015_theme.sql — Color Hacker live theme (owner-managed site colours, 2026-12-05).
-- site_theme holds one row per mode ('light'/'dark'); tokens is a JSON object with
-- the 15 theme tokens (accent, accent2, bg, ink, badge_bg, border, success, danger,
-- warning, info, heart_start, heart_end, star_gold, star_silver, star_bronze).
-- theme_presets holds saved named themes (built-ins + owner-saved).
-- Managed by the owner from the Color Hacker dialog (color-hacker.js ch-01);
-- GET /api/theme is public, all writes are owner-only (functions/api/[[path]].js).
-- Additive and idempotent; no existing rows are changed.
CREATE TABLE IF NOT EXISTS site_theme (
  mode TEXT PRIMARY KEY,
  tokens TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS theme_presets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mode TEXT NOT NULL,
  tokens TEXT NOT NULL,
  created_at TEXT NOT NULL
);
-- Seed both modes with the CURRENT live colours (verified against site-shell.css):
-- light accent #FF2626/#FF5252, dark accent #FF1717/#FF1742, light bg #E8E8E8 / ink
-- #141414, dark bg #111216 / ink #F3F0ED. INSERT OR IGNORE so re-running is safe.
INSERT OR IGNORE INTO site_theme(mode, tokens, updated_at) VALUES
('light', '{"accent":"#FF2626","accent2":"#FF5252","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z'),
('dark', '{"accent":"#FF1717","accent2":"#FF1742","bg":"#111216","ink":"#F3F0ED","badge_bg":"rgba(10,10,14,.78)","border":"rgba(235,238,245,.10)","success":"#16a34a","danger":"#ef8383","warning":"#dfbd8d","info":"#3b82f6","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z');
-- Seed the five built-in presets (all light mode, bg #E8E8E8, ink #141414).
INSERT OR IGNORE INTO theme_presets(id, name, mode, tokens, created_at) VALUES
('preset-original-red', 'Original Red', 'light', '{"accent":"#FF1717","accent2":"#FF1742","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z'),
('preset-sapphire-blue', 'Sapphire Blue', 'light', '{"accent":"#3B82F6","accent2":"#60A5FA","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z'),
('preset-ff2626', '#FF2626', 'light', '{"accent":"#FF2626","accent2":"#FF5252","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z'),
('preset-emerald-teal', 'Emerald Teal', 'light', '{"accent":"#0D9488","accent2":"#2DD4BF","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z'),
('preset-sunset-orange', 'Sunset Orange', 'light', '{"accent":"#EA580C","accent2":"#FB923C","bg":"#E8E8E8","ink":"#141414","badge_bg":"rgba(10,10,12,.88)","border":"#d5d5d5","success":"#16a34a","danger":"#991b1b","warning":"#805500","info":"#2563eb","heart_start":"#FF4D8D","heart_end":"#E01135","star_gold":"#FFD700","star_silver":"#C0C0C0","star_bronze":"#CD7F32"}', '2026-12-05T06:20:00Z');
