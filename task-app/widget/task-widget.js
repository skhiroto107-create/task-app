// Task ウィジェット本体（Scriptable 用）
// iPhone の Scriptable に入れた「読み込み用スクリプト」が、このファイルを毎回 Task アプリのサイトから読み込みます。
// ここを更新すれば、ウィジェットも自動で新しくなります。同期コードはこのファイルには書きません（iPhone のキーチェーンに保存）。

const APP_URL = "https://task-app-xi-ruddy-68.vercel.app";
const API_URL = APP_URL + "/api/data";
const KEY_NAME = "task-sync-code";
const CACHE_FILE = "task-widget-cache.json";

const BG_TOP = new Color("#2a2a2e");
const BG_BOTTOM = new Color("#0b0b0c");
const INK = Color.white();
const SUB = new Color("#8d8d93");
const FAINT = new Color("#4a4a50");
const RED = new Color("#ff6369");
const BLUE = new Color("#5aa2ff");
const W = ["日", "月", "火", "水", "木", "金", "土"];

// ---------- 同期コード ----------
async function askCode() {
  const a = new Alert();
  a.title = "Task の同期コード";
  a.message = "Task アプリの「…」→「iPhone・PC の同期」→「コードをコピー」で貼り付けてください。";
  a.addTextField("例: abcd-efgh-jkmn-pqrs", Keychain.contains(KEY_NAME) ? Keychain.get(KEY_NAME) : "");
  a.addAction("保存");
  a.addCancelAction("キャンセル");
  if ((await a.present()) === -1) return null;
  const code = a.textFieldValue(0).trim().toLowerCase();
  if (code.length < 8) return null;
  Keychain.set(KEY_NAME, code);
  return code;
}
function getCode() {
  const p = (args.widgetParameter || "").trim().toLowerCase();
  if (p.length >= 8) return p;
  return Keychain.contains(KEY_NAME) ? Keychain.get(KEY_NAME) : null;
}

// ---------- データ ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
async function loadData(code) {
  try {
    const r = new Request(API_URL);
    r.headers = { "x-sync-key": code };
    r.timeoutInterval = 10;
    const d = await r.loadJSON();
    if (!d || !Array.isArray(d.tasks)) throw new Error("bad");
    fm.writeString(cachePath, JSON.stringify(d));
    return { data: d, stale: false };
  } catch (e) {
    if (fm.fileExists(cachePath)) return { data: JSON.parse(fm.readString(cachePath)), stale: true };
    throw e;
  }
}

// ---------- 日付・祝日 ----------
const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const _hol = {};
function holidaysOf(y) {
  if (_hol[y]) return _hol[y];
  const h = {}, key = (m, d) => y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const nthMon = (m, n) => { const f = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - f) % 7) + (n - 1) * 7; };
  const eq = (b) => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  h[key(1, 1)] = "元日"; h[key(1, nthMon(1, 2))] = "成人の日"; h[key(2, 11)] = "建国記念の日"; h[key(2, 23)] = "天皇誕生日";
  h[key(3, eq(20.8431))] = "春分の日"; h[key(4, 29)] = "昭和の日"; h[key(5, 3)] = "憲法記念日"; h[key(5, 4)] = "みどりの日"; h[key(5, 5)] = "こどもの日";
  h[key(7, nthMon(7, 3))] = "海の日"; h[key(8, 11)] = "山の日"; h[key(9, nthMon(9, 3))] = "敬老の日"; h[key(9, eq(23.2488))] = "秋分の日";
  h[key(10, nthMon(10, 2))] = "スポーツの日"; h[key(11, 3)] = "文化の日"; h[key(11, 23)] = "勤労感謝の日";
  for (const k of Object.keys(h)) {
    const d = new Date(k + "T00:00"); d.setDate(d.getDate() + 2);
    if (h[ymd(d)]) { const m = new Date(k + "T00:00"); m.setDate(m.getDate() + 1); if (!h[ymd(m)] && m.getDay() !== 0) h[ymd(m)] = "国民の休日"; }
  }
  for (const k of Object.keys(h).sort()) {
    const d = new Date(k + "T00:00"); if (d.getDay() !== 0) continue;
    do { d.setDate(d.getDate() + 1); } while (h[ymd(d)]);
    if (d.getFullYear() === y) h[ymd(d)] = "振替休日";
  }
  return (_hol[y] = h);
}
const isHoliday = (k) => !!holidaysOf(+k.slice(0, 4))[k];
function dayLabel(k, today, tomorrow) {
  if (!k) return "ToDo";
  if (k < today) return "期限切れ";
  if (k === today) return "今日";
  if (k === tomorrow) return "明日";
  const d = new Date(k + "T00:00");
  return (d.getMonth() + 1) + "/" + d.getDate() + "（" + W[d.getDay()] + "）";
}
function dayColor(d, k) { return d.getDay() === 0 || isHoliday(k) ? RED : d.getDay() === 6 ? BLUE : INK; }

// ---------- 部品 ----------
function addDot(stack, color, size) {
  const s = stack.addStack();
  s.size = new Size(size || 7, size || 7);
  s.cornerRadius = (size || 7) / 2;
  s.backgroundColor = new Color(color || "#8b8d98");
}
function addRow(parent, t, cat, today, tomorrow, showDate, fontSize) {
  const row = parent.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  addDot(row, cat && cat.color);
  row.addSpacer(7);
  const title = row.addText(t.t);
  title.font = Font.mediumSystemFont(fontSize);
  title.textColor = INK;
  title.lineLimit = 1;
  row.addSpacer();
  if (showDate) {
    const lbl = ((t.d ? dayLabel(t.d, today, tomorrow) : "") + (t.tm ? " " + t.tm : "")).trim();
    if (lbl) {
      const m = row.addText(lbl);
      m.font = Font.systemFont(fontSize - 3);
      m.textColor = t.d && t.d < today ? RED : SUB;
      m.lineLimit = 1;
    }
  }
}
// 日付1マス（数字＋その日の Task の点）
function addDayCell(row, d, k, ctx, w, h, inMonth) {
  const c = row.addStack();
  c.size = new Size(w, h);
  c.layoutVertically();
  c.centerAlignContent();
  const top = c.addStack(); top.addSpacer();
  const numBox = top.addStack();
  numBox.size = new Size(h > 30 ? 26 : 22, h > 30 ? 26 : 22);
  numBox.cornerRadius = (h > 30 ? 26 : 22) / 2;
  numBox.centerAlignContent();
  const isToday = k === ctx.today;
  if (isToday) numBox.backgroundColor = INK;
  const n = numBox.addText(String(d.getDate()));
  n.font = isToday ? Font.boldSystemFont(12) : Font.mediumSystemFont(12);
  n.textColor = isToday ? new Color("#111113") : inMonth ? dayColor(d, k) : FAINT;
  top.addSpacer();
  const dots = c.addStack(); dots.addSpacer();
  const cols = inMonth ? [...new Set((ctx.byDay[k] || []).map((t) => (ctx.cats[t.c] || {}).color || "#8b8d98"))].slice(0, 3) : [];
  if (cols.length) cols.forEach((col, i) => { if (i) dots.addSpacer(2); addDot(dots, col, 4); });
  else { const sp = dots.addStack(); sp.size = new Size(4, 4); }
  dots.addSpacer();
}
function weekHeader(parent, w) {
  const r = parent.addStack();
  W.forEach((x, i) => {
    const c = r.addStack(); c.size = new Size(w, 13); c.centerAlignContent();
    const t = c.addText(x); t.font = Font.semiboldSystemFont(10);
    t.textColor = i === 0 ? RED : i === 6 ? BLUE : SUB;
  });
}

// ---------- ウィジェット ----------
function buildWidget(state, famOverride) {
  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = [BG_TOP, BG_BOTTOM]; g.locations = [0, 1];
  w.backgroundGradient = g;
  w.url = APP_URL;
  w.setPadding(14, 16, 14, 16);
  w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);
  const fam = famOverride || config.widgetFamily || "large";

  if (state.message) {
    const h = w.addText("Task"); h.font = Font.boldSystemFont(17); h.textColor = INK;
    w.addSpacer(6);
    const m = w.addText(state.message); m.font = Font.systemFont(13); m.textColor = SUB;
    w.addSpacer();
    return w;
  }

  const { data, stale } = state;
  const now = new Date();
  const today = ymd(now);
  const tmD = new Date(now); tmD.setDate(tmD.getDate() + 1);
  const tomorrow = ymd(tmD);
  const cats = {}; (data.cats || []).forEach((c) => (cats[c.id] = c));
  const open = data.tasks.filter((t) => !t.done);
  const byDue = (a, b) => (a.d || "9999").localeCompare(b.d || "9999") || (a.tm || "99").localeCompare(b.tm || "99") || (a.ca || 0) - (b.ca || 0);
  const dated = open.filter((t) => t.d).sort(byDue);
  const todo = open.filter((t) => !t.d).sort((a, b) => (a.ca || 0) - (b.ca || 0));
  const dueNow = dated.filter((t) => t.d <= today);
  const late = dated.filter((t) => t.d < today).length;
  const byDay = {}; dated.forEach((t) => (byDay[t.d] = byDay[t.d] || []).push(t));
  const ctx = { today, cats, byDay };

  // 見出し
  const head = w.addStack();
  head.layoutHorizontally(); head.bottomAlignContent();
  const left = head.addStack(); left.layoutVertically();
  const dt = left.addText((now.getMonth() + 1) + "月" + now.getDate() + "日 " + W[now.getDay()] + "曜日");
  dt.font = Font.mediumSystemFont(11); dt.textColor = SUB;
  const ttl = left.addText("Task");
  ttl.font = Font.boldSystemFont(fam === "small" ? 20 : 20); ttl.textColor = INK;
  head.addSpacer();
  const cnt = head.addStack(); cnt.layoutVertically();
  const n = cnt.addText(String(dueNow.length));
  n.font = Font.boldRoundedSystemFont(fam === "small" ? 26 : 24); n.textColor = late ? RED : INK; n.rightAlignText();
  const nl = cnt.addText(late ? "期限切れあり" : "今日まで");
  nl.font = Font.systemFont(10); nl.textColor = late ? RED : SUB; nl.rightAlignText();

  if (fam === "small") {
    w.addSpacer(8);
    const list = dated.slice(0, 3);
    if (!list.length) { const e = w.addText(todo.length ? "ToDo " + todo.length + "件" : "予定はありません"); e.font = Font.systemFont(13); e.textColor = SUB; }
    list.forEach((t, i) => { if (i) w.addSpacer(5); addRow(w, t, cats[t.c], today, tomorrow, false, 13); });
    w.addSpacer();
  } else if (fam === "medium") {
    // 今日から7日間の帯
    w.addSpacer(6);
    const cw = 41;
    const strip = w.addStack(); strip.addSpacer();
    const inner = strip.addStack(); inner.layoutVertically();
    const wk = inner.addStack();
    const days = [...Array(7)].map((_, i) => { const d = new Date(now); d.setDate(d.getDate() + i); return d; });
    days.forEach((d) => { const c = wk.addStack(); c.size = new Size(cw, 12); c.centerAlignContent(); const t = c.addText(W[d.getDay()]); t.font = Font.semiboldSystemFont(10); t.textColor = d.getDay() === 0 || isHoliday(ymd(d)) ? RED : d.getDay() === 6 ? BLUE : SUB; });
    const dr = inner.addStack();
    days.forEach((d) => addDayCell(dr, d, ymd(d), ctx, cw, 30, true));
    strip.addSpacer();
    w.addSpacer(6);
    const list = dated.slice(0, 2);
    if (!list.length) { const e = w.addText(todo.length ? "期日のある Task はありません・ToDo " + todo.length + "件" : "Task はありません"); e.font = Font.systemFont(13); e.textColor = SUB; }
    list.forEach((t, i) => { if (i) w.addSpacer(4); addRow(w, t, cats[t.c], today, tomorrow, true, 13); });
    w.addSpacer();
  } else {
    // 1か月のカレンダー
    w.addSpacer(8);
    const cw = 40;
    const y = now.getFullYear(), m = now.getMonth();
    const first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay());
    const last = new Date(y, m + 1, 0).getDate();
    const weeks = Math.ceil((first.getDay() + last) / 7);
    const ch = weeks > 5 ? 28 : 31;
    const box = w.addStack(); box.addSpacer();
    const cal = box.addStack(); cal.layoutVertically();
    weekHeader(cal, cw);
    cal.addSpacer(2);
    for (let r = 0; r < weeks; r++) {
      const row = cal.addStack();
      for (let i = 0; i < 7; i++) {
        const d = new Date(start); d.setDate(start.getDate() + r * 7 + i);
        addDayCell(row, d, ymd(d), ctx, cw, ch, d.getMonth() === m);
      }
    }
    box.addSpacer();
    w.addSpacer(8);
    const rows = dated.slice(0, weeks > 5 ? 3 : 4);
    if (!rows.length) { const e = w.addText(todo.length ? "期日のある Task はありません・ToDo " + todo.length + "件" : "Task はありません"); e.font = Font.systemFont(13); e.textColor = SUB; }
    rows.forEach((t, i) => { if (i) w.addSpacer(5); addRow(w, t, cats[t.c], today, tomorrow, true, 13); });
    w.addSpacer();
  }
  if (stale) { const s = w.addText("オフライン：前回のデータ"); s.font = Font.systemFont(9); s.textColor = SUB; }
  return w;
}

// ---------- 実行 ----------
let code = getCode();
if (!config.runsInWidget && !code) code = await askCode();
else if (!config.runsInWidget && code) {
  const a = new Alert();
  a.title = "Task ウィジェット";
  a.addAction("プレビュー（大）");
  a.addAction("プレビュー（中）");
  a.addAction("同期コードを入れ直す");
  const pick = await a.present();
  if (pick === 2) code = (await askCode()) || code;
  globalThis.__taskPreview = pick === 1 ? "medium" : "large";
}

let state;
if (!code) state = { message: "Scriptable でこのスクリプトを一度実行して、同期コードを入力してください。" };
else {
  try { state = await loadData(code); }
  catch (e) { state = { message: "読み込めませんでした。電波と同期コードを確認してください。" }; }
}

if (config.runsInWidget) {
  Script.setWidget(buildWidget(state));
} else {
  const fam = globalThis.__taskPreview || "large";
  const widget = buildWidget(state, fam);
  if (fam === "medium") await widget.presentMedium(); else await widget.presentLarge();
}
Script.complete();
