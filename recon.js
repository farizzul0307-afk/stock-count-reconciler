/* Stock count reconciliation: compare counted quantities with system quantities and decide what to recount. */
(function (root) {
  "use strict";

  function parseCSV(text) {
    var rows = [], row = [], cell = "", q = false, s = String(text).replace(/^\uFEFF/, "");
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (q) { if (ch === '"') { if (s.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === "," || ch === "\t") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s.charAt(i + 1) === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.map(function (r) { return r.map(function (c) { return c.trim(); }); })
               .filter(function (r) { return r.some(function (c) { return c !== ""; }); });
  }

  /** Lines: material, description, unit, system qty, counted qty, unit price. A header row is skipped. */
  function parseItems(text) {
    var items = [], errors = [];
    parseCSV(text).forEach(function (r, i) {
      if (i === 0 && /material/i.test(r[0])) return;
      var sys = Number(r[3]), cnt = Number(r[4]), price = Number(r[5]);
      if (r.length < 6 || !r[0] || [r[3], r[4], r[5]].some(function (x) { return x === "" || x == null; }) ||
          !isFinite(sys) || !isFinite(cnt) || !isFinite(price) || sys < 0 || cnt < 0 || price < 0) {
        errors.push("Row " + (i + 1) + " (" + (r[0] || "no material") + "): expected material, description, unit, system qty, counted qty, unit price");
        return;
      }
      items.push({ material: r[0], description: r[1], unit: r[2], system: sys, counted: cnt, price: price });
    });
    return { items: items, errors: errors };
  }

  function round2(x) { return Math.round(x * 100) / 100; }

  /**
   * Reconcile. tol.pct: allowed difference as a fraction of system qty (0.02 = 2%), tol.value: allowed difference in money.
   * An item is flagged for recount when it breaks EITHER tolerance.
   */
  function reconcile(items, tol) {
    tol = tol || { pct: 0.02, value: 100 };
    var rows = items.map(function (it) {
      var diff = Math.round((it.counted - it.system) * 1000) / 1000;
      var value = round2(diff * it.price);
      var pct = it.system > 0 ? diff / it.system : (diff === 0 ? 0 : Infinity);
      var reasons = [];
      if (Math.abs(pct) > tol.pct) reasons.push(pct === Infinity ? "counted but none in system" : "over " + round2(tol.pct * 100) + "%");
      if (Math.abs(value) > tol.value) reasons.push("over " + tol.value + " in value");
      return { material: it.material, description: it.description, unit: it.unit, system: it.system, counted: it.counted, price: it.price,
               diff: diff, value: value, pct: pct, recount: reasons.length > 0, reasons: reasons,
               status: diff === 0 ? "match" : reasons.length ? "recount" : "within tolerance" };
    });
    var systemValue = round2(items.reduce(function (s, it) { return s + it.system * it.price; }, 0));
    var gross = round2(rows.reduce(function (s, r) { return s + Math.abs(r.value); }, 0));
    var net = round2(rows.reduce(function (s, r) { return s + r.value; }, 0));
    var matched = rows.filter(function (r) { return r.diff === 0; }).length;
    return {
      rows: rows.sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value) || a.material.localeCompare(b.material); }),
      systemValue: systemValue, gross: gross, net: net,
      countAccuracy: rows.length ? matched / rows.length : 1,
      valueAccuracy: systemValue > 0 ? Math.max(0, 1 - gross / systemValue) : 1,
      recount: rows.filter(function (r) { return r.recount; }).length
    };
  }

  function cell(v) { var s = String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

  /** CSV of the items to recount, largest value first. */
  function recountCSV(result) {
    var lines = [["material", "description", "unit", "system qty", "first count", "difference", "difference value", "reason", "recount qty"].join(",")];
    result.rows.filter(function (r) { return r.recount; }).forEach(function (r) {
      lines.push([r.material, r.description, r.unit, r.system, r.counted, r.diff, r.value.toFixed(2), r.reasons.join("; "), ""].map(cell).join(","));
    });
    return lines.join("\r\n") + "\r\n";
  }

  var api = { parseCSV: parseCSV, parseItems: parseItems, reconcile: reconcile, recountCSV: recountCSV };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Recon = api;
})(typeof window !== "undefined" ? window : this);
