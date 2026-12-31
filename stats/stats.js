/* Owner download stats: reads GET /api/stats/downloads (owner-only).
   5A (gallery layout-errors-10): 90 days / All time chart bars are
   weekly aggregates; 7/30 days stay daily.
   6A Tap Readout (gallery uiux-errors-10f, modified colours): bars
   are tap targets; unselected bars run white (short) into a blue
   gradient (tall), the tapped bar is solid blue, and the readout
   above the chart shows that day + downloads. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = s => window.DRMUtils ? window.DRMUtils.esc(s) : String(s ?? "");
  const fmt = n => { n = Number(n || 0); if (Math.abs(n) >= 1e6) return (n/1e6).toFixed(1).replace(/\.0$/,"") + "M"; if (Math.abs(n) >= 1e4) return (n/1e3).toFixed(1).replace(/\.0$/,"") + "K"; return n.toLocaleString("en-US"); }; /* 5B compact */
  const countryName = code => {
    if (!code) return "Unknown";
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; }
    catch { return code; }
  };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtDay = day => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ""));
    return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : String(day || "");
  };
  const fmtDayShort = day => fmtDay(day).replace(/ \d{4}$/, "");
  /* White -> blue by height ratio: short bars stay white, taller
     bars take a gradually deeper blue gradient. */
  const mixWhite = (target, t) =>
    `rgb(${target.map(c => Math.round(255 + (c - 255) * t)).join(",")})`;
  const barBg = ratio =>
    `linear-gradient(180deg,${mixWhite([90, 167, 255], ratio * 0.9)},${mixWhite([36, 90, 158], ratio * 0.9)})`;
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

    /* 5A Weekly Aggregated Bars (gallery layout-errors-10): 90 days
       and All time aggregate consecutive days into weekly bars
       (90 days = 13 bars) so the chart fits and the trend reads at
       a glance; 7/30 days stay daily. The by-day list below keeps
       the daily detail in every range. */
    const weekly = days === 90 || days === 0;
    const series = [];
    if (weekly) {
      for (let i = 0; i < data.by_day.length; i += 7) {
        const chunk = data.by_day.slice(i, i + 7);
        series.push({
          label: chunk.length > 1
            ? `${fmtDayShort(chunk[0].day)} – ${fmtDay(chunk[chunk.length - 1].day)}`
            : fmtDay(chunk[0].day),
          first: chunk[0].day,
          last: chunk[chunk.length - 1].day,
          downloads: chunk.reduce((a, d) => a + d.downloads, 0),
          views: chunk.reduce((a, d) => a + d.views, 0)
        });
      }
    } else {
      data.by_day.forEach(d => series.push({
        label: fmtDay(d.day), first: d.day, last: d.day,
        downloads: d.downloads, views: d.views
      }));
    }
    $("#stChartTitle").textContent = weekly ? "Downloads per week" : "Downloads per day";
    const max = Math.max(1, ...series.map(d => d.downloads));
    const tallest = series.reduce((a, d) => (d.downloads > (a?.downloads || 0) ? d : a), null);
    $("#stReadout").textContent = tallest
      ? `Tap any bar — tallest is ${tallest.label}` : "Tap any bar";
    $("#stChart").innerHTML = series.map((d, i) =>
      `<button type="button" class="st-bar" data-i="${i}" aria-pressed="false" ` +
      `aria-label="${esc(d.label)}: ${fmt(d.downloads)} downloads" ` +
      `style="height:${Math.max(3, d.downloads / max * 100)}%;--st-bar-bg:${barBg(d.downloads / max)}"></button>`).join("");
    const bars = [...document.querySelectorAll("#stChart .st-bar")];
    bars.forEach(bar => bar.addEventListener("click", () => {
      bars.forEach(x => { x.classList.toggle("is-selected", x === bar); x.setAttribute("aria-pressed", String(x === bar)); });
      const d = series[Number(bar.dataset.i)];
      $("#stReadout").innerHTML =
        `${esc(d.label)} · <span>${fmt(d.downloads)} downloads</span>`;
    }));
    $("#stChartAxis").innerHTML = series.length
      ? `<span>${esc(fmtDayShort(series[0].first))}</span><span>Downloads / ${weekly ? "week" : "day"}</span>` +
        (series.length > 1 ? `<span>${esc(fmtDayShort(series[series.length - 1].last))}</span>` : "")
      : "";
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
