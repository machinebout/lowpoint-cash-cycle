"use strict";
// Lowpoint Cash Cycle: cash conversion cycle and cash tied up in working capital, from a ```cashcycle code block.
const obsidian = require("obsidian");

const SVGNS = "http://www.w3.org/2000/svg";
const DAY_KEYS = ["customer days", "stock days", "supplier days"];
const AMT_KEYS = ["revenue", "cost of sales", "receivables", "inventory", "payables"];
const ALIASES = { "dso": "customer days", "days sales outstanding": "customer days", "debtor days": "customer days", "receivable days": "customer days", "payment terms": "customer days",
  "dio": "stock days", "inventory days": "stock days", "days inventory": "stock days", "dpo": "supplier days", "payable days": "supplier days", "creditor days": "supplier days",
  "sales": "revenue", "yearly revenue": "revenue", "cogs": "cost of sales", "cost of goods sold": "cost of sales", "debtors": "receivables", "stock": "inventory", "creditors": "payables" };

function num(v) { if (typeof v === "number") return isFinite(v) ? v : NaN; const x = parseFloat(String(v == null ? "" : v).replace(/[,\s%$]/g, "")); return isFinite(x) ? x : NaN; }
function key(k) { k = String(k).toLowerCase().trim().replace(/\s+/g, " "); return ALIASES[k] || k; }

// "customer days -10" adds, "customer days 30" sets, "stock days -20%" scales; same for revenue and cost of sales; "growth 20%" sets growth.
function parseChanges(txt) {
  const out = [], errs = [];
  String(txt).split(",").map((x) => x.trim()).filter(Boolean).forEach((part) => {
    const m = /^([a-z ]+?)\s+([+-]?)\s*([\d.,]+)\s*(%?)$/i.exec(part);
    if (!m) { errs.push(part); return; }
    const k = key(m[1]);
    if (DAY_KEYS.indexOf(k) < 0 && k !== "revenue" && k !== "cost of sales" && k !== "growth") { errs.push(part); return; }
    out.push({ k: k, sign: m[2], v: num(m[3]), pct: m[4] === "%" });
  });
  return { changes: out, errs: errs };
}

function apply(s, changes) {
  const q = Object.assign({}, s);
  (changes || []).forEach((c) => {
    if (c.k === "growth") { const v = c.v / 100; q.growth = c.sign === "+" ? q.growth + v : c.sign === "-" ? q.growth - v : v; return; }
    if (c.sign && c.pct) q[c.k] = q[c.k] * (1 + (c.sign === "-" ? -c.v : c.v) / 100);
    else q[c.k] = c.sign === "+" ? q[c.k] + c.v : c.sign === "-" ? q[c.k] - c.v : c.v;
  });
  DAY_KEYS.concat(["revenue", "cost of sales"]).forEach((k) => { q[k] = Math.max(0, q[k]); });
  return q;
}

function parseBlock(src) {
  const s = { currency: "", revenue: NaN, "cost of sales": NaN, receivables: NaN, inventory: NaN, payables: NaN, "customer days": NaN, "stock days": NaN, "supplier days": NaN, growth: 0, scen: [] }, errors = [];
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    const parts = line.split("|").map((x) => x.trim());
    if (/^scenario$/i.test(parts[0])) {
      if (parts.length < 3) { errors.push((i + 1) + ": expected scenario | name | customer days -10, stock days -20%"); return; }
      const p = parseChanges(parts.slice(2).join(","));
      if (p.errs.length) errors.push((i + 1) + ": not understood in scenario: " + p.errs.join(", ").slice(0, 60));
      s.scen.push({ name: parts[1] || "Scenario", changes: p.changes });
      return;
    }
    const m = /^([a-z ]+?)\s*:\s*(.+)$/i.exec(line);
    if (!m) { errors.push((i + 1) + ": not understood: " + line.slice(0, 60)); return; }
    const k = key(m[1]), v = m[2].trim();
    if (k === "currency") { s.currency = v.slice(0, 6); return; }
    const n = num(v);
    if (isNaN(n)) { errors.push((i + 1) + ": expected a number for " + k); return; }
    if (k === "growth") { s.growth = /%/.test(v) || Math.abs(n) > 1 ? n / 100 : n; return; }
    if (DAY_KEYS.indexOf(k) >= 0 || AMT_KEYS.indexOf(k) >= 0) { s[k] = Math.max(0, n); return; }
    errors.push((i + 1) + ": unknown setting: " + m[1].slice(0, 30));
  });
  if (isNaN(s.revenue)) { errors.push("add revenue: sales per year"); s.revenue = 0; }
  if (isNaN(s["cost of sales"])) s["cost of sales"] = s.revenue; // services: no separate cost of sales
  // Balances turn into days when days are not given: days = balance / yearly amount x 365.
  if (isNaN(s["customer days"])) s["customer days"] = !isNaN(s.receivables) && s.revenue > 0 ? s.receivables / s.revenue * 365 : 0;
  if (isNaN(s["stock days"])) s["stock days"] = !isNaN(s.inventory) && s["cost of sales"] > 0 ? s.inventory / s["cost of sales"] * 365 : 0;
  if (isNaN(s["supplier days"])) s["supplier days"] = !isNaN(s.payables) && s["cost of sales"] > 0 ? s.payables / s["cost of sales"] * 365 : 0;
  return { state: apply(s, []), errors: errors };
}

// Cycle = customer days + stock days - supplier days. Cash tied up = revenue/365 x customer days + cost/365 x (stock days - supplier days).
function calc(s0, changes) {
  const s = apply(s0, changes), r = s.revenue / 365, c = s["cost of sales"] / 365;
  const rec = r * s["customer days"], inv = c * s["stock days"], pay = c * s["supplier days"], tied = rec + inv - pay;
  return { s: s, cycle: s["customer days"] + s["stock days"] - s["supplier days"], rec: rec, inv: inv, pay: pay, tied: tied, perDay: r, growthNeed: tied * s.growth };
}

function fmt(n, d) { if (n === null || n === undefined || !isFinite(n)) return "n/a"; d = d || 0; const p = Math.pow(10, d), v = Math.round(Math.abs(n) * p) / p;
  const t = v.toFixed(d).split("."); return (n < 0 && v !== 0 ? "-" : "") + t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (t[1] ? "." + t[1] : ""); }
function sgn(n) { return (n > 0.5 ? "+" : "") + fmt(n); }

function svg(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k]))); if (parent) parent.appendChild(e); return e; }

function drawChart(el, cases, base, cur) {
  const rowH = 30, w = 1000, left = 230, h = cases.length * rowH + 10;
  let max = 0; cases.forEach((c) => { if (Math.abs(c[1].tied) > max) max = Math.abs(c[1].tied); }); max = (max || 1) * 1.15;
  const g = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "lcc-chart", role: "img", "aria-label": "Cash tied up per case" }, el);
  if (base > 0) { const x = left + (w - left - 130) * (base / max); svg("line", { x1: x, x2: x, y1: 0, y2: h, class: "lcc-current" }, g); }
  cases.forEach((c, k) => {
    const y = 5 + k * rowH, bw = (w - left - 130) * (Math.max(0, c[1].tied) / max);
    const t = svg("text", { x: left - 8, y: y + 19, class: "lcc-label", "text-anchor": "end" }, g); t.textContent = c[0].slice(0, 28);
    svg("rect", { x: left, y: y + 4, width: Math.max(1, bw), height: rowH - 10, rx: 4, class: "lcc-bar" + (c[1].tied > base + 0.5 ? " lcc-over" : "") }, g);
    const v = svg("text", { x: left + bw + 6, y: y + 19, class: "lcc-val" }, g); v.textContent = cur + fmt(c[1].tied) + " (" + fmt(c[1].cycle) + " days)";
  });
}

function render(src, el, ctx, plugin) {
  const p = parseBlock(src), s = p.state, cur = s.currency ? s.currency + " " : "";
  const base = calc(s), cases = [["Today", base]].concat(s.scen.map((x) => [x.name, calc(s, x.changes)]));
  const box = el.createDiv({ cls: "lcc-box" });
  const head = box.createDiv({ cls: "lcc-head" });
  head.createDiv({ cls: "lcc-big", text: cur + fmt(base.tied) + " of cash is tied up in your business cycle (" + fmt(base.cycle) + " days)" });
  const bits = ["Customers pay after " + fmt(base.s["customer days"]) + " days (" + cur + fmt(base.rec) + " waiting), stock sits " + fmt(base.s["stock days"]) + " days (" + cur + fmt(base.inv) + "), you pay suppliers after " +
    fmt(base.s["supplier days"]) + " days (" + cur + fmt(base.pay) + " of their money). Each day customers pay sooner frees about " + cur + fmt(base.perDay) + "."];
  if (base.s.growth) bits.push("Growing " + fmt(base.s.growth * 100) + "% ties up about " + cur + fmt(base.growthNeed) + " more cash at the same cycle.");
  let best = null; cases.slice(1).forEach((c) => { if (!best || c[1].tied < best[1].tied) best = c; });
  if (best && best[1].tied < base.tied - 0.5) bits.push("Best case here: " + best[0] + " frees " + cur + fmt(base.tied - best[1].tied) + ".");
  head.createDiv({ cls: "lcc-lines", text: bits.join(" ") });
  drawChart(box, cases, base.tied, cur);
  box.createDiv({ cls: "lcc-note", text: "Bars: cash tied up per case. Dashed line: today. Amber bars tie up more cash than today." });
  const tblHead = ["Case", "Customer days", "Stock days", "Supplier days", "Cycle days", "Cash tied up", "Change"].concat(base.s.growth ? ["Extra cash for growth"] : []);
  const tblRows = cases.map((c) => [c[0], fmt(c[1].s["customer days"]), fmt(c[1].s["stock days"]), fmt(c[1].s["supplier days"]), fmt(c[1].cycle), fmt(c[1].tied), sgn(c[1].tied - base.tied)].concat(base.s.growth ? [fmt(c[1].growthNeed)] : []));
  const t = box.createEl("table", { cls: "lcc-table" });
  const hr = t.createEl("thead").createEl("tr"); tblHead.forEach((x) => hr.createEl("th", { text: x }));
  const tb = t.createEl("tbody"); tblRows.forEach((row, k) => { const tr = tb.createEl("tr", { cls: k === 0 ? "lcc-base" : "" }); row.forEach((x) => tr.createEl("td", { text: x })); });
  proBar(plugin, box, ctx, "cash cycle", () => "**" + head.firstChild.textContent + "**\n\n" + bits.join(" ") + "\n\n" + mdTable(tblHead, tblRows) + "\n",
    () => csvText(tblHead, cases.map((c) => [c[0], Math.round(c[1].s["customer days"]), Math.round(c[1].s["stock days"]), Math.round(c[1].s["supplier days"]), Math.round(c[1].cycle), Math.round(c[1].tied), Math.round(c[1].tied - base.tied)].concat(base.s.growth ? [Math.round(c[1].growthNeed)] : []))));
  box.createDiv({ cls: "lcc-note", text: "Cycle days = customer days + stock days - supplier days. Cash tied up = revenue / 365 x customer days + cost of sales / 365 x (stock days - supplier days). Balances are turned into days with the same 365 day year." });
  if (p.errors.length) { const er = box.createDiv({ cls: "lcc-errors" }); er.createEl("strong", { text: "Lines skipped" }); p.errors.forEach((x) => er.createDiv({ text: "Line " + x })); }
}

// ---- Lowpoint Pro (optional, paid): license check + Copy as Markdown + Export CSV ----
const PRO_PRODUCT_ID = "SwUTTnDUFGDDcmzZxdZ3Jw==";
const PRO_URL = "https://machinebout.gumroad.com/l/lowpoint-pro-obsidian";
const PRO_DEFAULTS = { licenseKey: "", pro: false };

async function verifyLicense(key) {
  const k = String(key || "").trim();
  if (!k) return { ok: false, msg: "Paste the license key from your receipt first." };
  try {
    const r = await obsidian.requestUrl({
      url: "https://api.gumroad.com/v2/licenses/verify",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: "product_id=" + encodeURIComponent(PRO_PRODUCT_ID) + "&license_key=" + encodeURIComponent(k) + "&increment_uses_count=false",
      throw: false
    });
    let j = null;
    try { j = r.json; } catch (e) { j = null; }
    const p = j && j.purchase;
    if (j && j.success && p && !p.refunded && !p.chargebacked && !p.disputed) return { ok: true, msg: "Pro is on. Thank you!" };
    return { ok: false, msg: "This key was not accepted. Check it against your receipt email." };
  } catch (e) {
    return { ok: false, msg: "Could not reach the license check. Are you online?" };
  }
}

function mdTable(head, rows) {
  const esc = (v) => String(v).replace(/\|/g, "\\|");
  return ["| " + head.map(esc).join(" | ") + " |", "|" + head.map(() => " --- |").join(""), ...rows.map((r) => "| " + r.map(esc).join(" | ") + " |")].join("\n");
}

function csvText(head, rows) {
  const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
}

class ProModal extends obsidian.Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const c = this.contentEl;
    c.createEl("h3", { text: "Lowpoint Pro" });
    c.createEl("p", { text: "Pro adds Copy as Markdown (summary and tables ready to paste into an update, email or review note) and Export CSV (opens in Excel or Google Sheets) under every Lowpoint block, plus 9 ready money notes. One license key, paid once, works in every Lowpoint plugin (Cash Cycle, Sales Goal, Price, Rate, MRR, Hire, Runway, Break Even, Cash Flow)." });
    const a = c.createEl("a", { text: "Get a license key (paid, US$12)", href: PRO_URL });
    a.setAttr("target", "_blank");
    c.createEl("p", { text: "Already have a key? Paste it here. It is checked once with Gumroad's license service; nothing else is sent." });
    const inp = c.createEl("input", { type: "text", placeholder: "License key" });
    inp.style.width = "100%";
    const msg = c.createDiv();
    const b = c.createEl("button", { text: "Verify", cls: "mod-cta" });
    b.onclick = async () => {
      msg.setText("Checking...");
      const r = await this.plugin.setLicense(inp.value);
      msg.setText(r.msg);
      if (r.ok) setTimeout(() => this.close(), 900);
    };
  }
  onClose() { this.contentEl.empty(); }
}

class ProSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    c.createEl("p", { text: "The calculator is free and complete. Lowpoint Pro (optional, paid once) adds Copy as Markdown and Export CSV buttons under each block. Verifying a key sends it once to Gumroad's license service (api.gumroad.com); nothing else leaves your vault." });
    let val = this.plugin.settings.licenseKey;
    const st = new obsidian.Setting(c).setName("License key").setDesc(this.plugin.settings.pro ? "Pro is on." : "Not verified yet.")
      .addText((t) => t.setPlaceholder("License key").setValue(val).onChange((v) => { val = v; }))
      .addButton((b) => b.setButtonText("Verify").setCta().onClick(async () => {
        st.setDesc("Checking...");
        const r = await this.plugin.setLicense(val);
        st.setDesc(r.msg);
      }));
    new obsidian.Setting(c).setName("Get Lowpoint Pro").setDesc("US$12, one time, includes 9 ready money notes.")
      .addButton((b) => b.setButtonText("Open the page").onClick(() => window.open(PRO_URL)));
  }
}

function proBar(plugin, box, ctx, kind, getMd, getCsv) {
  if (!plugin) return;
  const bar = box.createDiv({ cls: "lp-pro-bar" });
  const tag = plugin.settings.pro ? "" : " (Pro)";
  const b1 = bar.createEl("button", { text: "Copy as Markdown" + tag });
  const b2 = bar.createEl("button", { text: "Export CSV" + tag });
  b1.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    await navigator.clipboard.writeText(getMd());
    new obsidian.Notice("Copied as Markdown.");
  };
  b2.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    const src = (ctx && ctx.sourcePath) || "Lowpoint.md";
    const base = src.replace(/\.md$/i, "");
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const path = obsidian.normalizePath(base + " " + kind + " " + day + ".csv");
    const ex = plugin.app.vault.getAbstractFileByPath(path);
    if (ex instanceof obsidian.TFile) await plugin.app.vault.modify(ex, getCsv()); else await plugin.app.vault.create(path, getCsv());
    new obsidian.Notice("Saved " + path);
  };
}
// ---- end Lowpoint Pro ----

const TEMPLATE = [
  "```cashcycle",
  "currency: USD",
  "revenue: 600000        # sales per year",
  "cost of sales: 360000  # per year (leave out for services)",
  "receivables: 75000     # customers owe you today",
  "inventory: 50000       # stock on hand today",
  "payables: 30000        # you owe suppliers today",
  "growth: 20%            # optional, next year's sales growth",
  "scenario | Collect 10 days faster | customer days -10",
  "scenario | Pay suppliers at 45 days | supplier days 45",
  "scenario | Leaner stock | stock days -20%",
  "```",
  ""
].join("\n");
class LowpointCashCycle extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, PRO_DEFAULTS, await this.loadData());
    this.addSettingTab(new ProSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("cashcycle", (src, el, ctx) => render(src, el, ctx, this));
    this.addCommand({ id: "insert-cash-cycle-calculator", name: "Insert a cash cycle calculator", editorCallback: (editor) => editor.replaceSelection(TEMPLATE) });
  }
  async setLicense(key) {
    const r = await verifyLicense(key);
    this.settings.licenseKey = String(key || "").trim();
    this.settings.pro = r.ok;
    await this.saveData(this.settings);
    return r;
  }
}

module.exports = LowpointCashCycle;
module.exports._test = { mdTable: mdTable, csvText: csvText, verifyLicense: verifyLicense, parseBlock: parseBlock, calc: calc, template: () => TEMPLATE, parseChanges: parseChanges };
