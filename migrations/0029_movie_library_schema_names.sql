-- Rename the former universal collection schema to feature-owned movie-library names.
-- Preserve every movie, folder, assignment, audio track, subtitle and folder-name override.
ALTER TABLE dumc_folders RENAME TO movie_folders;
ALTER TABLE dumc_movies RENAME TO movie_metadata;
ALTER TABLE dumc_movie_folder_assignments RENAME TO movie_folder_assignments;
ALTER TABLE dumc_audio_tracks RENAME TO movie_audio_tracks;
ALTER TABLE dumc_subtitles RENAME TO movie_subtitles;

DROP INDEX IF EXISTS uq_dumc_folder_scope_name;
DROP INDEX IF EXISTS idx_dumc_folders_parent_order;
DROP INDEX IF EXISTS idx_dumc_folders_owner;
DROP INDEX IF EXISTS idx_dumc_movies_language;
DROP INDEX IF EXISTS idx_dumc_movies_industry;
DROP INDEX IF EXISTS idx_dumc_movies_country_year;
DROP INDEX IF EXISTS idx_dumc_assignments_folder;
DROP INDEX IF EXISTS idx_dumc_assignments_video;
DROP INDEX IF EXISTS idx_dumc_audio_video;
DROP INDEX IF EXISTS uq_dumc_audio_default;
DROP INDEX IF EXISTS idx_dumc_subtitles_video;
DROP INDEX IF EXISTS uq_dumc_subtitle_default;

CREATE UNIQUE INDEX IF NOT EXISTS uq_movie_folder_scope_name
 ON movie_folders(ifnull(parent_id,''),ifnull(owner_id,''),name COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS idx_movie_folders_parent_order
 ON movie_folders(parent_id,is_archived,sort_order,name);
CREATE INDEX IF NOT EXISTS idx_movie_folders_owner
 ON movie_folders(owner_id,is_archived);
CREATE INDEX IF NOT EXISTS idx_movie_metadata_language
 ON movie_metadata(original_language_folder_id);
CREATE INDEX IF NOT EXISTS idx_movie_metadata_industry
 ON movie_metadata(industry_folder_id);
CREATE INDEX IF NOT EXISTS idx_movie_metadata_country_year
 ON movie_metadata(production_country_folder_id,release_year);
CREATE INDEX IF NOT EXISTS idx_movie_assignments_folder
 ON movie_folder_assignments(folder_id,relation_type,video_id);
CREATE INDEX IF NOT EXISTS idx_movie_assignments_video
 ON movie_folder_assignments(video_id,relation_type);
CREATE INDEX IF NOT EXISTS idx_movie_audio_video
 ON movie_audio_tracks(video_id,track_type,sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS uq_movie_audio_default
 ON movie_audio_tracks(video_id,track_type) WHERE is_default=1;
CREATE INDEX IF NOT EXISTS idx_movie_subtitles_video
 ON movie_subtitles(video_id,language_folder_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_movie_subtitle_default
 ON movie_subtitles(video_id) WHERE is_default=1;

-- Replace the branded root identifier without disturbing its child tree or references.
INSERT INTO movie_folders(id,parent_id,name,description,kind,sort_order,is_system,owner_id,is_archived,created_at,updated_at)
 SELECT 'MOVIE_LIBRARY_ROOT',NULL,'Movie Library','Movie classification and folder catalog.','Root',0,1,NULL,0,created_at,updated_at
 FROM movie_folders WHERE id='DUMC'
 AND NOT EXISTS(SELECT 1 FROM movie_folders WHERE id='MOVIE_LIBRARY_ROOT');
UPDATE movie_folders SET parent_id='MOVIE_LIBRARY_ROOT' WHERE parent_id='DUMC';
UPDATE movie_metadata SET original_language_folder_id='MOVIE_LIBRARY_ROOT' WHERE original_language_folder_id='DUMC';
UPDATE movie_metadata SET industry_folder_id='MOVIE_LIBRARY_ROOT' WHERE industry_folder_id='DUMC';
UPDATE movie_metadata SET production_country_folder_id='MOVIE_LIBRARY_ROOT' WHERE production_country_folder_id='DUMC';
UPDATE movie_folder_assignments SET folder_id='MOVIE_LIBRARY_ROOT' WHERE folder_id='DUMC';
UPDATE movie_audio_tracks SET language_folder_id='MOVIE_LIBRARY_ROOT' WHERE language_folder_id='DUMC';
UPDATE movie_subtitles SET language_folder_id='MOVIE_LIBRARY_ROOT' WHERE language_folder_id='DUMC';
DELETE FROM movie_folders WHERE id='DUMC';

-- Remove the former system-documentation subtree; it is not movie taxonomy.
WITH RECURSIVE system_nodes(id) AS (
 SELECT id FROM movie_folders WHERE id='00_SYSTEM'
 UNION ALL
 SELECT f.id FROM movie_folders f JOIN system_nodes s ON f.parent_id=s.id
)
UPDATE movie_folders SET parent_id=NULL WHERE id IN (SELECT id FROM system_nodes);
WITH RECURSIVE system_nodes(id) AS (
 SELECT id FROM movie_folders WHERE id='00_SYSTEM'
 UNION ALL
 SELECT f.id FROM movie_folders f JOIN system_nodes s ON f.parent_id=s.id
)
DELETE FROM movie_folders WHERE id IN (SELECT id FROM system_nodes);

UPDATE settings
 SET key='movie_folder_name_override:' || substr(key,length('dumc_folder_name_override:')+1)
 WHERE key LIKE 'dumc_folder_name_override:%';
UPDATE settings
 SET key='movie_folder_name_override:MOVIE_LIBRARY_ROOT'
 WHERE key='movie_folder_name_override:DUMC';
