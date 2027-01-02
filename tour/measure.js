import { sizes } from "./sizes.js";
export function dimensions(c, n) {
  const tech = c.museum.techniques[n.id],
    spec = c.d?.pieces.find(
      (x) =>
        x.itemId === n.id &&
        c.active(x) &&
        (n.type === "coin" ? +x.diameter > 0 : +x.width > 0 && +x.height > 0),
    );
  const coin = n.type === "coin";
  const pair = (w, h, origin, src = "") =>
    w >= 2 && h >= 2 && w <= 400 && h <= 400
      ? { w: +w, h: +h, origin, src }
      : null;
  if (spec) {
    const dim = coin
      ? pair(spec.diameter, spec.diameter, "個体台帳")
      : pair(spec.width, spec.height, "個体台帳");
    if (dim) return dim;
  }
  if (tech?.widthMm && tech?.heightMm)
    return pair(
      tech.widthMm,
      tech.heightMm,
      "紙幣事典",
      "../?view=directory&category=techniques&article=" +
        encodeURIComponent(n.id),
    );
  if (n.id === "cn-50sen-1939")
    return pair(
      120,
      57,
      "文鉄・お札とコインの資料館",
      "https://www.buntetsu.net/mbc/moj_13-42.htm",
    );
  const row = sizes[n.id];
  if (row)
    return pair(row[0], row[1], "Numista", "https://en.numista.com/" + row[2]);
  return null;
}
export function scalePanel(c, n, src, dim) {
  const { show, e, $ } = c;
  show(
    "原寸で確認",
    `<p>画面に定規を当て、下の線が50 mmになるよう調整してください。表示倍率や端末を変更した場合は再調整してください。</p>
 <div class="sizeScroll"><div id="measureLine">50 mm</div></div>
 <label>長さを調整<input id="measureAdjust" type="range" min="65" max="650" step="0.5" value="189"></label>
 <div class="buttons"><button id="shorter">−</button><button id="longer">＋</button><button id="applyLength">50 mm に合わせた</button></div>
 <p id="measureText" role="status">調整前の参考表示です。</p>
 <div class="sizeScroll"><div id="paperArea"><img id="measuredPaper" alt="${e(n.title)}" src="${e(src)}"></div></div>`,
  );
  const range = $("#measureAdjust"),
    line = $("#measureLine"),
    pic = $("#measuredPaper"),
    message = $("#measureText");
  const key = "archive-screen-ruler-" + devicePixelRatio;
  let stored = Number(sessionStorage.getItem(key));
  if (stored >= 65 && stored <= 650) range.value = stored;
  const update = (done = +range.value === stored) => {
    const length = Number(range.value),
      vertical = pic.naturalHeight > pic.naturalWidth && dim.w > dim.h;
    line.style.width = length + "px";
    pic.style.width = ((vertical ? dim.h : dim.w) * length) / 50 + "px";
    pic.style.height = ((vertical ? dim.w : dim.h) * length) / 50 + "px";
    const area = $("#paperArea");
    if (n.id === "gb-boe-1-1981" && src.startsWith("../")) {
      area.style.cssText =
        "position:relative;overflow:hidden;margin:auto;width:" +
        pic.style.width +
        ";height:" +
        pic.style.height;
      pic.style.cssText =
        "position:absolute;width:113%;height:169%;left:-6.5%;top:-34.5%;transform:rotate(22deg)";
    }
    message.textContent =
      (done ? "調整済み" : "調整中") +
      "　" +
      dim.w +
      " × " +
      dim.h +
      " mm　全体が収まらない場合はスクロールできます。";
  };
  range.oninput = () => update();
  pic.onload = () => update();
  $("#shorter").onclick = () => {
    range.stepDown();
    update();
  };
  $("#longer").onclick = () => {
    range.stepUp();
    update();
  };
  $("#applyLength").onclick = () => {
    stored = +range.value;
    sessionStorage.setItem(key, range.value);
    update(true);
  };
  update();
}
