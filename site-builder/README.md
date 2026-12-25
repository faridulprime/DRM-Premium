# Site Builder

Owner-only Website Builder overlay on the homepage: markup in
`homepage/homepage.html` (`#siteBuilder`), logic in `site-builder.js`,
styles in `site-builder.css`. Moved out of `homepage/homepage.js/css`
2026-12-25. Classic script in shared global scope — it loads after
`homepage.js` and calls `initSiteBuilder();init();`.
