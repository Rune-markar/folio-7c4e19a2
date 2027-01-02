import { devicePlates } from "./device-plates.js";
import { summarizeThemes } from "../achievements.mjs";
import { tour } from "./tour.js";
const $ = (q) => document.querySelector(q),
  main = $("#main"),
  modal = $("#modal");
const e = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  u = encodeURIComponent;
const link = (href, t, c = "") =>
  `<a class="btn ${c}" href="${e(href)}">${e(t)}</a>`;
const button = (id, t, c = "") =>
  `<button type="button" class="${c}" data-do="${e(id)}">${e(t)}</button>`;
const heading = (k, t) => `<div class="k">${e(k)}</div><h1>${e(t)}</h1>`;
const opt = (a, v) =>
  a
    .map((row) => {
      let [k, t] = Array.isArray(row) ? row : [row, row];
      return `<option value="${e(k)}" ${String(k) === String(v) ? "selected" : ""}>${e(t)}</option>`;
    })
    .join("");
const unique = (a) => [...new Set(a.filter(Boolean))];

let ctx,
  cleanup,
  version = 0;
function show(title, html) {
  modal.innerHTML = `<div class="between"><h2>${e(title)}</h2>${button("close", "閉じる")}</div><div class="err"></div>${html}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}

function plate(i, side = "front") {
  const policy = ctx.museum.imageRecords[i?.id]?.[side];
  if (policy?.display && policy.file === i?.images?.[side])
    return "../" + policy.file;
  return ctx.device.get(i.id + ":" + side) || "";
}
function picture(i) {
  let src = plate(i, "front") || plate(i, "back");
  return `<div class="picture">${src ? `<img src="${e(src)}" loading="lazy" alt="${e(i.title)}">` : `<span class="dim">◇　${i?.gap ? "未収蔵" : "画像未掲載"}</span>`}</div>`;
}
function zoom(title, images, links = "") {
  let index = 0,
    scale = 1,
    x = 0,
    y = 0;
  const touches = new Map();
  show(
    title,
    `<div class="zoom"><img draggable="false" alt="券面"></div><div class="buttons"><button id="flip">裏返す</button><button id="minus">−</button><button id="reset">1 ×</button><button id="plus">＋</button></div><div class="buttons">${links}</div>`,
  );
  const pane = $(".zoom"),
    img = pane.firstChild;
  function draw() {
    const fit = Math.min(
      img.clientWidth / img.naturalWidth,
      img.clientHeight / img.naturalHeight,
    );
    if (Number.isFinite(fit)) {
      const limit = (u, extent, frame) => {
        const r = Math.max(0, (extent * fit * scale - frame) / 2);
        return Math.max(-r, Math.min(u, r));
      };
      x = limit(x, img.naturalWidth, pane.clientWidth);
      y = limit(y, img.naturalHeight, pane.clientHeight);
    }
    img.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    $("#reset").textContent = scale.toFixed(1) + " ×";
  }
  function change(n) {
    scale = Math.min(6, Math.max(1, n));
    if (scale === 1) x = y = 0;
    draw();
  }
  function view() {
    img.alt = title + "　券面 " + (index + 1);
    img.onload = draw;
    img.src = images[index];
    img.style.transition = "opacity .22s";
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      img.animate(
        [{ transform: "rotateY(87deg)" }, { transform: "rotateY(0)" }],
        220,
      );
    change(1);
  }
  $("#flip").disabled = images.length < 2;
  $("#flip").onclick = () => {
    index = (index + 1) % images.length;
    view();
  };
  $("#minus").onclick = () => change(scale - 0.5);
  $("#plus").onclick = () => change(scale + 0.5);
  $("#reset").onclick = () => change(1);
  pane.onwheel = (ev) => {
    ev.preventDefault();
    change(scale - Math.sign(ev.deltaY) * 0.5);
  };
  pane.ondblclick = () => change(scale > 1 ? 1 : 3);
  function gesture() {
    const [a, b = a] = touches.values(),
      rect = pane.getBoundingClientRect();
    return {
      x: (a.clientX + b.clientX - rect.width) / 2 - rect.left,
      y: (a.clientY + b.clientY - rect.height) / 2 - rect.top,
      distance: Math.max(
        1,
        Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      ),
    };
  }
  pane.onpointerdown = (ev) => {
    if (touches.size >= 2) return;
    pane.setPointerCapture(ev.pointerId);
    touches.set(ev.pointerId, ev);
  };
  pane.onpointermove = (ev) => {
    if (!touches.has(ev.pointerId)) return;
    const from = gesture();
    touches.set(ev.pointerId, ev);
    const to = gesture(),
      zoom = Math.min(6, Math.max(1, (scale * to.distance) / from.distance));
    x = to.x + ((x - from.x) * zoom) / scale;
    y = to.y + ((y - from.y) * zoom) / scale;
    change(zoom);
  };
  pane.onlostpointercapture =
    pane.onpointerup =
    pane.onpointercancel =
      (ev) => touches.delete(ev.pointerId);
  $("#minus").setAttribute("aria-label", "縮小");
  $("#plus").setAttribute("aria-label", "拡大");
  $("#reset").setAttribute("aria-label", "倍率を元に戻す");
  view();
}
function makeRooms(items, summary, m) {
  const rooms = [],
    lookup = new Map(items.map((i) => [i.id, i]));
  function add(id, title, group, notes, description = "", extra = {}) {
    notes = notes.filter(Boolean);
    if (notes.length)
      rooms.push({
        id,
        title,
        group,
        notes,
        description,
        ...extra,
        thesis: extra.exhibit
          ? banknoteCases.arrange(id, notes).story?.title
          : undefined,
      });
  }
  const sorted = [...items].sort((a, b) => parseInt(a.year) - parseInt(b.year));
  add(
    "all",
    "全館を年代順に巡る",
    "総合",
    sorted.filter((i) => plate(i) || plate(i, "back")),
  );
  for (const [id, x] of Object.entries(m.exhibits))
    add(
      id,
      x.title,
      "常設展",
      x.noteIds.map((k) => lookup.get(k)),
      x.description,
      { exhibit: true, events: x.eventIds.map((key) => m.events[key]) },
    );
  for (const x of summary.exhibits)
    add(
      "achievement-" + x.id,
      x.title,
      "実績展",
      x.noteIds.map((k) => lookup.get(k)),
      x.description,
      { exhibit: true },
    );
  for (const r of unique(items.map((i) => i.region)))
    add(
      "area-" + r,
      r,
      "地域",
      sorted.filter((i) => i.region === r),
    );
  for (const r of unique(items.map((i) => i.country))) {
    const inCountry = sorted.filter((i) => i.country === r);
    add("nation-" + r, r, "国・体制", inCountry);
    if (unique(inCountry.map((i) => i.currency)).length > 1)
      add(
        "reform-" + r,
        r + "の通貨変遷",
        "通貨史",
        inCountry,
        "額面の単位と発行年を読み比べます。",
      );
  }
  if (items.some((i) => i.type === "coin"))
    add(
      "coins",
      "世界の硬貨",
      "特別展",
      sorted.filter((i) => i.type === "coin"),
    );
  for (const [flag, id, title] of [
    [/帝国|連邦|王国/, "states", "帝国と連邦の記憶"],
    [/軍票|軍政|軍用/, "occupation", "軍用通貨の記録"],
  ]) {
    const eligible = sorted.filter((n) => flag.test(n.country + " " + n.title));
    if (eligible.length >= 3)
      add(
        "collection-" + id,
        title,
        "収集テーマ",
        eligible,
        "該当する資料を3種以上集めると開く展示です。",
      );
  }
  for (const [key, theme] of Object.entries(window.banknoteThemes(items)))
    add(
      key,
      theme.title,
      "特別展",
      theme.noteIds.map((id) => lookup.get(id)),
      theme.description,
      { exhibit: true },
    );
  for (const year of unique(
    sorted
      .filter((i) => i.type === "coin")
      .map((i) => Math.floor(parseInt(i.year) / 10) * 10),
  ))
    add(
      "era-" + year,
      year + "年代の紙幣と硬貨",
      "特別展",
      sorted.filter((i) => Math.floor(parseInt(i.year) / 10) * 10 === year),
    );
  return rooms;
}
function roomCard(r) {
  const i = r.notes.find((i) => plate(i, "front")) || r.notes[0];
  return `<a class="card" href="${"#tour"}/${u(r.id)}/0/entry">${picture(i)}<div class="body"><div class="k">${e(r.group)}　/　${r.notes.length}点</div><h3>${e(r.title)}</h3>${r.thesis ? `<span>${e(r.thesis)}</span>` : ""}</div></a>`;
}
function gallery() {
  const { rooms } = ctx;
  main.innerHTML =
    heading("Gallery directory", "展示テーマ一覧") +
    `<div class="buttons">${link("../?view=exhibits", "解説と図録を読む")}${link("../?view=collection", "収蔵資料を探す")}</div><div class="filter"><input id="q" type="search" placeholder="展示名・資料名・国で探す"><select id="group">${opt(["全展示", ...unique(rooms.map((r) => r.group))], "全展示")}</select></div><div id="list"></div>`;
  function list() {
    const query = $("#q").value.trim(),
      group = $("#group").value;
    const filtered = rooms.filter(
      (r) =>
        (group === "全展示" || r.group === group) &&
        (!query ||
          r.title.includes(query) ||
          r.thesis?.includes(query) ||
          r.notes.some((i) => (i.title + i.country).includes(query))),
    );
    $("#list").innerHTML =
      unique(filtered.map((r) => r.group))
        .map(
          (g) =>
            `<div class="between"><h2>${g}</h2></div><div class="grid">${filtered
              .filter((r) => r.group === g)
              .map(roomCard)
              .join("")}</div>`,
        )
        .join("") || "<p>該当する展示がありません。</p>";
  }
  $("#q").oninput = $("#group").onchange = list;
  list();
}
async function read(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw Error("展示資料を取得できませんでした。");
  return response.json();
}

async function render() {
  const token = ++version;
  cleanup?.();
  cleanup = null;
  modal.close();
  window.scrollTo(0, 0);
  const [route, id, pos] = location.hash
    .slice(1)
    .split("/")
    .map(decodeURIComponent);
  const [pub, museum, atlas] = await Promise.all([
    read("../data/collection.json"),
    read("../data/museum.json"),
    read("atlas.json"),
  ]);
  const items = pub.items.filter(
    (i) => i.collectionQty > 0 || i.duplicateQty > 0,
  );
  const device = await devicePlates(items, museum);
  const release = () => {
    for (const url of device.values()) URL.revokeObjectURL(url);
  };
  if (token !== version) return release();
  cleanup = release;
  const summary = summarizeThemes({
    ...pub,
    items: items.filter((i) => i.type === "banknote"),
  });
  ctx = {
    pos,
    atlas,
    museum,
    device,
    byId: new Map(items.map((i) => [i.id, i])),
    main,
    modal,
    $,
    e,
    u,
    link,
    button,
    opt,
    picture,
    plate,
    show,
    zoom,
  };
  ctx.rooms = makeRooms(items, summary, museum);
  const room = ctx.rooms.find((r) => r.id === id);
  if (route !== "tour" || !room) return gallery();
  const stop = tour(ctx, room);
  cleanup = () => {
    stop?.();
    release();
  };
}

document.addEventListener("click", (ev) => {
  if (ev.target.closest('[data-do="close"]')) modal.close();
});
function refresh() {
  render().catch((err) => {
    main.innerHTML = `<p role="alert">${e(err.message)}</p>${link("../?view=exhibits", "展示室へ戻る")}`;
  });
}
window.addEventListener("hashchange", refresh);
refresh();
