const GITHUB_AUDIO_API = "https://api.github.com/repos/faridulprime/DRM-Premium/contents/audio?ref=main";
const GITHUB_AUDIO_TREE = "https://github.com/faridulprime/DRM-Premium/tree/main/audio";
const GITHUB_AUDIO_MANIFEST = "https://raw.githubusercontent.com/faridulprime/DRM-Premium/main/audio/catalog.json";
// NOTE (2026-12-16): unauthenticated api.github.com calls from Cloudflare
// Workers share egress IPs with countless other Workers, so GitHub's
// 60 req/hour unauthenticated limit is effectively always exhausted from
// the edge (live symptom: catalog authoritative=false, files=0, while the
// same request succeeds from a residential IP). The listing therefore
// falls back, in order, to (1) the API with an optional GITHUB_TOKEN env
// secret (5000 req/hour, per-account), (2) the github.com tree page's
// embedded JSON, and (3) audio/catalog.json on raw.githubusercontent.com,
// which a GitHub Action regenerates on every push touching audio/.
// Short TTL so a file added to / deleted from the GitHub /audio/ folder
// shows up (or disappears) on the site within seconds, not minutes.
// Revalidation is conditional (ETag), so an unchanged folder costs one
// lightweight 304 instead of a full listing download.
const CACHE_TTL_MS = 15_000;
// After a failed lookup, retry soon instead of pinning a stale/empty
// catalog for a full TTL window.
const FAILURE_RETRY_MS = 15_000;
const CACHE_ENTRY_TTL_SECONDS = 86_400;
const AUDIO_CATALOG_CACHE_PATH = "/__internal/audio-catalog-cache-v2.json";
const AUDIO_EXTENSIONS = [".mp3", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".flac", ".webm"];
const AUDIO_EXTENSION_RE = /\.(?:mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i;

let memoryNames = null;
let memoryEtag = null;
let memoryUpdatedAt = 0;
let memoryRetryAfter = 0;

function validAudioName(name) {
  if (typeof name !== "string" || name.length === 0 || name.length > 255) return false;
  if (name === "." || name === ".." || name.includes("/") || name.includes("\\")) return false;
  const lower = name.toLowerCase();
  return AUDIO_EXTENSIONS.some(ext => lower.endsWith(ext));
}

function sortedUniqueNames(names) {
  return [...new Set(names.filter(validAudioName))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}

function getCache(origin) {
  try {
    if (typeof caches === "undefined" || !caches.default) return null;
    return { cache: caches.default, key: new Request(new URL(AUDIO_CATALOG_CACHE_PATH, origin).href) };
  } catch {
    return null;
  }
}

async function readCache(cacheInfo) {
  if (!cacheInfo) return null;
  try {
    const response = await cacheInfo.cache.match(cacheInfo.key);
    if (!response) return null;
    const entry = await response.json();
    if (!entry || !Array.isArray(entry.names) || !Number.isFinite(Number(entry.fetchedAt))) return null;
    return {
      names: sortedUniqueNames(entry.names),
      etag: typeof entry.etag === "string" ? entry.etag : null,
      fetchedAt: Number(entry.fetchedAt)
    };
  } catch {
    return null;
  }
}

async function writeCache(cacheInfo, names, etag, fetchedAt) {
  if (!cacheInfo) return;
  try {
    const response = new Response(JSON.stringify({ names, etag, fetchedAt }), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": `public, max-age=${CACHE_ENTRY_TTL_SECONDS}`
      }
    });
    await cacheInfo.cache.put(cacheInfo.key, response);
  } catch {
    // The in-memory cache and D1 fallback keep playlist reads available if the
    // edge cache cannot store this entry in a local or preview environment.
  }
}

// Returns { names, etag, source } on a fresh listing, { notModified: true }
// when the stored ETag still matches, and throws on any other failure.
async function fetchAudioNamesFromApi(etag, token) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "DRM-Premium-Audio-Playlist",
    // Cache-bust: never accept a CDN-cached listing for the /audio/ folder.
    "Cache-Control": "no-cache"
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (etag) headers["If-None-Match"] = etag;
  const response = await fetch(GITHUB_AUDIO_API, {
    headers,
    cache: "no-store",
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (response.status === 304) return { notModified: true };
  if (!response.ok) throw new Error(`GitHub audio listing returned HTTP ${response.status}`);
  const listing = await response.json();
  if (!Array.isArray(listing)) throw new Error("GitHub audio listing was not an array");
  return {
    names: sortedUniqueNames(listing.filter(item => item && item.type === "file").map(item => item.name)),
    etag: response.headers.get("etag"),
    source: token ? "github-api-token" : "github-api"
  };
}

// Fallback: the public tree page embeds the same listing as JSON. Not
// subject to the API rate limit that blocks shared Worker egress IPs.
async function fetchAudioNamesFromTreePage() {
  const response = await fetch(GITHUB_AUDIO_TREE, {
    headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; DRM-Premium-Audio-Playlist)", "Cache-Control": "no-cache" },
    cache: "no-store",
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (!response.ok) throw new Error(`GitHub audio tree page returned HTTP ${response.status}`);
  const html = await response.text();
  const match = html.match(/data-target="react-app\.embeddedData">(\{[\s\S]*?\})<\/script>/);
  if (!match) throw new Error("GitHub audio tree page had no embedded listing");
  const data = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  const items = data?.payload?.codeViewTreeRoute?.tree?.items;
  if (!Array.isArray(items)) throw new Error("GitHub audio tree listing was not an array");
  return {
    names: sortedUniqueNames(items.filter(item => item && item.contentType === "file").map(item => item.name)),
    etag: null,
    source: "github-tree"
  };
}

// Last resort: audio/catalog.json, regenerated by a GitHub Action on every
// push touching audio/ and served by the raw CDN (no API rate limit).
// The 15s-bucket query defeats the raw CDN's 5-minute cache.
async function fetchAudioNamesFromManifest() {
  const bucket = Math.floor(Date.now() / CACHE_TTL_MS);
  const response = await fetch(`${GITHUB_AUDIO_MANIFEST}?v=${bucket}`, {
    headers: { Accept: "application/json", "User-Agent": "DRM-Premium-Audio-Playlist", "Cache-Control": "no-cache" },
    cache: "no-store",
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (!response.ok) throw new Error(`GitHub audio manifest returned HTTP ${response.status}`);
  const manifest = await response.json();
  const files = Array.isArray(manifest) ? manifest : manifest?.files;
  if (!Array.isArray(files)) throw new Error("GitHub audio manifest had no files array");
  return { names: sortedUniqueNames(files), etag: null, source: "github-manifest" };
}

async function fetchAudioNames(etag, token) {
  const errors = [];
  try {
    return await fetchAudioNamesFromApi(etag, token);
  } catch (error) {
    errors.push(String(error?.message || error));
  }
  try {
    return await fetchAudioNamesFromTreePage();
  } catch (error) {
    errors.push(String(error?.message || error));
  }
  try {
    return await fetchAudioNamesFromManifest();
  } catch (error) {
    errors.push(String(error?.message || error));
  }
  throw new Error(errors.join("; "));
}

async function stableAudioId(name) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`github-audio:/audio/${name}`));
  const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `github-audio-${hex}`;
}

function audioTitle(name) {
  return name.replace(AUDIO_EXTENSION_RE, "").replace(/_/g, " ").trim().slice(0, 120) || "Audio track";
}

export function canonicalAudioPath(value, origin) {
  try {
    const base = new URL(origin);
    const url = new URL(value, base);
    const host = url.hostname.toLowerCase();
    const isKnownSiteHost = url.origin === base.origin ||
      host === "drmpremium.bond" || host === "www.drmpremium.bond" ||
      host === "drm-premium.pages.dev" || host.endsWith(".drm-premium.pages.dev");
    if (!isKnownSiteHost) return null;
    const pathname = decodeURIComponent(url.pathname);
    if (!pathname.startsWith("/audio/") || pathname.slice("/audio/".length).includes("/") || !AUDIO_EXTENSION_RE.test(pathname)) return null;
    return pathname;
  } catch {
    return null;
  }
}

// Resolves to { tracks, authoritative }.
// authoritative=true means `tracks` is a listing GitHub actually returned
// (fresh, 304-confirmed, or the last successful listing kept as fallback),
// so it is safe to treat a D1 row pointing at a missing /audio/ file as
// deleted. authoritative=false means GitHub could not be reached and no
// earlier listing exists; callers must then keep the D1 rows untouched
// instead of emptying the playlist.
export async function githubAudioCatalog(origin, env) {
  const token = env?.GITHUB_TOKEN || env?.GH_TOKEN || null;
  const now = Date.now();
  if (Array.isArray(memoryNames) && now - memoryUpdatedAt < CACHE_TTL_MS) {
    return { tracks: await catalogTracks(memoryNames, origin), authoritative: true };
  }
  if (now < memoryRetryAfter) {
    // Recent lookup failed: serve the last known listing (if any) without
    // hammering GitHub, but do not pretend it was just refreshed.
    if (Array.isArray(memoryNames)) {
      return { tracks: await catalogTracks(memoryNames, origin), authoritative: true };
    }
    return { tracks: [], authoritative: false };
  }

  const cacheInfo = getCache(origin);
  const cached = await readCache(cacheInfo);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    memoryNames = cached.names;
    memoryEtag = cached.etag;
    memoryUpdatedAt = cached.fetchedAt;
    return { tracks: await catalogTracks(cached.names, origin), authoritative: true };
  }

  const knownNames = Array.isArray(memoryNames) ? memoryNames : (cached ? cached.names : null);
  const knownEtag = memoryEtag || (cached ? cached.etag : null);
  try {
    const result = await fetchAudioNames(knownEtag, token);
    const fetchedAt = Date.now();
    if (result.notModified && knownNames) {
      memoryNames = knownNames;
      memoryEtag = knownEtag;
      memoryUpdatedAt = fetchedAt;
      await writeCache(cacheInfo, knownNames, knownEtag, fetchedAt);
      return { tracks: await catalogTracks(knownNames, origin), authoritative: true };
    }
    memoryNames = result.names;
    memoryEtag = result.etag;
    memoryUpdatedAt = fetchedAt;
    memoryRetryAfter = 0;
    await writeCache(cacheInfo, result.names, result.etag, fetchedAt);
    return { tracks: await catalogTracks(result.names, origin), authoritative: true, source: result.source || null };
  } catch (error) {
    console.warn("Audio catalog lookup failed; serving last known listing/D1 tracks only.", String(error?.message || error));
    // Back off briefly, but NEVER refresh fetchedAt/memoryUpdatedAt here:
    // the old code did, which made a stale listing (with deleted songs, or
    // without new ones) look fresh forever whenever GitHub kept failing.
    memoryRetryAfter = Date.now() + FAILURE_RETRY_MS;
    if (knownNames) {
      memoryNames = knownNames;
      memoryEtag = knownEtag;
      return { tracks: await catalogTracks(knownNames, origin), authoritative: true };
    }
    return { tracks: [], authoritative: false };
  }
}

async function catalogTracks(names, origin) {
  return Promise.all(names.map(async name => {
    const path = `/audio/${name}`;
    const urlPath = `/audio/${encodeURIComponent(name)}`;
    return {
      id: await stableAudioId(name),
      title: audioTitle(name),
      artist: "",
      url: new URL(urlPath, origin).href,
      path,
      rank: null
    };
  }));
}

export function mergeAudioTracks(rows, catalog, origin, authoritative = false) {
  const allRows = Array.isArray(rows) ? rows : [];
  const catalogTracksList = Array.isArray(catalog) ? catalog : [];
  const catalogPaths = new Set();
  for (const file of catalogTracksList) {
    const path = canonicalAudioPath(file.url, origin);
    if (path) catalogPaths.add(path);
  }

  const representedPaths = new Set();
  for (const row of allRows) {
    const path = canonicalAudioPath(row.url, origin);
    if (path) representedPaths.add(path);
  }

  const tracks = [];
  for (const row of allRows) {
    if (Number(row.active) !== 1) continue;
    const path = canonicalAudioPath(row.url, origin);
    // The GitHub /audio/ folder is the source of truth for site-hosted
    // files: a D1 row whose file was deleted from GitHub must disappear
    // from the playlist too, even if it carries a rank/metadata. External
    // (non-/audio/) URLs are Owner-managed and always kept. When the
    // catalog is not authoritative (GitHub unreachable, nothing cached)
    // every D1 row is kept so the player never empties on an outage.
    if (authoritative && path && !catalogPaths.has(path)) continue;
    tracks.push({
      id: row.id,
      title: row.title,
      artist: row.artist,
      url: row.url,
      rank: row.rank ?? null
    });
  }
  for (const file of catalogTracksList) {
    const path = canonicalAudioPath(file.url, origin);
    if (!path || representedPaths.has(path)) continue;
    representedPaths.add(path);
    tracks.push({ id: file.id, title: file.title, artist: file.artist || "", url: file.url, rank: null });
  }
  return tracks;
}
