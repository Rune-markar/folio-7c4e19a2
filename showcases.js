// A common ordered plan keeps Web, 3D and the catalogue on the same note indices.
window.banknoteCases = (() => {
  // Public deep links use the catalogue position, even when a case changes its order.
  function arrange(id, items) {
    const story = window.banknoteStories?.[id];
    const positions = new Map(items.map((n, i) => [n.id, i]));
    const order = story?.cases?.flatMap((g) =>
      g.ids.map((key) => positions.get(key)),
    );
    if (
      !order ||
      order.length !== items.length ||
      order.includes(undefined) ||
      new Set(order).size !== items.length
    )
      return { notes: items, original: items.map((_, i) => i) };
    return { story, notes: order.map((i) => items[i]), original: order };
  }
  function plan(notes, id) {
    const { story, original } = arrange(id, notes);
    const script =
      story && original.every((k, j) => k === j) ? story.cases : null;
    const perRoom = script?.length > 2 ? 4 : 2;
    const cases = [],
      rooms = [],
      byNote = [];
    for (let start = 0; start < notes.length;) {
      const left = notes.length - start;
      // Four remaining items form two pairs, avoiding an isolated last note.
      const feature = script?.[cases.length];
      const length =
        feature?.ids.length ?? (left === 4 ? 2 : Math.min(3, left));
      const indices = Array.from({ length }, (_, j) => start + j),
        index = cases.length;
      const room = Math.floor(index / perRoom);
      const group = { index, room, start, indices, feature };
      (rooms[room] ??= []).push(...indices);
      cases.push(group);
      for (const k of indices) byNote[k] = group;
      start += length;
    }
    return { cases, rooms, byNote, perRoom };
  }
  const pad = (n) => String(n).padStart(2, "0");
  function title(id, notes, group) {
    if (group.feature) return group.feature.title;
    const items = group.indices.map((k) => notes[k]);
    const years = items.map((n) => parseInt(n.year)).filter(Number.isFinite);
    const range = years.length
      ? [...new Set([Math.min(...years), Math.max(...years)])].join("–") + "年"
      : "";
    const countries = [
      ...new Set(items.map((n) => n.country).filter(Boolean)),
    ].join("・");
    return (
      [range, countries.length <= 26 ? countries : ""]
        .filter(Boolean)
        .join("　") || items[0].title
    );
  }
  function motif(n, side) {
    const parts = String(n.motifs || "").split(/\s*[／/]\s*(?=裏[面：])/);
    if (parts.length === 1) return parts[0];
    return parts[side === "back" ? 1 : 0].replace(/^[表裏]面?[：:]/, "");
  }
  // Group reference material by monetary context, preserving the order of the tray.
    function sourceLink(e, [label, url]) {
      if (!url.startsWith("https://")) return "";
      return `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ↗</a></li>`;
    }
  function history(e, feature, n, notes) {
    const db = window.banknoteResearch;
    const entry = db?.lookup[n.id],
      era = db?.eras[entry?.period];
    if (!feature || !era) return "";
    const groups = new Map();
    for (const id of feature.ids) {
      const row = db.lookup[id],
        note = notes.find((item) => item.id === id);
      if (!note || !row) continue;
      if (!groups.has(row.period)) groups.set(row.period, []);
      groups.get(row.period).push(note);
    }
    const link = (label, url) => sourceLink(e, [label, url]);
    const refs = Array.from(groups, ([period, items]) => {
      const section = db.eras[period];
      const links = section.refs.map((key) => link(...db.sources[key]));
      for (const item of items) {
        const url = db.lookup[item.id].plate;
        if (url && !section.refs.some((k) => db.sources[k][1] === url))
          links.push(
            link(
              item.title +
                (url.includes("numista.com") ? "｜券種目録" : "｜参考図版"),
              url,
            ),
          );
      }
      return `<section><strong>${e(items.map((item) => item.title).join("・"))}</strong><ul>${links.join("")}</ul></section>`;
    });
    const check = entry.check
      ? `<p class="source-check"><b>${entry.pending ? "要照合" : "資料注"}　</b>${e(entry.check)}</p>`
      : "";
    return `${entry.pending ? check : ""}<details class="note-reading"><summary>発行の時代背景</summary><div class="era-content"><strong>${e(era.title)}</strong><p>${e(era.text)}</p>${entry.pending ? "" : check}</div></details>
      <details class="case-bibliography"><summary>このケースの史料</summary><div class="era-content"><p>比較と暮らしの描写は史料を踏まえた当館の考察です。参考図版は所蔵品と年銘や版が異なる場合があります。</p>${refs.join("")}</div></details>`;
  }
  function prepare({
    id,
    notes,
    e,
    plate,
    credit,
    read,
    path,
    active = 0,
    back = false,
    archive = false,
  }) {
    const { cases, byNote } = plan(notes, id);
    const attrs = (k) =>
      archive ? `data-museum-note="${e(notes[k].id)}"` : `data-info="${k}"`;
    const facing = (k, rev) =>
      (rev && plate(notes[k], "back")) ||
      (!plate(notes[k], "front") && plate(notes[k], "back"))
        ? "back"
        : "front";
    function card(k, selected, rev) {
      const n = notes[k],
        side = facing(k, rev),
        src = plate(n, side),
        face = side === "back" ? "裏面" : "表面";
      const label = e(n.title + "の" + face);
      const ref = src && credit(n, side);
      // Keep the full catalogue title in the label, accessible name and record.
      const short = n.title
        .replace(/^【記念紙幣・記念加刷】/, "")
        .replace(/ Reichskreditkassenschein$/, "")
        .replace("Deutschösterreich 再検印", "再検印")
        .replace(/^[0-9]+(?:,[0-9]{3}){2,}(?= )/, (value) => {
          const x = Number(value.replaceAll(",", ""));
          return x % 1e8 === 0
            ? x / 1e8 + "億"
            : x % 1e4 === 0
              ? x / 1e4 + "万"
              : value;
        });
      const image = src
        ? `<button class="web-plate" data-enlarge="${k}" data-face="${side}" aria-label="${label}を拡大"><img loading="lazy" decoding="async" data-print-image="false" alt="${label}" src="${e(src)}"><span class="web-unavailable" hidden>読込失敗</span></button>`
        : `<div class="web-plate web-empty"><span>図版未掲載<b>${e(motif(n, "front").split("、")[0])}</b></span></div>`;
      return `<article id="web-note-${k}" class="web-note" data-active="${selected === k}">
      ${image}
      <div class="web-tag"><small>${pad(k + 1)}　${e(n.year || "年代未確認")}</small>
      <h5><button ${attrs(k)} title="${e(n.title)}" aria-label="${e(n.title)}の詳細">${short === n.title ? e(n.title) : `<span class="regular-name">${e(n.title)}</span><span class="short-name">${e(short)}</span>`}</button></h5>
      <span>${e(n.country)}${ref ? ` · ${e(ref)}` : ""}${src && (side === "back") !== rev ? " · " + face + "のみ" : ""}</span></div>
      <div class="web-pick"><button data-web-read="${k}" aria-label="${e(n.title)}の解説" aria-pressed="${selected === k}">解説</button><a class="case-link" href="${e(path(k))}" aria-label="${e(n.title)}の3D展示">3D ↗</a></div></article>`;
    }
    function recordsOnly(g) {
      return g.indices.every(
        (i) => !plate(notes[i], "front") && !plate(notes[i], "back"),
      );
    }
    function label(k, rev) {
      const n = notes[k],
        side = facing(k, rev),
        src = plate(n, side),
        pattern = motif(n, side),
        text = read(n),
        point = byNote[k].feature,
        interpretation = (rev && point?.back) || point?.text;
      const records = recordsOnly(byNote[k]);
      const annotation =
        src || records
          ? ""
          : "図版未掲載。登録された図柄と解説を表示しています。";
      const group = byNote[k].indices,
        partner = group[(group.indexOf(k) + 1) % group.length];
      return `<div class="web-text">${interpretation ? `<p class="case-essay">${e(interpretation)}</p>` : ""}
      <strong>${pad(k + 1)}　${e(records ? "収蔵記録" : n.title)}</strong>${history(e, point, n, notes) || (text ? `<p>${e(text)}</p>` : "")}
        ${!records && pattern && pattern !== text ? `<p class="web-motif">${src && /[／/]/.test(n.motifs) ? (side === "back" ? "裏面" : "表面") + "　" : ""}${e(src ? pattern : n.motifs)}</p>` : ""}
        ${annotation ? `<small>${e(annotation)}</small>` : ""}${archive ? '<div class="cross-reading"></div>' : ""}</div>
        <div class="web-related"><button class="web-more" ${attrs(k)}>資料の詳細</button>${archive && partner !== k ? `<button class="web-more" data-exhibit-pair="${k}" data-side="${rev ? "back" : "front"}">${pad(partner + 1)} と比較</button>` : ""}</div>`;
    }
    function row(g, k, rev) {
      if (recordsOnly(g))
        return `<div class="record-tray"><div class="record-intro">図版未掲載　収蔵記録から図柄を比較</div>${g.indices
          .map(
            (
              i,
            ) => `<article class="web-note" id="web-note-${i}" data-active="${k === i}">
      <div class="web-tag"><small>${pad(i + 1)}　${e(notes[i].year)}　${e(notes[i].country)}</small><h5><button ${attrs(i)}>${e(notes[i].title)}</button></h5><span>${e(notes[i].motifs)}</span></div>
      <div class="web-pick"><button data-web-read="${i}" aria-pressed="${i === k}" aria-label="${e(notes[i].title)}の解説">解説</button><a class="case-link" href="${e(path(i))}">3D ↗</a></div></article>`,
          )
          .join("")}</div>
      <div class="web-caption" aria-live="polite">${label(k, rev)}</div>`;
      return `<div class="web-display" style="--count:${g.indices.length}">${g.indices.map((i) => card(i, k, rev)).join("")}</div>
       <div class="web-caption" aria-live="polite">${label(k, rev)}</div>`;
    }
    function shelf(g) {
      const selected = g.indices.includes(active) ? active : g.start;
      const flip = g.indices.some(
        (k) => plate(notes[k], "front") && plate(notes[k], "back"),
      );
      const reversed = flip && back && g.indices.includes(active);
      return `<section class="web-case" data-group="${g.index}" id="web-case-${g.index}" ${g.indices.includes(active) ? "" : "hidden"} tabindex="-1" aria-labelledby="web-title-${g.index}">
      <div class="web-rail"><h4 id="web-title-${g.index}"><span>${pad(g.index + 1)}</span>${e(title(id, notes, g))}</h4>${flip ? `<button data-web-flip aria-pressed="${reversed}">${reversed ? "表面を並べる" : "裏面を並べる"}</button>` : ""}</div>
      <div class="web-tray">${row(g, selected, reversed)}</div>
      ${cases[g.index + 1] ? `<button class="case-continue" data-continue>次のケース　${e(title(id, notes, cases[g.index + 1]))} →</button>` : ""}</section>`;
    }
    const jump =
      cases.length > 1
        ? `<select class="web-jump" aria-label="展示資料へ移動">${cases.map((g) => `<optgroup label="${pad(g.index + 1)}　${e(title(id, notes, g))}">${g.indices.map((k) => `<option value="${k}" ${k === active ? "selected" : ""}>${pad(k + 1)}　${e(notes[k].title)}　${e(notes[k].year)}</option>`).join("")}</optgroup>`).join("")}</select>`
        : "";
    const pager =
      cases.length > 1
        ? `<nav class="case-pager" aria-label="ケースの移動">
      <button data-step="-1">← 前</button><span role="status"></span><button data-step="1">次 →</button>
      <button data-overview aria-pressed="false">全ケースを表示</button></nav>`
        : "";
    const html = `<div class="web-cases">${cases.map(shelf).join("")}</div>`;
    function bind(root, { select, open, info }) {
      const wrapper = root.querySelector(".web-cases"),
        menu = root.querySelector(".web-jump");
      const block = (k) =>
        wrapper.querySelector("#web-case-" + byNote[k].index);
      const reversed = (el) =>
        el.querySelector("[data-web-flip]")?.getAttribute("aria-pressed") ===
        "true";
      const pager = root.querySelector(".case-pager");
      let current = active,
        all = false;
      const sections = Array.from(wrapper.children);
      function show(k) {
        current = k;
        if (!pager) return;
        const g = byNote[k];
        sections.forEach((el, j) => (el.hidden = !all && j !== g.index));
        pager.querySelector("[role=status]").textContent =
          `${pad(g.index + 1)} / ${pad(cases.length)}`;
        for (const btn of pager.querySelectorAll("[data-step]")) {
          const target = cases[g.index + Number(btn.dataset.step)];
          btn.disabled = !target;
          btn.title = target ? title(id, notes, target) : "";
        }
      }
      if (pager) {
        show(active);
        pager.onclick = (ev) => {
          const btn = ev.target.closest("button");
          if (!btn) return;
          if (btn.hasAttribute("data-overview")) {
            all = !all;
            wrapper.classList.toggle("overview", all);
            show(current);
            btn.textContent = all ? "選択中だけ表示" : "全ケースを表示";
            btn.setAttribute("aria-pressed", String(all));
            if (all) sections[0].scrollIntoView({ block: "nearest" });
          } else {
            const target =
              cases[byNote[current].index + Number(btn.dataset.step)];
            if (target) choose(target.start, true);
          }
        };
        wrapper.parentElement.onkeydown = (ev) => {
          if (
            !["ArrowLeft", "ArrowRight"].includes(ev.key) ||
            ev.target.closest("select,input,textarea") ||
            ev.altKey ||
            ev.ctrlKey ||
            ev.metaKey
          )
            return;
          const host = ev.target.closest(".web-case");
          const j = host ? Number(host.dataset.group) : byNote[current].index;
          const target = cases[j + (ev.key === "ArrowLeft" ? -1 : 1)];
          if (target) {
            ev.preventDefault();
            choose(target.start, true);
          }
        };
      }
      function choose(k, move = false) {
        if (!byNote[k]) return;
        show(k);
        const el = block(k),
          rev = reversed(el);
        for (const card of el.querySelectorAll(".web-note")) {
          const btn = card.querySelector("[data-web-read]"),
            on = Number(btn.dataset.webRead) === k;
          btn.setAttribute("aria-pressed", String(on));
          card.dataset.active = String(on);
        }
        el.querySelector(".web-caption").innerHTML = label(k, rev);
        if (menu) menu.value = k;
        select(k, rev);
        if (move) {
          el.focus({ preventScroll: true });
          if (
            all ||
            pager?.getBoundingClientRect().top < 0 ||
            el.getBoundingClientRect().bottom > innerHeight
          )
            (all ? el : pager || el).scrollIntoView({ block: "start" });
        }
      }
      if (menu) menu.onchange = () => choose(+menu.value, true);
      wrapper.addEventListener(
        "error",
        (ev) => {
          const img = ev.target;
          if (img.matches(".web-plate img")) {
            img.hidden = true;
            img.nextElementSibling.hidden = false;
            img.parentElement.disabled = true;
          }
        },
        true,
      );
      wrapper.onclick = (ev) => {
        const btn = ev.target.closest("button");
        if (!btn) return;
        const el = btn.closest(".web-case"),
          g = cases[Number(el.dataset.group)],
          d = btn.dataset;
        if ("continue" in d) {
          choose(cases[g.index + 1].start, true);
        } else if ("webFlip" in d) {
          const k = Number(
              el.querySelector('[data-web-read][aria-pressed="true"]').dataset
                .webRead,
            ),
            rev = !reversed(el);
          btn.setAttribute("aria-pressed", String(rev));
          btn.textContent = rev ? "表面を並べる" : "裏面を並べる";
          show(k);
          const tray = el.querySelector(".web-tray");
          const expanded = [...tray.querySelectorAll("details[open]")].map(
            (el) => el.className,
          );
          tray.innerHTML = row(g, k, rev);
          for (const details of tray.querySelectorAll("details"))
            details.open = expanded.includes(details.className);
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
            tray.querySelectorAll(".web-plate img").forEach((img, j) =>
              img.animate(
                [
                  {
                    transform: "perspective(600px) rotateY(80deg)",
                    opacity: 0.35,
                  },
                  { transform: "none", opacity: 1 },
                ],
                {
                  duration: 310,
                  delay: j * 55,
                  easing: "ease-out",
                  fill: "backwards",
                },
              ),
            );
          if (menu) menu.value = k;
          select(k, rev);
        } else if ("webRead" in d) {
          choose(+d.webRead);
          const reading = el.querySelector(".note-reading");
          if (reading) reading.open = true;
          const label = el
            .querySelector(".web-caption")
            .getBoundingClientRect();
          const footer = innerWidth < 760 ? 82 : 14;
          if (label.bottom > innerHeight - footer) {
            const top = el.getBoundingClientRect().top;
            window.scrollBy({
              top: Math.min(
                label.bottom - innerHeight + footer,
                Math.max(0, top, label.top - 90),
              ),
              behavior: "instant",
            });
          }
        } else if ("enlarge" in d) {
          choose(+d.enlarge);
          open(+d.enlarge, d.face);
        } else if ("info" in d) info(+d.info);
      };
      return choose;
    }
    return { html, jump, pager, bind, count: cases.length };
  }
  return { plan, prepare, arrange, title, motif, history, sourceLink };
})();
