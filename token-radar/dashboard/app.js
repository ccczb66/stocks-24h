// Token Launch Radar dashboard — renders window.BOARD (board-data.js) with no network.
// Hash routing (so each screenshot has a stable URL):
//   #detail=<slug>                 open a protocol's detail view
//   #category=<name>&minScore=70  apply filters, e.g. #category=Dexs&minScore=70
(function () {
  var rows = window.BOARD || [];
  var meta = window.BOARD_META || {};
  var $ = function (id) { return document.getElementById(id); };

  function fmtUsd(v) {
    if (v == null) return "—";
    if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return "$" + (v / 1e6).toFixed(1) + "M";
    if (v >= 1e3) return "$" + (v / 1e3).toFixed(0) + "K";
    return "$" + v;
  }
  function fmtPct(v) {
    if (v == null) return "—";
    var cls = v >= 0 ? "up" : "down";
    return '<span class="' + cls + '">' + (v >= 0 ? "+" : "") + v.toFixed(1) + "%</span>";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---- header stats + top 10 ----
  var totalTvl = rows.reduce(function (s, r) { return s + r.tvlUsd; }, 0);
  var totalImp = rows.reduce(function (s, r) { return s + r.impliedValueUsd; }, 0);
  $("stats").innerHTML =
    '<div class="stat"><b>' + rows.length + '</b><span>protocols, no token</span></div>' +
    '<div class="stat"><b>' + fmtUsd(totalTvl) + '</b><span>combined TVL</span></div>' +
    '<div class="stat"><b>' + fmtUsd(totalImp) + '</b><span>modelled implied value</span></div>';
  $("meta").textContent = "Snapshot " + (meta.snapshotDate || "") + " · " + rows.length + " rows · TVL > $5M each.";
  $("snapDate").textContent = meta.snapshotDate || "";

  var top10 = rows.slice().sort(function (a, b) { return b.impliedValueUsd - a.impliedValueUsd; }).slice(0, 10);
  var maxImp = top10.length ? top10[0].impliedValueUsd : 1;
  $("top10bars").innerHTML = top10.map(function (r, i) {
    return '<div class="bar-row" data-slug="' + esc(r.slug) + '"><span class="bar-name">' +
      (i + 1) + ". " + esc(r.name) + '</span><span class="bar-track"><span class="bar-fill" style="display:block;width:' +
      Math.max(2, (r.impliedValueUsd / maxImp) * 100).toFixed(1) + '%"></span></span><span class="bar-val">' +
      fmtUsd(r.impliedValueUsd) + "</span></div>";
  }).join("");

  // ---- filters ----
  var cats = Array.from(new Set(rows.map(function (r) { return r.category; }))).sort();
  var chains = Array.from(new Set(rows.flatMap(function (r) { return r.chains; }))).sort();
  $("fCategory").innerHTML += cats.map(function (c) { return '<option>' + esc(c) + "</option>"; }).join("");
  $("fChain").innerHTML += chains.map(function (c) { return '<option>' + esc(c) + "</option>"; }).join("");

  function readHash() {
    var h = (location.hash || "").replace(/^#/, "");
    var out = {};
    h.split("&").forEach(function (kv) {
      var p = kv.split("=");
      if (p[0]) out[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
    });
    return out;
  }

  function currentFilters() {
    return {
      q: $("q").value.trim().toLowerCase(),
      category: $("fCategory").value,
      chain: $("fChain").value,
      risk: $("fRisk").value,
      minScore: parseFloat($("fScore").value || "0"),
      sort: $("fSort").value,
    };
  }

  function filtered() {
    var f = currentFilters();
    var out = rows.filter(function (r) {
      if (f.q && (r.name + " " + r.slug + " " + r.category).toLowerCase().indexOf(f.q) === -1) return false;
      if (f.category && r.category !== f.category) return false;
      if (f.chain && r.chains.indexOf(f.chain) === -1) return false;
      if (f.risk && r.riskLevel !== f.risk) return false;
      if (r.score < f.minScore) return false;
      return true;
    });
    var sorts = {
      score: function (a, b) { return b.score - a.score; },
      tvl: function (a, b) { return b.tvlUsd - a.tvlUsd; },
      implied: function (a, b) { return b.impliedValueUsd - a.impliedValueUsd; },
      likelihood: function (a, b) { return b.airdropLikelihood - a.airdropLikelihood; },
      name: function (a, b) { return a.name.localeCompare(b.name); },
    };
    return out.sort(sorts[f.sort] || sorts.score);
  }

  function render() {
    var list = filtered();
    $("count").textContent = list.length + " of " + rows.length + " shown";
    $("empty").hidden = list.length > 0;
    $("rows").innerHTML = list.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + "</td>" +
        '<td><span class="name">' + esc(r.name) + '</span><br><span class="slug">' + esc(r.slug) + "</span></td>" +
        "<td>" + esc(r.category) + "</td><td>" + esc(r.chains.slice(0, 3).join(", ")) + "</td>" +
        '<td class="num">' + fmtUsd(r.tvlUsd) + '</td><td class="num">' + fmtPct(r.tvlChange7dPct) + "</td>" +
        '<td class="num">' + fmtUsd(r.impliedValueUsd) + '</td>' +
        '<td class="num score">' + r.score.toFixed(1) + "</td>" +
        '<td class="num">' + r.airdropLikelihood + "%</td>" +
        '<td><span class="pill ' + r.riskLevel + '">' + r.riskLevel + "</span></td></tr>";
    }).join("");
  }

  // ---- detail view ----
  function openDetail(slug) {
    var r = rows.find(function (x) { return x.slug === slug; });
    if (!r) return;
    var chainRows = Object.entries(r.chainTvls || {}).sort(function (a, b) { return b[1] - a[1]; });
    var maxChain = chainRows.length ? chainRows[0][1] : 1;
    var chainHtml = chainRows.length
      ? chainRows.map(function (kv) {
          return '<div class="chainbar"><span>' + esc(kv[0]) + '</span><span class="track"><span class="fill" style="display:block;width:' +
            Math.max(2, (kv[1] / maxChain) * 100).toFixed(1) + '%"></span></span><span>' + fmtUsd(kv[1]) + "</span></div>";
        }).join("")
      : "<p>Chain split not in snapshot.</p>";
    $("detailBody").innerHTML =
      "<h2>" + esc(r.name) + "</h2>" +
      "<p>" + esc(r.description || "") + "</p>" +
      '<p><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.url) + "</a>" +
      (r.twitter ? ' · <a href="https://x.com/' + esc(r.twitter) + '" target="_blank" rel="noopener">@' + esc(r.twitter) + "</a>" : "") + "</p>" +
      '<dl class="kv">' +
      "<dt>Rank</dt><dd>#" + r.rank + " of " + rows.length + "</dd>" +
      "<dt>Category</dt><dd>" + esc(r.category) + "</dd>" +
      "<dt>Chains</dt><dd>" + esc(r.chains.join(", ")) + "</dd>" +
      "<dt>TVL</dt><dd>" + fmtUsd(r.tvlUsd) + " (" + fmtPct(r.tvlChange1dPct) + " 1d, " + fmtPct(r.tvlChange7dPct) + " 7d)</dd>" +
      "<dt>Implied value</dt><dd>" + fmtUsd(r.impliedValueUsd) + " (model estimate)</dd>" +
      "<dt>Radar score</dt><dd>" + r.score.toFixed(1) + " / 100</dd>" +
      "<dt>Airdrop likelihood</dt><dd>" + r.airdropLikelihood + "% (model estimate)</dd>" +
      "<dt>Risk</dt><dd><span class='pill " + r.riskLevel + "'>" + r.riskLevel + "</span></dd>" +
      "<dt>Audits</dt><dd>" + r.audits + "</dd>" +
      "<dt>Listed</dt><dd>" + (r.listedAt || "—") + (r.ageDays != null ? " (" + r.ageDays + " days ago)" : "") + "</dd>" +
      "<dt>Token evidence</dt><dd>" + esc(r.tokenEvidence) + "</dd></dl>" +
      "<h3>TVL by chain</h3>" + chainHtml +
      "<h3>Risk signals</h3>" + r.riskSignals.map(function (s) {
        return '<div class="risk ' + s.level + '"><b>' + esc(s.label) + "</b><br>" + esc(s.detail) + "</div>";
      }).join("") +
      "<h3>Farm plan — " + esc(r.farmPlan.effort) + " effort · ~$" + r.farmPlan.estimatedCostUsd +
      " gas · " + esc(r.farmPlan.timeHorizon) + "</h3>" +
      r.farmPlan.steps.map(function (s) {
        return '<div class="step"><b>Step ' + s.n + " — " + esc(s.action) + "</b>" + esc(s.detail) + "</div>";
      }).join("") +
      r.farmPlan.warnings.map(function (w) { return '<div class="warn">⚠ ' + esc(w) + "</div>"; }).join("");
    $("detail").hidden = false;
    document.querySelectorAll("#rows tr").forEach(function (tr) {
      tr.classList.toggle("selected", tr.getAttribute("data-slug") === slug);
    });
  }

  function closeDetail() {
    $("detail").hidden = true;
    var h = readHash();
    delete h.detail;
    var qs = Object.entries(h).map(function (kv) { return kv[0] + "=" + encodeURIComponent(kv[1]); }).join("&");
    history.replaceState(null, "", qs ? "#" + qs : location.pathname + location.search);
  }

  document.addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-slug], .bar-row[data-slug]");
    if (tr) { openDetail(tr.getAttribute("data-slug")); return; }
    if (e.target.id === "closeDetail") closeDetail();
  });
  ["q", "fCategory", "fChain", "fRisk", "fScore", "fSort"].forEach(function (id) {
    $(id).addEventListener("input", render);
    $(id).addEventListener("change", render);
  });
  $("reset").addEventListener("click", function () {
    $("q").value = ""; $("fCategory").value = ""; $("fChain").value = "";
    $("fRisk").value = ""; $("fScore").value = "0"; $("fSort").value = "score";
    closeDetail(); render();
  });

  // Apply hash on load (detail view / filtered view for screenshots).
  var h = readHash();
  if (h.category) $("fCategory").value = h.category;
  if (h.chain) $("fChain").value = h.chain;
  if (h.risk) $("fRisk").value = h.risk;
  if (h.minScore) $("fScore").value = h.minScore;
  if (h.sort) $("fSort").value = h.sort;
  if (h.q) $("q").value = h.q;
  render();
  if (h.detail) openDetail(h.detail);
})();
