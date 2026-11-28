// Museum records link to the existing catalogue and atlas without changing their IDs.
const museum = {
  data: null,
  countryId: "",
  regimeId: "",
  tab: "history",
  year: 1943
};

function museumSources(sourceIds) {
  return `<ul class="museum-sources">${sourceIds.map((id) => {
    const [title, url] = museum.data.sources[id];
    return `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a></li>`;
  }).join("")}</ul>`;
}

function museumAtlasEntries(keys) {
  return keys.map((key) => historicalAtlas.find((entry) => entry.currencyKey === key)).filter(Boolean);
}

function museumNoteButtons(ids) {
  const uniqueIds = new Set(ids);
  const items = appState.database.items.filter((item) => uniqueIds.has(item.id));
  return items.length
    ? `<ul class="museum-note-links">${items.map((item) => `<li><button class="museum-link" type="button" data-museum-note="${escapeHtml(item.id)}">${escapeHtml(item.title)} <small>· ${escapeHtml(item.year || "年代未確認")}</small></button></li>`).join("")}</ul>`
    : '<p class="museum-muted">収蔵台帳との関連付けはありません。</p>';
}

function museumAtlasButtons(keys) {
  const entries = museumAtlasEntries(keys);
  return entries.map((entry) => `<button class="button button-light" type="button" data-museum-map="${escapeHtml(entry.currencyKey)}">${escapeHtml(entry.period)}の地図（境界資料 ${entry.mapYear}年）</button>`).join("");
}

function museumRegimeButton(regime, text = regime.name) {
  return `<button class="museum-link" type="button" data-museum-regime="${escapeHtml(regime.id)}">${escapeHtml(text)}</button>`;
}

function museumRegime(id) {
  return museum.data?.regimes.find((regime) => regime.id === id);
}

function museumResearchEvents(countryId) {
  return Object.entries(museum.data.events).filter(([, event]) => event.countryId === countryId)
    .sort(([, first], [, second]) => first.date.localeCompare(second.date));
}

function museumEvent([id, event]) {
  const { currencies, references } = museum.data;
  const moneyLinks = (ids) => ids.map((id) => {
    const currency = currencies[id];
    return `<li>${escapeHtml(currency.name)} <div class="museum-actions">${museumAtlasButtons(currency.atlasKeys)}</div></li>`;
  }).join("");
  const currencyChange = event.beforeIds.length || event.afterIds.length;
  return `<article class="museum-panel" id="event-${id}" tabindex="-1">
    <p class="museum-muted">${escapeHtml(event.date)} · ${escapeHtml(event.category)}</p>
    <h4>${escapeHtml(event.title)}</h4><p>${escapeHtml(event.description)}</p>
    ${currencyChange ? `<dl class="museum-currency-flow">
      <div><dt>前の通貨・制度</dt><dd>${event.beforeIds.length ? `<ul>${moneyLinks(event.beforeIds)}</ul>` : "未登録"}</dd></div>
      <div><dt>後の通貨・制度</dt><dd>${event.afterIds.length ? `<ul>${moneyLinks(event.afterIds)}</ul>` : "未登録"}</dd></div>
    </dl>` : ""}
    ${event.exchange ? `<p>交換比率 · ${escapeHtml(event.exchange)}</p>` : ""}
    ${event.noteIds.length ? `<h5>関連収蔵品</h5>${museumNoteButtons(event.noteIds)}` : ""}
    ${event.referenceIds.map((id) => {
      const reference = references[id];
      return `<section class="museum-reference"><h5>未収蔵の参考資料</h5><p><strong>${escapeHtml(reference.title)}</strong> · ${escapeHtml(reference.date)}</p><p>${escapeHtml(reference.description)}</p>${museumSources(reference.sourceIds)}</section>`;
    }).join("")}
    ${event.regimeIds.length ? `<div class="museum-actions" aria-label="関連する国家・体制">${event.regimeIds.map((id) => museumRegimeButton(museumRegime(id))).join("")}</div>` : ""}
    ${museumSources(event.sourceIds)}
  </article>`;
}

function museumLineage() {
  const { regimes, relations } = museum.data;
  const nodes = regimes.filter((regime) => regime.countryId === museum.countryId);
  return `<section aria-labelledby="lineageTitle"><h3 id="lineageTitle">国家系譜図</h3>
    <ol class="museum-lineage">${nodes.map((regime) => {
      const edges = relations.filter((edge) => edge.fromId === regime.id);
      const active = regime.id === museum.regimeId;
      return `<li class="museum-lineage-node${active ? " is-current" : ""}">
        <button class="museum-link" type="button" data-museum-regime="${regime.id}"${active ? ' aria-current="true"' : ""}>${escapeHtml(regime.name)}</button>
        <span class="museum-muted">${escapeHtml(regime.period)}</span>
        ${edges.length ? `<ul class="museum-branches">${edges.map((edge) => `<li><span>${escapeHtml(edge.type)} →</span> ${museumRegimeButton(museumRegime(edge.toId))}</li>`).join("")}</ul>` : ""}
      </li>`;
    }).join("")}</ol></section>`;
}

function museumRegimeDetails(regime, events) {
  const related = museum.data.relations.filter((edge) => edge.toId === regime.id || edge.fromId === regime.id);
  const atlasNotes = museumAtlasEntries(regime.atlasKeys).flatMap(atlasCollectionItems);
  const noteIds = [...regime.noteIds, ...atlasNotes.map(({ id }) => id)];
  const regimeEvents = events.filter(([, event]) => event.regimeIds.includes(regime.id));
  return `<article class="museum-panel">
    <p class="museum-muted">${escapeHtml(regime.period)}</p>
    <h3 id="museumRegimeHeading" tabindex="-1">${escapeHtml(regime.name)}</h3><p>${escapeHtml(regime.description)}</p>
    ${regime.atlasKeys.length ? `<div class="museum-actions">${museumAtlasButtons(regime.atlasKeys)}</div>` : "<p class='museum-muted'>対応する歴史地図は未登録です。</p>"}
    <h4>関連収蔵品</h4>${museumNoteButtons(noteIds)}
    ${regimeEvents.length ? `<h4>関連する出来事</h4><ul>${regimeEvents.map(([id, event]) => `<li><a href="#event-${id}">${escapeHtml(event.title)}</a></li>`).join("")}</ul>` : ""}
    ${related.length ? `<h4>前後・関連の体制</h4><ul>${related.map((edge) => {
      const direction = edge.fromId === regime.id ? "後続・接続" : "先行・接続";
      const other = museumRegime(edge.fromId === regime.id ? edge.toId : edge.fromId);
      return `<li>${escapeHtml(direction)} · ${escapeHtml(edge.type)} · ${museumRegimeButton(other)}${museumSources(edge.sourceIds)}</li>`;
    }).join("")}</ul>` : ""}
    ${museumSources(regime.sourceIds)}
  </article>`;
}

function museumContemporaryContent() {
  const { contemporaries, datedNotes } = museum.data;
  const years = [...new Set(contemporaries.map(({ year }) => year))].sort((a, b) => a - b);
  const selections = contemporaries.filter((record) => record.year === museum.year);
  return `<h3>同時代の世界</h3>
    <p>出典を確認した年代と政治体制を掲載します。発行の記録、流通を確認した年、地図の境界資料年はそれぞれ記載します。</p>
    ${museumAtlasEntries(selections.map((record) => record.atlasKey)).some((entry) => Number(entry.mapYear) === museum.year) ? `<button class="button button-light" type="button" data-museum-world-map="${museum.year}">${museum.year}年の歴史地図へ</button>` : ""}
    <label class="museum-field">比較する年<select id="museumYear">${years.map((year) => `<option${year === museum.year ? " selected" : ""}>${year}</option>`).join("")}</select></label>
    <div class="museum-comparison">${selections.map((record) => {
      const notes = datedNotes.filter((note) => note.contemporaryName === record.name && note.issueYear <= museum.year);
      const issued = notes.filter((note) => note.issueYear === museum.year);
      const circulating = notes.filter((note) => note.circulationFrom <= museum.year && museum.year <= note.circulationTo);
      const noteBlock = (note) => `${museumNoteButtons([note.noteId])}${museumSources(note.sourceIds)}`;
      return `<article class="museum-panel"><h4>${escapeHtml(record.name)}</h4>
        ${record.regimeId ? museumRegimeButton(museumRegime(record.regimeId), "国家史を読む") : ""}
        ${record.atlasKey ? `<div class="museum-actions">${museumAtlasButtons([record.atlasKey])}</div>` : ""}
        <h5>${museum.year}年の発行を確認</h5>
        ${issued.length ? issued.map(noteBlock).join("") : '<p class="museum-muted">該当する確認済み収蔵品の登録はありません。</p>'}
        <h5>${museum.year}年の流通を確認</h5>
        ${circulating.length ? circulating.map((note) => `<p>${escapeHtml(note.circulationEvidence)}</p>${noteBlock(note)}`).join("") : '<p class="museum-muted">流通の確認資料は未登録です。</p>'}
        ${museumSources(record.sourceIds)}
      </article>`;
    }).join("")}</div>`;
}

function renderMuseumHistory() {
  if (!museum.data) return;
  const country = museum.data.countries[museum.countryId];
  const events = museumResearchEvents(museum.countryId);
  const regime = museumRegime(museum.regimeId);
  const tabs = [["history", "国家の一生"], ["currency", "通貨系譜・改革年表"], ["world", "同時代の世界"]];
  const currentTab = museum.tab;
  const heading = currentTab === "currency" ? "通貨系譜・改革年表" : country[0];
  const shownEvents = currentTab === "currency" ? events.filter(([, event]) => event.beforeIds.length || event.afterIds.length || event.category === "占領地通貨") : events;
  $("#museumTabs").innerHTML = tabs.map(([id, label]) => `<button class="button button-light" type="button" data-museum-tab="${id}" aria-pressed="${id === currentTab}">${label}</button>`).join("");
  $("#museumCountryField").hidden = currentTab === "world";
  $("#museumCountry").value = museum.countryId;
  if (currentTab === "world") {
    $("#museumHistoryContent").innerHTML = museumContemporaryContent();
    return;
  }
  $("#museumHistoryContent").innerHTML = `<header><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(country[1])}</p></header>
    ${currentTab === "history" ? `<div class="museum-history-grid">${museumLineage()}${museumRegimeDetails(regime, events)}</div><h3>歴史年表</h3>` : ""}
    <div class="museum-event-list">${shownEvents.map(museumEvent).join("") || '<p>確認済みの通貨イベントは未登録です。</p>'}</div>`;
}

function showMuseumRegime(id, focus = true) {
  const regime = museumRegime(id);
  if (!regime) return;
  museum.countryId = regime.countryId;
  museum.regimeId = id;
  museum.tab = "history";
  switchView("history");
  if (focus) $("#museumRegimeHeading").focus();
}

function museumNoteRegimes(item) {
  const atlasEntries = historicalAtlas.filter((entry) => atlasCollectionScopes.get(atlasScopeKey(entry))?.includes(item.id));
  const atlasKeys = atlasEntries.map((entry) => entry.currencyKey);
  return (museum.data?.regimes || []).filter((regime) =>
    regime.noteIds.includes(item.id) || regime.atlasKeys.some((key) => atlasKeys.includes(key)));
}

function museumNoteDateFacts(item) {
  const note = museum.data?.datedNotes.find((note) => note.noteId === item.id);
  return note ? [
    ["出典で確認した発行開始年", note.issueYear],
    ...(note.circulationEvidence ? [["流通の確認範囲", note.circulationEvidence]] : [])
  ] : [];
}

function renderMuseumNoteLinks(item) {
  const regimes = museumNoteRegimes(item);
  const events = Object.entries(museum.data?.events || {}).filter(([, event]) => event.noteIds.includes(item.id));
  const container = $("#museumNoteLinks");
  container.hidden = !regimes.length && !events.length;
  container.innerHTML = `<h3>関連する国家史・出来事</h3><div class="museum-actions">
    ${regimes.map((regime) => museumRegimeButton(regime)).join("")}
    ${events.map(([id, event]) => `<button class="museum-link" type="button" data-museum-event="${id}">${escapeHtml(event.title)}</button>`).join("")}</div>`;
}

function syncMuseumAtlasLink(entry) {
  const button = $("#mapMuseumHistory");
  const regime = (museum.data?.regimes || []).find((regime) => regime.atlasKeys.includes(entry?.currencyKey));
  button.hidden = !regime;
  button.dataset.museumRegime = regime?.id || "";
}

async function initMuseum() {
  try {
    const response = await fetch("data/museum.json");
    if (!response.ok) throw new Error("museum data unavailable");
    museum.data = await response.json();
    $("#museumCountry").innerHTML = Object.entries(museum.data.countries)
      .map(([id, [name]]) => `<option value="${id}">${escapeHtml(name)}</option>`).join("");
    const selected = museumRegime(new URLSearchParams(location.search).get("history"));
    const regime = selected || museum.data.regimes[0];
    museum.countryId = regime.countryId;
    museum.regimeId = regime.id;
    renderMuseumHistory();
    syncMuseumAtlasLink(selectedAtlasEntry());
    renderMuseumCoverage(selectedAtlasEntry());
    renderMuseumGoals();
    $("#museumCollectionActions").hidden = false;
    $("#museumDirectoryField").hidden = false;
    $("#museumDirectoryTabs").hidden = false;
    museumViewReady("exhibits", renderMuseumExhibits);
    museumViewReady("directory", renderMuseumDirectory);
    if (selected) showMuseumRegime(selected.id, false);
  } catch {
    museum.data = null;
    for (const id of ["museumHistoryContent", "museumExhibitsContent", "museumDirectoryResults"]) {
      $(`#${id}`).textContent = "資料を読み込めませんでした。再読み込みしてお試しください。";
    }
  }
}

function attachMuseumEvents() {
  $("#mapCoverageToggle").addEventListener("change", () => renderMuseumCoverage(selectedAtlasEntry()));
  $("#museumCountry").addEventListener("change", (event) => {
    museum.countryId = event.target.value;
    museum.regimeId = museum.data.regimes.find((regime) => regime.countryId === museum.countryId).id;
    renderMuseumHistory();
    syncMuseumUrl("history");
  });
  $("#museumHistoryContent").addEventListener("change", (event) => {
    if (event.target.id !== "museumYear") return;
    museum.year = Number(event.target.value);
    renderMuseumHistory();
    $("#museumYear").focus();
  });
  document.addEventListener("click", (event) => {
    if (!museum.data) return;
    const target = event.target.closest("[data-museum-regime], [data-museum-note], [data-museum-map], [data-museum-world-map], [data-museum-tab], [data-museum-event]");
    if (!target) return;
    const { museumRegime: regimeId, museumNote: noteId, museumMap: mapKey, museumWorldMap: mapYear, museumTab: tab, museumEvent: eventId } = target.dataset;
    if (regimeId) {
      target.closest("dialog")?.close();
      showMuseumRegime(regimeId);
    } else if (noteId) {
      openPublicNote(appState.database.items.find((item) => item.id === noteId));
    } else if (mapKey) {
      const [entry] = museumAtlasEntries([mapKey]);
      if (!entry) return;
      switchView("dashboard");
      selectAtlasEntry(entry);
    } else if (mapYear) {
      const entry = historicalAtlas.find((entry) => entry.era === mapYear && String(entry.mapYear) === mapYear);
      if (!entry) return;
      switchView("dashboard");
      selectAtlasEntry(entry);
    } else if (tab) {
      museum.tab = tab;
      renderMuseumHistory();
      $(`[data-museum-tab="${tab}"]`).focus();
    } else if (eventId) {
      target.closest("dialog")?.close();
      const record = museum.data.events[eventId];
      const regime = museumRegime(record.regimeIds[0]) || museum.data.regimes.find((regime) => regime.countryId === record.countryId);
      showMuseumRegime(regime.id, false);
      $(`#event-${eventId}`).focus();
    }
  });
}

function syncMuseumUrl(view) {
  const url = new URL(location.href);
  if (view === "history" && museum.regimeId) url.searchParams.set("history", museum.regimeId);
  else url.searchParams.delete("history");
  history.replaceState(null, "", url);
}

function museumOwns(item) {
  return Number(item.collectionQty || 0) + Number(item.duplicateQty || 0) > 0;
}

function museumGoalProgress(goal) {
  const ownedIds = new Set(appState.database.items.filter(museumOwns).map(({ id }) => id));
  const covered = goal.targets.filter(({ noteId }) => ownedIds.has(noteId)).length;
  const total = goal.targets.length;
  return { covered, total, percent: Math.round(covered / total * 100) };
}

function renderMuseumGoals() {
  const goals = Object.values(museum.data.goals);
  $("#museumCollectionGoals").hidden = !goals.length;
  $("#museumCollectionGoalsContent").innerHTML = `<p>公開展示向けに設定した資料目標です。件数は公開台帳に基づきます。</p>
    <div class="museum-comparison">${goals.map((goal) => {
      const { covered, total, percent } = museumGoalProgress(goal);
      const missing = goal.targets.filter(({ noteId }) => !appState.database.items.some((item) => item.id === noteId && museumOwns(item)));
      return `<article>
        <h4>${escapeHtml(goal.title)}</h4><p>${escapeHtml(goal.kind)} · ${covered}/${total}件（${percent}%）</p>
        <progress aria-label="${escapeHtml(goal.title)}" value="${covered}" max="${total}"></progress>
        ${missing.map(({ noteId, referenceId }) => {
          const reference = museum.data.references[referenceId];
          const note = appState.database.items.find((item) => item.id === noteId);
          return `<p>公開収蔵台帳に未登録 · ${escapeHtml(reference?.title || note?.title)}</p>${reference ? museumSources(reference.sourceIds) : ""}`;
        }).join("")}
        ${museumSources(goal.sourceIds)}
      </article>`;
    }).join("")}</div>`;
}

function renderMuseumCoverage(entry) {
  $("#mapCoverageControl").hidden = !museum.data;
  const status = $("#mapCoverageStatus");
  const layer = $("#historicalBorderData");
  const enabled = Boolean(museum.data && $("#mapCoverageToggle").checked && entry);
  status.hidden = !enabled;
  delete layer.dataset.coverage;
  if (!enabled) return;
  const owned = atlasCollectionItems(entry).filter(museumOwns).length;
  const goals = Object.values(museum.data.goals).filter((goal) => goal.atlasKey === entry.currencyKey);
  const progress = goals.map(museumGoalProgress);
  const complete = progress.length && progress.every(({ covered, total }) => covered === total);
  layer.dataset.coverage = complete ? "complete" : owned ? "partial" : "unknown";
  const count = `公開収蔵 ${owned}券種`;
  status.textContent = progress.length
    ? `${complete ? "公開目標達成" : "公開目標に不足あり"} · ${count} · ${progress.map(({ covered, total }) => `${covered}/${total}件`).join("・")}`
    : `${count} · 対象範囲の確認済み目標なし`;
}
