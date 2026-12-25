# Homepage movie folders

This folder owns the homepage movie-library feature.

- `folders-service.js` — fetch wrapper and client methods for `/api/movie-library` and `/api/admin/movie-library`.
- `folders-navigation.js` — folder navigation, menu state, search/filter integration and movie-grid rendering.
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
