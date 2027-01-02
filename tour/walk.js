import * as T from "./three/three.module.js";
import { dimensions } from "./measure.js";
const PI = Math.PI;
function paint(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d"));
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function parquet() {
  let seed = 55;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tex = paint(1024, 1024, (g) => {
    g.fillStyle = "#1c120e";
    g.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 32; j++)
      for (let i = -1; i < 4; i++) {
        const x = 256 * i + (j % 4) * 64,
          y = j * 32;
        g.fillStyle = `hsl(${25 + random() * 6} 39% ${20 + random() * 14}%)`;
        g.fillRect(x, y, 255, 31);
        for (let l = 0; l < 55; l++) {
          g.fillStyle = random() > 0.5 ? "#00000012" : "#fff2c80b";
          g.fillRect(
            x + random() * 100,
            y + random() * 31,
            random() * 155,
            0.7,
          );
        }
      }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}
export function walk(
  el,
  notes,
  c,
  open,
  select,
  r,
  drawMap,
  onWalk,
  onImage,
  layout,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.006, 52),
    canvas = renderer.domElement,
    loader = new T.TextureLoader();
  el.replaceChildren(canvas);
  renderer.setPixelRatio(Math.min(2, Math.max(1.25, devicePixelRatio)));
  canvas.setAttribute(
    "aria-label",
    "展示ケース。ドラッグで見回し、ケースを選択して鑑賞できます。",
  );
  scene.background = new T.Color("#162722");
  scene.fog = new T.FogExp2("#10231f", 0.044);
  camera.rotation.order = "YXZ";
  const material = (color, shininess = 12) =>
    new T.MeshPhongMaterial({
      color,
      shininess,
      specular: shininess > 30 ? 0xc69a64 : 0x29201a,
    });
  const brass = material("#cc9b4d", 52),
    dark = material("#40281c"),
    trim = material("#22443e"),
    wall = material("#19544f"),
    ivory = material("#ead9b1"),
    marble = material("#b6a483"),
    rug = material("#6d2623"),
    light = new T.MeshBasicMaterial({ color: "#fff2bb" });
  const floor = new T.MeshPhongMaterial({
    map: parquet(),
    shininess: 50,
    specular: 0x41291c,
  });
  const box = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  function obj(parent, geo, m, x, y, z, w, h, d = 1) {
    const a = new T.Mesh(geo, m);
    a.position.set(x, y, z);
    a.scale.set(w, h, d);
    parent.add(a);
    return a;
  }
  const block = (p, m, ...args) => obj(p, box, m, ...args);
  const image = (p, map, x, y, z, w, h) =>
    obj(
      p,
      plane,
      new T.MeshBasicMaterial({ map, transparent: true }),
      x,
      y,
      z,
      w,
      h,
    );
  function label(p, lines, y, z, w, h) {
    const tex = paint(1024, 256, (g) => {
      g.fillStyle = "#17221d";
      g.fillRect(0, 0, 1024, 256);
      g.strokeStyle = "#d8af67";
      g.lineWidth = 6;
      g.strokeRect(7, 7, 1010, 242);
      g.textAlign = "center";
      g.fillStyle = "#f6e6c3";
      g.font = "52px serif";
      g.fillText(lines[0], 512, 110, 955);
      g.font = "36px serif";
      g.fillStyle = "#deb87d";
      g.fillText(lines[1], 512, 186, 960);
    });
    return image(p, tex, 0, y, z, w, h);
  }
  const glow = paint(256, 256, (g) => {
    const gradient = g.createRadialGradient(128, 128, 2, 128, 128, 127);
    gradient.addColorStop(0, "#ffdf8b96");
    gradient.addColorStop(1, "#ffd69800");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 256, 256);
  });
  const cone = paint(320, 512, (g) => {
    for (let y = 0; y < 512; y++) {
      const w = 30 + y * 0.33,
        grad = g.createLinearGradient(160 - w, y, 160 + w, y);
      grad.addColorStop(0, "#ffde9b00");
      grad.addColorStop(0.5, "rgba(255,225,155," + 0.55 * (1 - y / 512) + ")");
      grad.addColorStop(1, "#ffde9b00");
      g.fillStyle = grad;
      g.fillRect(0, y, 320, 1);
    }
  });
  scene.add(new T.HemisphereLight(0xfff2d7, 0xaf9177, 1.35));
  const sun = new T.DirectionalLight(0xffe7ba, 1.18);
  sun.position.set(3, 7, 4);
  scene.add(sun);
  // Architecture uses metres, independently of the banknote dimensions.
  const pitch = 2.28,
    depth = 3 * pitch,
    edge = 2.18,
    height = 3.24,
    rail = 1.42;
  const paperX = -0.142,
    highlights = new Map(),
    activeBrass = new T.MeshBasicMaterial({ color: 0x973930 });
  const cases = new Map(),
    markers = new Map(),
    paperSizes = new Map();
  const galleryAt = (z) =>
    T.MathUtils.clamp(Math.floor((depth / 2 - z) / depth), 0, count - 1);
  const count = layout.rooms.length,
    groups = new Map(),
    targets = new Map();
  const placements = [];
  for (const group of layout.cases) {
    const max = Math.max(
      ...group.indices.map((k) => {
        const dim = dimensions(c, notes[k]);
        return dim ? Math.min(0.31, Math.max(dim.w, dim.h) / 1000) : 0.16;
      }),
    );
    const spacing = Math.max(0.206, max + 0.048);
    const width = Math.max(0.355, spacing * group.indices.length + 0.037);
    for (const k of group.indices)
      placements[k] = {
        side: group.index % 2 ? 1 : -1,
        z:
          -group.room * depth - (group.index % layout.perRoom >= 2 ? pitch : 0),
        group,
        spacing,
        width,
        slot:
          paperX + spacing * (k - group.start - (group.indices.length - 1) / 2),
      };
  }
  const locationOf = (i) => placements[i];
  let dead = false,
    dirty = true,
    index = 0;
  function ports(parent, j, z) {
    const group = new T.Group();
    parent.add(group);
    group.position.set(0, 0, z);
    const routes =
      r.id === "soviet-successors"
        ? notes.map((n) => c.rooms.find((x) => x.id === "nation-" + n.country))
        : c.rooms
            .filter((x) => x.group === r.group && x.id !== r.id)
            .slice(0, 3);
    const departures = [...new Set(routes.filter(Boolean))].slice(0, 3);
    if (!departures.length) return;
    for (const [k, room] of departures.entries()) {
      const plinth = new T.Group();
      group.add(plinth);
      plinth.position.set((k - (departures.length - 1) / 2) * 1.11, 0, 0);
      block(plinth, brass, 0, 0.64, 0, 1.085, 0.355, 0.15);
      const plate = label(
        plinth,
        [room.title, "入室   →"],
        0.64,
        0.084,
        1.04,
        0.325,
      );
      plate.userData.room = room.id;
      targets.set("to" + j + "-" + k, plate);
    }
  }
  // One scene unit is a metre. The glass, recess, paper and label have separate depths.
  const wood = paint(512, 512, (g) => {
    let seed = 31;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 512; i++) {
      g.fillStyle =
        "hsl(22,34%," + (17 + rand() * 3 + Math.sin(i / 15) * 1.2) + "%)";
      g.fillRect(i, 0, 1, 512);
    }
    for (let i = 0; i < 700; i++) {
      const x = rand() * 512,
        y = rand() * 512;
      g.fillStyle = rand() < 0.5 ? "#edbc7812" : "#10070719";
      g.fillRect(x, y, rand() * 1.6, rand() * 105);
    }
  });
  const walnut = new T.MeshBasicMaterial({ map: wood });
  const surface = paint(512, 512, (g) => {
    g.fillStyle = "#1b332f";
    g.fillRect(0, 0, 512, 512);
    let seed = 57;
    for (let y = 0; y < 512; y++) {
      seed = (seed * 16807) % 2147483647;
      g.fillStyle = "rgba(192,180,120," + (seed % 100) / 2400 + ")";
      g.fillRect(0, y, 512, 1);
      for (let x = 0; x < 512; x += 3) {
        seed = (seed * 16807) % 2147483647;
        g.fillStyle = "rgba(231,225,181," + (seed % 100) / 1400 + ")";
        g.fillRect(x, y, 1, 1);
      }
    }
  });
  surface.wrapS = surface.wrapT = T.RepeatWrapping;
  surface.repeat.set(4, 5);
  const linen = new T.MeshBasicMaterial({ map: surface }),
    bronze = new T.MeshBasicMaterial({ color: 0x927449 }),
    rim = new T.MeshBasicMaterial({ color: 0x34403b });
  const felt = paint(1024, 768, (g) => {
    const grad = g.createRadialGradient(512, 130, 10, 512, 160, 765);
    grad.addColorStop(0, "#fbf1d7");
    grad.addColorStop(0.68, "#c7bba0");
    grad.addColorStop(1, "#948770");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 1024; i += 3) {
      g.fillStyle = "#4b34240b";
      g.fillRect(i, 0, 1, 768);
      g.fillRect(0, i, 1024, 1);
    }
    for (let i = 0; i < 55; i++) {
      g.strokeStyle = "rgba(49,30,18," + 0.044 * Math.exp(-i / 13) + ")";
      g.strokeRect(i, i, 1024 - i * 2, 768 - i * 2);
    }
  });
  const sheen = paint(512, 512, (g) => {
    const grad = g.createLinearGradient(0, 0, 512, 210);
    for (const [n, a] of [
      [0, 0.2],
      [0.22, 0.055],
      [0.225, 0.012],
      [0.62, 0.01],
      [0.65, 0.07],
      [0.83, 0.014],
      [0.95, 0.04],
      [1, 0.16],
    ])
      grad.addColorStop(n, "rgba(218,246,248," + a + ")");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    g.lineWidth = 3;
    g.strokeStyle = "#c5e6de99";
    g.strokeRect(2, 2, 508, 508);
  });
  const shadow = paint(256, 160, (g) => {
    g.fillStyle = "#1a130c99";
    g.shadowColor = "#39231388";
    g.shadowBlur = 9;
    g.fillRect(10, 10, 236, 140);
  });
  const foil = new T.MeshBasicMaterial({
    color: 0xe0faff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  function cabinet(parent, group) {
    const p = new T.Group(),
      { side, z, width } = locationOf(group.start);
    parent.add(p);
    p.position.set(side * edge, 0, z);
    p.rotation.y = (-side * PI) / 2;
    const y = rail,
      x = paperX;
    block(p, linen, 0, height / 2, -0.04, pitch, height, 0.08);
    image(p, cone, 0, 1.74, 0.004, 1.96, 1.78);
    block(p, walnut, 0, 0.415, 0.035, pitch, 0.83, 0.07);
    for (const cx of [-0.75, 0, 0.75]) {
      block(p, dark, cx, 0.415, 0.074, 0.678, 0.595, 0.01);
      block(p, walnut, cx, 0.415, 0.083, 0.631, 0.548, 0.012);
    }
    for (const h of [0.075, 0.8, 0.851])
      block(p, dark, 0, h, 0.065, pitch, 0.06, 0.09);
    block(p, bronze, 0, 0.872, 0.113, pitch, 0.007, 0.009);
    for (const cx of [-0.96, 0.96])
      block(p, bronze, cx, 1.94, 0.008, 0.005, 2.1, 0.01);
    // Recessed lighting rail and floor-side skirting.
    block(p, rim, 0, 2.66, 0.115, 0.72, 0.052, 0.192);
    block(p, bronze, 0, 2.66, 0.21, 0.735, 0.035, 0.015);
    block(p, light, 0, 2.631, 0.107, 0.65, 0.006, 0.114);
    const cabinetWidth = width + 0.41;
    const plaqueX = x + width / 2 + 0.185;
    const theme = banknoteCases.title(r.id, notes, group);
    label(
      p,
      [
        "ケース " + (group.index + 1) + "　 /　" + group.indices.length + " 点",
        theme,
      ],
      1.913,
      0.016,
      1.04,
      0.26,
    );
    block(p, walnut, 0, rail, 0.012, cabinetWidth, 0.5, 0.024);
    block(p, rim, 0, rail, 0.026, cabinetWidth - 0.05, 0.386, 0.009);
    block(p, walnut, 0, rail, 0.033, cabinetWidth - 0.064, 0.37, 0.006);
    for (const s of [-1, 1])
      block(
        p,
        bronze,
        0,
        rail + s * 0.235,
        0.026,
        cabinetWidth - 0.01,
        0.002,
        0.004,
      );
    const shade = image(p, shadow, x, y - 0.009, 0.037, width + 0.04, 0.31);
    shade.material.opacity = 0.65;
    // One continuous glazed opening. Each paper keeps its own physical dimensions.
    block(p, rim, x, y + 0.137, 0.078, width + 0.006, 0.012, 0.108);
    block(p, rim, x, y, 0.054, width, 0.264, 0.04);
    image(p, felt, x, y, 0.075, width - 0.023, 0.242).material.transparent =
      false;
    for (const s of [-1, 1]) {
      block(
        p,
        bronze,
        x + s * (width / 2 - 0.007),
        y,
        0.096,
        0.009,
        0.258,
        0.056,
      );
      block(p, rim, x, y + s * 0.125, 0.096, width - 0.02, 0.008, 0.056);
      block(p, bronze, x, y + s * 0.13, 0.097, width, 0.003, 0.06);
      block(
        p,
        foil,
        x + s * (width / 2 - 0.012),
        y,
        0.127,
        0.002,
        0.242,
        0.004,
      );
      for (const sy of [-1, 1]) {
        block(
          p,
          bronze,
          x + s * (width / 2 - 0.016),
          y + sy * 0.116,
          0.131,
          0.009,
          0.009,
          0.004,
        );
        block(
          p,
          rim,
          x + s * (width / 2 - 0.016),
          y + sy * 0.116,
          0.1335,
          0.005,
          0.001,
          0.0008,
        );
      }
    }
    block(p, light, x, y + 0.119, 0.102, width - 0.033, 0.002, 0.028);
    block(p, foil, x, y + 0.109, 0.13, width - 0.054, 0.001, 0.002);
    const glass = image(p, sheen, x, y, 0.128, width - 0.021, 0.244);
    glass.material.depthWrite = false;
    glass.renderOrder = 5;
    const paintLabel = paint(900, 900, (g) => {
      g.fillStyle = "#eee7d5";
      g.fillRect(0, 0, 900, 900);
      g.fillStyle = "#876125";
      g.font = "bold 40px serif";
      g.fillText(theme, 50, 76, 800);
      group.indices.forEach((i, j) => {
        const n = notes[i],
          top = 135 + 247 * j;
        g.fillStyle = "#876125";
        g.fillRect(50, top - 20, 800, 2);
        g.fillStyle = "#203d35";
        g.font = "bold 37px serif";
        g.fillText(
          String(i + 1).padStart(2, "0") + "　" + n.title,
          50,
          top + 32,
          800,
        );
        g.fillStyle = "#6a5434";
        g.font = "30px sans-serif";
        g.fillText(
          [n.country, n.year].filter(Boolean).join("　"),
          50,
          top + 77,
          800,
        );
        g.fillStyle = "#28382f";
        g.font = "31px serif";
        let line = "",
          row = 0;
        for (const ch of c.reading(n)) {
          if (g.measureText(line + ch).width > 794) {
            if (row === 2) {
              line = line.slice(0, -1) + "…";
              break;
            }
            g.fillText(line, 50, top + 125 + row * 39);
            line = "";
            row++;
          }
          line += ch;
        }
        g.fillText(line, 50, top + 125 + row * 39);
      });
    });
    block(p, rim, plaqueX, y, 0.025, 0.25, 0.25, 0.05);
    image(p, paintLabel, plaqueX, y, 0.051, 0.248, 0.248);
    for (const i of group.indices) picture(p, i);
  }
  function picture(p, k) {
    const n = notes[k],
      y = rail,
      { slot: x, spacing } = locationOf(k);
    const dim = dimensions(c, n),
      front = c.plate(n),
      back = c.plate(n, "back");
    const tag = paint(512, 84, (g) => {
      g.fillStyle = "#544635";
      g.font = "bold 46px serif";
      g.textAlign = "center";
      g.fillText(
        String(k + 1).padStart(2, "0") +
          "　" +
          (dim ? dim.w + " × " + dim.h + " mm" : "寸法未確認"),
        256,
        57,
        488,
      );
    });
    image(p, tag, x, y - 0.096, 0.076, 0.112, 0.018);
    const pointer = block(
      p,
      activeBrass,
      x,
      y - 0.108,
      0.077,
      0.089,
      0.002,
      0.001,
    );
    highlights.set(k, pointer);
    pointer.visible = k === index;
    const paper = new T.Group();
    paper.visible = false;
    paper.position.set(x, y + 0.004, 0.083);
    p.add(paper);
    // Small transparent conservation corners in front of the paper.
    for (const side of [-1, 1])
      for (const row of [-1, 1]) {
        block(
          paper,
          foil,
          side * 0.491,
          row * 0.46,
          0.0008,
          0.019,
          0.081,
          0.0003,
        );
        block(
          paper,
          foil,
          side * 0.48,
          row * 0.494,
          0.0008,
          0.041,
          0.012,
          0.0003,
        );
      }
    const placeholder = label(
      p,
      [
        front || back ? "図版を表示できません" : "図版未掲載",
        banknoteCases.motif(n, "front").split("、")[0] || "解説をご覧ください",
      ],
      y,
      0.084,
      0.202,
      0.051,
    );
    placeholder.position.x = x;
    placeholder.visible = !(front || back);
    const faces = [],
      cast = image(p, shadow, x, y + 0.002, 0.079, 0.1, 0.05);
    cast.renderOrder = -2;
    cast.visible = false;
    cast.material.opacity = 0.55;
    function showSide(rev = false) {
      const url = rev ? back : front || back;
      if (!url) return;
      const apply = (tex) => {
        if (dead || !p.parent?.parent) return;
        const aspect = tex.image.width / tex.image.height;
        let w = dim?.w / 1000 || Math.min(0.15, aspect * 0.095),
          h = dim?.h / 1000 || w / aspect;
        if (aspect < 1 && w > h) [w, h] = [h, w];
        const factor = Math.min(1, 0.31 / w, 0.192 / h);
        placeholder.visible = false;
        paper.visible = true;
        paper.scale.set(w * factor, h * factor, 1);
        paperSizes.set(k, [w * factor, h * factor]);
        if (k === index && view === "detail" && !inFlight)
          positionFor(index, view, false);
        cast.scale.set(w * factor * 1.1, h * factor * 1.16, 1);
        cast.visible = true;
        for (const face of faces) face.visible = face.material.map === tex;
        if (index === k) {
          canvas.dataset.size =
            dim && factor === 1 ? [dim.w, dim.h].join("x") : "reference";
          canvas.dataset.face = rev || !front ? "back" : "front";
          onImage("ready");
        }
        dirty = true;
      };
      function fail() {
        if (dead || !p.parent?.parent || activeFace !== url) return;
        cast.visible = paper.visible = false;
        placeholder.visible = true;
        if (k === index) {
          onImage("failed");
          if (view === "detail") positionFor(k, "case", false);
        }
        dirty = true;
      }
      const found = faces.find((a) => a.userData.url === url);
      if (found) {
        if (found.userData.failed) {
          fail();
          return;
        }
        if (found.material.map.image) apply(found.material.map);
        return;
      }
      const tex = loader.load(
        url,
        (t) => {
          if (activeFace === url) apply(t);
        },
        undefined,
        () => {
          art.userData.failed = true;
          fail();
        },
      );
      // The catalogue pound was photographed at an angle on a white sheet.
      // Map the four corners of the note onto the physical display surface.
      if (n.id === "gb-boe-1-1981" && url.startsWith("../")) {
        tex.matrixAutoUpdate = false;
        tex.matrix.set(0.814, -0.166, 0.176, 0.44, 0.543, 0.009, 0, 0, 1);
      }
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 8;
      const art = image(paper, tex, 0, 0, 0, 1, 1);
      art.renderOrder = -1;
      art.userData.url = url;
      art.visible = false;
      faces.push(art);
    }
    let activeFace = front || back;
    if (activeFace) showSide();
    cases.set(k, (rev) => {
      const requested = rev ? back : front || back;
      const failed = faces.findIndex(
        (a) => a.userData.url === requested && a.userData.failed,
      );
      if (failed >= 0 && k === index) {
        const [old] = faces.splice(failed, 1);
        paper.remove(old);
        old.material.map.dispose();
        old.material.dispose();
      }
      if (activeFace !== requested) paper.visible = cast.visible = false;
      activeFace = requested;
      if (!activeFace && k === index) onImage("none");
      showSide(rev);
    });
    const target = obj(
      p,
      plane,
      new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      x,
      y,
      0.085,
      spacing,
      0.28,
    );
    target.userData.k = k;
    targets.set(k, target);
    const group = layout.byNote[k];
    if (group.start !== k) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "room-pin";
    btn.hidden = true;
    btn.textContent = String(group.index + 1).padStart(2, "0");
    btn.setAttribute(
      "aria-label",
      "ケース " +
        (group.index + 1) +
        "　" +
        banknoteCases.title(r.id, notes, group) +
        " に近づく",
    );
    btn.onclick = () => select(group.indices.includes(index) ? index : k);
    el.append(btn);
    markers.set(k, btn);
  }
  function room(j) {
    const group = new T.Group(),
      z = -j * depth;
    groups.set(j, group);
    scene.add(group);
    block(group, floor, 0, -0.07, z, edge * 2, 0.14, depth);
    block(group, rug, 0, 0.006, z, 1.18, 0.008, depth);
    for (const x of [-0.56, -0.53, 0.53, 0.56])
      block(group, bronze, x, 0.011, z, 0.009, 0.002, depth);
    block(group, trim, 0, height, z, edge * 2, 0.04, depth);
    for (const x of [-2.1, -0.81, 0.81, 2.1])
      block(group, walnut, x, height - 0.105, z, 0.08, 0.2, depth);
    for (const t of [-pitch, 0, pitch]) {
      block(group, ivory, 0, 3.182, z + t, 1.52, 0.05, 2.17);
      block(group, light, 0, 3.15, z + t, 1.36, 0.03, 1.99);
      for (let k = -1; k <= 1; k++)
        block(group, bronze, k * 0.316, 3.128, z + t, 0.014, 0.014, 2);
      for (let k = -1; k <= 1; k++)
        block(group, walnut, 0, 3.115, z + t + k * 0.81, 1.49, 0.03, 0.019);
      for (const s of [-1, 1]) {
        const x = s * (edge - 0.046);
        block(
          group,
          walnut,
          x,
          height / 2,
          z + t - pitch / 2,
          0.15,
          height,
          0.115,
        );
        for (const h of [0.13, 0.86, 2.85, 3.02])
          block(group, bronze, x, h, z + t - pitch / 2, 0.172, 0.034, 0.15);
        block(
          group,
          walnut,
          s * (edge - 0.057),
          2.944,
          z + t,
          0.15,
          0.084,
          pitch,
        );
      }
    }
    for (const t of [-depth / 2 + 0.052, depth / 2 - 0.052]) {
      for (const side of [-1, 1]) {
        block(group, wall, side * 1.54, height / 2, z + t, 1.28, height, 0.097);
        block(group, walnut, side * 0.906, 1.24, z + t, 0.145, 2.48, 0.147);
        for (const h of [0.12, 2.354])
          block(group, bronze, side * 0.906, h, z + t, 0.181, 0.088, 0.185);
      }
      block(group, wall, 0, 2.835, z + t, 1.86, 0.81, 0.097);
      block(group, walnut, 0, 2.436, z + t, 2.06, 0.094, 0.205);
      block(group, bronze, 0, 2.39, z + t, 2.026, 0.015, 0.172);
      if ((j > 0 && t > 0) || (j < count - 1 && t < 0)) {
        const sign = label(
          group,
          [
            "第 " + (j + (t < 0 ? 2 : 0)) + " 室",
            t < 0 ? "次の展示へ" : "前の展示へ",
          ],
          2.75,
          z + t - Math.sign(t) * 0.079,
          1.16,
          0.29,
        );
        if (t > 0) sign.rotation.y = PI;
      }
    }
    if (j === 0 || j === count - 1) {
      for (const side of [-1, 1]) {
        if ((side === 1 && j !== 0) || (side === -1 && j !== count - 1))
          continue;
        const end = new T.Group();
        group.add(end);
        end.position.z = z + side * (depth / 2 - 0.11);
        end.rotation.y = side === 1 ? PI : 0;
        block(end, wall, 0, 1.6, 0, 4.38, 3.2, 0.1);
        label(
          end,
          [
            r.thesis || r.title,
            "第 " + (j + 1) + " 室　 /　全 " + notes.length + " 点",
          ],
          2.54,
          0.1,
          2.21,
          0.55,
        );
        const a = c.atlas[notes[layout.rooms[j][0]].id];
        if (side === -1) ports(end, j, 0.26);
        if (a) {
          const map = paint(1000, 480, () => {});
          image(end, map, 0, 1.65, 0.11, 2.05, 0.979);
          drawMap(map.image, a.year, new Map(a.names.map((n) => [n, true])))
            .then(() => {
              map.needsUpdate = true;
              dirty = true;
            })
            .catch(() => {});
          label(
            end,
            [a.year + " 年の境界", a.period],
            1.018,
            0.117,
            1.15,
            0.236,
          );
        }
      }
    }
    for (const side of [-1, 1])
      for (const t of [-pitch, 0, pitch]) {
        const shelf =
          layout.cases[
            j * layout.perRoom + (t < 0 ? 2 : 0) + (side > 0 ? 1 : 0)
          ];
        if (shelf?.room === j && (t === 0 || (t < 0 && layout.perRoom === 4))) {
          cabinet(group, shelf);
          continue;
        }
        const wallZ = z + t,
          p = new T.Group();
        group.add(p);
        p.position.set(side * edge, 0, wallZ);
        p.rotation.y = (-side * PI) / 2;
        block(p, linen, 0, height / 2, -0.04, pitch, height, 0.08);
        block(p, walnut, 0, 0.43, 0.04, pitch, 0.86, 0.08);
        block(p, bronze, 0, 0.87, 0.06, pitch, 0.015, 0.055);
        for (const cx of [-0.75, 0, 0.75]) {
          block(p, dark, cx, 0.415, 0.074, 0.678, 0.595, 0.01);
          block(p, walnut, cx, 0.415, 0.083, 0.631, 0.548, 0.012);
        }
        if (t === 0)
          label(
            p,
            [r.thesis || r.title, "第 " + (j + 1) + " 室"],
            1.48,
            0.026,
            1.18,
            0.29,
          );
        image(p, glow, 0, 1.98, 0.01, 1.8, 2.24);
      }
  }
  function disposeGroup(g) {
    scene.remove(g);
    for (const [key, a] of targets)
      if (a.userData.room && g.getObjectById(a.id)) targets.delete(key);
    g.traverse((o) => {
      if (
        o.material?.map &&
        [felt, shadow, sheen, glow, cone].includes(o.material.map)
      )
        o.material.dispose();
      if (
        o.material?.map &&
        ![surface, wood, felt, shadow, sheen].includes(o.material.map) &&
        o.material.map !== glow &&
        o.material.map !== cone &&
        o.material !== floor
      ) {
        o.material.map.dispose();
        o.material.dispose();
      }
      if (o.userData.k !== undefined) {
        highlights.delete(o.userData.k);
        targets.delete(o.userData.k);
        cases.delete(o.userData.k);
        markers.get(o.userData.k)?.remove();
        markers.delete(o.userData.k);
        paperSizes.delete(o.userData.k);
        o.material.dispose();
      }
    });
  }
  function nearby(j) {
    for (const [k, g] of groups)
      if (Math.abs(j - k) > 1) {
        disposeGroup(g);
        groups.delete(k);
      }
    for (let k = Math.max(0, j - 1); k <= Math.min(count - 1, j + 1); k++)
      if (!groups.has(k)) room(k);
  }
  let drag = null,
    keys = {},
    prev = 0,
    frame;
  let view = "case",
    inFlight = null,
    initialized = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function setView(next, j) {
    view = canvas.dataset.view = next;
    canvas.dataset.room = String(j + 1);
    onWalk(view === "aisle", j);
    for (const btn of markers.values()) btn.hidden = true;
    dirty = true;
  }
  function positionFor(k, mode, animate = true) {
    const a = locationOf(k),
      j = layout.byNote[k].room;
    const target = new T.PerspectiveCamera(),
      aspect = camera.aspect;
    target.fov = mode === "aisle" ? 68 : mode === "detail" ? 32 : 48;
    if (mode === "aisle") {
      target.position.set(0, 1.56, depth / 2 - 0.46 - j * depth);
      if (layout.rooms[j].length <= 3) target.lookAt(a.side * edge, rail, a.z);
      else target.lookAt(0, 1.36, target.position.z - 5);
    } else {
      const [w, h] = paperSizes.get(k) || [0.15, 0.088];
      const detail = mode === "detail",
        wide = mode === "overview";
      // Frame the object by moving the lens. Dimensions in the room stay constant.
      const margin = detail
        ? Math.min(0.29, (el.clientWidth < 480 ? 46 : 60) / el.clientHeight)
        : 0;
      const span = detail
        ? Math.max(w * 1.1, (h * aspect * 1.08) / (1 - margin))
        : wide
          ? Math.max(a.width + 0.46, 0.54 * aspect)
          : Math.max(a.width + 0.036, 0.3 * aspect);
      const dist =
        Math.max(
          0.074,
          span / (2 * aspect * Math.tan((target.fov * PI) / 360)),
        ) + (detail ? 0 : 0.039);
      const tx = wide ? 0 : detail ? a.slot : paperX;
      const x = a.side * (edge - 0.083),
        z = a.z + a.side * tx;
      const center = detail
        ? rail + 0.004 + margin * dist * Math.tan((target.fov * PI) / 360)
        : rail;
      target.position.set(
        x - a.side * dist,
        center + (detail ? 0 : dist * 0.06),
        z + (detail ? 0 : dist * 0.065) * a.side,
      );
      target.lookAt(x, center, z);
    }
    if (
      animate &&
      initialized &&
      !reduced.matches &&
      galleryAt(camera.position.z) === j &&
      camera.position.distanceTo(target.position) > 0.001
    ) {
      inFlight = {
        from: camera.position.clone(),
        rotation: camera.quaternion.clone(),
        fov: camera.fov,
        target,
        start: performance.now(),
        duration: camera.position.distanceTo(target.position) > 1 ? 520 : 330,
      };
    } else {
      inFlight = null;
      camera.position.copy(target.position);
      camera.quaternion.copy(target.quaternion);
      camera.fov = target.fov;
      camera.updateProjectionMatrix();
    }
    initialized = true;
    dirty = true;
  }
  function resize() {
    if (!el.clientWidth || !el.clientHeight) return;
    camera.aspect = el.clientWidth / el.clientHeight;
    renderer.setSize(el.clientWidth, el.clientHeight);
    if (initialized && view !== "aisle") positionFor(index, view, false);
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  function aisle() {
    const j = layout.byNote[index].room;
    nearby(j);
    setView("aisle", j);
    positionFor(index, view);
  }
  function go(k, mode = "case", back = false) {
    clear();
    if (k !== index) cases.get(index)?.(false);
    index = k;
    nearby(layout.byNote[k].room);
    for (const [i, mark] of highlights) mark.visible = i === k;
    canvas.dataset.case = String(layout.byNote[k].index + 1);
    canvas.dataset.members = layout.byNote[k].indices.join(",");
    setView(mode, layout.byNote[k].room);
    delete canvas.dataset.size;
    delete canvas.dataset.face;
    onImage("loading");
    // Refit only after starting the move, including for cached textures.
    positionFor(k, mode);
    cases.get(k)?.(back);
  }
  function roam() {
    if (view === "aisle" && !inFlight) return;
    inFlight = null;
    setView("aisle", galleryAt(camera.position.z));
    camera.fov = 68;
    camera.updateProjectionMatrix();
  }
  function pins() {
    const j = galleryAt(camera.position.z);
    const taken = [];
    for (const [k, btn] of markers) {
      const a = locationOf(k),
        pt = new T.Vector3(a.side * (edge - 0.15), rail + 0.37, a.z).project(
          camera,
        );
      const x = (el.clientWidth * (1 + pt.x)) / 2,
        y = Math.min(
          (el.clientHeight * (1 - pt.y)) / 2,
          (el.clientHeight *
            (1 -
              new T.Vector3(a.side * (edge - 0.15), rail, a.z).project(camera)
                .y)) /
            2 -
            38,
        );
      btn.hidden =
        layout.byNote[k].room !== j ||
        pt.z > 1 ||
        pt.z < 0 ||
        x < 23 ||
        x > el.clientWidth - 23 ||
        y < 46 ||
        (y < 78 && (x < 136 || x > el.clientWidth - 108)) ||
        y > el.clientHeight - 68 ||
        taken.some(
          ([px, py]) => Math.abs(x - px) < 46 && Math.abs(y - py) < 46,
        );
      if (!btn.hidden) {
        taken.push([x, y]);
        btn.style.left = x + "px";
        btn.style.top = y + "px";
        btn.setAttribute(
          "aria-current",
          String(layout.byNote[k] === layout.byNote[index]),
        );
      }
    }
  }
  function key(k, value) {
    keys[k] = value;
  }
  const keyboard = (ev) => {
    if (ev.type === "keyup") {
      key(ev.key.toLowerCase(), false);
      return;
    }
    if (
      !ev.ctrlKey &&
      !ev.metaKey &&
      !ev.altKey &&
      !c.modal.open &&
      !["INPUT", "SELECT"].includes(ev.target.tagName)
    )
      key(ev.key.toLowerCase(), ev.type === "keydown");
  };
  const clear = () => (keys = {});
  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", keyboard);
  window.addEventListener("blur", clear);
  canvas.onpointerdown = (ev) => {
    if (!ev.isPrimary || ev.button !== 0) return;
    canvas.setPointerCapture(ev.pointerId);
    drag = {
      x: ev.clientX,
      y: ev.clientY,
      yaw: camera.rotation.y,
      pitch: camera.rotation.x,
    };
  };
  canvas.onpointermove = (ev) => {
    if (!drag) return;
    if (
      !ev.isPrimary ||
      Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 7
    )
      return;
    drag.moved = true;
    roam();
    camera.rotation.y = drag.yaw - (ev.clientX - drag.x) * 0.005;
    camera.rotation.x = T.MathUtils.clamp(
      drag.pitch - (ev.clientY - drag.y) * 0.004,
      -0.85,
      0.85,
    );
    dirty = true;
  };
  canvas.onpointercancel = () => (drag = null);
  const ray = new T.Raycaster();
  function hit(x, y) {
    ray.setFromCamera({ x, y }, camera);
    const current = galleryAt(camera.position.z);
    return ray
      .intersectObjects([...targets.values()], false)
      .find(({ object: o }) =>
        o.userData.room
          ? current === count - 1
          : layout.byNote[o.userData.k].room === current,
      )?.object.userData;
  }
  canvas.onpointerup = (ev) => {
    if (!drag || !ev.isPrimary) return;
    const delta = drag.moved
      ? Infinity
      : Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y);
    drag = null;
    if (delta < 7) {
      const b = canvas.getBoundingClientRect(),
        i = hit(
          (2 * (ev.clientX - b.left)) / b.width - 1,
          1 - (2 * (ev.clientY - b.top)) / b.height,
        );
      if (i?.room) {
        location.hash =
          (c.d ? "#privateTour/" : "#tour/") +
          encodeURIComponent(i.room) +
          "/0/entry";
      } else if (i?.k != null) {
        clear();
        if (view === "aisle" || i.k !== index) select(i.k);
        else open(i.k);
      }
    }
  };
  function loop(time) {
    if (dead) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.085, (time - prev) / 1000);
    prev = time;
    if (inFlight) {
      const { from, rotation, fov, target, start, duration } = inFlight;
      const t = T.MathUtils.smoothstep(time, start, start + duration);
      camera.position.lerpVectors(from, target.position, t);
      camera.quaternion.slerpQuaternions(rotation, target.quaternion, t);
      camera.fov = T.MathUtils.lerp(fov, target.fov, t);
      camera.updateProjectionMatrix();
      dirty = true;
      if (t === 1) {
        inFlight = null;
        if (view === "detail") positionFor(index, view, false);
      }
    }
    const x = (keys.d ? 1 : 0) - (keys.a ? 1 : 0),
      z = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
    if ((x || z) && !c.modal.open) {
      roam();
      const p = camera.position,
        old = p.clone(),
        yaw = camera.rotation.y,
        step = ((Math.abs(p.x) > 1.64 ? 0.62 : 1.58) * dt) / Math.hypot(x, z);
      p.x = T.MathUtils.clamp(
        p.x + step * (x * Math.cos(yaw) + z * Math.sin(yaw)),
        0.24 - edge,
        edge - 0.24,
      );
      p.z = T.MathUtils.clamp(
        p.z + step * (z * Math.cos(yaw) - x * Math.sin(yaw)),
        depth / 2 - count * depth + 0.62,
        depth / 2 - 0.42,
      );
      if (
        Math.abs(p.x) > 0.64 &&
        Math.abs(
          p.z - Math.round((p.z - depth / 2) / depth) * depth - depth / 2,
        ) < 0.32
      ) {
        if (Math.abs(old.x) > 0.64) p.z = old.z;
        else p.x = old.x;
      }
      const j = galleryAt(p.z);
      if (Number(canvas.dataset.room) !== j + 1) {
        nearby(j);
        setView("aisle", j);
      }
      dirty = true;
    }
    if (dirty) {
      renderer.render(scene, camera);
      if (view === "aisle" && !inFlight) pins();
      dirty = false;
    }
  }
  frame = requestAnimationFrame(loop);
  return {
    goto: go,
    aisle,
    key,
    stop() {
      dead = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("keyup", keyboard);
      window.removeEventListener("blur", clear);
      for (const g of groups.values()) disposeGroup(g);
      for (const m of [
        wall,
        brass,
        dark,
        trim,
        ivory,
        marble,
        rug,
        light,
        floor,
      ])
        m.dispose();
      for (const m of [
        surface,
        felt,
        sheen,
        shadow,
        linen,
        rim,
        bronze,
        foil,
        wood,
        walnut,
      ])
        m.dispose();
      floor.map.dispose();
      activeBrass.dispose();
      cone.dispose();
      glow.dispose();
      box.dispose();
      plane.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
