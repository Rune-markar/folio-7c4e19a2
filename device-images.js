// Personal images never enter the catalogue data or its export/print policy.
const deviceImages = (() => {
  const sides = ["front", "back"];
  const urls = new Map();
  const captions = new Map();
  const key = (id, side) => id + ":" + side;
  const allowed = item => Boolean(item && museumOwns(item) && museum.data?.imageGaps?.[item.id]);
  const get = (item, side) => allowed(item) ? urls.get(key(item.id, side)) || "" : "";
  const caption = (item, side) => captions.get(key(item.id, side)) || "";
  let db;
  let busy = false;

  function openStore() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("banknote-images:" + new URL(".", location.href).pathname, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("images");
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = reject;
    });
  }

  function transaction(mode, run) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("images", mode);
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      run(tx.objectStore("images"));
    });
  }

  function savedBlob(entry) {
    // WebKit can reject Blobs in IndexedDB. Older stores contain either a
    // bare Blob or a {blob, caption} record, both still readable here.
    if (entry?.jpeg instanceof ArrayBuffer) return new Blob([entry.jpeg], {type: "image/jpeg"});
    return entry?.blob || entry;
  }

  function updateUrl(k, entry) {
    const blob = savedBlob(entry);
    if (entry?.caption) captions.set(k, entry.caption);
    else captions.delete(k);
    if (urls.has(k)) URL.revokeObjectURL(urls.get(k));
    if (blob) urls.set(k, URL.createObjectURL(blob));
    else urls.delete(k);
  }

  function updateList() {
    const items = appState.database.items.filter(item => sides.some(side => get(item, side)));
    $("#deviceCount").textContent = items.length ? items.length + "券種・" + urls.size + "枚" : "";
    $("#deviceList").innerHTML = items.map(item =>
      `<button type="button" class="device-card" data-note-id="${escapeHtml(item.id)}">
        ${museumImage(item, get(item, "front") ? "front" : "back")}
        <span>${escapeHtml(item.country + " " + item.title)}</span></button>`).join("");
    $("#deviceClear").hidden = !urls.size;
    const missing = appState.database.items.filter(item => allowed(item) && sides.some(side => !get(item, side)));
    $("#missingImages").hidden = !missing.length;
    $("#missingCount").textContent = missing.length + "券種";
    $("#missingList").innerHTML = missing.map(item =>
      `<button type="button" class="museum-link" data-note-id="${escapeHtml(item.id)}">${escapeHtml(item.country + " " + item.title + " · " + item.year)}</button>`).join("");
  }

  async function decode(blob) {
    if (!blob.size || blob.size > 16 * 1024 * 1024) throw Error("size");
    const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const header = String.fromCharCode(...bytes);
    const type = header.startsWith("\xff\xd8\xff") ? "image/jpeg"
      : header.startsWith("\x89PNG\r\n\x1a\n") ? "image/png"
      : header.startsWith("RIFF") && header.slice(8) === "WEBP" ? "image/webp" : "";
    if (!type) throw Error("type");
    const source = await createImageBitmap(blob.slice(0, blob.size, type));
    try {
      const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      // Keep only the rendered pixels, without filenames or EXIF data.
      const image = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.93));
      if (!image) throw Error("decode");
      return image.arrayBuffer();
    } finally {
      source.close();
    }
  }

  async function parsePack(file) {
    if (file.size > 40 * 1024 * 1024) throw Error("size");
    let text = await file.text();
    if (text.trimStart().startsWith("<")) {
      // Read the embedded payload only. Never instantiate an HTML document.
      const marker = '<script type="application/json" id="pack">';
      const start = text.indexOf(marker);
      const end = text.indexOf("</script>", start + marker.length);
      if (start < 0 || end < 0) throw Error("missing pack");
      text = text.slice(start + marker.length, end);
      if (!await verifyTransfer(new TextEncoder().encode(text).buffer)) throw Error("unknown pack");
    }
    const pack = JSON.parse(text);
    if (pack?.format !== "banknote-images-v1" || !Array.isArray(pack.items) ||
        !pack.items.length || pack.items.length > appState.database.items.length) throw Error("format");
    const changes = new Map();
    const seen = new Set();
    for (const {id, front, back, caption = ""} of pack.items) {
      if (typeof caption !== "string" || caption.length > 240) throw Error("caption");
      const item = museumItem(id);
      if (!item || seen.has(id) || !front || !back) throw Error("id");
      seen.add(id);
      // A later release may already have supplied a public pair.
      if (!allowed(item)) continue;
      for (const [side, data] of [["front", front], ["back", back]]) {
        if (get(item, side)) continue;
        if (typeof data !== "string") throw Error("format");
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        changes.set(key(id, side), {jpeg: await decode(new Blob([bytes])), caption});
      }
    }
    return changes;
  }

  async function apply(prepare, item, message) {
    if (busy || !db) return false;
    busy = true;
    const status = item ? $("#deviceNoteStatus") : $("#deviceStatus");
    status.textContent = "処理中…";
    try {
      const changes = await prepare();
      await transaction("readwrite", store => {
        for (const [k, blob] of changes) {
          if (blob) store.put(blob, k);
          else store.delete(k);
        }
      });
      for (const [k, blob] of changes) updateUrl(k, blob);
      updateList();
      if (appState.view === "collection") renderCollectionPage();
      museumViewReady("compare", renderMuseumCompare);
      museumViewReady("exhibits", renderMuseumExhibits);
      if (item && $("#publicNoteDialog").open && $("#publicNoteDialog").dataset.itemId === item.id) {
        renderNoteImages(item);
        $("#deviceNoteTools").open = true;
      }
      const result = changes.size ? message || changes.size + "枚を取り込みました。" : "追加できる画像はありません。";
      const noteStatus = item && $("#publicNoteDialog").dataset.itemId === item.id && $("#deviceNoteStatus");
      (noteStatus || $("#deviceStatus")).textContent = result;
      return true;
    } catch (error) {
      status.textContent = error.name === "QuotaExceededError" ? "ブラウザーの空き容量が不足しています。"
        : "取り込めませんでした。形式・サイズとブラウザーの保存設定をご確認ください。";
      return false;
    } finally {
      busy = false;
    }
  }

  // Only the exact prepared file can be imported without a file picker. A
  // local file has an opaque origin, so never send it any collection data.
  async function verifyTransfer(bytes) {
    if (!(bytes instanceof ArrayBuffer) || bytes.byteLength !== 10_232_508) return false;
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
    return hex === "1b8b0a976e8b5eb23a905afe976235cb282e0a8d79b24640e5b5057a932ee2a1";
  }

  // The personal viewer supplies its own bytes on each open. This path
  // never reads or writes storage, including in browsers that partition it.
  async function openViewer() {
    const {port1, port2} = new MessageChannel();
    try {
      const bytes = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error("timeout")), 20000);
        port1.onmessage = event => {
          clearTimeout(timeout);
          port1.onmessage = null;
          resolve(event.data);
        };
        window.parent.postMessage("banknote-images:view", "*", [port2]);
      });
      if (!await verifyTransfer(bytes)) throw Error("unverified");
      const changes = await parsePack(new Blob([bytes]));
      for (const [k, blob] of changes) updateUrl(k, blob);
      updateList();
      const panel = $("#devicePanel");
      panel.querySelector("summary").firstChild.textContent = "追加の券面 ";
      panel.querySelector(".device-row").hidden = true;
      panel.querySelector(":scope > small").hidden = true;
      panel.querySelector("p").textContent = "個人用ファイルの参考画像です。年銘や記番号が所蔵品と異なる場合があります。";
      port1.postMessage("visible");
    } catch {
      $("#devicePanel").hidden = true;
      port1.postMessage("error");
    } finally {
      port1.close();
    }
  }

  function receiveTransfer() {
    const url = new URL(location.href);
    if (url.hash !== "#saved-images-v1" || url.searchParams.get("import") !== "1" ||
        window.top !== window || !window.opener) return;
    url.hash = "";
    history.replaceState(history.state, "", url);
    const status = $("#deviceStatus");
    status.textContent = "画像を受け取っています…";
    const {port1, port2} = new MessageChannel();
    const fail = () => {
      port1.close();
      status.textContent = "画像を受け取れませんでした。取り込み用ファイルから再度開いてください。";
    };
    const timeout = setTimeout(fail, 30000);
    port1.onmessage = async event => {
      clearTimeout(timeout);
      port1.onmessage = null;
      try {
        if (!await verifyTransfer(event.data)) return fail();
        const ok = await apply(() => parsePack(new Blob([event.data])));
        if (ok) {
          status.textContent = "取り込み済みの画像は下の一覧から開けます。";
          port1.postMessage("saved");
        }
        port1.close();
      } catch { fail(); }
    };
    window.opener.postMessage("banknote-images:ready", "*", [port2]);
    window.opener = null;
  }

  function controls(item) {
    if (!allowed(item) || !db) return "";
    return `<details class="device-tools" id="deviceNoteTools"><summary>この端末の画像を${sides.some(s => get(item, s)) ? "管理" : "取り込む"}</summary>
      <p>このブラウザーにのみ保存します。JPEG・PNG・WebP 各16 MBまで。</p>
      ${sides.map((side, i) => {
        const label = i ? "裏面" : "表面";
        const saved = get(item, side);
        return `<div class="device-row"><label class="button button-secondary">${label}を${saved ? "変更" : "選択"}
          <input type="file" accept="image/jpeg,image/png,image/webp" data-device-side="${side}"></label>
          ${saved ? `<button type="button" class="museum-link" data-device-delete="${side}">${label}を削除</button>` : ""}</div>`;
      }).join("")}<small id="deviceNoteStatus" role="status"></small></details>`;
  }

  async function init() {
    if (window.top !== window && location.hash === "#view-images-v1") return openViewer();
    try {
      db = await openStore();
      const loaded = new Map();
      await transaction("readonly", store => {
        const cursor = store.openCursor();
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (!row) return;
          const [id, side] = String(row.key).split(":");
          if (allowed(museumItem(id)) && sides.includes(side) && savedBlob(row.value)?.type === "image/jpeg") {
            loaded.set(row.key, row.value);
          }
          row.continue();
        };
      });
      for (const [k, blob] of loaded) updateUrl(k, blob);
    } catch {
      db = null;
      $("#devicePack").disabled = true;
      $("#deviceStatus").textContent = "このブラウザーでは画像を保存できません。";
      return;
    }
    updateList();
    receiveTransfer();
    $("#devicePack").addEventListener("change", ({target}) => {
      const file = target.files[0];
      target.value = "";
      if (file) apply(() => parsePack(file));
    });
    $("#deviceClear").addEventListener("click", () => {
      if (confirm("取り込んだ画像をこのブラウザーからすべて削除しますか？")) {
        apply(() => new Map([...urls.keys()].map(k => [k, null])), null, "取り込み画像を削除しました。");
      }
    });
    const pane = $("#publicNoteImages");
    pane.addEventListener("change", ({target}) => {
      const side = target.dataset.deviceSide;
      const item = museumItem($("#publicNoteDialog").dataset.itemId);
      if (!sides.includes(side) || !allowed(item)) return;
      const file = target.files[0];
      target.value = "";
      if (file) apply(async () => new Map([[key(item.id, side), {jpeg: await decode(file)}]]), item);
    });
    pane.addEventListener("click", ({target}) => {
      const side = target.dataset.deviceDelete;
      const item = museumItem($("#publicNoteDialog").dataset.itemId);
      if (get(item, side) && confirm("この画像をブラウザーから削除しますか？")) {
        apply(() => new Map([[key(item.id, side), null]]), item, "画像を削除しました。");
      }
    });
  }
  return {init, get, caption, controls, parsePack, verifyTransfer};
})();
