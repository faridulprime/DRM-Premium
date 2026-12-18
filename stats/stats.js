/* Owner download stats: reads GET /api/stats/downloads (owner-only). */
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = s => window.DRMUtils ? window.DRMUtils.esc(s) : String(s ?? "");
  const fmt = n => Number(n || 0).toLocaleString("en-US");
  const countryName = code => {
    if (!code) return "Unknown";
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; }
    catch { return code; }
  };
  const row = (title, sub, downloads, views, img) =>
    `<div class="st-row">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ""}` +
    `<div class="st-row-main"><div class="st-row-title">${esc(title)}</div>` +
    (sub ? `<div class="st-row-sub">${esc(sub)}</div>` : "") + `</div>` +
    `<div class="st-num"><strong>${fmt(downloads)}</strong><span>downloads · ${fmt(views)} views</span></div></div>`;
  const fill = (id, panelId, html) => {
    $(id).innerHTML = html || `<p class="st-empty">No data yet in this range.</p>`;
    $(panelId).hidden = false;
  };

  async function load(days) {
    $("#stState").hidden = false;
    $("#stState").textContent = "Loading…";
    let data;
    try {
      const r = await fetch("/api/stats/downloads?days=" + days, { credentials: "same-origin" });
      data = await r.json().catch(() => null);
      if (r.status === 401 || r.status === 403) {
        $("#stState").textContent = "Owner only. Sign in as the Owner to see download stats.";
        return;
      }
      if (!r.ok || !data?.ok) throw new Error(data?.error || "Could not load stats.");
    } catch (e) {
      $("#stState").textContent = String(e?.message || e);
      return;
    }
    $("#stState").hidden = true;
    $("#stViews").textContent = fmt(data.totals.views);
    $("#stDownloads").textContent = fmt(data.totals.downloads);
    $("#stConv").textContent = data.totals.views
      ? Math.round(data.totals.downloads / data.totals.views * 100) + "%" : "—";
    $("#stCountries").textContent = fmt(data.by_country.filter(c => c.country).length);
    $("#stCards").hidden = false;

    const max = Math.max(1, ...data.by_day.map(d => d.downloads));
    $("#stChart").innerHTML = data.by_day.map(d =>
      `<div class="st-bar" style="height:${Math.max(3, d.downloads / max * 100)}%" title="${esc(d.day)}: ${fmt(d.downloads)} downloads"></div>`).join("");
    fill("#stDays", "#stDayPanel", [...data.by_day].reverse().slice(0, 31)
      .map(d => row(d.day, "", d.downloads, d.views)).join(""));
    fill("#stTop", "#stTopPanel", data.by_content
      .map(c => row(c.title || "(deleted content)", "", c.downloads, c.views, c.thumbnail_url)).join(""));
    fill("#stLinks", "#stLinkPanel", data.by_link
      .map(l => row(l.title || "(deleted content)", l.quality || "Download", l.downloads, l.views)).join(""));
    fill("#stCountryRows", "#stCountryPanel", data.by_country
      .map(c => row(countryName(c.country), c.country || "", c.downloads, c.views)).join(""));
  }

  document.querySelectorAll(".st-range button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".st-range button").forEach(x => x.classList.toggle("is-on", x === b));
    load(Number(b.dataset.days));
  }));
  load(30);
})();
