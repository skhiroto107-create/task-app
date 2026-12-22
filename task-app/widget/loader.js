// Task ウィジェット（読み込み用・Scriptable に1回だけ貼り付け）
// 本体は Task アプリのサイトから毎回読み込むので、Task アプリを更新するとウィジェットも自動で新しくなります。
// 同期コードはこのスクリプトにも本体にも書かれず、iPhone のキーチェーンにだけ保存されます。

const CORE_URL = "https://task-app-xi-ruddy-68.vercel.app/widget/task-widget.js";
const fm = FileManager.local();
const corePath = fm.joinPath(fm.documentsDirectory(), "task-widget-core.js");

let code = null;
try {
  const r = new Request(CORE_URL + "?t=" + Date.now());
  r.timeoutInterval = 10;
  code = await r.loadString();
  if (!code || !code.includes("buildWidget")) throw new Error("bad");
  fm.writeString(corePath, code);
} catch (e) {
  if (fm.fileExists(corePath)) code = fm.readString(corePath); // 電波がないときは前回の本体
}

if (code) {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  await new AsyncFunction(code)();
} else {
  const w = new ListWidget();
  w.backgroundColor = new Color("#111113");
  const t = w.addText("Task：本体を読み込めませんでした");
  t.textColor = Color.white();
  t.font = Font.systemFont(13);
  if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall();
  Script.complete();
}
