const gallery = {
  exhibitId: "",
  kind: "",
  article: "",
  catalogueSource: "collection",
  directory: "people",
  compareIds: ["", ""],
  compareSide: "front"
};

const museumTechniqueFields = [
  ["発行主体", "issuer"], ["印刷会社", "printer"], ["製造国", "manufacturingCountry"],
  ["素材", "material"], ["印刷方式", "printing"], ["透かし", "watermark"], ["偽造防止技術", "security"],
  ["記番号の仕様", "serial"], ["印章", "seal"], ["署名", "signature"],
  ["記念加刷", "overprint"], ["デザイン担当者", "designer"]
];

function museumViewReady(view, render) {
  if (!museum.data) return;
  if (appState.view === view) render();
}

function museumItem(id) {
  return appState.database.items.find((item) => item.id === id);
}

function museumExhibitItems(exhibit) {
  return exhibit.noteIds.map(museumItem).filter(Boolean);
}

function museumVisibleImage(item, side, use = "display") {
  return museumPublicImage(item, side, use) || (use === "display" ? deviceImages.get(item, side) : "");
}

function museumPublicImage(item, side, use = "display") {
  const policy = museum.data?.imageRecords?.[item?.id]?.[side];
  if (!item || !museumOwns(item) || !policy?.[use] || policy.file !== item.images?.[side]) return "";
  return policy.file;
}

function museumImage(item, side, use = "display") {
  if (!museumOwns(item)) return "";
  const url = museumVisibleImage(item, side, use);
  const label = side === "front" ? "表面" : "裏面";
  if (!url) {
    const reason = imageRightsReviewIds.has(item.id) ? "画像の利用条件を再確認中" : "公開画像なし";
    return `<p class="museum-muted">${label} · ${reason}</p>`;
  }
  return `<img data-print-image="${Boolean(museumVisibleImage(item, side, "print"))}" src="${escapeHtml(url)}" alt="${escapeHtml(item.title)}の${label}" loading="lazy" decoding="async">`;
}

function galleryExhibits() {
  const exhibits = { ...museum.data.exhibits };
  for (const entry of appState.achievementExhibits || []) {
    exhibits["achievement-" + entry.id] = { ...entry, achievement: true, eventIds: [], atlasKeys: [] };
  }
  return exhibits;
}

function exhibitNoteCard(item, guide) {
  const story = new Map(publicNoteStoryPoints(item.story));
  const caption = guide?.notes?.[item.id];
  const context = caption ? [caption]
    : [story.get("発行背景"), story.get("この紙幣の特徴") || item.motifs].filter(Boolean);
  const metadata = [item.country, item.year || "年代未確認"];
  return `<article class="museum-panel museum-exhibit-card">
    <h5><button class="museum-link" type="button" data-museum-note="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button></h5>
    <p class="museum-muted">${escapeHtml(metadata.join(" · "))}</p>
    ${context.map(text => `<p>${escapeHtml(text)}</p>`).join("")}
    ${museumImage(item, "front")}
  </article>`;
}

function exhibitReading(guide, items) {
  if (guide) return guide.sections.map(({ heading, text }) =>
    `<section class="museum-exhibit-reading"><h4>${escapeHtml(heading)}</h4><p>${escapeHtml(text)}</p></section>`).join("");
  const currencies = [...new Set(items.map(item => item.currency).filter(Boolean))];
  const years = items.flatMap(item => (String(item.year || "").match(/\b\d{4}\b/g) || []).map(Number));
  const first = Math.min(...years), last = Math.max(...years);
  const period = years.length ? (first === last ? `${first}年` : `${first}–${last}年`) : "";
  const evidence = [period && `記録上の年代 ${period}`, currencies.length && `通貨 ${currencies.join("、")}`].filter(Boolean);
  return evidence.length ? `<p>${escapeHtml(evidence.join(" · "))}</p>` : "";
}

function renderMuseumExhibits() {
  const { events } = museum.data;
  const exhibits = galleryExhibits();
  const chosen = Object.hasOwn(exhibits, gallery.exhibitId) ? exhibits[gallery.exhibitId] : null;
  const content = $("#museumExhibitsContent");
  $("#exhibitKinds").hidden = Boolean(chosen);
  for (const button of $$("[data-exhibit-kind]")) button.setAttribute("aria-pressed", button.dataset.exhibitKind === gallery.kind);
  if (!chosen) {
    const notice = appState.achievementExhibits === null
      ? "<p role=\"status\">収集実績展を読み込めませんでした。再読み込みしてお試しください。</p>" : "";
    content.innerHTML = `${notice}<div class="museum-comparison">${Object.entries(exhibits).filter(([,exhibit]) => !gallery.kind || (exhibit.achievement ? "achievement" : "permanent") === gallery.kind).map(([id, exhibit]) => {
      const imageNote = museumExhibitItems(exhibit).find((item) => museumVisibleImage(item, "front"));
      const summary = exhibit.achievement ? museum.data.exhibitGuides?.[id]?.sections[0]?.heading || exhibit.description : exhibit.description;
      return `<article class="museum-panel museum-exhibit-card">
        ${imageNote ? museumImage(imageNote, "front") : ""}
        ${exhibit.achievement ? "<small>収集実績展</small>" : ""}
        <h3><button class="museum-link" type="button" data-open-exhibit="${id}">${escapeHtml(exhibit.title)}</button></h3>
        <p>${escapeHtml(summary)}</p>
      </article>`;
    }).join("")}</div>`;
    return;
  }
  const timeline = chosen.eventIds.map((id) => [id, events[id]]).sort(([, a], [, b]) => a.date.localeCompare(b.date));
  const items = museumExhibitItems(chosen);
  const guide = museum.data.exhibitGuides?.[gallery.exhibitId];
  content.innerHTML = `<button class="button button-light" type="button" data-open-exhibit="">展示室一覧へ</button>
    <h3 id="museumExhibitHeading" tabindex="-1">${escapeHtml(chosen.title)}</h3>
    ${!chosen.achievement || !guide ? `<p>${escapeHtml(chosen.description)}</p>` : ""}
    ${exhibitReading(guide, items)}
    <h4>代表資料</h4>
    <div class="museum-actions">
    ${items.length ? `<button class="button button-light" data-museum-note="${escapeHtml(items[0].id)}">1点目から順に見る</button>` : ""}
    ${items.length > 1 ? `<button class="button button-light" data-exhibit-pair>「${escapeHtml(items[0].title)}」と「${escapeHtml(items[1].title)}」を比較</button>` : ""}
    </div>
    ${items.length ? `<div class="museum-comparison">${items.map(item => exhibitNoteCard(item, guide)).join("")}</div>
      <button class="button button-light museum-print-trigger" type="button" data-open-catalogue="exhibit">この展示の図録</button>` : "<p>展示できる所蔵資料はありません。</p>"}
    ${guide?.sourceIds.length ? `<h4>解説の出典</h4>${museumSources(guide.sourceIds)}` : ""}
    ${timeline.length ? `<h4>関連年表</h4><ol>${timeline.map(([id, event]) => `<li>${escapeHtml(event.date)} · <button class="museum-link" data-museum-event="${id}" type="button">${escapeHtml(event.title)}</button></li>`).join("")}</ol>` : ""}
    ${chosen.atlasKeys.length ? `<h4>関連地図</h4><div class="museum-actions">${museumAtlasButtons(chosen.atlasKeys)}</div>` : ""}`;
}

function museumFacts(rows) {
  return `<dl class="museum-facts">${rows.map(([label, value]) =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "未確認")}</dd></div>`).join("")}</dl>`;
}

function museumTechniqueFacts(technique) {
  return [
    ...museumTechniqueFields.slice(0, 4).map(([title, field]) => [title, technique[field]]),
    ["寸法（幅 × 高さ）", technique.widthMm && technique.heightMm ? `${technique.widthMm} × ${technique.heightMm} mm` : ""],
    ...museumTechniqueFields.slice(4).map(([title, field]) => [title, technique[field]])
  ];
}

function renderMuseumDirectory() {
  const tabs = [["people", "人物"], ["places", "史跡"], ["techniques", "製造技術"]];
  for (const [id, label] of tabs) {
    const button = $(`[data-museum-directory="${id}"]`);
    button.textContent = label;
    button.setAttribute("aria-pressed", gallery.directory === id);
  }
  const query = $("#museumDirectorySearch").value.trim().normalize("NFKC").toLowerCase();
  const matches = (...values) => values.some((value) => String(value || "").normalize("NFKC").toLowerCase().includes(query));
  const { people, places, techniques } = museum.data;
  let cards;
  if (gallery.directory === "people") {
    cards = Object.entries(people).filter(([, person]) => matches(person.name, person.country, person.role, person.life, person.achievements))
      .map(([id, person]) => `<article class="museum-panel" id="directory-${id}" tabindex="-1"><h3>${escapeHtml(person.name)}</h3>
        ${museumFacts([["生没年", person.years], ["所属国", person.country], ["職業・地位", person.role]])}
        <h4>経歴・業績</h4><p>${escapeHtml(person.life)} ${escapeHtml(person.achievements)}</p>
        <h4>採用の背景</h4><p>${escapeHtml(person.selection)}</p>
        <h4>関連紙幣</h4>${museumNoteButtons(person.noteIds)}${museumSources(person.sourceIds)}
      </article>`);
  } else if (gallery.directory === "places") {
    cards = Object.entries(places).filter(([, place]) => matches(place.name, place.kind, place.location, place.description))
      .map(([id, place]) => `<article class="museum-panel" id="directory-${id}" tabindex="-1"><h3>${escapeHtml(place.name)}</h3>
        ${museumFacts([["区分", place.kind], ["所在地", place.location], ["現存状況", place.status]])}
        <p>${escapeHtml(place.description)}</p><p><a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(place.mapQuery)}" target="_blank" rel="noopener noreferrer">現代地図で所在地を探す</a></p>
        <h4>関連紙幣</h4>${museumNoteButtons(place.noteIds)}${museumSources(place.sourceIds)}
      </article>`);
  } else {
    cards = appState.database.items.filter((item) => matches(item.title, item.country, ...Object.values(techniques[item.id] || {})))
      .filter((item) => techniques[item.id])
      .map((item) => `<article class="museum-panel" id="directory-${item.id}" tabindex="-1"><h3>${escapeHtml(item.title)}</h3>
        ${museumFacts(museumTechniqueFacts(techniques[item.id]))}
        ${museumNoteButtons([item.id])}${museumSources(techniques[item.id].sourceIds)}
      </article>`);
  }
  $("#museumDirectoryResults").innerHTML = cards.join("") || "<p>該当する確認済み資料はありません。</p>";
}

function renderMuseumGalleryLinks(item) {
  const { people = {}, places = {}, techniques = {} } = museum.data || {};
  const exhibits = museum.data ? galleryExhibits() : {};
  const sections = Object.entries(exhibits).filter(([, record]) => record.noteIds.includes(item.id));
  const dictionary = [["people", people], ["places", places]].flatMap(([category, records]) =>
    Object.entries(records).filter(([, record]) => record.noteIds.includes(item.id))
      .map(([id, record]) => [category, id, record.name]));
  if (techniques[item.id]) dictionary.push(["techniques", item.id, "製造技術"]);
  $("#museumGalleryLinks").hidden = !museum.data;
  $("#museumGalleryLinks").innerHTML = `<button class="button button-light" type="button" data-compare-item="${escapeHtml(item.id)}">この券を比較に使う</button>
     ${sections.map(([id, exhibit]) => `<button class="museum-link" type="button" data-open-exhibit="${id}">${escapeHtml(exhibit.title)}</button>`).join("")}
     ${dictionary.map(([category, id, title]) => `<button class="museum-link" type="button" data-open-directory="${category}:${id}">${escapeHtml(title)}</button>`).join("")}`;
}

function renderMuseumCompare() {
  for (const [index, field] of $$("#view-compare [data-compare-slot]").entries()) {
    const normalize = v => String(v).normalize("NFKC").toLocaleLowerCase("ja");
    const query = normalize($(`[data-compare-search="${index}"]`).value).trim();
    const options = appState.database.items.filter(item => item.id === gallery.compareIds[index] ||
      query.split(/\s+/).every(term => normalize([item.country, item.title, item.year].join(" ")).includes(term)));
    field.innerHTML = '<option value="">資料を選ぶ</option>' + options.map(item =>
      `<option value="${escapeHtml(item.id)}">${escapeHtml(item.country)} · ${escapeHtml(item.title)} · ${escapeHtml(item.year)}</option>`).join("");
    field.value = gallery.compareIds[index];
  }
  const { people, places, techniques } = museum.data;
  const selected = gallery.compareIds.map(museumItem).filter(Boolean);
  const side = gallery.compareSide;
  $$("#view-compare [data-compare-side]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.compareSide === side));
  const content = $("#museumCompareResults");
  const duplicate = selected.length === 2 && selected[0].id === selected[1].id;
  if (duplicate || !selected.length) {
    content.innerHTML = `<p>${duplicate ? "比較には異なる2件を選んでください。" : "比較したい紙幣を選んでください。"}</p>`;
    return;
  }
  const sameScale = selected.length === 2 && selected.every((item) =>
    techniques[item.id]?.widthMm && techniques[item.id]?.heightMm);
  const maxWidth = sameScale ? Math.max(...selected.map((item) => techniques[item.id].widthMm)) : 0;
  const names = (records, item) => Object.values(records).filter((record) => record.noteIds.includes(item.id)).map(({ name }) => name).join("、");
  const columns = selected.map(item => {
    const tech = techniques[item.id] || {};
    const size = sameScale ? ` style="--museum-image-width:${tech.widthMm / maxWidth * 100}%;--museum-image-ratio:${tech.widthMm}/${tech.heightMm}"` : "";
    const visual = museumVisibleImage(item, side)
      ? `<button class="museum-compare-image" data-zoom-item="${escapeHtml(item.id)}"${size} aria-label="${escapeHtml(item.title)}を拡大">${museumImage(item, side)}</button>`
      : (sameScale ? `<div class="museum-size-outline"${size}>寸法枠</div>` : "") + museumImage(item, side);
    return { item, visual, facts: new Map([
      ["額面", item.denomination + " " + item.currency], ["国・体制", item.country], ["記録上の年代・年銘", item.year],
      ...museumNoteDateFacts(item), ["発行主体", tech.issuer], ["図柄", item.motifs], ["人物", names(people,item)],
      ["史跡", names(places,item)], ["寸法", tech.widthMm && tech.heightMm ? `${tech.widthMm} × ${tech.heightMm} mm` : ""], ["印刷技術", tech.printing]
    ]) };
  });
  const labels = new Set(columns.flatMap(col => [...col.facts.keys()]));
  content.innerHTML = `<p>${sameScale ? "出典のある寸法に基づく共通縮尺です。" : "参考表示です。両方の寸法が確認できる組は共通縮尺で表示します。"}</p>
    <div class="compare-plates">${columns.map(({item,visual}) => `<article><h3>${escapeHtml(item.title)}</h3>${visual}</article>`).join("")}</div>
    <table class="compare-facts"><thead><tr><th>比較項目</th>${columns.map(({item}) => `<th scope="col">${escapeHtml(item.title)}</th>`).join("")}</tr></thead>
    <tbody>${[...labels].map(label => `<tr><th scope="row">${label}</th>${columns.map(col => `<td>${escapeHtml(col.facts.get(label) || "未確認")}</td>`).join("")}</tr>`).join("")}
    <tr><th>資料・出典</th>${columns.map(({item}) => `<td>${museumNoteButtons([item.id])}${museumSources(techniques[item.id]?.sourceIds || [])}</td>`).join("")}</tr></tbody></table>`;

}

function renderMuseumCatalogue() {
  const exhibits = galleryExhibits();
  const exhibit = Object.hasOwn(exhibits, gallery.exhibitId) ? exhibits[gallery.exhibitId] : null;
  const fromExhibit = gallery.catalogueSource === "exhibit";
  const items = fromExhibit ? (exhibit ? museumExhibitItems(exhibit) : []) : filteredItems();
  const conditions = [appState.search, appState.collectionAtlasEntry?.period,
    ...Object.entries(appState.filters).filter(([, value]) => value).map(([key,value]) => {
      const label = Array.from($(`#${key}Filter`)?.options || []).find(option => option.value === value)?.text;
      return label || value;
    })].filter(Boolean);
  const title = fromExhibit ? (exhibit?.title || "掲載を終了した展示") :
    ["公開収蔵品図録", ...conditions].join(" · ");
  const withImages = items.filter(item => ["front","back"].some(side => museumVisibleImage(item,side,"print"))).length;
  $("#view-catalogue [data-return-origin]").textContent = fromExhibit ? "元の展示へ戻る" : "検索結果へ戻る";

  $("#museumCatalogueHeading").textContent = title;
  $("#museumCatalogueContent").innerHTML = `<p>${items.length}件の公開資料 · 画像を収録できる券種 ${withImages}件</p>${items.map((item) => {
    const sourceIds = Object.values(museum.data.events).filter((event) => event.noteIds.includes(item.id)).flatMap((event) => event.sourceIds);
    const tech = museum.data.techniques[item.id];
    const sources = [...new Set([...sourceIds, ...(tech?.sourceIds || [])])];
    const images = ["front", "back"].filter((side) => museumVisibleImage(item, side, "print"));
    return `<article class="museum-catalogue-record"><h3>${escapeHtml(item.title)}</h3>
      ${museumFacts([["資料番号", item.id], ["額面", `${item.denomination} ${item.currency}`],
        ["記録上の年代・年銘", item.year], ...museumNoteDateFacts(item), ["国・体制", item.country],
        ["発行主体", tech?.issuer]])}
      ${images.length ? `<div class="museum-catalogue-images">${images.map((side) => `<figure>${museumImage(item, side, "print")}<figcaption>${side === "front" ? "表面" : "裏面"} · <a href="${escapeHtml(museum.data.imageRecords[item.id][side].source)}">画像出典</a></figcaption></figure>`).join("")}</div>` : '<p class="museum-muted">図録用の公開画像なし</p>'}
      <p>${escapeHtml(item.story)}</p>
      <p class="museum-muted">資料情報・解説 · World Banknote Archive</p>
      ${sources.length ? museumSources(sources) : ""}
      ${images.length ? '<p class="museum-muted">画像 · Wikimedia Commons（CC0 1.0） <a href="media/SOURCE.md">出典一覧</a></p>' : ""}
    </article>`;
  }).join("")}`;
  $$("#museumCatalogueContent img").forEach((img) => { img.loading = "eager"; });
  $("#printMuseumCatalogue").disabled = !items.length;
}

function downloadMuseumCsv() {
  const columns = [
    ["資料番号", "id"], ["国・体制", "country"], ["地域", "region"], ["通貨", "currency"],
    ["額面", "denomination"], ["記録上の年代・年銘", "year"],
    ["資料名", "title"], ["図柄", "motifs"],
    ["解説", "story"]
  ];
  const escapeCell = (value) => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const rows = [columns.map(([title]) => title), ...filteredItems().map((item) => columns.map(([, field]) => item[field]))];
  const csv = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n") + "\r\n";
  downloadMuseumFile(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }), "world-banknotes-public.csv");
}

function downloadMuseumJson() {
  const { schemaVersion, updatedAt, settings, sourceSnapshot, collectionIndex, items } = appState.database;
  const records = items.map(item => {
    const { collectionQty, duplicateQty, ...record } = item;
    const sides = ["front", "back"].map(side => [side, museumPublicImage(item, side)]);
    return { ...record, images: Object.fromEntries(sides.filter(([,url]) => url)) };
  });
  const archive = { schemaVersion, updatedAt, settings, sourceSnapshot, collectionIndex, items: records,
    achievementExhibits: appState.achievementExhibits ?? undefined };
  const json = JSON.stringify(archive, null, 2) + "\n";
  downloadMuseumFile(new Blob([json], { type: "application/json" }), "world-banknotes-archive.json");
}

function downloadMuseumFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function attachMuseumGalleryEvents() {
  const search = $("#museumDirectorySearch");
  search.addEventListener("input", () => { gallery.article = ""; renderMuseumDirectory(); writeArchiveRoute(true); });
  for (const input of $$("[data-compare-search]")) input.addEventListener("input", renderMuseumCompare);
  $("#downloadMuseumCsv").addEventListener("click", downloadMuseumCsv);
  $("#downloadMuseumJson").addEventListener("click", downloadMuseumJson);
  $("#view-compare").addEventListener("change", (event) => {
    if (!event.target.matches("[data-compare-slot]")) return;
    gallery.compareIds[Number(event.target.dataset.compareSlot)] = event.target.value;
    renderMuseumCompare();
    writeArchiveRoute(true);
  });
  $("#printMuseumCatalogue").addEventListener("click", async () => {
    const images = $$("#museumCatalogueContent img");
    await Promise.allSettled(images.map((image) => image.decode()));
    if (appState.view === "catalogue") window.print();
  });
  document.addEventListener("click", (event) => {
    if (!museum.data) return;
    const returning = event.target.closest("[data-return-origin]");
    if (returning) {
      returnToOrigin(appState.view === "catalogue" && gallery.catalogueSource === "exhibit" ? "exhibits" : "collection");
      return;
    }
    const target = event.target.closest("[data-exhibit-kind], [data-tour-note], [data-exhibit-pair], [data-note-zoom], [data-zoom-side], [data-open-exhibit], [data-museum-directory], [data-open-directory], [data-compare-item], [data-compare-side], [data-zoom-item], [data-open-catalogue]");
    if (!target) return;
    const data = target.dataset;
    if (data.noteZoom || data.zoomSide || data.zoomItem) {
      const zoom = $("#museumZoom");
      const id = data.zoomItem || (data.zoomSide ? zoom.dataset.itemId : $("#publicNoteDialog").dataset.itemId);
      const side = data.noteZoom || data.zoomSide || gallery.compareSide;
      const item = museumItem(id);
      const src = museumVisibleImage(item,side);
      if (!src) return;
      zoom.dataset.itemId = id;
      $("#museumZoomImage").src = src;
      $("#museumZoomImage").dataset.printImage = Boolean(museumVisibleImage(item, side, "print"));
      $("#museumZoomImage").alt = item.title + (side === "front" ? " 表面" : " 裏面");
      const caption = $("#museumZoomCaption");
      caption.textContent = deviceImages.get(item, side) ? "このブラウザーに取り込んだ画像" : museum.data.imageRecords[id][side].caption || "";
      caption.hidden = !caption.textContent;
      $("#zoomSides").hidden = false;
      for (const button of $$("[data-zoom-side]")) {
        button.disabled = !museumVisibleImage(item, button.dataset.zoomSide);
        button.setAttribute("aria-pressed", button.dataset.zoomSide === side);
      }
      if (!zoom.open) zoom.showModal();
      return;
    }
    if (data.tourNote) {
      openPublicNote(museumItem(data.tourNote), {syncUrl:false});
      writeArchiveRoute(true);
      return;
    }
    target.closest("#publicNoteDialog")?.close();
    if (Object.hasOwn(data,"exhibitKind")) {
      gallery.kind = data.exhibitKind;
      renderMuseumExhibits();
      writeArchiveRoute(true);
      return;
    }
    if (Object.hasOwn(data,"exhibitPair")) {
      const items = museumExhibitItems(galleryExhibits()[gallery.exhibitId]);
      gallery.compareIds = items.slice(0,2).map(i => i.id);
      gallery.compareSide = "front";
      for (const input of $$("[data-compare-search]")) input.value = "";
      switchView("compare");
      return;
    }
    if (Object.hasOwn(data, "openExhibit")) {
      const previous = history.state?.previous && new URL(history.state.previous, location.origin).searchParams;
      if (!data.openExhibit && previous?.get("view") === "exhibits" && !previous.has("exhibit") && !previous.has("note")) {
        history.back();
        return;
      }
      gallery.exhibitId = data.openExhibit;
      switchView("exhibits");
      $("#museumExhibitHeading")?.focus();
    } else if (data.museumDirectory || data.openDirectory) {
      const [category, id] = (data.museumDirectory || data.openDirectory).split(":");
      gallery.directory = category;
      gallery.article = id || "";
      search.value = "";
      switchView("directory");
      if (id) $(`#directory-${id}`)?.focus();
      else $(`[data-museum-directory="${category}"]`).focus();
    } else if (data.compareItem) {
      if (!gallery.compareIds.includes(data.compareItem)) {
        gallery.compareIds[gallery.compareIds[0] ? 1 : 0] = data.compareItem;
      }
      switchView("compare");
    } else if (data.compareSide) {
      gallery.compareSide = data.compareSide;
      renderMuseumCompare();
      writeArchiveRoute(true);
    } else if (data.openCatalogue) {
      gallery.catalogueSource = data.openCatalogue;
      switchView("catalogue");
    }
  });
}

function renderNoteResources(item) {
  const data = museum.data;
  const tour = $("#tourPosition");
  const exhibits = appState.view === "exhibits" && data ? galleryExhibits() : {};
  const exhibit = Object.hasOwn(exhibits, gallery.exhibitId) ? exhibits[gallery.exhibitId] : null;
  const items = exhibit ? museumExhibitItems(exhibit) : [];
  const index = items.findIndex(note => note.id === item.id);
  tour.hidden = index < 0;
  tour.innerHTML = index < 0 ? "" : `<span>${escapeHtml(exhibit.title)} · ${index + 1} / ${items.length}点</span>
    ${[[-1,"前の資料"],[1,"次の資料"]].map(([step,label]) => items[index + step]
      ? `<button class="button button-light" data-tour-note="${escapeHtml(items[index + step].id)}">${label}</button>` : "").join("")}`;
  const canonical = new URL(location.pathname, location.origin);
  canonical.searchParams.set("note",item.id);
  const records = [...(data?.datedNotes || []).filter(record => record.noteId === item.id),
    ...Object.values(data?.events || {}).filter(record => record.noteIds.includes(item.id)), data?.techniques[item.id]];
  const sources = [...new Set(records.flatMap(record => record?.sourceIds || []))];

  $("#noteReferences").innerHTML = `<h3>資料リンク・出典</h3><a href="${escapeHtml(canonical.href)}">この資料の固定リンク</a>
    ${sources.length ? museumSources(sources) : ""}<details id="noteRevisions"><summary>資料の更新履歴</summary><div role="status"></div></details>`;
  const panel = $("#noteRevisions");
  panel.addEventListener("toggle", () => { if (panel.open) showNoteRevisions(panel, item.id); });
}

let revisionRequest;
async function showNoteRevisions(panel, id) {
  const content = panel.querySelector("div");
  content.textContent = "更新記録を読み込み中…";
  try {
    revisionRequest ||= fetch("data/revisions.json").then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).catch(error => { revisionRequest = null; throw error; });
    const changes = (await revisionRequest)[id] || [];
    content.innerHTML = changes.length ? `<ul>${changes.map(change =>
      `<li><time>${escapeHtml(change.date)}</time> · ${escapeHtml(change.text)}
        <a href="https://github.com/Rune-markar/folio-7c4e19a2/commit/${encodeURIComponent(change.commit)}">変更記録</a></li>`).join("")}</ul>`
      : "個別の更新記録はありません。";
  } catch {
    content.textContent = "記録を読み込めませんでした。閉じて開くと再試行します。";
  }
}
