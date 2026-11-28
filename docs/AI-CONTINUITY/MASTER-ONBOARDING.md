# DRM Premium — AI Master Onboarding
Version: 0.2.0
Last verified against: main, 2026-11-29

## Start here
1. Read the root README before proposing infrastructure or deployment changes.
2. Read the relevant subsystem specification before editing: DUFS, DUME, DUSS, DUPS or DUCS.
3. Inspect the current branch and fetch fresh file contents before editing.

## Project facts
DRM Premium is a Cloudflare Pages website with Pages Functions and Cloudflare D1. Application roles are Owner, Admin and User. DUFS is the current folder and Movies taxonomy; legacy DUMC table names, stable IDs and API aliases remain for database compatibility.

## Change safety
- Work on the branch authorized for the task. The default production branch is main.
- Do not merge, push or deploy without explicit user authorization.
- Never point Preview at Production D1.
- Keep changes scoped and inspect runtime dependencies before deleting code.
- Do not claim browser, runtime or production validation unless it was performed.
- Never include passwords, API keys or tokens in repository documentation or chat.

## System ownership
- DUME: motion and animation.
- DUSS: dimensions, spacing, typography and layout geometry.
- DUPS: positioning, anchors and stacking.
- DUCS: colors and semantic color meaning.

## Evidence discipline
Separate implemented, partially implemented, planned, unknown and tested states. Treat static source checks as static checks only. Do not infer runtime behavior from token presence or file names.

## D1 migration inventory
Run node scripts/validate-migration-inventory.mjs after changing migrations/** or the migration manifest. It checks SQL file coverage, execution order, dependencies and duplicate-prefix notes. It never connects to D1 or executes SQL.

## Access limitations
These documents do not grant GitHub, Cloudflare, database or other service permissions. A new AI account needs access granted independently by the project owner.
