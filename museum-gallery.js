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
  const exhibits = { ...museum.data.exhibits, ...window.banknoteThemes(appState.database.items) };
  for (const entry of appState.achievementExhibits || []) {
    exhibits["achievement-" + entry.id] = { ...entry, achievement: true, eventIds: [], atlasKeys: [] };
  }
  return exhibits;
}

function showPaper(item, side) {
  const src=museumVisibleImage(item,side);
  if(!src)return;
  const zoom=$("#museumZoom"),img=$("#museumZoomImage"),caption=$("#museumZoomCaption");
  zoom.dataset.itemId=item.id;
  img.src=src;img.dataset.printImage=Boolean(museumVisibleImage(item,side,"print"));
  img.alt=item.title+(side==="front"?" 表面":" 裏面");
  $("#zoomNoteTitle").textContent=img.alt;
  const credit=museumPublicImage(item,side)?museum.data.imageRecords[item.id]?.[side]?.caption:deviceImages.caption(item,side)||"この端末の図版";
  caption.textContent=[banknoteCases.motif(item,side),credit].filter(Boolean).join("　·　");
  caption.hidden=!caption.textContent;
  $("#zoomSides").hidden=false;
  for(const button of $$("[data-zoom-side]")){
    button.disabled=!museumVisibleImage(item,button.dataset.zoomSide);
    button.setAttribute("aria-pressed",button.dataset.zoomSide===side);
  }
  const pane=img.parentElement,button=$("#webMagnify");
  function magnify(on){
    pane.classList.toggle("magnified",on);button.textContent=on?"全体を表示":"2倍に拡大";
    pane.scrollLeft=(pane.scrollWidth-pane.clientWidth)/2;pane.scrollTop=(pane.scrollHeight-pane.clientHeight)/2;
  }
  button.onclick=img.onclick=()=>magnify(!pane.classList.contains("magnified"));
  magnify(false);
  if(!zoom.open)zoom.showModal();
}
function webReading(item,guide){
  const story=new Map(publicNoteStoryPoints(item.story));
  const theme=gallery.exhibitId;
  const feature=story.get("この紙幣の特徴")||"";
  const portrait=story.get("肖像・人物")||"";
  const focus=theme==="topic-指導者の肖像" || theme==="national-ideals" || theme==="monarchy" || theme==="achievement-boj-f"?portrait
    : ["topic-版画と色彩","topic-動物のいる風景","topic-都市と建築","myth"].includes(theme)&&feature.length<=120?feature:"";
  return guide?.notes?.[item.id] || focus || story.get("発行背景") || feature || story.get("") || "";
}
function exhibitSources(story,guide){
  const refs=new Map([...new Set([...(story?.sources||[]),...(guide?.sourceIds||[])])].map(k=>[k,museum.data.sources[k]]));
  if(refs.has("nbu-reform"))refs.set("nbu-date",["ウクライナ国立銀行『銀行報』2008年1月号 p.52","https://visnyk.bank.gov.ua/archive/2008/1.pdf#page=52"]);
  if(refs.has("boj-museum"))refs.set("boj-history",["日本銀行貨幣博物館「日本のお金の歴史」","https://www.imes.boj.or.jp/cm/history/content/index.html"]);
  const links = [...refs.values()]
    .filter(ref => ref && /^https:\/\//.test(ref[1]))
    .map(([name, url]) => banknoteCases.sourceLink(escapeHtml, [name, url]));
  return `<h4>解説の出典</h4><p>以下は展示室全体の参考資料です。個々の出典は「このケースの史料」でご覧ください。年銘と流通開始年は異なる場合があります。</p><ul class="case-sources">${links.join("")}</ul>`;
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
  $("#themeFilters").hidden = Boolean(chosen);
  $("#themeQuery").oninput=renderMuseumExhibits;
  for (const button of $$("[data-exhibit-kind]")) button.setAttribute("aria-pressed", button.dataset.exhibitKind === gallery.kind);
  if (!chosen) {
    const notice = appState.achievementExhibits === null
      ? "<p role=\"status\">収集実績展を読み込めませんでした。再読み込みしてお試しください。</p>" : "";
    const q = $("#themeQuery").value.trim().toLowerCase();
    const entries=Object.entries(exhibits).map(([id,exhibit])=>{
      const {notes:items,story}=banknoteCases.arrange(id,museumExhibitItems(exhibit).filter(museumOwns));
      const kind=exhibit.topic?"topic":exhibit.achievement?"achievement":"permanent";
      if(!items.length || (gallery.kind && kind!==gallery.kind) || q && ![exhibit.title, exhibit.description,story?.title,story?.lead,...(story?.cases.map(g=>g.title)||[]),...items.flatMap(i=>[i.title,i.country,i.year])].join(" ").toLowerCase().includes(q))return "";
      const pair=items.filter(n=>museumVisibleImage(n,"front")||museumVisibleImage(n,"back")).slice(0,2);
      return `<button class="ex-ticket" data-open-exhibit="${escapeHtml(id)}">
        <span class="ex-plate">${pair.map(n=>museumImage(n,museumVisibleImage(n,"front")?"front":"back")).join("")||"図版準備中"}</span>
        <span class="ex-intro"><small>${exhibit.topic?"図柄・時代別":exhibit.achievement?"収集実績展":"常設展"}　/　${items.length}点</small>
        <strong>${escapeHtml(exhibit.title)}</strong><span>${escapeHtml(story?.title||exhibit.description||"")}　→</span></span></button>`;
    }).filter(Boolean);
    content.innerHTML=notice+(entries.length?`<div class="ex-list">${entries.join("")}</div>`:"<p>該当する展示はありません。</p>");
    return;
  }
  const timeline = chosen.eventIds.map((id) => [id, events[id]]).sort(([, a], [, b]) => a.date.localeCompare(b.date));
  const {notes:items,story,original}=banknoteCases.arrange(gallery.exhibitId,museumExhibitItems(chosen).filter(museumOwns));
  const guide = museum.data.exhibitGuides?.[gallery.exhibitId];
  const slug=encodeURIComponent(gallery.exhibitId), url="./?view=exhibits&exhibit="+slug;
  if (!gallery.web) {
    content.innerHTML=`<button class="button button-light" type="button" data-open-exhibit="">← 展示室一覧</button>
    <section class="ex-lobby"><small>${chosen.achievement?"収集実績展":chosen.topic?"図柄・時代別":"常設展"}　 / 　${items.length}点</small>
    <h3 id="museumExhibitHeading" tabindex="-1">${escapeHtml(chosen.title)}</h3>
    ${story?`<strong>${escapeHtml(story.title)}</strong>`:""}<p>${escapeHtml(story?.lead||chosen.description||"")}</p>
    <div class="ex-modes"><a href="tour/#tour/${slug}/0"><b>3D展示</b><span>展示ケースに近づき、解説と一緒に鑑賞する</span></a>
    <a href="${url}&amp;mode=web"><b>Web展示</b><span>券面と解説を一覧で読み、資料を比較する</span></a></div></section>
    <h4>展示資料</h4><div class="ex-samples">${items.map((n,k)=>`<button data-museum-note="${escapeHtml(n.id)}"><span>${museumImage(n,museumVisibleImage(n,"front")?"front":"back")}</span><small>${String(k+1).padStart(2,"0")}　${escapeHtml(n.country)}　${escapeHtml(n.year)}</small>${escapeHtml(n.title)}</button>`).join("")}</div>`;
    return;
  }
  const active=gallery.webIndex=Math.max(0,original.indexOf(gallery.spot));
  const path=k=>"tour/#tour/"+slug+"/"+original[k];
  const web=banknoteCases.prepare({
    id:gallery.exhibitId,notes:items,e:escapeHtml,plate:museumVisibleImage,
    credit:(n,s)=>museumPublicImage(n,s)?museum.data.imageRecords[n.id]?.[s]?.caption:deviceImages.caption(n,s)||"この端末の図版",
    read:n=>webReading(n,guide),path,active,back:gallery.reverse,archive:true
  });
  const ids=Object.keys(exhibits).filter(id=>museumExhibitItems(exhibits[id]).some(museumOwns));
  const next=ids[(ids.indexOf(gallery.exhibitId)+1)%ids.length];
  const lead=story?.lead || (chosen.achievement&&guide?guide.sections[0]?.heading:chosen.description);
  content.innerHTML=`<div class="web-room">
   <nav class="web-head"><a href="${url}">← 展示内容へ</a><button data-open-exhibit="">展示室一覧</button>
    <a id="webToTour" href="${path(active)}">3D展示へ ↗</a></nav>
   <div class="web-title"><h3 id="museumExhibitHeading" tabindex="-1">${escapeHtml(story?.title||chosen.title)}</h3><small>${story?escapeHtml(chosen.title)+"　":""}全${items.length}点　${web.count}ケース</small></div>
   <p class="web-lead">${escapeHtml(lead||"")}</p>
   <details id="web-guide"><summary>${guide?"展示解説と出典":"出典と資料の読み方"}</summary>
    ${!story&&chosen.description&&chosen.description!==lead?`<p>${escapeHtml(chosen.description)}</p>`:""}
    ${guide||!story?exhibitReading(guide,items):""}
    ${exhibitSources(story,guide)}</details>
   <div class="web-bar"><div class="web-tools">${web.jump}
    ${items.length?`<button data-museum-note="${escapeHtml(items[0].id)}">順に見る</button>`:""}
    ${items.length>1?`<button data-exhibit-pair>2枚を比較</button>`:""}
    <button class="museum-print-trigger" data-open-catalogue="exhibit">図録</button></div>${web.pager}</div>
   ${items.length?web.html:"<p>展示できる所蔵資料はありません。</p>"}
   ${timeline.length ? `<h4>関連年表</h4><ol>${timeline.map(([id, event]) => `<li>${escapeHtml(event.date)} · <button class="museum-link" data-museum-event="${id}" type="button">${escapeHtml(event.title)}</button></li>`).join("")}</ol>` : ""}
   ${chosen.atlasKeys.length ? `<h4>関連地図</h4><div class="museum-actions">${museumAtlasButtons(chosen.atlasKeys)}</div>` : ""}
   <nav class="web-foot"><button data-web-top>↑ 先頭へ</button><button data-open-exhibit="">展示室一覧</button>
   ${ids.length>1?`<a href="./?view=exhibits&amp;exhibit=${encodeURIComponent(next)}&amp;mode=web">次の展示　${escapeHtml(exhibits[next].title)} →</a>`:""}</nav></div>`;
  if(items.length){
    // A second room can interpret the very same note in a different context.
    const related = new Map();
    for(const id of ids){
      if(id===gallery.exhibitId)continue;
      const {notes,original,story:other}=banknoteCases.arrange(id,museumExhibitItems(exhibits[id]).filter(museumOwns));
      if(!other)continue;
      notes.forEach((note,k)=>{
        if(!related.has(note.id))related.set(note.id,{id,spot:original[k],title:other.title});
      });
    }
    function crossLink(k){
      const link=related.get(items[k].id);
      const slot=content.querySelector("#web-note-"+k)?.closest(".web-case").querySelector(".cross-reading");
      if(!slot || !link)return;
      slot.innerHTML=`<a href="./?view=exhibits&amp;exhibit=${encodeURIComponent(link.id)}&amp;mode=web&amp;spot=${link.spot}">この一枚を別の視点で　「${escapeHtml(link.title)}」へ →</a>`;
    }
    crossLink(active);
    web.bind(content,{
      select(k,rev){crossLink(k);gallery.webIndex=k;gallery.spot=original[k];gallery.reverse=rev;$("#webToTour").href=path(k);writeArchiveRoute(true)},
      open:(k,face)=>showPaper(items[k],face)
    });
    content.querySelector("[data-web-top]").onclick=()=>{window.scrollTo(0,0);$("#museumExhibitHeading").focus({preventScroll:true})};
  }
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
        <p>${escapeHtml(place.description)}</p>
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
      ["種別",item.type==="coin"?"硬貨":"紙幣"],["額面", item.denomination + " " + item.currency], ["国・体制", item.country], ["記録上の年代・年銘", item.year],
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
  const items = fromExhibit ? (exhibit ? banknoteCases.arrange(gallery.exhibitId,museumExhibitItems(exhibit).filter(museumOwns)).notes : []) : filteredItems();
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
      ${images.length ? `<div class="museum-catalogue-images">${images.map((side) => `<figure>${museumImage(item, side, "print")}<figcaption>${side === "front" ? "表面" : "裏面"} · ${escapeHtml(museum.data.imageRecords[item.id][side].credit)}</figcaption></figure>`).join("")}</div>` : '<p class="museum-muted">図録用の公開画像なし</p>'}
      <p>${escapeHtml(item.story)}</p>
      <p class="museum-muted">資料情報・解説 · World Banknote Archive</p>
      ${sources.length ? museumSources(sources) : ""}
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
      showPaper(item,side);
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
      const {notes:items,original}=banknoteCases.arrange(gallery.exhibitId,museumExhibitItems(galleryExhibits()[gallery.exhibitId]).filter(museumOwns));
      const current=data.exhibitPair!==""?Number(data.exhibitPair):Math.max(0,original.indexOf(gallery.spot));
      const indices=banknoteCases.plan(items,gallery.exhibitId).byNote[current].indices;
      const other=indices[(indices.indexOf(current)+1)%indices.length];
      gallery.compareIds=[items[current].id,items[other].id];
      gallery.compareSide=data.side||(gallery.reverse?"back":"front");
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
      gallery.web=false;gallery.spot=null;gallery.reverse=false;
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
  const items = exhibit ? banknoteCases.arrange(gallery.exhibitId,museumExhibitItems(exhibit).filter(museumOwns)).notes : [];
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

  $("#noteReferences").innerHTML = `<h3>資料情報・出典</h3><a href="${escapeHtml(canonical.href)}">この資料の固定リンク</a>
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
      `<li><time>${escapeHtml(change.date)}</time> · ${escapeHtml(change.text)}</li>`).join("")}</ul>`
      : "個別の更新記録はありません。";
  } catch {
    content.textContent = "記録を読み込めませんでした。閉じて開くと再試行します。";
  }
}
