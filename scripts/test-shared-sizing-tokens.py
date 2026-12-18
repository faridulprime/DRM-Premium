#!/usr/bin/env python3
"""Static checks for active shared sizing tokens token definitions and consumers.

This test follows the current shared token file and feature-owned stylesheets.
It deliberately does not validate the retired assets/css/pages/ stylesheet set.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]


def fail(message: str) -> None:
    raise AssertionError(message)


def read(path: str) -> str:
    target = ROOT / path
    if not target.is_file():
        fail(f"Missing required file: {path}")
    return target.read_text(encoding="utf-8")


def check_token(tokens: str, name: str, expected: str) -> None:
    matches = re.findall(
        rf"^\s*{re.escape(name)}\s*:\s*([^;]+);",
        tokens,
        flags=re.MULTILINE,
    )
    if len(matches) != 1:
        fail(f"{name}: expected exactly one definition, found {len(matches)}")
    actual = matches[0].strip()
    if actual != expected:
        fail(f"{name}: expected {expected!r}, found {actual!r}")


def check_reference(source: str, name: str, path: str) -> None:
    if not re.search(rf"var\(\s*{re.escape(name)}(?:\s*,|\s*\))", source):
        fail(f"{path}: missing semantic reference to {name}")


def check_balanced_braces(path: str, source: str) -> None:
    clean = re.sub(r"/\*[\s\S]*?\*/", "", source)
    clean = re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"", "", clean)
    depth = 0
    for char in clean:
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth < 0:
                fail(f"{path}: closing brace appears before an opening brace")
    if depth:
        fail(f"{path}: {depth} unclosed CSS brace(s)")


def main() -> int:
    tokens = read("shared/tokens/sizing.css")
    css_paths = [
        "homepage/homepage.css",
        "header/header.css",
        "sidebar/desktop-sidebar/desktop-sidebar.css",
        "profile/profile.css",
        "messages/messages.css",
        "signup/signup.css",
    ]
    css = {path: read(path) for path in css_paths}

    token_values = {
        "--drm-size-touch-target-min": "2.75rem",
        "--drm-size-icon-size-sidebar-glyph": "1.25rem",
        "--drm-size-icon-size-sidebar-glyph-mobile": "1.1875rem",
        "--drm-size-icon-size-profile-brand": "1.875rem",
        "--drm-size-icon-size-profile-brand-mobile": "1.6875rem",
        "--drm-size-page-gutter-home-desktop": "1.375rem",
        "--drm-size-card-padding-lg": "var(--drm-size-space-6)",
    }
    for name, expected in token_values.items():
        check_token(tokens, name, expected)

    consumers = {
        "--drm-size-touch-target-min": [
            "homepage/homepage.css",
            "header/header.css",
            "sidebar/desktop-sidebar/desktop-sidebar.css",
            "profile/profile.css",
            "messages/messages.css",
        ],
        "--drm-size-icon-size-sidebar-glyph": [
            "sidebar/desktop-sidebar/desktop-sidebar.css",
        ],
        "--drm-size-icon-size-sidebar-glyph-mobile": [
            "sidebar/desktop-sidebar/desktop-sidebar.css",
        ],
        "--drm-size-icon-size-profile-brand": ["profile/profile.css"],
        "--drm-size-icon-size-profile-brand-mobile": ["profile/profile.css"],
        "--drm-size-page-gutter-home-desktop": ["homepage/homepage.css"],
        "--drm-size-card-padding-lg": ["profile/profile.css"],
    }
    for name, paths in consumers.items():
        for path in paths:
            check_reference(css[path], name, path)

    for path, source in css.items():
        check_balanced_braces(path, source)

    templates = [
        "homepage/homepage.html",
        "profile/profile.html",
        "messages/messages.html",
        "signup/signup.html",
    ]
    for path in templates:
        html = read(path)
        links = re.findall(
            r'<link\b[^>]*href=["\']/?shared/sizing-tokens\.css\?v=(sizing-[^"\']+)["\'][^>]*>',
            html,
            flags=re.IGNORECASE,
        )
        if links != ["sizing-10"]:
            fail(f"{path}: expected one shared shared sizing tokens sizing-10 link, found {links}")
        if "/assets/sizing/" in html:
            fail(f"{path}: legacy assets/sizing stylesheet is still linked")

    print(
        f"PASS: {len(token_values)} shared sizing tokens token definitions, "
        f"{sum(map(len, consumers.values()))} active selector references, "
        f"{len(css_paths)} feature-owned CSS brace checks, and "
        f"{len(templates)} active template cache-key checks."
    )
    print("NOTE: Static source verification only; no browser geometry is inferred.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AssertionError as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        raise SystemExit(1)
