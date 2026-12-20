// Load the publisher's complete page only when the visitor opens the viewer.
// No external scripts run in the archive. The catalogue needs its own scripts
// to finish loading, but has neither same-origin access nor popup/navigation rights.
const referencePublishers = new Map([
  ["https://www.bankofcanadamuseum.ca", "カナダ銀行博物館"],
  ["https://banknotenews.com", "BanknoteNews"],
  ["https://www.worldbanknotescoins.com", "World Banknotes & Coins"],
  ["https://numismaticamexicana.com.mx", "Pesoteca"],
  ["https://www.nunofi.com", "Nunofi"],
  ["https://joepsysky.com", "Joe’s Banknote Catalogue"]
]);

function referenceViewer(ref) {
  if (!ref.viewer || ref.kind === "catalogue") return "";
  const origin = new URL(ref.viewer).origin;
  const publisher = referencePublishers.get(origin);
  if (!publisher) return "";
  const large = origin === "https://joepsysky.com";
  return `<details class="museum-frame" id="referenceViewer">
    <summary>ここで表裏を見る<small>${escapeHtml(publisher)} に接続</small></summary>
    ${ref.viewerNote ? `<p>${escapeHtml(ref.viewerNote)}</p>` : ""}
    ${large ? '<small>国別図録を読み込むため通信量が多く、時間がかかります。上部が隠れた場合は図録内を少し上に戻してください。</small>' : ""}
    <div class="frame-window${large ? " frame-directory" : ""}"></div>
    <a href="${escapeHtml(ref.viewer)}" target="_blank" rel="noopener noreferrer">${escapeHtml(publisher)} で大きく見る ↗</a>
  </details>`;
}

function setupReferenceViewer(item) {
  const viewer = $("#referenceViewer");
  if (!viewer) return;
  const url = museum.data.imageReferences[item.id].viewer;
  const container = viewer.querySelector(".frame-window");
  viewer.addEventListener("toggle", () => {
    if (!viewer.open || !viewer.isConnected) {
      container.replaceChildren();
      return;
    }
    const frame = document.createElement("iframe");
    frame.title = item.country + " " + item.title + "の参考図版";
    frame.referrerPolicy = "no-referrer";
    frame.sandbox = new URL(url).origin === "https://joepsysky.com" ? "allow-scripts" : "";
    frame.src = url;
    container.replaceChildren(frame);
    // The catalogue lays out descriptions on the left and images on the right.
    container.scrollLeft = container.scrollWidth - container.clientWidth;
  });
}

function setupReferenceIndex() {
  const items = appState.database.items.filter(item => museum.data?.imageReferences?.[item.id]?.viewer);
  $("#referenceIndex").hidden = !items.length;
  $("#referenceCount").textContent = items.length + "券種";
  $("#referenceList").innerHTML = items.map(item =>
    `<button type="button" class="museum-link" data-note-id="${escapeHtml(item.id)}">${escapeHtml(item.country + " " + item.title + " · " + item.year)}</button>`).join("");
}
