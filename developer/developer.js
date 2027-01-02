/* Recruitment Program 2027 (/developer) — talks to /api/developer.
   States: guest prompt, apply form, my application status
   (pending/withdraw, rejected/reapply, approved), closed, and the
   Owner/Moderator review panel. */
(function () {
  "use strict";
  var body = document.getElementById("devBody");
  var title = document.getElementById("devPanelTitle");
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var posLabel = function (p) { return p === "moderator" ? "Moderator" : "Administrator"; };

  function seats(data) {
    var a = data.seats.admin, m = data.seats.moderator;
    document.getElementById("seatsAdmin").textContent = a.remaining;
    document.getElementById("seatsMod").textContent = m.remaining;
    document.getElementById("seatsAdminNote").textContent =
      a.remaining + " of " + a.total + " seats remaining";
    document.getElementById("seatsModNote").textContent =
      m.remaining + " of " + m.total + " seats remaining";
    if (!data.open) document.getElementById("devDeadline").textContent = "Applications closed — 31 January 2027";
  }

  function guestView() {
    title.textContent = "Apply";
    body.innerHTML =
      '<p class="dev-muted" style="line-height:1.65;margin-top:0">Applying takes two minutes. First create your free DRM– Premium account (or log in), then come back to this page and submit your application.</p>' +
      '<div class="dev-actions"><a class="dev-btn" href="/signup">Create free account</a>' +
      '<a class="dev-btn ghost" href="/signup">Log in</a></div>';
  }

  function statusView(app, open) {
    title.textContent = "My application";
    var note = {
      pending: "Your application is waiting for review. You will get a notification here on the website as soon as a decision is made.",
      approved: "Congratulations — your application was approved and your account now has " + posLabel(app.position) + " access.",
      rejected: "Your application was not selected this time." + (open ? " You may apply again before 31 January 2027." : ""),
      withdrawn: "You withdrew this application." + (open ? " You may apply again before 31 January 2027." : "")
    }[app.status] || "";
    body.innerHTML =
      '<div class="dev-status"><b>' + esc(posLabel(app.position)) + '</b>' +
      '<span class="dev-pill ' + esc(app.status) + '">' + esc(app.status.toUpperCase()) + '</span>' +
      '<p>' + esc(note) + '</p>' +
      '<p>Applied as <b style="color:#fff">' + esc(app.full_name) + '</b> · Telegram @' + esc(app.telegram_username) +
      ' · Category: ' + esc(app.category) + '</p>' +
      '<div class="dev-actions">' +
      (app.status === "pending" ? '<button class="dev-btn danger" id="devWithdraw" type="button">Withdraw application</button>' : "") +
      ((app.status === "rejected" || app.status === "withdrawn") && open
        ? '<button class="dev-btn" id="devReapply" type="button">Apply again</button>' : "") +
      "</div></div>";
    var w = document.getElementById("devWithdraw");
    if (w) w.addEventListener("click", function () {
      w.disabled = true;
      post({ action: "withdraw" }).then(load).catch(showError);
    });
    var r = document.getElementById("devReapply");
    if (r) r.addEventListener("click", function () { formView(window.__devData); });
  }

  function formView(data) {
    title.textContent = "Apply";
    var me = data.me;
    body.innerHTML =
      '<form class="dev-form" id="devForm" novalidate>' +
      '<div class="dev-field wide"><label>Position</label><div class="dev-positions">' +
      '<label class="dev-pos"><input type="radio" name="position" value="admin" checked><span><b>Administrator</b><small>Earn revenue from your own uploads. ' + data.seats.admin.remaining + ' seats remaining.</small></span></label>' +
      '<label class="dev-pos"><input type="radio" name="position" value="moderator"><span><b>Moderator</b><small>Upload revenue plus a share of the platform revenue pool. ' + data.seats.moderator.remaining + ' seats remaining.</small></span></label>' +
      "</div></div>" +
      '<div class="dev-field"><label for="fName">Full name</label><input id="fName" maxlength="80" autocomplete="name" required></div>' +
      '<div class="dev-field"><label for="fUser">Website username</label><input id="fUser" value="' + esc(me.username) + '" readonly></div>' +
      '<div class="dev-field wide"><label for="fExp">Previous experience — what you did, and for how long</label>' +
      '<textarea id="fExp" maxlength="1500" placeholder="e.g. Uploaded movies on a Telegram channel for 2 years; edited posters and wrote descriptions." required></textarea></div>' +
      '<div class="dev-field"><label for="fAvail">Daily availability</label><input id="fAvail" maxlength="120" placeholder="e.g. 4–5 hours every evening" required></div>' +
      '<div class="dev-field"><label for="fCat">Content category you intend to upload</label><input id="fCat" maxlength="80" placeholder="e.g. Bangla Movies, Anime, Web Series" required></div>' +
      '<div class="dev-field wide"><label for="fTg">Telegram username</label><input id="fTg" maxlength="33" placeholder="@yourusername" required></div>' +
      '<label class="dev-check wide" style="grid-column:1/-1"><input type="checkbox" id="fHidden">' +
      "<span>I confirm my Telegram <b>profile picture and phone number are hidden</b>. I understand applications without this are rejected.</span></label>" +
      '<div class="dev-field wide" id="devFormError" hidden></div>' +
      '<div class="dev-field wide"><button class="dev-btn" type="submit" id="devSubmit">Submit application</button></div>' +
      "</form>";
    document.getElementById("devForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = document.getElementById("devSubmit");
      btn.disabled = true; btn.textContent = "Submitting…";
      post({
        action: "apply",
        position: document.querySelector('input[name="position"]:checked').value,
        full_name: document.getElementById("fName").value,
        experience: document.getElementById("fExp").value,
        availability: document.getElementById("fAvail").value,
        category: document.getElementById("fCat").value,
        telegram_username: document.getElementById("fTg").value,
        confirm_hidden: document.getElementById("fHidden").checked
      }).then(load).catch(function (err) {
        btn.disabled = false; btn.textContent = "Submit application";
        var box = document.getElementById("devFormError");
        box.hidden = false;
        box.innerHTML = '<p class="dev-error">' + esc(err.message) + "</p>";
      });
    });
  }

  function staffView(data) {
    var panel = document.getElementById("devStaff");
    var list = document.getElementById("devStaffList");
    panel.hidden = false;
    var c = data.staff.counts || {};
    document.getElementById("devStaffCounts").textContent =
      "· " + (c.pending || 0) + " pending · " + (c.approved || 0) + " approved · " + (c.rejected || 0) + " rejected";
    if (!data.staff.pending.length) {
      list.innerHTML = '<p class="dev-muted">No pending applications.</p>';
      return;
    }
    list.innerHTML = data.staff.pending.map(function (a) {
      return '<article class="dev-app"><h3>' + esc(a.full_name) +
        ' <span class="dev-pill pending">' + esc(posLabel(a.position).toUpperCase()) + "</span></h3>" +
        "<p>Website: <b>@" + esc(a.site_username) + "</b> · Telegram: <b>@" + esc(a.telegram_username) + "</b></p>" +
        "<p>Category: <b>" + esc(a.category) + "</b> · Availability: <b>" + esc(a.availability) + "</b></p>" +
        "<p>Experience: " + esc(a.experience) + "</p>" +
        '<div class="dev-actions"><button class="dev-btn small" data-verdict="approved" data-id="' + esc(a.id) + '">Approve</button>' +
        '<button class="dev-btn small danger" data-verdict="rejected" data-id="' + esc(a.id) + '">Reject</button></div></article>';
    }).join("");
    list.querySelectorAll("[data-verdict]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        btn.disabled = true;
        post({ action: "verdict", id: btn.dataset.id, decision: btn.dataset.verdict })
          .then(load).catch(function (err) { btn.disabled = false; alert(err.message); });
      });
    });
  }

  function post(payload) {
    return fetch("/api/developer", {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || "Something went wrong. Try again.");
        return d;
      });
    });
  }
  function showError(err) {
    body.innerHTML = '<p class="dev-error">' + esc(err.message) + "</p>";
  }

  function load() {
    return fetch("/api/developer", { credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        window.__devData = data;
        seats(data);
        if (data.staff) staffView(data);
        if (!data.me) { guestView(); return; }
        if (["owner", "moderator", "admin"].indexOf(data.me.role) !== -1) {
          title.textContent = "Apply";
          body.innerHTML = '<p class="dev-muted" style="line-height:1.65;margin:0">You already hold a staff position (' +
            esc(data.me.role) + ") on DRM– Premium." +
            (data.staff ? " Review pending applications below." : "") + "</p>";
          return;
        }
        if (data.my_application && data.my_application.status !== "withdrawn") {
          statusView(data.my_application, data.open); return;
        }
        if (!data.open) {
          title.textContent = "Applications closed";
          body.innerHTML = '<p class="dev-muted" style="line-height:1.65;margin:0">The Recruitment Program 2027 application window closed on 31 January 2027. Follow the official Telegram channels for future openings.</p>';
          return;
        }
        if (data.my_application) { statusView(data.my_application, data.open); return; }
        formView(data);
      })
      .catch(function () {
        body.innerHTML = '<p class="dev-error">Could not load the application form. Refresh the page.</p>';
      });
  }
  load();
})();
