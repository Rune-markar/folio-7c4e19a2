import { validateLots } from "./purchase-data.mjs";

const endpoint = "https://api.github.com/repos/Rune-markar/banknote-survey-inbox/contents/reports.json?ref=main";
const deviceKey = "banknote-survey-reader-v1";
const cursorKey = "banknote-survey-through-v1";
const interval = 15 * 60_000;
const invalid = "定期調査の形式が不正です。候補は変更していません。";
const timestamp = s => typeof s === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN;

// Apply complete runs in chronological order. The cursor survives deleting a card.
export function mergeSurvey(current, feed, cursor = 0, now = Date.now()) {
  if (feed?.schemaVersion !== 1 || !Array.isArray(feed.reports) || feed.reports.length > 8 ||
      !Number.isSafeInteger(cursor) || cursor < 0) throw Error(invalid);
  const lots = new Map(current.map(lot => [lot.url, lot]));
  let through = cursor, previous = 0, added = 0, updated = 0, outcome;
  for (const report of feed.reports) {
    const at = timestamp(report?.surveyedAt);
    if (!(at > previous && at <= now)) throw Error(invalid);
    previous = at;
    if (at < cursor) continue;
    const rows = report.lots;
    if (!Array.isArray(rows) || rows.length > 5 ||
        !(rows.length ? report.outcome === "ok" : ["empty","failed"].includes(report.outcome))) throw Error(invalid);
    outcome = report.outcome;
    if (at === cursor) continue;
    for (const row of rows) {
      const checked = timestamp(row?.checkedAt);
      if (row?.status !== "available" || !(checked <= at && at - checked <= 86400000) ||
          !Array.isArray(row.notes) || row.notes.length < 2 || row.notes.length > 500) throw Error(invalid);
    }
    for (const lot of validateLots(rows, at)) {
      const old = lots.get(lot.url);
      if (old && (old.source !== "survey" || old.status !== "available" ||
          Date.parse(old.checkedAt) >= Date.parse(lot.checkedAt))) continue;
      lots.set(lot.url, {...lot, source:"survey"});
      if (old) updated++;
      else added++;
    }
    through = at;
  }
  if (previous < cursor) throw Error("前回より古い調査結果です。候補は変更していません。");
  return {lots:[...lots.values()], through, added, updated, outcome};
}

export async function fetchSurvey(token) {
  if (!/^github_pat_[a-zA-Z0-9_]+$/.test(token)) throw Error("調査専用の fine-grained token を入力してください。");
  let response;
  try {
    response = await fetch(endpoint, {
      headers: {Authorization:"Bearer " + token, Accept:"application/vnd.github.raw+json"},
      cache:"no-store", credentials:"omit", redirect:"error", referrerPolicy:"no-referrer",
      signal:AbortSignal.timeout(20000)
    });
  } catch { throw Error("定期調査に接続できません。通信を確認して再試行してください。"); }
  if (!response.ok) throw Error("定期調査を取得できません（" + response.status + "）。期限と読取権限を確認してください。");
  try {
    const text = await response.text();
    if (text.length > 900000) throw Error(invalid);
    return JSON.parse(text);
  } catch { throw Error(invalid); }
}

function summary({through, outcome, added, updated}) {
  if (!through) return "接続済み · 初回の調査待ち";
  const date = new Date(through).toLocaleString("ja-JP",{dateStyle:"short",timeStyle:"short"});
  const status = outcome === "failed" ? "調査できませんでした" : outcome === "empty" ? "該当なし" : "取込済み";
  return date + " · " + status + (added || updated ? `（追加${added}件・更新${updated}件）` : "");
}

export function connectSurvey({read, commit, editing}) {
  const $ = id => document.getElementById(id);
  const form = $("survey-form"), state = $("survey-state"), button = $("survey-check");
  const disconnect = $("survey-disconnect"), input = $("survey-token");
  let pending = false, last = 0, retryOnClose = false, timer;
  function device() {
    try { return localStorage.getItem(deviceKey); }
    catch { return null; }
  }
  function controls() {
    button.hidden = disconnect.hidden = !device();
    button.disabled = form.querySelector("button").disabled = pending;
  }
  function schedule() {
    clearTimeout(timer);
    if (device() && !document.hidden) timer = setTimeout(() => check(true), interval);
  }
  async function check(force = false, setup = "") {
    const original = device(), token = setup || original;
    if (!token || pending) return;
    if (!force && Date.now() - last < interval) {
      clearTimeout(timer);
      timer = setTimeout(() => check(true), interval - (Date.now() - last));
      return;
    }
    if (editing()) { retryOnClose = true; return; }
    pending = true;
    controls();
    state.textContent = "調査結果を確認中…";
    try {
      const feed = await fetchSurvey(token);
      if (original !== device()) return;
      if (editing()) {
        retryOnClose = !setup;
        state.textContent = setup ? "編集後にもう一度接続してください。" : "編集後に再確認します";
        return;
      }
      const cursor = Number(localStorage.getItem(cursorKey));
      const result = mergeSurvey(read(), feed, cursor);
      if (setup) localStorage.setItem(deviceKey, setup);
      if (result.added || result.updated) commit(result.lots);
      if (result.through > cursor) localStorage.setItem(cursorKey, String(result.through));
      state.textContent = summary(result);
      last = Date.now();
      if (setup) $("survey-settings").open = false;
    } catch (error) {
      if (original === device() || setup) state.textContent = error instanceof DOMException ?
        "端末に保存できません。ブラウザの保存設定を確認してください。" : error.message;
    } finally {
      pending = false;
      controls();
      schedule();
      if (setup) state.scrollIntoView({block:"center"});
    }
  }
  form.onsubmit = event => {
    event.preventDefault();
    const token = input.value.trim();
    input.value = "";
    check(true, token);
  };
  button.onclick = () => check(true);
  disconnect.onclick = () => {
    clearTimeout(timer);
    input.value = "";
    localStorage.removeItem(deviceKey);
    state.textContent = "自動取込を解除しました。登録済みの候補は残ります。";
    controls();
  };
  for (const dialog of [$("lot-editor"),$("lot-transfer-dialog")]) {
    dialog.addEventListener("close", () => {
      if (retryOnClose) { retryOnClose = false; check(true); }
    });
  }
  controls();
  check();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(timer);
    else check();
  });
  window.addEventListener("storage", event => {
    if (event.key !== deviceKey && event.key !== null) return;
    controls();
    state.textContent = device() ? "接続設定が変わりました。再読み込みしてください。" : "未接続";
    schedule();
  });
  return check;
}
