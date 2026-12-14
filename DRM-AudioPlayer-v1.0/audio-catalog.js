const GITHUB_AUDIO_API = "https://api.github.com/repos/faridulprime/DRM-Premium/contents/audio?ref=main";
const CACHE_TTL_MS = 60_000;
const CACHE_ENTRY_TTL_SECONDS = 86_400;
const AUDIO_CATALOG_CACHE_PATH = "/__internal/audio-catalog-cache-v1.json";

let memoryNames = null;
let memoryUpdatedAt = 0;

function validAudioName(name) {
  return typeof name === "string" && name.length > 0 && name.length <= 255 &&
    name !== "." && name !== ".." && !name.includes("/") && !name.includes("\\") &&
    name.toLowerCase().endsWith(".mp3");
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
    return { names: sortedUniqueNames(entry.names), fetchedAt: Number(entry.fetchedAt) };
  } catch {
    return null;
  }
}

async function writeCache(cacheInfo, names, fetchedAt) {
  if (!cacheInfo) return;
  try {
    const response = new Response(JSON.stringify({ names, fetchedAt }), {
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

async function fetchAudioNames() {
  const response = await fetch(GITHUB_AUDIO_API, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "DRM-Premium-Audio-Playlist"
    }
  });
  if (!response.ok) throw new Error(`GitHub audio listing returned HTTP ${response.status}`);
  const listing = await response.json();
  if (!Array.isArray(listing)) throw new Error("GitHub audio listing was not an array");
  return sortedUniqueNames(listing.filter(item => item && item.type === "file").map(item => item.name));
}

async function stableAudioId(name) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`github-audio:/audio/${name}`));
  const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `github-audio-${hex}`;
}

function audioTitle(name) {
  return name.replace(/\.mp3$/i, "").replace(/_/g, " ").trim().slice(0, 120) || "Audio track";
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
    if (!pathname.startsWith("/audio/") || pathname.slice("/audio/".length).includes("/") || !/\.mp3$/i.test(pathname)) return null;
    return pathname;
  } catch {
    return null;
  }
}

export async function githubAudioCatalog(origin) {
  const now = Date.now();
  if (Array.isArray(memoryNames) && now - memoryUpdatedAt < CACHE_TTL_MS) {
    return catalogTracks(memoryNames, origin);
  }

  const cacheInfo = getCache(origin);
  const cached = await readCache(cacheInfo);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    memoryNames = cached.names;
    memoryUpdatedAt = cached.fetchedAt;
    return catalogTracks(cached.names, origin);
  }

  try {
    const names = await fetchAudioNames();
    const fetchedAt = Date.now();
    memoryNames = names;
    memoryUpdatedAt = fetchedAt;
    await writeCache(cacheInfo, names, fetchedAt);
    return catalogTracks(names, origin);
  } catch (error) {
    console.warn("Audio catalog lookup failed; serving cached/D1 tracks only.", String(error?.message || error));
    if (cached) {
      const fetchedAt = Date.now();
      memoryNames = cached.names;
      memoryUpdatedAt = fetchedAt;
      await writeCache(cacheInfo, cached.names, fetchedAt);
      return catalogTracks(cached.names, origin);
    }
    memoryNames = [];
    memoryUpdatedAt = Date.now();
    return [];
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

export function mergeAudioTracks(rows, catalog, origin) {
  const allRows = Array.isArray(rows) ? rows : [];
  const activeRows = allRows.filter(row => Number(row.active) === 1);
  const representedPaths = new Set();
  for (const row of allRows) {
    const path = canonicalAudioPath(row.url, origin);
    if (path) representedPaths.add(path);
  }

  const tracks = activeRows.map(row => ({
    id: row.id,
    title: row.title,
    artist: row.artist,
    url: row.url,
    rank: row.rank ?? null
  }));
  for (const file of Array.isArray(catalog) ? catalog : []) {
    const path = canonicalAudioPath(file.url, origin);
    if (!path || representedPaths.has(path)) continue;
    representedPaths.add(path);
    tracks.push({ id: file.id, title: file.title, artist: file.artist || "", url: file.url, rank: null });
  }
  return tracks;
}
