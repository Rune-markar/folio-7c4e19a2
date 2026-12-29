import { listingId, rankLots } from "./lot-comparison.mjs";
import { japanBanknotes } from "../japan-banknotes.mjs";

const key = "banknote-circulation-purchases-v1";
const statuses = new Map([["available","比較中"], ["watch","値下げ待ち"], ["purchased","購入済み"], ["pass","見送り"], ["sold","販売終了"]]);
const issues = new Set(japanBanknotes.map(issue => issue.id));
const $ = id => document.getElementById(id);
const yen = n => "¥" + Math.round(n).toLocaleString("ja-JP");
const dateTime = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0,16);
const positive = n => Number.isSafeInteger(n) && n > 0;

function normalizeLot(lot, now) {
  const url = listingId(lot?.url);
  if (!url) throw Error("https から始まる商品ページのURLを指定してください。");
  if (!statuses.has(lot.status)) throw Error("検討状況を確認してください。");
  const time = Date.parse(lot.checkedAt);
  if (typeof lot.checkedAt !== "string" || !Number.isFinite(time) || time > now) throw Error("出品の確認日時は現在以前にしてください。");
  const {price, shipping, fee, pieces} = lot;
  if (!positive(price) || ![shipping, fee].every(n => Number.isSafeInteger(n) && n >= 0) ||
      !positive(price + shipping + fee)) throw Error("価格・送料・手数料を円単位で入力してください。");
  if (!positive(pieces) || pieces < 2 || !Array.isArray(lot.notes)) throw Error("総枚数と紙幣の内訳を確認してください。");
  let remaining = pieces;
  const notes = lot.notes.map(note => {
    const qty = note?.qty === undefined ? 1 : note.qty;
    if (!positive(qty)) throw Error("紙幣ごとの枚数は1以上の整数にしてください。");
    remaining -= qty;
    if (note?.japanIssueId) {
      if (!issues.has(note.japanIssueId)) throw Error("日本紙幣の券種を選択してください。");
      return {japanIssueId: note.japanIssueId, qty};
    }
    if (typeof note?.country !== "string" || typeof note.currency !== "string" ||
        !["number","string"].includes(typeof note.denomination)) throw Error("外国紙幣の内訳を確認してください。");
    const country = note.country.trim(), currency = note.currency.trim();
    const denomination = String(note?.denomination ?? "").trim(), year = String(note?.year ?? "").trim();
    if (!country || !currency || !denomination) throw Error("外国紙幣の国・通貨・額面を入力してください。");
    return {country, currency, denomination, year, qty};
  });
  if (remaining < 0) throw Error("紙幣の内訳が総枚数を超えています。");
  return { title: String(lot.title ?? "").trim().slice(0,140), url, status: lot.status,
    checkedAt: new Date(time).toISOString(), price, shipping, fee, pieces, notes };
}

// Validate the entire batch before replacing any browser data.
export function validateLots(input, now = Date.now()) {
  if (!Array.isArray(input)) throw Error("購入候補のJSON配列を指定してください。");
  const urls = new Set();
  return input.map((lot, index) => {
    try {
      const row = normalizeLot(lot, now);
      if (urls.has(row.url)) throw Error("同じ商品URLが登録済みです。既存の候補を編集してください。");
      urls.add(row.url);
      return row;
    } catch (error) {
      throw Error(`${index + 1}件目　${error.message}`);
    }
  });
}

export function initPurchases({getCollection, syncing, refresh, esc, toast}) {
  const form = $("lot-form"), editor = $("lot-editor"), list = $("lot-notes"), results = $("lot-results");
  const importer = $("lot-import-form"), transfer = $("lot-transfer-dialog");
  let lots = [], editIndex = -1, timer, storageProblem = false, saved;
  try {
    saved = localStorage.getItem(key);
    lots = validateLots(JSON.parse(saved ?? "[]"));
  } catch { storageProblem = true; }

  function commit(rows) {
    const next = validateLots(rows);
    if (localStorage.getItem(key) !== saved) throw Error("別のタブで候補が更新されました。再読み込みしてください。");
    const json = JSON.stringify(next);
    try { localStorage.setItem(key, json); }
    catch { throw Error("保存できません。ブラウザの空き容量と保存設定を確認してください。"); }
    saved = json;
    lots = next;
    render();
  }

  function card(lot, index, result, rank, first, reason) {
    const title = lot.title || new URL(lot.url).hostname;
    const label = result ? rank + "位" : lot.status === "available" ? "順位なし" : statuses.get(lot.status);
    const combined = rank > 1 ? `<p class="lot-extra">1位と両方で ${yen(first.total + result.total)} · 計${first.types + result.additionalTypesAfterFirst}種類<br>${
      result.additionalTypesAfterFirst ? `さらに${result.additionalTypesAfterFirst}種類（1種類 ${yen(result.perAdditionalType)}）` : "1位と重なるため追加は0種類"}</p>` : "";
    return `<article class="surface lot-card${rank === 1 ? " lot-best" : ""}">
      <div class="lot-line"><b>${label}</b>
      <small>確認 ${dateTime(Date.parse(lot.checkedAt)).replace("T"," ")}</small></div>
      <h2><a href="${esc(lot.url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(title)} ↗</a></h2>
      ${result ? `<div class="lot-score"><div>追加1種類あたり<strong>${yen(result.perType)}</strong></div>
        <div>追加候補<strong>${result.types}種類</strong></div></div>` : ""}
      <p>総額 <b>${yen(lot.price + lot.shipping + lot.fee)}</b> · ${lot.pieces}枚${result ? " · 1枚 " + yen(result.perPiece) : ""}</p>
      ${result ? `<p>既所蔵 ${result.owned}枚　セット内重複 ${result.repeat}枚　判別不能 ${result.unknown}枚</p>
        <details><summary>追加候補の内訳</summary><ul>${result.candidates.map(label => `<li>${esc(label)}</li>`).join("")}</ul></details>${combined}`
        : `<p class="lot-reason">${esc(reason)}</p>`}
      <div class="lot-buttons"><button class="secondary-action" data-lot-edit="${index}">編集・再確認</button>
      <button class="text-action" data-lot-remove="${index}">削除</button></div>
    </article>`;
  }

  function render() {
    clearTimeout(timer);
    if (!$("purchases").classList.contains("active")) return;
    $("lot-add").disabled = $("lot-import").disabled = storageProblem;
    $("lot-export").disabled = !lots.length;
    $("lot-refresh").disabled = syncing();
    const data = getCollection();
    const now = Date.now();
    let report, message = syncing() ? "公開所蔵を確認中…" : "公開所蔵を確認できないため、比較を停止しています。";
    if (data && !syncing()) {
      try {
        report = rankLots(data, lots, now);
        message = `照合先　公開所蔵 ${report.records}券種・${report.pieces}枚`;
      } catch { message = "所蔵データに不備があります。再読込してください。"; }
    }
    $("lot-source").textContent = message;
    if (storageProblem) {
      results.textContent = "保存した候補を読み込めません。上書きを防ぐため編集を停止しています。ブラウザの設定を確認してください。";
      return;
    }
    if (!lots.length) {
      results.innerHTML = '<div class="surface lot-empty"><h2>比較するセットを追加</h2><p>商品ページで総額と内訳を確認し、判別できた紙幣だけを入力してください。</p><p>候補はこのブラウザにだけ保存します。</p></div>';
      return;
    }
    const ranked = report?.recommendations || [];
    const reasons = new Map(report?.skipped.map(item => [item.url,item.reason]));
    const byUrl = new Map(lots.map((lot,i) => [lot.url,i]));
    const cards = ranked.map((result,i) => {
      const index = byUrl.get(result.url);
      byUrl.delete(result.url);
      return card(lots[index], index, result, i+1, ranked[0]);
    });
    const others = [...byUrl.values()].map(index => {
      const lot = lots[index];
      const reason = lot.status !== "available" ? "比較対象外" : reasons.get(lot.url) || "照合待ち";
      return card(lot,index,null,0,null,reason);
    });
    const section = (title, rows) => rows.length ? `<h2 class="lot-section">${title} <small>${rows.length}件</small></h2><div class="lot-grid">${rows.join("")}</div>` : "";
    results.innerHTML = section("追加単価の安い順",cards) + section("その他のセット",others);
    const expiries = lots.filter(lot => lot.status === "available").map(lot => Date.parse(lot.checkedAt)+86400001-now).filter(n => n>0);
    if (expiries.length) timer = setTimeout(render,Math.min(...expiries));
  }

  function countRows() {
    const total = Number(form.elements.pieces.value);
    const count = [...list.querySelectorAll('[name="qty"]')].reduce((sum,input) => sum + Number(input.value), 0);
    $("lot-count").textContent = total ? `内訳 ${count} / ${total}枚　${total >= count ? "残り" + (total-count) + "枚" : "枚数超過"}` : `内訳 ${count}枚`;
  }

  function addRow(note, focus = false) {
    const row = document.createElement("div");
    row.className = "lot-fields lot-note";
    const japanese = "japanIssueId" in note;
    row.innerHTML = (japanese ? `<label class="lot-wide">日本の券種<select name="japanIssueId" required><option value="">券種を選択</option></select></label>` :
      `<label>国・発行体<input required name="country" list="lot-countries"></label>
       <label>通貨<input required name="currency" list="lot-currencies"></label>
       <label>額面<input required name="denomination" inputmode="decimal"></label>
       <label>年（任意）<input name="year" inputmode="numeric" placeholder="西暦4桁"></label>`) +
      `<label>枚数<input type="number" min="1" inputmode="numeric" name="qty" required value="1"></label>
       <button type="button" class="text-action" data-remove-note>この行を削除</button>`;
    if (japanese) {
      const select = row.querySelector("select");
      for (const issue of japanBanknotes) select.add(new Option(issue.title+" · "+issue.year, issue.id));
    }
    for (const field of row.querySelectorAll("input,select")) field.value = note[field.name] ?? field.value;
    row.querySelector("button").onclick = () => { row.remove(); countRows(); };
    list.append(row);
    countRows();
    if (focus) row.querySelector("input,select").focus();
  }

  function open(index) {
    editIndex = index;
    form.reset();
    list.replaceChildren();
    form.querySelector(".lot-error").textContent = "";
    const lot = lots[index];
    $("lot-heading").textContent = lot ? "セットを編集" : "セットを追加";
    for (const name of ["title","url","price","pieces","shipping","fee","status"]) {
      if (lot) form.elements[name].value = lot[name];
    }
    form.elements.checkedAt.value = dateTime(lot ? Date.parse(lot.checkedAt) : Date.now());
    for (const field of ["country","currency"]) {
      const names = new Set((getCollection()?.items || []).map(n => n[field]).filter(Boolean));
      $(field === "country" ? "lot-countries" : "lot-currencies").replaceChildren(...[...names].map(name => new Option(name,name)));
    }
    for (const note of lot?.notes || []) addRow(note);
    countRows();
    editor.showModal();
    editor.scrollTop = 0;
  }

  form.oninput = countRows;
  $("lot-add").onclick = () => open(-1);
  $("lot-now").onclick = () => { form.elements.checkedAt.value = dateTime(Date.now()); };
  $("lot-japan").onclick = () => addRow({japanIssueId:""}, true);
  $("lot-foreign").onclick = () => addRow({}, true);
  $("lot-refresh").onclick = refresh;
  for (const close of document.querySelectorAll("[data-lot-close]")) close.onclick = () => close.closest("dialog").close();
  form.onsubmit = event => {
    event.preventDefault();
    const lot = {};
    for (const name of ["title","url","status"]) lot[name] = form.elements[name].value;
    for (const name of ["price","shipping","fee","pieces"]) lot[name] = Number(form.elements[name].value);
    const previous = lots[editIndex]?.checkedAt;
    const checked = form.elements.checkedAt.value;
    lot.checkedAt = previous && dateTime(Date.parse(previous)) === checked ? previous : checked;
    lot.notes = [...list.children].map(row => Object.fromEntries([...row.querySelectorAll("input,select")].map(
      el => [el.name, el.name === "qty" ? Number(el.value) : el.value.trim()]
    )));
    const next = lots.slice();
    next[editIndex < 0 ? lots.length : editIndex] = lot;
    try { commit(next); editor.close(); toast("購入候補を保存しました"); }
    catch (error) { form.querySelector(".lot-error").textContent = error.message; editor.scrollTop = editor.scrollHeight; }
  };
  results.onclick = event => {
    const edit = event.target.closest("[data-lot-edit]");
    if (edit) open(Number(edit.dataset.lotEdit));
    const remove = event.target.closest("[data-lot-remove]");
    if (remove && confirm("このセットを購入候補から削除しますか？")) {
      try { commit(lots.filter((_,i) => i !== Number(remove.dataset.lotRemove))); }
      catch (error) { toast(error.message); }
    }
  };
  $("lot-export").onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(lots,null,2)], {type:"application/json"}));
    const link = document.createElement("a");
    link.href = url; link.download = "purchase-candidates.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  $("lot-import").onclick = () => {
    importer.reset();
    importer.querySelector(".lot-error").textContent = "";
    transfer.showModal();
  };
  $("lot-file").onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    $("lot-json").value = "";
    try { $("lot-json").value = await file.text(); }
    catch { importer.querySelector(".lot-error").textContent = "ファイルを読み込めませんでした。"; }
  };
  importer.onsubmit = event => {
    event.preventDefault();
    try {
      const batch = validateLots(JSON.parse($("lot-json").value));
      if (!batch.length) throw Error("候補がありません。");
      commit([...lots, ...batch]);
      transfer.close();
      toast(batch.length + "件を取り込みました");
    } catch (error) {
      importer.querySelector(".lot-error").textContent = error instanceof SyntaxError ? "JSONの形式を確認してください。" : error.message;
    }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  return {render};
}
