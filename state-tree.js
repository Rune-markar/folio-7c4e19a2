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

function selectTreeNode(node, keepOrder = false) {
  if (!keepOrder) museum.treeAnchor = node;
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
  if (!node.countryId) return { label: "収蔵期", years: node.entries.map(entry => entry.label) };
  const [, period, note] = /^([^（]+)（(.+)）$/.exec(node.period) || [null, node.period];
  // A map snapshot or a currency reform dates the example, not the state's lifetime.
  if (note?.startsWith("地図は")) return { label: "地図年", years: [note.slice(3)], note: period };
  if (period.endsWith("年の通貨改革")) return { label: "通貨改革", years: [period.split("の")[0]] };
  return { years: [period], note };
}

function stateTreeCard(node, selected) {
  const active = node === selected;
  const collected = stateTreeHasBanknote(node);
  const { label, years, note } = stateTreePeriod(node);
  const name = node.name.replace(`（${years[0]}）`, "");
  const flag = node.countryId ? museumCountryLabel(name, node)
    : `<span class="museum-country-label"><span class="country-flag">${atlasFlagMarkup(node.entries.at(-1))}</span>${escapeHtml(node.name)}</span>`;
  const actions = active ? [
    node.countryId ? museumRegimeButton(node, { text: "国家説明を読む" }) : "",
    ...node.entries.map(entry => `<button type="button" class="museum-link" data-tree-map="${historicalAtlas.indexOf(entry)}">${entry.mapYear}年の地図${node.entries.length > 1 ? " · " + escapeHtml(entry.period) : ""}</button>`)
  ].join("") : "";
  return `<div class="tree-card${active ? " is-current" : ""}${collected ? "" : " is-uncollected"}">
    <button type="button" class="tree-country" data-tree-node="${escapeHtml(node.id)}" aria-pressed="${active}">
      <span class="tree-years">
        ${label ? `<small>${escapeHtml(label)}</small>` : ""}
        ${years.map(year => `<span>${escapeHtml(year)}</span>`).join("")}
      </span>
      <span class="tree-identity">
        <strong>${flag}</strong>
        ${note && !name.includes(note) ? `<small>${escapeHtml(note)}</small>` : ""}
        ${active ? '<span class="tree-current">選択中</span>' : ""}
        <span class="sr-only">${collected ? "紙幣収蔵あり" : "紙幣未収蔵"}</span>
      </span>
    </button>
    ${active ? `<div class="tree-actions">${actions}</div>` : ""}
  </div>`;
}

function stateTreeDiagram(root, selected, anchor = selected) {
  const visited = new Set();
  const linkLabel = edge => `<span class="tree-relation">${escapeHtml(edge.treeLabel || edge.type)}</span>`;
  function branch(node, stopAt) {
    if (visited.has(node) || node === stopAt) return "";
    visited.add(node);
    let html = stateTreeCard(node, selected);
    const links = node.children;
    if (!links.length) return html;
    if (links.length === 1) {
      const [{ edge, child }] = links;
      if (child === stopAt) return html + `<div class="join-label">${linkLabel(edge)}</div>`;
      return html + `<div class="tree-step${edge.kind === "member" ? " is-member" : ""}">${linkLabel(edge)}</div>` + branch(child);
    }

    // When two branches reunite, draw their common destination only once.
    const [left, right] = links.map(link => link.child.children);
    const join = links.length === 2 && left.length === 1 && right.length === 1 &&
      left[0].child === right[0].child ? left[0].child : null;
    const arms = links.map(({ edge, child }) => {
      const before = visited.size;
      const hadAnchor = visited.has(anchor);
      const markup = `<li class="${edge.kind === "member" ? "is-member" : ""}">${linkLabel(edge)}${branch(child, join)}</li>`;
      return { markup, size: visited.size - before, active: !hadAnchor && visited.has(anchor) };
    });
    if (links.length > 2) {
      // Keep sibling groups together. Balance the columns by the size of each subtree.
      const columns = [[], []];
      const sizes = [0, 0];
      let activeColumn = 0;
      for (const arm of arms) {
        const side = sizes[0] <= sizes[1] ? 0 : 1;
        if (arm.active) {
          activeColumn = side;
          columns[side].unshift(arm.markup);
        } else columns[side].push(arm.markup);
        sizes[side] += arm.size;
      }
      if (activeColumn) columns.reverse();
      return html + `<div class="tree-split">${columns.map(column =>
        `<ol class="tree-arms">${column.join("")}</ol>`).join("")}</div>`;
    }
    html += `<ol class="tree-arms is-pair${join ? " is-join" : ""}">${arms.map(arm => arm.markup).join("")}</ol>`;
    if (join) html += `<div class="tree-step">${linkLabel({ type: "再統一" })}</div>` + branch(join);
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
    <label class="museum-field">国・体制を選ぶ<select id="treeCountry">${options}</select></label>
    <h3 id="lineageTitle" tabindex="-1">${escapeHtml(title)}</h3>
    <p class="tree-guide">国名を選ぶと、説明や地図を開けます。</p>
    <div class="tree-legend" role="group" aria-label="国名の枠と紙幣の収蔵状況">
      <span>紙幣収蔵あり</span><span class="is-uncollected">紙幣未収蔵</span>
    </div>
    ${stateTreeDiagram(root, selected, museum.treeAnchor)}
    <p class="museum-muted">収録した国・体制のつながりを示しています。収蔵期は紙幣の年代です。</p>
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
    selectTreeNode(node, Boolean(treeNode));
    if (openTree) switchView("history");
    else {
      renderMuseumHistory();
      writeArchiveRoute();
    }
    focusTreeSelection();
  });
}
