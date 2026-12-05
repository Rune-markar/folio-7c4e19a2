// Museum records link to the existing catalogue and atlas without changing their IDs.
const museum = {
  data: null,
  countryId: "",
  regimeId: "",
  tab: "history",
  year: 1943,
  month: "",
  returnView: "collection",
  returnNoteId: "",
  coverageMap: null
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

function museumCountryLabel(name, { flag, flagCaption } = {}) {
  if (!flag) return escapeHtml(name);
  return `<span class="museum-country-label">
    <img src="${escapeHtml(flag)}" alt="" aria-hidden="true"${flagCaption ? ` title="${escapeHtml(flagCaption)}"` : ""}>
    <span>${escapeHtml(name)}</span>
  </span>`;
}

function museumRegimeButton(regime, { current = false, text } = {}) {
  return `<button class="museum-link" type="button" data-museum-regime="${escapeHtml(regime.id)}"${current ? ' aria-current="true"' : ""}>${text ? escapeHtml(text) : museumCountryLabel(regime.name, regime)}</button>`;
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
        ${museumRegimeButton(regime, { current: active })}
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
    <h3 id="museumRegimeHeading" tabindex="-1">${museumCountryLabel(regime.name, regime)}</h3>
    ${regime.flagCaption || regime.flagNote ? `<p class="museum-muted">${escapeHtml(regime.flagCaption || regime.flagNote)}</p>` : ""}
    <p>${escapeHtml(regime.description)}</p>
    <h4>関連する収蔵紙幣</h4>${museumNoteButtons(noteIds)}
    ${regime.atlasKeys.length ? `<div class="museum-actions">${museumAtlasButtons(regime.atlasKeys)}</div>` : "<p class='museum-muted'>対応する歴史地図は未登録です。</p>"}
    ${regimeEvents.length ? `<h4>関連する出来事</h4><ul>${regimeEvents.map(([id, event]) => `<li><a href="#event-${id}">${escapeHtml(event.title)}</a></li>`).join("")}</ul>` : ""}
    ${related.length ? `<h4>前後・関連の体制</h4><ul>${related.map((edge) => {
      const direction = edge.fromId === regime.id ? "後続・接続" : "先行・接続";
      const other = museumRegime(edge.fromId === regime.id ? edge.toId : edge.fromId);
      return `<li>${escapeHtml(direction)} · ${escapeHtml(edge.type)} · ${museumRegimeButton(other)}${museumSources(edge.sourceIds)}</li>`;
    }).join("")}</ul>` : ""}
    ${museumSources(regime.sourceIds)}
  </article>`;
}

function museumPeriod() {
  return `${String(museum.year).padStart(4, "0")}${museum.month ? `-${museum.month}` : ""}`;
}

function museumContemporaryContent() {
  const { contemporaries, datedNotes } = museum.data;
  const period = museumPeriod();
  const textPeriod = `${museum.year}年${museum.month ? `${Number(museum.month)}月` : ""}`;
  const selections = contemporaries.filter((record) => record.year === museum.year);
  const yearOptions = [...new Set(contemporaries.map(({ year }) => year))].sort((a, b) => a - b);
  const monthOptions = Array.from({ length: 12 }, (_, index) => {
    const month = String(index + 1).padStart(2, "0");
    return `<option value="${month}"${month === museum.month ? " selected" : ""}>${index + 1}月</option>`;
  }).join("");
  return `<h3>同時代の世界</h3>
    <p>出典のある発行・流通記録を年月別に表示します。</p>
    <form class="museum-actions museum-period-form" id="museumPeriodForm">
      <label class="museum-field">比較する年<input id="museumYear" name="year" type="number" min="1" max="9999" step="1" value="${museum.year}" required></label>
      <label class="museum-field">比較する月<select id="museumMonth" name="month"><option value="">年間</option>${monthOptions}</select></label>
      <button class="button button-primary" type="submit">比較を表示</button>
    </form>
    <div class="museum-actions" aria-label="資料が登録されている年">${yearOptions.map((year) =>
      `<button class="museum-link" data-museum-quick-year="${year}" type="button">${year}年</button>`).join("")}</div>
    <h4 id="museumPeriodHeading" tabindex="-1">${textPeriod}の記録</h4>
    ${museum.month ? '<p class="museum-muted">政治体制はその年に登録のある資料を表示します。月まで確認できた紙幣だけを発行・流通欄に掲載します。地図の境界資料月日は各地図の基準日に従います。</p>' : ""}
    ${historicalAtlas.some((entry) => Number(entry.era) === museum.year && entry.mapYear === museum.year) ? `<button class="button button-light" type="button" data-museum-world-map="${museum.year}">${museum.year}年の歴史地図へ</button>` : ""}
    ${selections.length ? "" : '<p>この年の比較資料は未登録です。</p>'}
    <div class="museum-comparison">${selections.map((record) => {
      const notes = datedNotes.filter((note) => note.contemporaryName === record.name && note.issueYear <= museum.year);
      const issued = notes.filter((note) => note.issueYear === museum.year && (!museum.month || note.issueDate?.slice(0, 7) === period));
      const circulating = notes.filter((note) => museum.month
        ? note.circulationFromMonth <= period && period <= note.circulationToMonth
        : note.circulationFrom <= museum.year && museum.year <= note.circulationTo);
      const noteBlock = (note) => `${museumNoteButtons([note.noteId])}${museumSources(note.sourceIds)}`;
      const regime = museumRegime(record.regimeId);
      return `<article class="museum-panel"><h4>${museumCountryLabel(record.name, record.flag ? record : regime)}</h4>
        ${regime ? museumRegimeButton(regime, { text: "国家史を読む" }) : ""}
        ${record.atlasKey ? `<div class="museum-actions">${museumAtlasButtons([record.atlasKey])}</div>` : ""}
        <h5>${textPeriod}の発行を確認</h5>
        ${issued.length ? issued.map(noteBlock).join("") : '<p class="museum-muted">該当する確認済み収蔵品の登録はありません。</p>'}
        <h5>${textPeriod}の流通を確認</h5>
        ${circulating.length ? circulating.map((note) => `<p>${escapeHtml(note.circulationEvidence)}</p>${noteBlock(note)}`).join("") : '<p class="museum-muted">流通の確認資料は未登録です。</p>'}
        ${museumSources(record.sourceIds)}
      </article>`;
    }).join("")}</div>`;
}

function showMuseumPeriod(year, month) {
  museum.year = year;
  museum.month = month;
  renderMuseumHistory();
  syncMuseumUrl("history");
  $("#museumPeriodHeading").focus();
}

function renderMuseumHistory() {
  if (!museum.data) return;
  const country = museum.data.countries[museum.countryId];
  const events = museumResearchEvents(museum.countryId);
  const regime = museumRegime(museum.regimeId);
  const returnNote = appState.database.items.find(item => item.id === museum.returnNoteId);
  const entry = selectedAtlasEntry();
  $("#historyReturn").textContent = returnNote ? `← ${returnNote.title}に戻る`
    : museum.returnView === "dashboard" && entry ? `← ${entry.era}年・${atlasPickerCountryName(entry)}の地図に戻る`
    : `← ${viewMeta[museum.returnView][1]}へ`;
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
    ${currentTab === "history" ? `<div class="museum-history-grid">${museumRegimeDetails(regime, events)}${museumLineage()}</div><h3>歴史年表</h3>` : ""}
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
    ["出典で確認した発行開始", note.issueDate || note.issueYear],
    ...(note.circulationEvidence ? [["流通の確認範囲", note.circulationEvidence]] : [])
  ] : [];
}

function renderMuseumNoteLinks(item) {
  const regimes = museumNoteRegimes(item);
  const events = Object.entries(museum.data?.events || {}).filter(([, event]) => event.noteIds.includes(item.id));
  const container = $("#museumNoteLinks");
  container.hidden = !regimes.length && !events.length;
  container.open = false;
  container.querySelector(".museum-actions").innerHTML = `
    ${regimes.map((regime) => museumRegimeButton(regime)).join("")}
    ${events.map(([id, event]) => `<button class="museum-link" type="button" data-museum-event="${id}">${escapeHtml(event.title)}</button>`).join("")}`;
}

function syncMuseumAtlasLink(entry) {
  const details = $("#mapHistory");
  const link = $("#mapMuseumHistory");
  const regime = (museum.data?.regimes || []).find(regime => regime.atlasKeys.includes(entry?.currencyKey));
  const key = entry ? atlasScopeKey(entry) : "";
  if (details.dataset.entry !== key) details.open = false;
  details.dataset.entry = key;
  details.hidden = !entry;
  $("#mapHistorySummary").textContent = entry?.detail || "";
  link.hidden = !regime;
  if (regime) {
    const url = atlasSelectionUrl();
    url.searchParams.set("history", regime.id);
    link.href = url;
    link.textContent = `${regime.name}の国家史を読む`;
  } else link.removeAttribute("href");
}

async function initMuseum() {
  try {
    const response = await fetch("data/museum.json");
    if (!response.ok) throw new Error("museum data unavailable");
    museum.data = await response.json();
    $("#museumCountry").innerHTML = Object.entries(museum.data.countries)
      .map(([id, [name]]) => `<option value="${id}">${escapeHtml(name)}</option>`).join("");
    const params = new URLSearchParams(location.search);
    const period = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(params.get("world") || "");
    const selected = museumRegime(params.get("history"));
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
    if (period && Number(period[1]) > 0) {
      museum.year = Number(period[1]);
      museum.month = period[2] || "";
      museum.tab = "world";
      switchView("history");
    } else if (selected) showMuseumRegime(selected.id, false);
  } catch {
    museum.data = null;
    for (const id of ["museumHistoryContent", "museumExhibitsContent", "museumDirectoryResults"]) {
      $(`#${id}`).textContent = "資料を読み込めませんでした。再読み込みしてお試しください。";
    }
  }
}

function attachMuseumEvents() {
  $("#historyReturn").addEventListener("click", () => {
    const note = appState.database.items.find(item => item.id === museum.returnNoteId);
    switchView(museum.returnView);
    if (note) openPublicNote(note);
    else if (museum.returnView === "dashboard" && !$("#mapHistory").hidden) {
      $("#mapHistory").open = true;
      $("#mapHistory summary").focus();
    }
  });
  $("#mapCoverageToggle").addEventListener("change", () => renderMuseumCoverage(selectedAtlasEntry()));
  $("#museumCountry").addEventListener("change", (event) => {
    museum.countryId = event.target.value;
    museum.regimeId = museum.data.regimes.find((regime) => regime.countryId === museum.countryId).id;
    renderMuseumHistory();
    syncMuseumUrl("history");
  });
  $("#museumHistoryContent").addEventListener("submit", (event) => {
    if (event.target.id !== "museumPeriodForm") return;
    event.preventDefault();
    const form = new FormData(event.target);
    showMuseumPeriod(Number(form.get("year")), form.get("month"));
  });
  document.addEventListener("click", (event) => {
    if (!museum.data) return;
    const target = event.target.closest("[data-museum-regime], [data-museum-note], [data-museum-map], [data-museum-world-map], [data-museum-quick-year], [data-museum-coverage-overview], [data-museum-tab], [data-museum-event]");
    if (!target) return;
    const { museumRegime: regimeId, museumNote: noteId, museumMap: mapKey, museumWorldMap: mapYear, museumQuickYear: quickYear, museumCoverageOverview: overview, museumTab: tab, museumEvent: eventId } = target.dataset;
    if ((regimeId || eventId) && appState.view !== "history") {
      museum.returnNoteId = target.closest("#publicNoteDialog")?.dataset.itemId || "";
    }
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
    } else if (overview) {
      applyMapCamera({ x: 0, y: 0, scale: 1 });
      $(".world-map").focus({ preventScroll: true });
      $(".world-map").scrollIntoView({ block: "nearest" });
    } else if (quickYear) {
      showMuseumPeriod(Number(quickYear), "");
    } else if (tab) {
      museum.tab = tab;
      renderMuseumHistory();
      syncMuseumUrl("history");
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
  const fromAtlas = view === "dashboard" || (view === "history" && museum.returnView === "dashboard");
  const url = fromAtlas ? atlasSelectionUrl() : new URL(location.href);
  if (!fromAtlas) atlasParamKeys.forEach(key => url.searchParams.delete(key));
  if (view !== "history") museum.returnNoteId = "";
  url.searchParams.delete("world");
  url.searchParams.delete("history");
  if (view === "history" && museum.tab === "world") url.searchParams.set("world", museumPeriod());
  else if (view === "history" && museum.regimeId) url.searchParams.set("history", museum.regimeId);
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

const museumCoverageLabels = {
  complete: "収集目標達成",
  partial: "一部保有",
  planned: "未保有・公開目標あり",
  noPlan: "未保有・収集計画なし",
  outOfScope: "収集対象外",
  unknown: "資料不足・未確認"
};

function museumCoverageFor(entry) {
  const owned = atlasCollectionItems(entry).filter(museumOwns).length;
  const goals = Object.values(museum.data.goals).filter((goal) => goal.atlasKey === entry.currencyKey);
  const progress = goals.map(museumGoalProgress);
  const complete = progress.length && progress.every(({ covered, total }) => covered === total);
  const declared = museum.data.coverageScopeStatus[atlasScopeKey(entry)];
  const state = complete ? "complete" : owned ? "partial" : progress.length ? "planned" : declared?.state || "unknown";
  return { entry, owned, progress, state, declared };
}

function renderMuseumCoverage(entry) {
  $("#mapCoverageControl").hidden = !museum.data;
  const status = $("#mapCoverageStatus");
  const details = $("#mapCoverageDetails");
  const borders = $("#historicalBorderData");
  const overlay = $("#historicalCoverageData");
  const enabled = Boolean(museum.data && $("#mapCoverageToggle").checked);
  status.hidden = !enabled;
  details.hidden = !enabled;
  delete borders.dataset.coverage;
  overlay.replaceChildren();
  if (!enabled) return;

  const entries = historicalAtlas.filter((item) => item.era === appState.atlasEra).map(museumCoverageFor);
  const chosen = entry ? museumCoverageFor(entry) : null;
  if (chosen) {
    borders.dataset.coverage = chosen.state;
    status.textContent = `${museumCoverageLabels[chosen.state]} · 公開収蔵 ${chosen.owned}券種${chosen.progress.length ? ` · ${chosen.progress.map(({ covered, total }) => `${covered}/${total}件`).join("・")}` : ""}`;
  } else {
    status.textContent = `${appState.atlasEra}年の公開台帳と照合した ${entries.length} 件の地図期`;
  }

  const context = museum.coverageMap;
  const comparable = context?.era === appState.atlasEra;
  const geometries = new Map();
  if (comparable) {
    const features = new Map(context.data.features.map((feature) => [feature.properties?.NAME, feature]));
    for (const record of entries) {
      const { entry: scope } = record;
      if (scope.mapYear !== context.mapYear || scope.boundaryKey) continue;
      for (const name of scope.featureNames || []) {
        if (!features.has(name)) continue;
        if (!geometries.has(name)) geometries.set(name, []);
        geometries.get(name).push(record);
      }
    }
    overlay.replaceChildren(...Array.from(geometries, ([name, records], index) => {
      const states = new Set(records.map(({ state }) => state));
      const tone = states.size === 1 ? records[0].state : "unknown";
      const outline = records.some(({ entry: scope }) => scope.territoryMode === "outline-only") || states.size > 1;
      const path = mapHighlightPath(features.get(name), `map-coverage-path map-coverage-${tone}${outline ? " coverage-outline" : ""}`, index);
      path.dataset.coverageState = states.size === 1 ? tone : "mixed";
      return path;
    }));
  }

  const recorded = new Set(entries.map(({ state }) => state));
  const legend = Object.entries(museumCoverageLabels).filter(([key]) => recorded.has(key))
    .map(([key, label]) => `<li class="map-coverage-${key}">${label}</li>`).join("");
  $("#mapCoverageContents").innerHTML = `
    <p>${comparable ? `境界資料 ${context.mapYear}年。この境界資料で表示できる地図期を着色します。` : "境界資料を読み込んでいます。"} 同じ境界に複数の収集状況がある場合は、輪郭と期別一覧を表示します。</p>
    <button class="button button-light" type="button" data-museum-coverage-overview="world">地図全体を表示</button>
    <ul class="map-coverage-legend">${legend}</ul>
    <ul class="map-coverage-records">${entries.map(({ entry: item, state, owned, declared }) => {
      const index = historicalAtlas.indexOf(item);
      return `<li><button type="button" data-atlas-entry-index="${index}">${escapeHtml(atlasPickerCountryName(item))} · ${escapeHtml(item.period)}</button>
        <span class="map-coverage-${state}">${museumCoverageLabels[state]} · ${owned}券種</span>
        ${declared?.sourceIds.length ? museumSources(declared.sourceIds) : ""}
      </li>`;
    }).join("")}</ul>`;
}
