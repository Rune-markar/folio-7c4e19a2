// Country histories can split, converge or span more than one museum theme.
// Keep contemporaneous political links separate from the lines of succession.
function buildStateTree(data, atlas, predecessors) {
  const nodes = new Map();
  const byEntry = new Map();
  const byKey = new Map();
  for (const regime of data.regimes) {
    const entries = atlas.filter(entry => regime.atlasKeys.includes(entry.currencyKey));
    const node = { ...regime, entries, parents: [], children: [], context: [] };
    nodes.set(node.id, node);
    for (const entry of entries) {
      byEntry.set(entry, node);
      byKey.set(entry.currencyKey, node);
    }
  }
  function connect(parent, child, edge) {
    if (edge.kind === "context") {
      parent.context.push({ edge, other: child });
      child.context.push({ edge, other: parent });
      return;
    }
    parent.children.push({ edge, child });
    child.parents.push(parent);
  }
  for (const edge of data.relations) connect(nodes.get(edge.fromId), nodes.get(edge.toId), edge);

  // Several successor countries have recorded banknotes but no full article.
  // One node per country, with all its periods and no invented dates of statehood.
  for (const [country, keys] of predecessors) {
    const entries = atlas.filter(entry => entry.country === country);
    if (!entries.length || entries.some(entry => byEntry.has(entry))) continue;
    const parents = keys.map(key => byKey.get(key)).filter(Boolean);
    if (!parents.length) continue;
    const node = { id: "atlas-" + country, name: country, entries, parents: [], children: [], context: [] };
    nodes.set(node.id, node);
    for (const entry of entries) byEntry.set(entry, node);
    for (const parent of parents) connect(parent, node, { type: "独立" });
  }
  // Only show exact dates tied to a documented event. A map year is not a founding date.
  for (const node of nodes.values()) {
    const milestone = data.treeMilestones?.[node.id];
    if (!milestone) continue;
    const event = data.events[milestone.eventId];
    node.milestone = { date: event?.date || milestone.date, label: milestone.label };
    if (!node.countryId) node.period = milestone.period;
  }
  function start({ child }) {
    return child.milestone?.date || stateTreePeriod(child).years[0].slice(0, 4);
  }
  for (const node of nodes.values()) {
    node.children.sort((a, b) => start(a).localeCompare(start(b)));
  }
  function rootOf(node) {
    const seen = new Set();
    while (node.parents.length && !seen.has(node)) {
      seen.add(node);
      node = node.parents[0];
    }
    return node;
  }
  return { nodes, byEntry, rootOf };
}

function treeLink(entry) {
  const node = museum.tree?.byEntry.get(entry);
  if (!node) return "";
  const url = appState.view === "dashboard" ? atlasSelectionUrl() : new URL(location.pathname, location.origin);
  url.searchParams.set("view", "history");
  url.searchParams.set("tab", "tree");
  url.searchParams.set("history", node.id);
  return `<a class="tree-link" data-open-tree="${escapeHtml(node.id)}" href="${escapeHtml(url.href)}">
    <svg aria-hidden="true" width="20" height="18" viewBox="0 0 20 18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 5v4M3 13V9h14v4"/><rect x="7" y="1" width="6" height="4" rx="1"/><rect x="1" y="13" width="5" height="4" rx="1"/><rect x="14" y="13" width="5" height="4" rx="1"/></svg>
    国家系譜図を見る</a>`;
}

function selectTreeNode(node) {
  const regime = node.countryId ? node : node.parents[0];
  museum.treeId = node.id;
  museum.regimeId = regime.id;
  museum.countryId = regime.countryId;
  museum.tab = "tree";
}

function stateTreeHasBanknote(node) {
  const isBanknote = item => item.type === "banknote" && museumOwns(item);
  return node.entries.some(entry => atlasCollectionItems(entry).some(isBanknote)) ||
    appState.database.items.some(item => node.noteIds?.includes(item.id) && isBanknote(item));
}

function stateTreePeriod(node) {
  if (!node.period) return { label: "収蔵期", years: node.entries.map(entry => entry.label) };
  const [, period, note] = /^([^（]+)（(.+)）$/.exec(node.period) || [null, node.period];
  // A map snapshot or a currency reform dates the example, not the state's lifetime.
  if (note?.startsWith("地図は")) return { label: "地図年", years: [note.slice(3)], note: period };
  if (period.endsWith("年の通貨改革")) return { label: "通貨改革", years: [period.split("の")[0]] };
  return { years: [period], note };
}

function stateTreeCard(node, selected, relation = "") {
  const active = node === selected;
  const collected = stateTreeHasBanknote(node);
  const { label, years, note } = stateTreePeriod(node);
  const name = node.name.replace(`（${years[0]}）`, "");
  const flag = node.countryId ? museumCountryLabel(name, node)
    : `<span class="museum-country-label"><span class="country-flag">${atlasFlagMarkup(node.entries.at(-1))}</span>${escapeHtml(node.name)}</span>`;
  function mapButton(entry) {
    const period = !node.countryId ? "収蔵期 " + entry.label : node.entries.length > 1 ? entry.period : "";
    return `<button type="button" class="museum-link" data-tree-map="${historicalAtlas.indexOf(entry)}">${entry.mapYear}年の地図${period ? " · " + escapeHtml(period) : ""}</button>`;
  }
  const actions = active ? [
    node.countryId ? museumRegimeButton(node, { text: "国家説明" }) : "",
    ...node.entries.map(mapButton)
  ].join("") : "";
  const date = node.milestone?.date;
  const event = date ? `<span class="tree-date"><time datetime="${escapeHtml(date)}">${escapeHtml(date.replaceAll("-", "."))}</time> ${escapeHtml(node.milestone.label)}</span>` : "";
  const detail = relation && !node.milestone?.label.startsWith(relation) ? `<span class="tree-relation">${escapeHtml(relation)}</span>` : "";
  const periodId = "tree-years-" + escapeHtml(node.id);
  return `<div class="tree-row">
    <div class="tree-years" id="${periodId}">
      ${label ? `<small>${escapeHtml(label)}</small>` : ""}
      ${years.map(year => `<span>${escapeHtml(year)}</span>`).join("")}
    </div>
    <div class="tree-card${active ? " is-current" : ""}${collected ? "" : " is-uncollected"}">
      <button type="button" class="tree-country" data-tree-node="${escapeHtml(node.id)}" aria-pressed="${active}" aria-describedby="${periodId}">
        ${event || detail ? `<span class="tree-meta">${event}${detail}</span>` : ""}
        <strong>${flag}</strong>
        ${note && !name.includes(note) ? `<span class="sr-only">${escapeHtml(note)}</span>` : ""}
        <span class="sr-only">${collected ? "紙幣収蔵あり" : "紙幣未収蔵"}</span>
      </button>
      ${active ? `<div class="tree-actions">${actions}</div>` : ""}
    </div>
  </div>`;
}

function stateTreeDiagram(root, selected) {
  const visited = new Set();
  const relation = edge => edge.treeLabel || edge.type;
  function branch(node, incoming = "", stopAt) {
    if (visited.has(node) || node === stopAt) return "";
    visited.add(node);
    let html = stateTreeCard(node, selected, incoming);
    const links = node.children;
    if (!links.length) return html;
    if (links.length === 1) {
      const [{ edge, child }] = links;
      if (child === stopAt) return html + `<div class="join-label">${escapeHtml(relation(edge))}</div>`;
      return html + '<div class="tree-step"></div>' + branch(child, relation(edge));
    }
    // Keep all siblings on the same timeline, even when the selection changes.
    const [left, right] = links.map(link => link.child.children);
    const join = links.length === 2 && left.length === 1 && right.length === 1 &&
      left[0].child === right[0].child ? left[0].child : null;
    const shared = links.every(link => relation(link.edge) === relation(links[0].edge)) ? relation(links[0].edge) : "";
    if (shared) html += `<div class="tree-shared">${escapeHtml(shared)}</div>`;
    const arms = links.map(({ edge, child }) =>
      `<li class="${edge.kind === "member" ? "is-member" : ""}">${branch(child, shared ? "" : relation(edge), join)}</li>`);
    html += `<ol class="tree-arms${join ? " is-join" : ""}">${arms.join("")}</ol>`;
    if (join) html += '<div class="tree-step"></div>' + branch(join);
    return html;
  }
  const diagram = branch(root);
  const context = [...visited].flatMap(node => node.context.map(({ edge, other }) => {
    const [from, to] = edge.fromId === node.id ? [node, other] : [other, node];
    return `<li>${museumRegimeButton(from)} <span>→ ${escapeHtml(edge.type)} →</span> ${museumRegimeButton(to)}</li>`;
  }));
  return `<div class="state-tree">${diagram}</div>
    ${context.length ? `<section class="tree-context"><h4>同時代の関連国・体制</h4><ul>${context.join("")}</ul></section>` : ""}`;
}

function renderStateTree() {
  const { nodes, rootOf } = museum.tree;
  const selected = nodes.get(museum.treeId) || nodes.get(museum.regimeId);
  const root = rootOf(selected);
  const title = root.treeTitle || root.name + "の系譜";
  const groups = new Map();
  for (const node of nodes.values()) {
    const family = rootOf(node);
    if (!groups.has(family)) groups.set(family, []);
    groups.get(family).push(node);
  }
  const options = Array.from(groups, ([family, items]) =>
    `<optgroup label="${escapeHtml(family.name)}">${items.map(item =>
      `<option value="${escapeHtml(item.id)}"${item === selected ? " selected" : ""}>${escapeHtml(item.name)}</option>`).join("")}</optgroup>`).join("");
  return `<section class="tree-page" aria-labelledby="lineageTitle">
    <label class="museum-field"><span class="sr-only">国・体制を選ぶ</span><select id="treeCountry">${options}</select></label>
    <div class="tree-heading">
      <h3 id="lineageTitle" tabindex="-1">${escapeHtml(title)}</h3>
      <div class="tree-legend" role="group" aria-label="国名の枠と紙幣の収蔵状況">
        <span>紙幣収蔵あり</span><span class="is-uncollected">紙幣未収蔵</span>
      </div>
    </div>
    ${stateTreeDiagram(root, selected)}
    <p class="museum-muted">国名を選ぶと説明や地図を開けます。</p>
  </section>`;
}

function focusTreeSelection() {
  const current = $(".tree-country[aria-pressed=true]");
  if (!current) return;
  current.focus({ preventScroll: true });
  current.closest(".tree-card").scrollIntoView({ block: "nearest" });
}

function attachStateTreeEvents() {
  $("#museumHistoryContent").addEventListener("change", event => {
    if (event.target.id !== "treeCountry") return;
    selectTreeNode(museum.tree.nodes.get(event.target.value));
    renderMuseumHistory();
    writeArchiveRoute();
    focusTreeSelection();
  });
  document.addEventListener("click", event => {
    const link = event.target.closest("[data-open-tree], [data-tree-node], [data-tree-map]");
    if (!link || !museum.tree || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const { openTree, treeNode, treeMap } = link.dataset;
    if (treeMap !== undefined) {
      setAtlasEntry(historicalAtlas[Number(treeMap)]);
      switchView("dashboard", { syncUrl: false });
      persistAtlasSelection();
      return;
    }
    const node = museum.tree.nodes.get(openTree || treeNode);
    if (!node) return;
    selectTreeNode(node);
    if (openTree) switchView("history");
    else {
      renderMuseumHistory();
      writeArchiveRoute();
    }
    focusTreeSelection();
  });
}
