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

function stateTreeStart(node) {
  return node.milestone?.date || stateTreePeriod(node).years[0].slice(0, 4);
}

function stateTreeCard(node, selected, relation, periodId, showPeriod) {
  const active = node === selected;
  const collected = stateTreeHasBanknote(node);
  const { years, note, label } = stateTreePeriod(node);
  const name = node.name.replace(`（${years[0]}）`, "");
  const shortName = name.replace(/（旧.+）$/, "");
  const flag = node.countryId ? museumCountryLabel(shortName, node)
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
  return `<div class="tree-card${active ? " is-current" : ""}${collected ? "" : " is-uncollected"}">
      <button type="button" class="tree-country" data-tree-node="${escapeHtml(node.id)}" aria-pressed="${active}" aria-describedby="${periodId}">
        ${event || detail ? `<span class="tree-meta">${event}${detail}</span>` : ""}
        <strong>${flag}${shortName !== name ? `<span class="tree-former">${escapeHtml(name.slice(shortName.length))}</span>` : ""}</strong>
        ${node.parents.length ? `<span class="sr-only">上位の国・体制　${node.parents.map(parent => escapeHtml(parent.name)).join("、")}</span>` : ""}
        ${showPeriod ? `<small class="tree-period">${label ? escapeHtml(label) + " " : ""}${escapeHtml(years.join("・"))}</small>` : ""}
        ${note && !name.includes(note) ? `<span class="sr-only">${escapeHtml(note)}</span>` : ""}
        <span class="sr-only">${collected ? "紙幣収蔵あり" : "紙幣未収蔵"}</span>
      </button>
      ${active ? `<div class="tree-actions">${actions}</div>` : ""}
    </div>`;
}

// Give siblings the same horizontal level when their starting years agree.
// Parents always precede their children, including constituent republics.
function stateTreeLevels(root) {
  const visited = new Set();
  function visit(node) {
    if (visited.has(node)) return;
    visited.add(node);
    for (const { child } of node.children) visit(child);
  }
  visit(root);
  const pending = [...visited].sort((a, b) => stateTreeStart(a).localeCompare(stateTreeStart(b)));
  const levels = [];
  while (pending.length) {
    const next = pending.findIndex(node => !node.parents.some(parent => pending.includes(parent)));
    const [node] = pending.splice(Math.max(0, next), 1);
    const year = stateTreeStart(node).slice(0, 4);
    const last = levels.at(-1);
    if (!last || last.year !== year || last.nodes.length === 3 || node.parents.some(p => last.nodes.includes(p))) {
      levels.push({ year, nodes: [] });
    }
    levels.at(-1).nodes.push(node);
  }
  // The last two diverging branches can end in adjacent years (Austria and Hungary).
  const prev = levels.at(-2);
  const end = levels.at(-1);
  if (prev?.nodes.length === 1 && end.nodes.length === 1 &&
      !prev.nodes[0].children.length && Number(end.year) === Number(prev.year) + 1) {
    prev.nodes.push(...end.nodes);
    prev.year += "–" + end.year;
    levels.pop();
  }
  return levels;
}

function stateTreeDiagram(root, selected) {
  const levels = stateTreeLevels(root);
  const nodes = levels.flatMap(level => level.nodes);
  const relation = edge => edge.treeLabel || edge.type;
  function shared(node) {
    const links = node.children;
    return links.length > 1 && links.every(link => relation(link.edge) === relation(links[0].edge))
      ? relation(links[0].edge) : "";
  }
  function row({ year, nodes }) {
    const first = nodes[0];
    const period = stateTreePeriod(first);
    const samePeriod = nodes.every(node => {
      const other = stateTreePeriod(node);
      return other.label === period.label && other.years.join() === period.years.join();
    });
    const years = samePeriod ? period.years : [year];
    const periodId = "tree-years-" + escapeHtml(first.id);
    const cards = nodes.map(node => {
      const parent = node.parents[0];
      const edge = parent?.children.find(link => link.child === node)?.edge;
      const incoming = edge && node.parents.length === 1 && !shared(parent) ? relation(edge) : "";
      const outgoing = node.children.find(link => link.child.parents.length > 1);
      const label = shared(node);
      const card = stateTreeCard(node, selected, incoming, periodId, !samePeriod);
      return `<div class="tree-limb${edge?.kind === "member" ? " is-member" : ""}">
        ${card}
        ${outgoing ? `<span class="join-label">${escapeHtml(relation(outgoing.edge))}</span>` : ""}
        ${label ? `<span class="tree-shared">${escapeHtml(label)}</span>` : ""}
      </div>`;
    });
    return `<div class="tree-row">
      <div class="tree-years" id="${periodId}">
        ${samePeriod && period.label ? `<small>${escapeHtml(period.label)}</small>` : ""}
        ${years.map(value => `<span>${escapeHtml(value)}</span>`).join("")}
      </div>
      <div class="tree-arms">${cards.join("")}</div>
    </div>`;
  }
  const context = nodes.flatMap(node => node.context.map(({ edge, other }) => {
    const [from, to] = edge.fromId === node.id ? [node, other] : [other, node];
    return `<li>${museumRegimeButton(from)} <span>→ ${escapeHtml(edge.type)} →</span> ${museumRegimeButton(to)}</li>`;
  }));
  return `<div class="state-tree">
    <svg class="tree-lines" aria-hidden="true"></svg>
    ${levels.map(row).join("")}
  </div>
    ${context.length ? `<section class="tree-context"><h4>同時代の関連国・体制</h4><ul>${context.join("")}</ul></section>` : ""}`;
}

// Route later branches outside the cards, so they never appear to descend
// from a sibling in an earlier year. Measure again after text or actions wrap.
function drawStateTreeLines(tree) {
  const bounds = tree.getBoundingClientRect();
  if (!bounds.width) return;
  const positions = new Map();
  tree.querySelectorAll(".tree-row").forEach((row, index) => {
    const bottom = row.getBoundingClientRect().bottom - bounds.top;
    for (const button of row.querySelectorAll("[data-tree-node]")) {
      const node = museum.tree.nodes.get(button.dataset.treeNode);
      const rect = button.closest(".tree-card").getBoundingClientRect();
      positions.set(node, { index, x: rect.left - bounds.left + rect.width / 2,
        top: rect.top - bounds.top, bottom: rect.bottom - bounds.top, rowBottom: bottom });
    }
  });
  const paths = [];
  for (const [node, from] of positions) {
    for (const { child, edge } of node.children) {
      const to = positions.get(child);
      if (!to) continue;
      const split = from.rowBottom + 10;
      const via = to.index > from.index + 1 ? `H${bounds.width - 3} V${to.top - 10}` : "";
      const d = `M${from.x} ${from.bottom} V${split} ${via} H${to.x} V${to.top}`;
      paths.push(`<path d="${d}"${edge.kind === "member" ? ' class="is-member"' : ""}/>`);
    }
  }
  tree.querySelector(".tree-lines").innerHTML = paths.join("");
}

let stateTreeObserver;
function watchStateTree(tree) {
  stateTreeObserver?.disconnect();
  if (!tree) return;
  stateTreeObserver = new ResizeObserver(() => drawStateTreeLines(tree));
  stateTreeObserver.observe(tree);
  for (const card of tree.querySelectorAll(".tree-card")) stateTreeObserver.observe(card);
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
