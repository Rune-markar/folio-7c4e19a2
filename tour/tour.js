import { dimensions, scalePanel } from "./measure.js";
import { loadDrawing } from "../map-drawing.mjs";
export async function drawMap(canvas, year, groups, select) {
  const map = await loadDrawing(year);
  const g = canvas.getContext("2d");
  g.fillStyle = "#122c2c";
  g.fillRect(0, 0, 1000, 480);
  let hits = [];
  for (const f of map.features) {
    const path = new Path2D(f.draw()),
      t = groups.get(f.properties.NAME);
    g.fillStyle = t ? "#d4b479" : "#55706a";
    g.strokeStyle = "#172d29";
    g.lineWidth = 0.6;
    g.fill(path, "evenodd");
    g.stroke(path);
    if (t) hits.push([path, t]);
  }
  canvas.onclick = (ev) => {
    const r = canvas.getBoundingClientRect();
    const item = hits.find(([p]) =>
      g.isPointInPath(
        p,
        (1000 * (ev.clientX - r.left)) / r.width,
        (480 * (ev.clientY - r.top)) / r.height,
      ),
    );
    if (item) select?.(item[1]);
  };
}
export function tour(c, r) {
  const { main, $, plate, e, u, link, button, d, zoom, rooms, atlas } = c;
  const { notes, original, story } = banknoteCases.arrange(r.id, r.notes);
  const layout = banknoteCases.plan(notes, r.id);
  let i = Math.max(0, original.indexOf(Math.floor(Number(c.pos)) || 0)),
    scene,
    stopped = false,
    mode = "3D";
  const source = d ? "privateTour" : "tour",
    back = d ? "studio" : "rooms";
  const path = (id) => "#" + source + "/" + u(id);
  const slug = u(r.id),
    native = !d && r.exhibit && !window.NUMIS;
  const lobby = native
    ? "../?view=exhibits&exhibit=" + slug
    : path(r.id) + "/0/entry";
  const web = (j) =>
    native
      ? lobby + "&mode=web&spot=" + original[j]
      : path(r.id) + "/" + original[j] + "/web";
  let lens = "case",
    walking = false,
    forcedSlide = false,
    reverse = false;
  const subview = location.hash.split("/")[3];
  const guide = c.museum.exhibitGuides[r.id];
  const reading = (n) =>
    guide?.notes?.[n.id] ||
    n.story?.match(/発行背景：([\s\S]+?)(?:当時の社会情勢：|\n|$)/)?.[1] ||
    n.motifs ||
    r.description ||
    "";
  c.reading = reading;
  if (subview === "entry" || subview === "web") {
    if (native) {
      location.replace(subview === "entry" ? lobby : web(i));
      return;
    }
    if (subview === "web") {
      const display = banknoteCases.prepare({
        id: r.id,
        notes,
        e,
        plate,
        read: reading,
        active: i,
        path: (k) => path(r.id) + "/" + original[k],
        credit: (n, s) => (!d ? c.museum.imageRecords[n.id]?.[s]?.caption : ""),
      });
      main.innerHTML = `<div class="web-room"><nav class="web-head"><a href="${lobby}">← 展示内容へ</a><a href="#${back}">展示室一覧</a><a id="webToTour" href="${path(r.id)}/${original[i]}">3D展示へ ↗</a></nav>
      <div class="web-title"><h2>${e(r.title)}</h2><small>全${notes.length}点　${display.count}ケース</small></div><p class="web-lead">${e(story?.lead || r.description)}</p>
      <div class="web-bar"><div class="web-tools">${display.jump}</div>${display.pager}</div>${display.html}</div>`;
      display.bind(main, {
        select(k) {
          i = k;
          $("#webToTour").href = path(r.id) + "/" + original[k];
          history.replaceState(null, "", web(k));
        },
        open(k, side) {
          i = k;
          reverse = side === "back";
          detail();
        },
        info(k) {
          i = k;
          c.show(
            notes[k].title,
            `<p>${e(notes[k].story || reading(notes[k]))}</p>${links()}`,
          );
        },
      });
      if (i)
        $("#web-note-" + i)
          ?.closest(".web-case")
          .scrollIntoView({ block: "start" });
      return;
    }

    main.innerHTML = `<a class="link" href="#${back}">← 展示室一覧</a><section class="ex-lobby"><small>${e(r.group)}　/　${notes.length}点</small><h2>${e(r.title)}</h2><p>${e(story?.lead || r.description)}</p>
   <div class="ex-modes"><a href="${path(r.id)}/${original[i]}"><b>3D展示</b><span>ガラスケースを巡る</span></a><a href="${web(i)}"><b>Web展示</b><span>券面と解説を一覧で読む</span></a></div></section>
   <div class="ex-samples">${notes.map((n, k) => `<article id="piece-${k}"><button data-ex-index="${k}">${c.picture(n)}<small>${k + 1}　${e(n.country)}　${e(n.year)}</small>${e(n.title)}</button></article>`).join("")}</div>`;
    for (const btn of main.querySelectorAll("[data-ex-index]"))
      btn.onclick = () => {
        i = +btn.dataset.exIndex;
        detail();
      };

    return;
  }
  main.innerHTML = `<div class="tour-head"><a href="${e(lobby)}" class="link">← 展示内容へ</a><a href="${native ? "../?view=exhibits" : "#" + back}" class="link">展示室一覧</a><a id="toWeb" class="btn" href="${e(web(i))}">Web展示へ</a></div>
 <div class="tour-title"><h2>${e(r.title)}</h2>${story ? `<span class="tour-subject">${e(story.title)}</span>` : ""}<span id="roomNo"></span></div>
 <div class="ex-layout"><div class="ex-view">
 <section class="stage"><div id="canvas"></div><div class="controls" hidden><button data-move="a" aria-label="左へ移動">←</button><button data-move="w" aria-label="前進">↑</button><button data-move="s" aria-label="後退">↓</button><button data-move="d" aria-label="右へ移動">→</button></div><button id="aisle">通路へ</button><button id="full">全画面</button><span id="imageState" role="status"></span></section>
 <div class="tourbar"><button id="prev" aria-label="前の展示">←</button><button id="focus" class="gold">拡大</button><button id="next" aria-label="次の展示">→</button></div>
 <div class="case-actions"><button id="wide">全景</button><button id="near">近づく</button><button id="rear">裏面を見る</button><button id="calibrate">原寸で確認</button></div>
 </div><div class="tour-help"><small id="hint"></small><button id="mode">スライド表示</button></div>
 <div id="caption" aria-live="polite"></div>
 <div class="tour-guide"><select id="jump" aria-label="館内案内">${c.opt(
   notes.map((n, j) => [
     j,
     "第" + (layout.byNote[j].room + 1) + "室　" + (j + 1) + "　" + n.title,
   ]),
   i,
 )}</select>
 <div id="stops" aria-label="この部屋の展示"></div></div></div>
 <div id="nearby" class="buttons"></div>`;
  function detail() {
    const item = notes[i],
      images = (reverse ? ["back", "front"] : ["front", "back"])
        .map((s) => plate(item, s))
        .filter(Boolean);
    if (images.length) zoom(item.title, images, links());
    else
      c.show(
        item.title,
        `<p>この資料の表示可能な写真はありません。</p>${links()}`,
      );
  }
  function links() {
    const n = notes[i],
      j = notes[(i + 1) % notes.length],
      a = c.byId.has(n.id);
    return (
      (d ? link("#record/" + u(n.id), "個体台帳") : "") +
      (a ? link("../?note=" + u(n.id), "発行当時の背景") : "") +
      (atlas[n.id]
        ? link(
            "../?atlasNote=" + u(n.atlasReference || n.id),
            "当時の地図",
          )
        : "") +
      (a && n !== j && c.byId.has(j.id)
        ? link(
            "../?view=compare&id1=" + u(n.id) + "&id2=" + u(j.id),
            "隣の資料と比較",
          )
        : "")
    );
  }
  function roomGuide(j) {
    $("#roomNo").textContent = walking
      ? "第 " + (j + 1) + " 室　/　全 " + layout.rooms.length + " 室"
      : "第 " + (j + 1) + " 室　ケース " + (layout.byNote[i].index + 1);
    const stops = $("#stops");
    if (stops.dataset.room != j) {
      stops.dataset.room = j;
      stops.innerHTML = layout.rooms[j]
        .map((k) => {
          const n = notes[k],
            src = plate(n) || plate(n, "back");
          return `<button data-stop="${k}" title="${e(n.title)}" aria-label="展示 ${k + 1}　${e(n.title)}">${src ? `<img src="${e(src)}" alt="">` : "解説"}<span>${String(k + 1).padStart(2, "0")}</span></button>`;
        })
        .join("");
      for (const btn of stops.children)
        btn.onclick = () => change(+btn.dataset.stop);
    }
    for (const btn of stops.children)
      btn.setAttribute("aria-current", String(+btn.dataset.stop === i));
  }
  function walkState(active, j) {
    walking = active;
    roomGuide(j);
    const room = $("#caseRoom");
    if (room)
      room.textContent = active
        ? "選択中　第 " + (layout.byNote[i].room + 1) + " 室　"
        : "";
    $(".controls").hidden = !active;
    $("#aisle").textContent = active ? "ケースへ戻る" : "通路へ";
    $("#hint").textContent =
      mode === "slide"
        ? forcedSlide
          ? "3D描画を利用できないためスライド表示中"
          : "スライド表示中"
        : active
          ? "ドラッグで見回す · 矢印の長押し／WASDで歩く · 番号を選んで鑑賞"
          : "券面を選んで解説を切替 · 左右キーで次の資料へ";
    $("#near").textContent =
      !active && lens === "detail" ? "ケースへ" : "近づく";
    $("#wide").textContent =
      !active && lens === "overview" ? "ケースへ" : "全景";
    $("#mode").textContent = mode === "slide" ? "3D展示" : "スライド表示";
  }
  function imageState(status) {
    $("#imageState").textContent =
      status === "loading"
        ? "図版を読み込み中…"
        : status === "failed"
          ? "図版を読み込めませんでした"
          : "";
  }
  function change(idx) {
    const next = (idx + notes.length) % notes.length;
    if (i !== next) reverse = false;
    if ($(".stage").getBoundingClientRect().top < -4)
      $(".tour-title").scrollIntoView({ block: "start" });
    i = next;
    const n = notes[i],
      a = atlas[n.id] || {};
    $("#jump").value = i;
    const dim = dimensions(c, n),
      src = plate(n, reverse ? "back" : "front") || plate(n, "back");
    $("#toWeb").href = web(i);
    if (!src && lens === "detail") lens = "case";
    $("#focus").textContent =
      i + 1 + " / " + notes.length + (src ? "　券面を拡大" : "　解説のみ");
    $("#focus").disabled = !src;
    $("#next").disabled = $("#prev").disabled = notes.length === 1;
    $("#near").hidden = mode === "slide" || !src;
    $("#wide").hidden = $("#aisle").hidden = mode === "slide";
    walkState(false, layout.byNote[i].room);
    $("#rear").textContent = reverse ? "表面を見る" : "裏面を見る";
    $("#rear").hidden = !(plate(n) && plate(n, "back"));
    $("#calibrate").hidden = !dim || !src;
    $("#calibrate").onclick = () => scalePanel(c, n, src, dim);
    const measure = dim
      ? `${dim.origin === "個体台帳" ? "登録寸法" : "規格寸法"}　${dim.w} × ${dim.h} mm　${dim.src ? `<a href="${e(dim.src)}" target="_blank" rel="noopener noreferrer">${e(dim.origin)} ↗</a>` : e(dim.origin)}`
      : src
        ? "寸法未確認 · 参考サイズ"
        : "寸法未確認";
    const context = n.story?.match(
      /当時の社会情勢：(.+?)(?:特殊な点：|$)/,
    )?.[1];
    const credit =
      c.museum.imageRecords[n.id]?.[reverse || !plate(n) ? "back" : "front"];
    const caption = !src
      ? "図版未掲載 · 解説のみ"
      : c.device?.get(
            n.id + ":" + (reverse || !plate(n) ? "back" : "front"),
          ) === src
        ? "この端末の図版"
        : !d && credit?.display
          ? credit.caption
          : "";
    const backShown = reverse || !plate(n);
    const motifs =
      n.motifs && n.motifs !== reading(n)
        ? n.motifs.split(/\s*[／/]\s*(?=裏[面：])/)
        : [];
    const flag = a.flag
      ? `<img src="${e(window.NUMIS?.flags?.[a.flag] || ".." + a.flag)}" width="30" alt="${e(a.alt)}" title="${e(a.years)}">`
      : "";
    const expanded = [...$("#caption").querySelectorAll("details[open]")].map(
      (el) => el.querySelector("summary").textContent,
    );
    const feature = layout.byNote[i].feature;
    $("#caption").innerHTML =
      `<div class="panel"><small><span id="caseRoom"></span>展示資料　${String(i + 1).padStart(2, "0")}　/　${notes.length}　${src ? (backShown ? "裏面" : "表面") : "図版未掲載"}</small><h3>${e(n.title)}</h3><div class="place">${flag}<span>${e(n.country)}　·　${e(n.year)}　${e(a.period)}</span></div>
      ${feature ? `<div class="tour-essay"><strong>${e(feature.title)}</strong><p>${e((reverse && feature.back) || feature.text)}</p></div>${banknoteCases.history(e, feature, n, notes) || `<p>${e(reading(n))}</p>`}` : `<p>${e(reading(n))}</p>`}
      ${motifs.map((text, k) => `<p class="ex-motifs ${src && motifs.length === 2 && Boolean(k) === backShown ? "seen" : ""}">${e(text)}</p>`).join("")}
      <div class="size-note">${measure}</div>
      ${caption ? `<div class="credit">${e(caption)}</div>` : ""}
      ${context && context !== reading(n) ? `<p>${e(context)}</p>` : ""}<div class="buttons">${links()}</div>
      ${n.story ? `<details><summary>資料の物語</summary><div class="text">${e(n.story)}</div></details>` : ""}
      ${r.events?.length ? `<details><summary>関連年表</summary>${r.events.map((t) => `<p>${e(t.date)}　${e(t.title)}</p>`).join("")}</details>` : ""}</div>`;
    for (const el of $("#caption").querySelectorAll("details"))
      el.open = expanded.includes(el.querySelector("summary").textContent);
    const branches =
      r.id === "soviet-successors"
        ? notes.map((x) => rooms.find((y) => y.id === "nation-" + x.country))
        : rooms.filter(
            (y) =>
              y.id !== r.id &&
              y.group === "常設展" &&
              y.notes.some((x) => x.id === n.id),
          );
    $("#nearby").innerHTML =
      branches
        .filter(Boolean)
        .slice(0, 5)
        .map((b) => link(path(b.id) + "/0/entry", b.title + " へ"))
        .join("") +
      (r.id === "soviet-successors"
        ? link(
            "../?view=history&tab=tree&history=ru-soviet",
            "国家系譜図",
          )
        : "");
    history.replaceState(null, "", path(r.id) + "/" + original[i]);
    if (mode === "slide") {
      const pic = src;
      $("#canvas").innerHTML =
        `<button class="slide">${pic ? `<img src="${e(pic)}" alt="${e(n.title)}">` : "画像未掲載　" + e(n.title)}</button>`;
      $(".slide").onclick = detail;
      $(".slide").disabled = !src;
      imageState("ready");
      const img = $(".slide img");
      if (img) img.onerror = () => imageState("failed");
    } else scene?.goto(i, lens, reverse);
  }
  function slides(forced) {
    mode = "slide";
    scene?.stop();
    scene = null;
    forcedSlide = forced;
    change(i);
  }
  let starting = 0;
  async function start() {
    const ticket = ++starting;
    try {
      const { walk } = await import("./walk.js");
      if (stopped || mode !== "3D" || starting !== ticket) return;
      scene = walk(
        $("#canvas"),
        notes,
        c,
        detail,
        (k) => {
          lens = "case";
          change(k);
        },
        r,
        drawMap,
        walkState,
        imageState,
        layout,
      );
      $("#canvas canvas").addEventListener(
        "webglcontextlost",
        () => {
          if (!stopped && mode === "3D" && starting === ticket) slides(true);
        },
        { once: true },
      );
      scene.goto(i, lens, reverse);
    } catch (err) {
      console.warn("3D", err);
      if (!stopped) slides(true);
    }
  }
  $("#mode").onclick = () => {
    if (mode === "3D") slides(false);
    else {
      mode = "3D";
      $("#canvas").replaceChildren();
      change(i);
      start();
    }
  };
  function look(next) {
    lens = !walking && lens === next ? "case" : next;
    change(i);
  }
  $("#near").onclick = () => look("detail");
  $("#wide").onclick = () => look("overview");
  $("#rear").onclick = () => {
    reverse = !reverse;
    change(i);
  };
  $("#next").onclick = () => change(i + 1);
  $("#prev").onclick = () => change(i - 1);
  $("#focus").onclick = detail;
  $("#aisle").onclick = () => {
    lens = "case";
    if (walking) change(i);
    else scene?.aisle();
  };
  const screen = (enabled) => {
    main.classList.toggle("tour-screen", enabled);
    $("#full").textContent = enabled ? "全画面を終了" : "全画面";
    if (enabled) main.scrollTop = 0;
  };
  const sync = () => {
    if (!document.fullscreenElement) screen(false);
  };
  document.addEventListener("fullscreenchange", sync);
  $("#full").onclick = async () => {
    const enabled = !main.classList.contains("tour-screen");
    screen(enabled);
    try {
      if (enabled) await document.documentElement.requestFullscreen?.();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* Keep the in-page layout when native fullscreen is unavailable. */
    }
  };
  $("#jump").onchange = (ev) => change(+ev.target.value);
  for (const btn of main.querySelectorAll("[data-move]")) {
    let timer, pressed;
    btn.onclick = (ev) => {
      if (ev.detail === 0) {
        scene?.key(btn.dataset.move, true);
        clearTimeout(timer);
        timer = setTimeout(() => scene?.key(btn.dataset.move, false), 180);
      }
    };
    btn.onpointerdown = (ev) => {
      clearTimeout(timer);
      pressed = performance.now();
      btn.setPointerCapture(ev.pointerId);
      scene?.key(btn.dataset.move, true);
    };
    btn.onlostpointercapture = () => {
      const target = scene;
      timer = setTimeout(
        () => target?.key(btn.dataset.move, false),
        Math.max(0, 160 - performance.now() + pressed),
      );
    };
    btn.oncontextmenu = (ev) => ev.preventDefault();
  }
  const keys = (ev) => {
    if (
      c.modal.open ||
      ev.altKey ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.repeat ||
      ["SELECT", "INPUT", "TEXTAREA"].includes(ev.target.tagName)
    )
      return;
    if (ev.key === "Escape" && main.classList.contains("tour-screen"))
      $("#full").click();
    if (["ArrowLeft", "ArrowRight"].includes(ev.key)) ev.preventDefault();
    if (ev.key === "ArrowRight") change(i + 1);
    if (ev.key === "ArrowLeft") change(i - 1);
  };
  window.addEventListener("keydown", keys);
  change(i);
  start();
  return () => {
    stopped = true;
    document.removeEventListener("fullscreenchange", sync);
    if (main.classList.contains("tour-screen")) {
      main.classList.remove("tour-screen");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    scene?.stop();
    window.removeEventListener("keydown", keys);
  };
}
