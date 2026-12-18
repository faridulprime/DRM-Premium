#!/usr/bin/env python3
"""Guard against reintroducing retired universal-system code and paths."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_FILES = [
    "functions/api/[[path]].js",
    "homepage/homepage.html",
    "homepage/homepage.css",
    "homepage/homepage.js",
    "homepage/folders/service.js",
    "homepage/folders/navigation.js",
    "homepage/folders/taxonomy.json",
    "shared/theme.css",
    "shared/site-shell.css",
    "shared/theme-mode.js",
    "shared/tokens/sizing.css",
    "shared/tokens/positioning.css",
    "shared/tokens/colors/index.css",
    "shared/tokens/colors/themes/page-mapping.css",
    "shared/animations/drawer-controller.js",
    "shared/scrolling/scrollbars.js",
    "shared/scrolling/scrollbars.css",
    "header/header.css",
    "profile/profile.css",
    "messages/messages.css",
    "signup/signup.css",
    "DRM-AudioPlayer-v1.0/audio-player.js",
]
RETIRED_MARKERS = [
    "DUME", "DUSS", "DUPS", "DUCS", "DUSB",
    "DUMC", "DUFS", "DULM", "DUFL", "DUFN",
    "dume-", "duss-", "dups-", "ducs-", "dusb-",
    "dumc_", "dufs-", "dulm-", "dufl-", "dufn-",
]
RETIRED_PATHS = [
    "shared/motion.js",
    "shared/scrollbar.js",
    "shared/scrollbar.css",
    "homepage/folder-system.js",
    "homepage/home-folders.js",
    "shared/taxonomy.json",
    "shared/colors",
    "shared/sizing-tokens.css",
    "shared/positioning-tokens.css",
    "assets/motion/motion-controller.js",
    "assets/motion",
    "assets/js/pages/dufs-manager.js",
    "assets/colors",
    "assets/sizing",
    "assets/positioning",
    "assets/css/pages",
]


def fail(message: str) -> None:
    raise AssertionError(message)


def main() -> int:
    for relative in RUNTIME_FILES:
        path = ROOT / relative
        if not path.is_file():
            fail(f"Missing runtime-owned file: {relative}")
        source = path.read_text(encoding="utf-8")
        found = [marker for marker in RETIRED_MARKERS if marker in source]
        if found:
            fail(f"{relative}: retired identifiers remain: {', '.join(found)}")

    for relative in RETIRED_PATHS:
        if (ROOT / relative).exists():
            fail(f"Retired path still exists: {relative}")

    html = (ROOT / "homepage/homepage.html").read_text(encoding="utf-8")
    for path in (
        "/homepage/folders/service.js",
        "/homepage/folders/navigation.js",
        "/shared/animations/drawer-controller.js",
        "/shared/scrolling/scrollbars.js",
        "/shared/tokens/sizing.css",
        "/shared/tokens/positioning.css",
        "/shared/tokens/colors/index.css",
    ):
        if path not in html:
            fail(f"Homepage is missing the relocated runtime asset: {path}")

    api = (ROOT / "functions/api/[[path]].js").read_text(encoding="utf-8")
    if 'p[0]==="movie-library"' not in api or 'p[1]==="movie-library"' not in api:
        fail("Movie-library API routes were not moved to their feature namespace")
    for table in (
        "movie_folders", "movie_metadata", "movie_folder_assignments",
        "movie_audio_tracks", "movie_subtitles",
    ):
        if table not in api:
            fail(f"Movie-library API is missing its feature-owned table: {table}")
    if "/api/dufs" in api or "/api/dumc" in api:
        fail("Retired API aliases remain in the backend")

    taxonomy = json.loads((ROOT / "homepage/folders/taxonomy.json").read_text(encoding="utf-8"))
    if taxonomy.get("id") != "MOVIE_LIBRARY_ROOT" or taxonomy.get("name") != "Movie Library":
        fail("Movie-library taxonomy still exposes the retired root identity")
    if any(node.get("id") == "00_SYSTEM" for node in taxonomy.get("children", [])):
        fail("Internal system-documentation folders remain in the movie taxonomy")

    print(f"PASS: {len(RUNTIME_FILES)} runtime files, {len(RETIRED_PATHS)} retired paths and relocated API/assets verified.")
    print("NOTE: Historical applied migration filenames are intentionally excluded and remain immutable.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (AssertionError, OSError, json.JSONDecodeError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
