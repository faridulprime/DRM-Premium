# Homepage movie folders

This folder owns the homepage movie-library feature.

- `folders-service.js` — fetch wrapper and client methods for `/api/movie-library` and `/api/admin/movie-library`.
- `folders-navigation.js` — folder navigation, menu state, search/filter integration and movie-grid rendering.
- **Multi-chip filters (6A, gallery uiux-errors-10g):** one active
  folder per group (`activeByGroup`), combined AND with each other
  and the homepage category pill in `homepage.js`
  (`folderFilters` Map + `DRMFolderFilter.set/remove/clear`).
  Clicking a folder sets only its group; clicking it again or its
  tray chip removes only that group (`DRMFolderFilterUI.clearGroup`).
  Count pills count candidate AND category AND other active groups.
- **Count pills (3A, gallery uiux-errors-10d):** every folder button
  shows a count pill (titles it holds). Since 1A server pagination
  the browser holds no catalogue, so counts come from
  `GET /api/videos?counts=<group>` through homepage.js
  `window.DRMFolderCounts` (fetched when a panel opens, counted
  server-side with the same folder predicates the click filter
  uses, candidate AND category AND other active groups; refreshed
  via `MovieFoldersRefresh` when counts land). Empty
  folders are dimmed (`.45`) with an `Empty` pill but stay clickable
  — the status line and the filter-tray chip are the way back, never
  a dead-end. No pill while the catalogue is unknown (never a fake
  0). The old chevron is deleted; pill styles live in
  `homepage/homepage.css` with the rest of the folder-nav rules.
- `folders-taxonomy.json` — canonical static folder taxonomy used for initial navigation and migration checks.

The database tables are feature-owned names (`movie_folders`, `movie_metadata`,
`movie_folder_assignments`, `movie_audio_tracks`, `movie_subtitles`).
The data-preserving schema rename is migration `0029_movie_library_schema_names.sql`.

Do not recreate a cross-feature folder framework or add cross-feature aliases here.
Reusable site-wide behavior belongs in `shared/`; movie-specific behavior stays here.

Custom folders are public collections (owner decision 2026-12-26):
they are listed and browsable by everyone, guests included, through
`/api/movie-library/browse`. There is no private-folder promise;
only editing a folder is restricted (creator, Moderator or Owner).
