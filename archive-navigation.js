// URLs describe shareable selections. Transient reading position belongs to each history entry.
let restoringRoute = false;
let archiveReady = false;
const pageSize = 24;

function archiveUrl() {
  const url = new URL(location.pathname, location.origin);
  const p = url.searchParams;
  const view = appState.view;
  const put = (key, value) => { if (value) p.set(key, value); };
  if (view !== "dashboard") put("view", view);
  if (view === "dashboard" || (view === "history" && museum.returnView === "dashboard")) {
    for (const [key, value] of Object.entries(atlasSelection())) put(key, value);
  }
  if (view === "collection" || (view === "catalogue" && gallery.catalogueSource === "collection")) {
    put("q", appState.search);
    if (appState.collectionAtlasEntry) put("scope", atlasScopeKey(appState.collectionAtlasEntry));
    for (const [key, value] of Object.entries(appState.filters)) put("f-" + key, value);
    if (appState.layout === "table") put("layout", "table");
    if (appState.sort) put("sort", appState.sort);
    if (appState.limit > pageSize) put("limit", appState.limit);
  }
  if (view === "directory") {
    put("category", gallery.directory);
    put("article", gallery.article);
    put("find", $("#museumDirectorySearch").value);
  }
  if (view === "history") {
    put("history", museum.tab === "tree" ? museum.treeId : museum.regimeId);
    if (museum.tab === "currency" || museum.tab === "tree") put("tab", museum.tab);
    if (museum.tab === "world") put("world", museumPeriod());
  }
  if (view === "catalogue") put("from", gallery.catalogueSource);
  if (view === "exhibits" || (view === "catalogue" && gallery.catalogueSource === "exhibit")) {
    put("exhibit", gallery.exhibitId);
    if(gallery.exhibitId && gallery.web) {
      put("mode","web");
      if(gallery.spot!=null)put("spot",String(gallery.spot));
      if(gallery.reverse)put("face","back");
    }
    put("kind", gallery.kind);
  }
  if (view === "compare") {
    gallery.compareIds.forEach((id, index) => put("id" + (index + 1), id));
    if (gallery.compareSide === "back") put("side", "back");
  }
  if ($("#publicNoteDialog").open) put("note", $("#publicNoteDialog").dataset.itemId);
  return url;
}

function writeArchiveRoute(replace = false) {
  if (restoringRoute || !archiveReady) return;
  const url = archiveUrl();
  if (url.href === location.href) return;
  if (replace) history.replaceState(history.state, "", url);
  else {
    const previous = new URL(location.href).searchParams;
    const view = previous.get("view") || (previous.has("history") || previous.has("world") ? "history" : "dashboard");
    const previousPath = location.pathname + location.search;
    const state = { previous: previousPath, previousView: view };
    if (appState.view === "history") {
      const internal = view === "history" && !previous.has("note");
      state.historyOrigin = internal ? history.state?.historyOrigin : previousPath;
      state.historySteps = internal ? (history.state?.historySteps || 0) + 1 : 1;
    }
    history.pushState(state, "", url);
  }
}

function rememberReadingPosition() {
  if (!archiveReady || restoringRoute) return;
  const active = $(".view.is-active");
  const details = active ? $$("details[open]", active).map(node => node.id || node.className).filter(Boolean) : [];
  const focus = document.activeElement;
  const focusId = focus?.closest("[data-note-id]")?.dataset.noteId;
  const focusSelector = focusId ? '[data-note-id="' + CSS.escape(focusId) + '"]' : focus?.id ? "#" + CSS.escape(focus.id) : "";
  history.replaceState({ ...history.state, y: scrollY, details, focusSelector,
    noteY: $(".public-note-body").scrollTop,
    noteDetails: $$("#publicNoteDialog details[open]").map(detail => detail.id),
    coverage: $("#mapCoverageToggle").checked }, "");
}

function restoreViewSelection(p, saved, view) {
  restoreAtlasSelection();
  appState.search = p.get("q") || "";
  appState.filters = emptyCollectionFilters();
  for (const key of Object.keys(appState.filters)) appState.filters[key] = p.get("f-" + key) || "";
  const scope = p.get("scope");
  appState.collectionAtlasEntry = scope && historicalAtlas.find(entry =>
    atlasScopeKey(entry) === scope || legacyAtlasScopeKey(entry) === scope) || null;
  appState.layout = p.get("layout") === "table" ? "table" : "cards";
  appState.sort = ["year", "country"].includes(p.get("sort")) ? p.get("sort") : "";
  appState.limit = Math.min(Math.max(pageSize, appState.database.items.length), Math.max(pageSize, Number(p.get("limit")) || 0));
  $("#globalSearch").value = appState.search;
  gallery.kind = ["permanent","achievement","topic"].includes(p.get("kind")) ? p.get("kind") : "";
  gallery.exhibitId = p.get("exhibit") || "";
  gallery.web = p.get("mode")==="web";
  gallery.spot=gallery.web&&/^\d+$/.test(p.get("spot"))?Number(p.get("spot")):null;
  gallery.reverse=gallery.web&&p.get("face")==="back";
  gallery.catalogueSource = p.get("from") === "exhibit" ? "exhibit" : "collection";
  gallery.directory = ["people","places","techniques"].includes(p.get("category")) ? p.get("category") : "people";
  gallery.article = p.get("article") || "";
  $("#museumDirectorySearch").value = p.get("find") || "";
  gallery.compareIds = ["id1","id2"].map(key => museumItem(p.get(key))?.id || "");
  gallery.compareSide = p.get("side") === "back" ? "back" : "front";
  for (const input of $$("[data-compare-search]")) input.value = "";
  const regime = museumRegime(p.get("history")) || museum.data?.regimes[0];
  if (regime) { museum.countryId = regime.countryId; museum.regimeId = regime.id; }
  const period = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(p.get("world") || "");
  museum.tab = period ? "world" : p.get("tab") === "currency" ? "currency" : "history";
  if (!period && p.get("tab") === "tree" && museum.tree) {
    selectTreeNode(museum.tree.nodes.get(p.get("history")) || regime);
  }
  museum.year = period ? Number(period[1]) : 1943;
  museum.month = period?.[2] || "";
  $("#mapCoverageToggle").checked = Boolean(saved.coverage);
  museum.returnView = saved.previousView !== "history" && saved.previousView && Object.hasOwn(viewMeta, saved.previousView) ? saved.previousView : p.has("era") ? "dashboard" : "collection";
  museum.returnNoteId = saved.previous ? new URL(saved.previous, location.origin).searchParams.get("note") || "" : "";
  if (view === "history") {
    if (saved.historyOrigin) {
      const origin = new URL(saved.historyOrigin,location.origin).searchParams;
      museum.returnView = Object.hasOwn(viewMeta, origin.get("view")) ? origin.get("view") : origin.has("note") ? "collection" : "dashboard";
      museum.returnNoteId = origin.get("note") || "";
    }
  }
  switchView(view, { syncUrl: false });
}

function restoreArchiveRoute() {
  restoringRoute = true;
  const p = new URLSearchParams(location.search);
  const saved = history.state || {};
  const asked = p.get("view");
  const fallback = p.has("world") || p.has("history") ? "history" : p.has("note") ? "collection" : "dashboard";
  const view = Object.hasOwn(viewMeta, asked) ? asked : fallback;
  // A note is a modal over the current page. Keep the live list and its focus
  // target when only the note changes in browser history.
  const background = archiveReady ? archiveUrl() : null;
  const destination = new URL(location.href);
  background?.searchParams.delete("note");
  destination.searchParams.delete("note");
  const sameBackground = background?.search === destination.search &&
    ($("#publicNoteDialog").open || p.has("note"));
  for (const dialog of $$("dialog[open]")) dialog.close();
  if (!sameBackground) restoreViewSelection(p, saved, view);
  const active = $(".view.is-active");
  for (const detail of $$("details", active)) detail.open = Boolean(saved.details?.includes(detail.id || detail.className));
  if (view === "collection" && p.get("import") === "1") {
    $("#devicePanel").open = true;
  }
  if (p.has("atlasNote") && atlasEntryByNote.has(p.get("atlasNote"))) selectAtlasEntry(atlasEntryByNote.get(p.get("atlasNote")), {revealMap:true});
  const item = museumItem(p.get("note"));
  if (item) {
    openPublicNote(item, { syncUrl: false });
    for (const detail of $$("#publicNoteDialog details")) detail.open = Boolean(saved.noteDetails?.includes(detail.id));
  }
  if (view === "dashboard" && !p.has("era")) history.replaceState(saved, "", archiveUrl());
  restoringRoute = false;
  archiveReady = true;
  requestAnimationFrame(() => {
    if (saved.focusSelector) $(saved.focusSelector)?.focus({ preventScroll: true });
    if (saved.y != null) window.scrollTo({ top: saved.y, behavior: "instant" });
    else if (view === "directory" && gallery.article) document.getElementById("directory-" + gallery.article)?.focus();
    if (view === "exhibits" && gallery.web && p.has("spot") && !saved.y) document.getElementById("web-note-"+gallery.webIndex)?.closest(".web-case")?.scrollIntoView({block:"start"});
    if (item) $(".public-note-body").scrollTop = saved.noteY || 0;
  });
}

function returnToOrigin(fallback) {
  if (history.state?.previous) history.back();
  else switchView(fallback);
}

function closePublicNote() {
  const previous = history.state?.previous;
  const base = archiveUrl();
  base.searchParams.delete("note");
  if (previous && new URL(previous, location.origin).search === base.search) history.back();
  else {
    $("#publicNoteDialog").close();
    writeArchiveRoute(true);
  }
}

window.addEventListener("popstate", () => { if (archiveReady) restoreArchiveRoute(); });
window.addEventListener("pagehide", rememberReadingPosition);
document.addEventListener("click", rememberReadingPosition, true);
document.addEventListener("keydown", event => {
  if (["Enter", " ", "Escape"].includes(event.key)) rememberReadingPosition();
}, true);
let readingTimer;
document.addEventListener("scroll", event => {
  if (event.target !== document && !event.target.matches?.(".public-note-body")) return;
  const current = location.href;
  clearTimeout(readingTimer);
  readingTimer = setTimeout(() => {
    if (location.href === current) rememberReadingPosition();
  }, 160);
}, true);
history.scrollRestoration = "manual";
