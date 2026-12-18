#!/usr/bin/env python3
"""Movie-library migration integration tests against SQLite's compatible SQL engine."""
from pathlib import Path
import json
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0009_dumc_movie_library.sql"
YEAR_MIGRATION = ROOT / "migrations" / "0010_dumc_release_years_1956_1959.sql"
RENAME_MIGRATION = ROOT / "migrations" / "0029_movie_library_schema_names.sql"
TAXONOMY = ROOT / "homepage" / "folders" / "taxonomy.json"


class MovieLibraryMigrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.taxonomy = json.loads(TAXONOMY.read_text(encoding="utf-8"))
        cls.sql = MIGRATION.read_text(encoding="utf-8")
        cls.year_sql = YEAR_MIGRATION.read_text(encoding="utf-8")
        cls.rename_sql = RENAME_MIGRATION.read_text(encoding="utf-8")
        cls.db = sqlite3.connect(":memory:")
        cls.db.execute("PRAGMA foreign_keys=ON")
        cls.db.executescript("""
            CREATE TABLE users(id TEXT PRIMARY KEY);
            CREATE TABLE videos(id TEXT PRIMARY KEY, title TEXT NOT NULL);
            CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
            INSERT INTO users(id) VALUES ('owner-1');
            INSERT INTO videos(id,title) VALUES ('movie-1','Sample Movie'),('movie-2','Unclassified Movie');
        """)
        cls.db.executescript(cls.sql)
        cls.db.executescript(cls.year_sql)
        cls.db.execute(
            "INSERT INTO settings(key,value) VALUES(?,?)",
            ("dumc_folder_name_override:DUMC", "Root name"),
        )
        cls.db.executescript(cls.rename_sql)

    @classmethod
    def tearDownClass(cls):
        cls.db.close()

    def test_schema_uses_feature_owned_names_and_preserves_overrides(self):
        tables = {
            row[0] for row in self.db.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }
        self.assertTrue({
            "movie_folders", "movie_metadata", "movie_folder_assignments",
            "movie_audio_tracks", "movie_subtitles",
        }.issubset(tables))
        self.assertFalse(any(name.startswith("dumc_") for name in tables))
        saved = self.db.execute(
            "SELECT value FROM settings WHERE key='movie_folder_name_override:MOVIE_LIBRARY_ROOT'"
        ).fetchone()
        self.assertEqual(saved[0], "Root name")
        self.assertIsNone(self.db.execute(
            "SELECT value FROM settings WHERE key='dumc_folder_name_override:DUMC'"
        ).fetchone())

    def test_api_routes_are_behind_admin_authentication(self):
        api = (ROOT / "functions" / "api" / "[[path]].js").read_text(encoding="utf-8")
        auth_gate = api.index('const user=await getSession(req,env);if(!user||!["owner","admin","moderator"].includes(user.role))')
        movie_routes = api.index('if(p[0]==="admin"&&p[1]==="movie-library")')
        self.assertLess(auth_gate, movie_routes)
        for marker in ('p[2]==="folders"', 'p[2]==="movies"', '"dubbed_language"', '"subtitle_language"'):
            self.assertIn(marker, api)

    def test_public_homepage_uses_taxonomy_and_client_side_filter(self):
        api = (ROOT / "functions" / "api" / "[[path]].js").read_text(encoding="utf-8")
        html = (ROOT / "homepage" / "homepage.html").read_text(encoding="utf-8")
        home = (ROOT / "homepage" / "folders" / "navigation.js").read_text(encoding="utf-8")
        system = (ROOT / "homepage" / "folders" / "service.js").read_text(encoding="utf-8")
        self.assertIn('if(p[0]==="movie-library"&&p[1]==="browse"&&m==="GET")', api)
        self.assertIn('id="moviesPanel"', html)
        self.assertIn('id="movieLibraryCategories"', html)
        self.assertIn('/homepage/folders/service.js?v=movie-library-01', html)
        self.assertIn('/homepage/folders/navigation.js?v=movie-library-01', html)
        self.assertIn('window.MovieFolders?.loadTaxonomy', home)
        self.assertIn('window.DRMFolderFilter?.set', home)
        self.assertIn('Folder filtering is client-side', home)
        self.assertNotIn('window.MovieFolders?.browse', home)
        self.assertIn('const VERSION="1.0.0",API="/api/movie-library",ADMIN="/api/admin/movie-library",TAXONOMY="/homepage/folders/taxonomy.json"', system)
        self.assertIn('const browse=(params={})=>', system)
        self.assertIn('const loadMovies=(params={})=>', system)
        self.assertIn('folderId==="ARCHIVED"', api)
        self.assertIn('u.searchParams.get("year")', api)
        self.assertIn('if(yearParam==="unknown")', api)
        self.assertIn('AND dm.release_year=?', api)
        self.assertIn('Provide an HTTPS audio source URL', api)
        self.assertIn('Provide an HTTPS subtitle source URL', api)

    def test_category_and_release_year_filters_are_composable(self):
        self.db.execute(
            "UPDATE movie_metadata SET original_language_folder_id='LANG_ENGLISH', release_year=2013 "
            "WHERE video_id='movie-1'"
        )
        query = """
            SELECT dm.video_id FROM movie_metadata dm
            WHERE dm.original_language_folder_id IN (
                WITH RECURSIVE descendants(id) AS (
                    SELECT id FROM movie_folders WHERE id=? AND is_archived=0
                    UNION ALL
                    SELECT f.id FROM movie_folders f
                    JOIN descendants d ON f.parent_id=d.id
                    WHERE f.is_archived=0
                )
                SELECT id FROM descendants
            )
            AND dm.release_year=?
        """
        matched = self.db.execute(query, ("LANG_ENGLISH", 2013)).fetchall()
        wrong_year = self.db.execute(query, ("LANG_ENGLISH", 2018)).fetchall()
        wrong_category = self.db.execute(query, ("LANG_TELUGU", 2013)).fetchall()
        self.assertEqual(matched, [("movie-1",)])
        self.assertEqual(wrong_year, [])
        self.assertEqual(wrong_category, [])

    def test_seed_matches_versioned_taxonomy(self):
        expected = []
        def walk(node, parent=None):
            expected.append((node["id"], parent))
            for child in node.get("children", []):
                walk(child, node["id"])
        walk(self.taxonomy)
        self.assertEqual(self.taxonomy.get("name"), "Movie Library")
        self.assertEqual(self.taxonomy.get("id"), "MOVIE_LIBRARY_ROOT")
        self.assertFalse(any(node.get("id") == "00_SYSTEM" for node in self.taxonomy.get("children", [])))
        self.assertIsNone(self.db.execute("SELECT id FROM movie_folders WHERE id='00_SYSTEM'").fetchone())
        actual = self.db.execute(
            "SELECT id,parent_id FROM movie_folders ORDER BY id"
        ).fetchall()
        self.assertEqual(len(expected), 225)
        self.assertEqual(len(actual), len(expected))
        self.assertEqual(set(actual), set(expected))
        self.assertEqual(self.db.execute(
            "SELECT COUNT(DISTINCT id) FROM movie_folders"
        ).fetchone()[0], 230)

    def test_year_taxonomy_is_contiguous_from_1950_through_2027(self):
        root = next(node for node in self.taxonomy["children"] if node["id"] == "08_RELEASE_YEARS")
        years = []
        def walk(nodes):
            for node in nodes:
                if node["id"].startswith("YEAR_") and node["id"][5:9].isdigit() and len(node["id"]) == 9:
                    years.append(int(node["id"][5:]))
                walk(node.get("children", []))
        walk(root.get("children", []))
        public_years = sorted(year for year in years if 1950 <= year <= 2027)
        self.assertEqual(public_years, list(range(1950, 2028)))
        db_years = self.db.execute(
            "SELECT id FROM movie_folders WHERE id GLOB 'YEAR_[0-9][0-9][0-9][0-9]'"
        ).fetchall()
        self.assertEqual(len(db_years), 80)  # 1950–2029 remain stored; public navigation includes 1950–2027.

    def test_existing_videos_are_backfilled_without_guessing(self):
        rows = self.db.execute(
            "SELECT video_id,original_language_folder_id,industry_folder_id,"
            "production_country_folder_id,release_year,metadata_json FROM movie_metadata"
        ).fetchall()
        self.assertEqual(len(rows), 2)
        for row in rows:
            self.assertEqual(row[1:5], (None, None, None, None))
            self.assertEqual(json.loads(row[5]), {})

    def test_movie_folder_relationship_supports_multiple_dimensions(self):
        self.db.execute(
            "INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)",
            ("movie-1","GENRE_ACTION","genre","owner-1",1),
        )
        self.db.execute(
            "INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)",
            ("movie-1","GENRE_THRILLER","genre","owner-1",1),
        )
        self.db.execute(
            "INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)",
            ("movie-1","DUB_HINDI_DUBBED","dubbed_language","owner-1",1),
        )
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM movie_folder_assignments WHERE video_id='movie-1'"
        ).fetchone()[0], 3)

    def test_duplicate_assignment_is_rejected(self):
        row = ("movie-2","GENRE_DRAMA","genre","owner-1",1)
        self.db.execute("INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)", row)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)", row)

    def test_invalid_release_year_and_orphan_folder_are_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE movie_metadata SET release_year=1700 WHERE video_id='movie-1'"
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)",
                ("movie-1","MISSING_FOLDER","genre","owner-1",1),
            )

    def test_audio_and_subtitle_assets_require_a_reference(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO movie_audio_tracks(id,video_id,language_folder_id,track_type,created_at,updated_at) "
                "VALUES('a1','movie-1','LANG_HINDI','dubbed',1,1)"
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO movie_subtitles(id,video_id,language_folder_id,created_at,updated_at) "
                "VALUES('s1','movie-1','SUBTITLE_BANGLA',1,1)"
            )
        self.db.execute(
            "INSERT INTO movie_audio_tracks(id,video_id,language_folder_id,track_type,source_url,created_at,updated_at) "
            "VALUES('a2','movie-1','LANG_HINDI','dubbed','https://media.example/audio.aac',1,1)"
        )
        self.db.execute(
            "INSERT INTO movie_subtitles(id,video_id,language_folder_id,source_url,created_at,updated_at) "
            "VALUES('s2','movie-1','SUBTITLE_BANGLA','https://media.example/subtitles/bn.srt',1,1)"
        )

    def test_video_delete_cascades_movie_relations_but_preserves_taxonomy(self):
        self.db.execute(
            "INSERT INTO movie_folder_assignments VALUES(?,?,?,?,?)",
            ("movie-1","GENRE_ACTION","genre","owner-1",1),
        )
        self.db.execute("DELETE FROM videos WHERE id='movie-1'")
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM movie_metadata WHERE video_id='movie-1'"
        ).fetchone()[0], 0)
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM movie_folder_assignments WHERE video_id='movie-1'"
        ).fetchone()[0], 0)
        self.assertEqual(self.db.execute(
            "SELECT COUNT(*) FROM movie_folders"
        ).fetchone()[0], 226)


if __name__ == "__main__":
    unittest.main(verbosity=2)
