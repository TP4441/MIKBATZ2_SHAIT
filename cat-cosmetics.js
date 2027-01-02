(() => {
  "use strict";
  // Dr. Cat cosmetics catalog, drawn as pixel art.
  // The base cat is the original 40x40 mascot sprite (assets/dr-gemma/idle.png)
  // without its clothes: head, paws and tail are the sprite's own pixels, and
  // only the fur under the coat was filled in. Every item is drawn on the same
  // 40x40 grid with the same outline color, so layers always line up.
  // One character = one pixel ("." = transparent). No image files.
  // Loaded lazily (see lazy-loader.js "cat" module) on shop intent / idle.

  const PALETTE = {
    // Colors of the original sprite
    k: "#1e2430", K: "#161b24", o: "#f49a42", O: "#d67226", c: "#fff4e4", C: "#fdc680",
    p: "#f594a6", g: "#68c27a", w: "#ffffff", W: "#dee6f0", s: "#b8c6d6",
    n: "#163a5f", b: "#2f6db2",
    // Added for items and backgrounds
    B: "#7db4e6", q: "#214f86", S: "#7a8ba0", d: "#4a5567", D: "#2f3848",
    r: "#d8433f", R: "#962a33", t: "#2fb5a5", T: "#1b7d78", u: "#a5e8dc",
    v: "#8656d6", V: "#5a35a0", x: "#c9adf5", y: "#facc15", Y: "#c0851a", l: "#fef3a5",
    m: "#9a5f35", M: "#643a21", e: "#e8b27c", G: "#33804b", a: "#a6e3a1",
    f: "#f97b2c", F: "#b9501a", h: "#f0568c", H: "#ffc2d6",
    A: "#e3eef7", E: "#c7dbea", J: "#a4c1d6", N: "#0f1830", Q: "#1b2950",
    i: "rgba(214,240,255,.42)", z: "rgba(17,22,31,.2)",
  };

  const GRID = 40;
  const CELL = 10;
  const HEADROOM = 3; // empty rows above the cat, so tall hats fit the frame

  // Rows of pixels placed at (x, y).
  const px = (x, y, rows) => ({ x, y, rows });
  // Filled rectangle.
  const box = (x, y, w, h, color) => ({ x, y, rows: Array(h).fill(color.repeat(w)) });
  // The same rows with other colors: tint(rows, { b: "r" }).
  const tint = (rows, map) => rows.map((row) => row.replace(/[a-zA-Z]/g, (ch) => map[ch] || ch));

  // Rasterizes pieces (later ones win) and emits one <path> per color.
  function draw(pieces, { clip = null, className = "" } = {}) {
    const cells = new Map();
    for (const piece of pieces) {
      piece.rows.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx += 1) {
          if (row[dx] === ".") continue;
          const key = `${piece.x + dx},${piece.y + dy}`;
          if (clip && !piece.over && !clip.has(key)) continue;
          cells.set(key, row[dx]);
        }
      });
    }
    const paths = new Map();
    for (let y = -HEADROOM; y < GRID; y += 1) {
      for (let x = 0; x < GRID; x += 1) {
        const color = cells.get(`${x},${y}`);
        if (!color) continue;
        let width = 1;
        while (x + width < GRID && cells.get(`${x + width},${y}`) === color) width += 1;
        paths.set(color, `${paths.get(color) || ""}M${x} ${y}h${width}v1h-${width}z`);
        x += width - 1;
      }
    }
    const body = [...paths].map(([color, d]) => `<path fill="${PALETTE[color]}" d="${d}"/>`).join("");
    const cls = className ? ` class="${className}"` : "";
    return `<g${cls} shape-rendering="crispEdges"><g transform="scale(${CELL})">${body}</g></g>`;
  }

  // ---- Base cat ----
  const HEAD = px(8, 5, [
    "....kk............kk....",
    "...kook..........kook...",
    "..kopook........koopok..",
    "..koppookkkkkkkkooppok..",
    ".kooppooooOooOooooppook.",
    ".kooooooooOooOooooooook.",
    "kooooooooooooooooooooook",
    "kOooooooooooooooooooooOk",
    "kOOoowKKoooooooowKKooOOk",
    "koooogKKoooooooogKKooook",
    "koooogggoooooooogggooook",
    "koopoooooocppcoooooopook",
    ".kooCCooockcckcoooCCook.",
    "..koooooocckkccooooook..",
    "...kkkkooooooooookkkk...",
  ]);
  const EARS = px(8, 5, HEAD.rows.slice(0, 5).map((row) => `${row.slice(0, 8)}........${row.slice(16)}`));
  const BODY = px(9, 20, [
    "...koooOOOOOOOOoook...",
    "..kooooooccccooooook..",
    ".koooooooccccoooooook.",
    ".kooooooccccccooooook.",
    "kooooooccccccccooooook",
    "kOOooooccccccccooooOOk",
    "koooooccccccccccoooook",
    "kOOoooccccccccccoooOk.",
    "koooooccccccccccooook.",
    "kooooooccccccccoooook.",
    ".koooooccccccccooook..",
    ".kkkkkoooccccoookkkkk.",
  ]);
  const TAIL = px(28, 27, [
    "....kkk.",
    "...kooOk",
    "..kooook",
    ".kooOook",
    "kkooook.",
    "kkkkk...",
  ]);
  const FEET = px(10, 32, [
    "kcccckkkkkkkkkkcccck",
    "kcccck........kcccck",
    ".kkkk..........kkkk.",
  ]);

  // Clothes are painted only inside the body outline.
  const BODY_MASK = new Set();
  for (const piece of [BODY, FEET]) {
    piece.rows.forEach((row, dy) => [...row].forEach((color, dx) => {
      if (color !== "." && color !== "k") BODY_MASK.add(`${piece.x + dx},${piece.y + dy}`);
    }));
  }

  const BASE_BACK = draw([box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"), TAIL, BODY, FEET], { className: "cat-base-back" });
  const BASE_HEAD = draw([HEAD], { className: "cat-base-head" });
  const BASE = BASE_BACK + BASE_HEAD;
  const CAT_EARS_SVG = draw([EARS], { className: "cat-ears" });

  // ---- Dog character (alternative main character) ----
  // Same 40x40 grid, same body/feet silhouette and matching eye/muzzle
  // placement, so clothes, hats, glasses and fur colors line up cleanly.
  // Fur letters are the cat's (o/O/c/C), so fur-color items repaint the dog
  // too; the dark brown floppy ears (M/m) stay brown under every fur color.
  const DOG_HEAD = px(8, 5, [
    ".......kkkkkkkkkk.......",
    ".....kkooooccooookk.....",
    "kMMMMoooooccccoooooMMMMk",
    "kmMMMooooooccooooooMMMmk",
    "kmMMMooooooccooooooMMMmk",
    "kmMMMooooooccooooooMMMmk",
    "kmMMMoOOoooccoooOOoMMMmk",
    "kmMMMowKoooccooowKoMMMmk",
    "kmMMMoKKoooccoooKKoMMMmk",
    "kmMMMoooccccccccoooMMMmk",
    "kmMMMoCCcccKKKccCCoMMMmk",
    "kMMMMoooccKKKKccoooMMMMk",
    ".kMMMoooccckkcccoooMMMk.",
    "..kMMooocccppcccoooMMk..",
    "...kk.kkkccppcckkk.kk...",
  ]);
  const DOG_TAIL = px(28, 19, [
    "........kk",
    ".......kcck",
    "......koook",
    ".....kooook",
    "....koooOk.",
    "...koooOk..",
    "..koooOk...",
    ".koooOk....",
    "koooOk.....",
    "kkkkk......",
  ]);
  // Collar sits at y=20 (top of the torso) so the dog's pink tongue stays visible.
  const DOG_COLLAR = px(11, 20, ["krrrrrrrrrrrrrrrrk"]);
  const DOG_TAG = px(18, 21, ["kyk", "yyl", ".Y."]);
  const DOG_BASE_BACK = draw(
    [box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"), DOG_TAIL, BODY, FEET],
    { className: "dog-base-back" });
  const DOG_BASE_HEAD = draw([DOG_HEAD, DOG_COLLAR, DOG_TAG], { className: "dog-base-head" });

  // ---- Panda character (alternative main character, daily-2 expansion) ----
  // Same 40x40 grid, same body/feet silhouette, centered around x=19.5 with
  // matching eye glints at (13,12)/(24,12) and nose at (19..20,15), so hats,
  // glasses, clothes and fur colors line up identically to cat and dog.
  // Main fur uses c/C so fur-color items tint the panda in their light tone;
  // round black ears, eye patches and feet (K) and the white belly (w) stay
  // unmistakably panda under every fur color.
  const PANDA_HEAD = px(8, 5, [
    ".kkkkk............kkkkk.",
    "kKKKKKk.kkkkkkkk.kKKKKKk",
    "kKKKKkkcccccccccckkKKKKk",
    ".kkkkcccccccccccccckkkk.",
    "..kcccccccccccccccccck..",
    "..kcccccccccccccccccck..",
    "..kccKKKKccccccKKKKcck..",
    "..kcKwKKKccccccKwKKKck..",
    "..kcKKKKKccccccKKKKKck..",
    "..kccKKKKccKKccKKKKcck..",
    "..kcCCcccccKKcccccCCck..",
    "...kccCCccckkcccCCcck...",
    "...kcccccckcckcccccck...",
    "....kcccccccccccccck....",
    ".....kkkkkkkkkkkkkk.....",
  ]);
  const PANDA_TAIL = px(29, 28, [
    ".kkk.",
    "kwwwk",
    "kwwwk",
    ".kkk.",
  ]);
  // Clean cream torso without cat-stripe speckles; white belly and black feet.
  const PANDA_BODY = px(BODY.x, BODY.y, tint(BODY.rows, { o: "c", O: "c", c: "w" }));
  const PANDA_FEET = px(FEET.x, FEET.y, tint(FEET.rows, { c: "K" }));
  const PANDA_BASE_BACK = draw(
    [box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"), PANDA_TAIL, PANDA_BODY, PANDA_FEET],
    { className: "panda-base-back" });
  // The same body without the panda's own white belly and black paws, for fur
  // colors that paint the whole body (bodyPaint).
  const PANDA_PLAIN_BACK = draw(
    [box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"), px(PANDA_TAIL.x, PANDA_TAIL.y, tint(PANDA_TAIL.rows, { w: "o", W: "O", c: "o" })), BODY, FEET],
    { className: "panda-base-back" });
  const PANDA_BASE_HEAD = draw([PANDA_HEAD], { className: "panda-base-head" });

  // ---- Item helpers ----
  const worn = (...pieces) => draw(pieces, { clip: BODY_MASK });
  const over = (piece) => ({ ...piece, over: true }); // may cross the body outline
  const free = (...pieces) => draw(pieces);
  const torso = (rows, y = 20) => px(9, y, rows);

  // Raised paw that holds an item at the cat's side.
  const ARM = px(3, 20, [
    ".kkkkkk.",
    "kccooooO",
    "kccoooOO",
    ".kkkkkk.",
  ]);

  // Open coat; the shirt (or the fur) shows through the front.
  // b = cloth, q = seams, B = lapels.
  const COAT_ROWS = [
    "bbbbbBBk......kBBbbbbb",
    "bbbbbBBk......kBBbbbbb",
    "bbbbbBBBk....kBBBbbbbb",
    "bbbbbqBBk....kBBqbbbbb",
    "bbbbqbBBk....kBBbqbbbb",
    "bbbbqbbBBk..kBBbbqbbbb",
    "bbbbqbbbBk..kBbbbqbbbb",
    "bbbbqbbbbk..kbqqqqbbbb",
    "bbbbqbbbbk..kbqbbqbbbb",
    "bbbbqbbbk....kqqqqbbbb",
    "bbbbbbbk......kbbbbbbb",
    "bbbbbbk........kbbbbbb",
  ];
  const PANTS_ROWS = [
    "bbbbbbbbbbqqbbbbbbbbbb",
    "bBBbbbbbbbqqbbbbbbbBBb",
    "bbbbbbbbbbqqbbbbbbbbbb",
    "bbbbbbbbbkkkkbbbbbbbbb",
  ];
  const cuffs = (row) => over(px(10, 32, [`k${row}kkkkkkkkkk${row}k`]));
  // A pair of shoes from one 8-pixel-wide shoe.
  const pair = (y, rows) => free(px(9, y, rows), px(23, y, rows));

  const sparkle = (x, y) => px(x, y, ["..l..", "..y..", "lywyl", "..y..", "..l.."]);
  const glint = (x, y) => px(x, y, [".y.", "yly", ".y."]);
  const heart = (x, y) => px(x, y, [
    ".kk.kk.",
    "kHhkhhk",
    "khhhhhk",
    ".khhhk.",
    "..khk..",
    "...k...",
  ]);

  // ---- Backgrounds (frame coordinates, not cat coordinates) ----
  const scene = (...pieces) => {
    const placed = pieces.map((piece) => ({ ...piece, y: piece.y - HEADROOM }));
    return `<g transform="translate(0 ${HEADROOM * CELL})">${draw(placed)}</g>`;
  };
  const tiles = (y, color) => [2, 10, 18, 26, 34].map((x) => box(x, y, 1, 3, color));

  const item = (id, slot, name, rarity, price, level, svg) => ({ id, slot, name, rarity, price, level, svg });

  // ---- Fur colors ----
  // A color item draws nothing of its own: it repaints the four fur letters of
  // the palette (o fur, O stripes, c muzzle/belly, C cheeks) pixel by pixel.
  const FUR_KEYS = new Map(["o", "O", "c", "C"].map((key) => [PALETTE[key], key]));
  const solid = (o, O, c, C) => {
    const colors = { o, O, c, C };
    return (key) => colors[key];
  };
  const furColor = (id, name, rarity, price, level, paint) =>
    ({ ...item(id, "color", name, rarity, price, level, ""), paint });

  // Lighter diagonal stripes over the gold fur.
  const goldBase = solid("#f2c230", "#c08a12", "#fff3c4", "#ffdd75");
  const goldShine = solid("#ffe98a", "#e3ae24", "#fffbe6", "#ffedae");
  const gold = (key, x, y) => ((x + y) % 11 < 2 ? goldShine : goldBase)(key);

  // Scattered stars over a night-sky coat.
  const nebula = solid("#4b3a8f", "#33276d", "#c3b4f0", "#8069c6");
  const galaxy = (key, x, y) => {
    const star = (key === "o" || key === "O") && (x * 7 + y * 11) % 17 === 0;
    return star ? ((x + y) % 4 ? "#ffffff" : "#fef3a5") : nebula(key);
  };

  // Horizontal bands from the ears (row 5) down to the feet.
  const banded = (height, bands) => (key, x, y) =>
    bands[Math.min(bands.length - 1, Math.max(0, Math.floor((y - 5) / height)))](key);
  const lava = banded(6, [
    solid("#7c1d1d", "#541313", "#f3c9bd", "#b8574a"),
    solid("#a9271f", "#771a17", "#fbd2bf", "#dd735c"),
    solid("#d9411e", "#a12c14", "#ffe0c2", "#f59a63"),
    solid("#f27a1a", "#bd5610", "#ffecc4", "#ffbb6a"),
    solid("#fbb414", "#c9850a", "#fff6c9", "#ffdb6b"),
  ]);
  const rainbow = banded(5, [
    solid("#ef4b4b", "#bd2f36", "#ffe3e3", "#ffaaaa"),
    solid("#fb8c2a", "#c9661a", "#ffedd9", "#ffc48a"),
    solid("#f7cf24", "#c29c10", "#fff8d1", "#ffe784"),
    solid("#4cbf63", "#31914a", "#e2f8e5", "#a4e5ae"),
    solid("#3f8fe8", "#2a68b8", "#e0efff", "#a3cbfa"),
    solid("#9a5fe0", "#723fb4", "#f0e5ff", "#c9a8f5"),
  ]);

  // Repaints the fur paths of an already drawn cat (never the background).
  function recolorFur(markup, paint) {
    return markup.replace(/<path fill="(#[0-9a-f]{6})" d="([^"]+)"\/>/g, (path, fill, d) => {
      const key = FUR_KEYS.get(fill);
      if (!key) return path;
      const paths = new Map();
      for (const match of d.matchAll(/M(\d+) (-?\d+)h(\d+)v1h-\d+z/g)) {
        const [x, y, length] = match.slice(1).map(Number);
        for (let start = x; start < x + length;) {
          const color = paint(key, start, y);
          let width = 1;
          while (start + width < x + length && paint(key, start + width, y) === color) width += 1;
          paths.set(color, `${paths.get(color) || ""}M${start} ${y}h${width}v1h-${width}z`);
          start += width;
        }
      }
      return [...paths].map(([color, runs]) => `<path fill="${color}" d="${runs}"/>`).join("");
    });
  }

  // ---- Eosinophilic Granuloma (fur color) ----
  // Black all over, except the paw of the character's own left hind leg (right
  // side of the picture), in bright pink.
  const GRANULOMA_FUR = solid("#2b2e3a", "#20222c", "#3b3f4e", "#343846");
  const granulomaBody = (key, x, y) =>
    (y >= FEET.y && x >= 25 && x <= 28 ? "#ff5fae" : GRANULOMA_FUR(key));

  // ---- Items spread over levels 1-10 ----
  // Rarity and price follow from the level, so every level opens something new.
  const LEVEL_TIERS = {
    1: ["common", 50], 2: ["common", 80], 3: ["rare", 150], 4: ["rare", 250], 5: ["epic", 400],
    6: ["epic", 550], 7: ["epic", 750], 8: ["legendary", 1000], 9: ["legendary", 1300], 10: ["legendary", 1600],
  };
  const tiered = (level, id, slot, name, svg) =>
    ({ ...item(id, slot, name, ...LEVEL_TIERS[level], level, svg), tiered: true });

  const flip = (row) => [...row].reverse().join("");
  // Left halves of 22-pixel-wide clothes rows.
  const halves = (rows) => rows.map((row) => row + flip(row));
  // Left halves that end at the middle of the cat (between columns 19 and 20).
  const sym = (y, rows) => {
    const width = Math.max(...rows.map((row) => row.length));
    return px(20 - width, y, halves(rows.map((row) => row.padStart(width, "."))));
  };
  // A piece and its mirror image on the other side of the cat.
  const both = (x, y, rows) => {
    const width = Math.max(...rows.map((row) => row.length));
    return [px(x, y, rows), px(40 - x - width, y, rows.map((row) => flip(row.padEnd(width, "."))))];
  };
  // Hides the part of a piece that the body covers.
  const behind = (piece) => over(px(piece.x, piece.y, piece.rows.map((row, dy) =>
    [...row].map((color, dx) => {
      const covered = [BODY, FEET].some(({ x, y, rows }) =>
        ((rows[piece.y + dy - y] || "")[piece.x + dx - x] || ".") !== ".");
      return covered ? "." : color;
    }).join(""))));
  // Cloak hanging behind the body; edges = left column of every row from y 20.
  const cloak = (cloth, fold, edges) => behind(sym(20, edges.map((left, i) =>
    (i === edges.length - 1 ? "k".repeat(20 - left)
      : `k${Array.from({ length: 19 - left }, (_, dx) => ((left + 1 + dx) % 3 ? cloth : fold)).join("")}`))));
  const bubble = (x, y, map = {}) => px(x, y, tint([".BBB.", "BwiiB", "BiiiB", "BiiBB", ".BBB."], map));
  const bigBubble = (x, y, map = {}) => px(x, y, tint([".BBBB.", "BwwiiB", "BwiiiB", "BiiiiB", "BiiiBB", ".BBBB."], map));
  const note = (x, y, color) => px(x, y, ["...kk.", `...k${color}k`, "...k.k", "...k..", ".kkk..", `k${color}${color}k..`, ".kk..."]);
  const TOXIC = { B: "G", i: "a" };
  // Dashed golden arc around the head and shoulders.
  const auraArc = () => {
    const cells = new Map();
    for (let step = 0; step < 720; step += 1) {
      const angle = (step * Math.PI) / 360;
      const x = Math.round(19.5 + 18.5 * Math.cos(angle));
      const y = Math.round(16.5 + 18.5 * Math.sin(angle));
      if (y < 25 && Math.floor(step / 24) % 3) cells.set(`${x},${y}`, box(x, y, 1, 1, Math.floor(step / 24) % 3 === 1 ? "y" : "l"));
    }
    return [...cells.values()];
  };

  const TIERED_ITEMS = [
    // fur colors
    { ...tiered(7, "color-monster", "color", "ירוק מפלצת", ""), paint: solid("#58b368", "#357a44", "#d8f3c5", "#8fd694") },

    // hats
    tiered(1, "hat-headlamp", "hat", "פנס ראש", CAT_EARS_SVG + free(
      sym(9, ["kkkkkkkkkkkk", "kDDDDDDDDDDD", "kkkkkkkkkkkk"]),
      sym(6, [".kkkk", "kdddd", "kdlll", "kdlww", "kdlll", "kdddd", ".kkkk"]),
      box(19, 2, 2, 3, "l"), ...both(13, 2, ["l..", ".l.", "..l"]))),
    tiered(2, "hat-beanie", "hat", "כובע צמר", free(
      sym(-2, [".kk", "kuu", "kuw"]),
      sym(1, [
        ".......kkkkk", ".....kkttttt", "...kkttttutt", "..kttutttttt", ".kttttttuttt", ".kttuttttttt",
        "kkkkkkkkkkkk", "kTuTuTuTuTuT", "kTuTuTuTuTuT", "kkkkkkkkkkkk",
      ]))),
    tiered(4, "hat-ears", "hat", "קשת אוזני ארנב", free(
      ...both(13, -3, [
        ".kkk..", "kwwwk.", "kwHwk.", "kwHwk.", "kwHHwk", ".kwHwk", ".kwHwk", ".kwHwk", ".kwwwk", ".kkkkk",
      ]),
      sym(7, ["kkkkkk", "hhhhhh", "kkkkkk"]))),
    tiered(5, "hat-grad", "hat", "כובע סיום", free(
      sym(0, [
        "...............k", "............kkDD", ".........kkDDDDD", "......kkDDDDDDDD", "...kkDDDDDDDDDDD",
        "kkDDDDDDDDDDDDDD", "...kkDDDDDDDDDDD", "......kkDDDDDDDD", ".........kkDDDDD",
      ]),
      sym(8, ["kkkkkkk", "kdDDDDD", "kdDDDDD", ".kkkkkk"]),
      px(34, 5, ["yy", ".y", ".y", ".y", "yyy", "yYy", "yYy"]))),
    tiered(6, "hat-monster-horns", "hat", "קרני מפלצת", free(
      ...both(11, -2, [
        "kk......", "kek.....", "keek....", "keemk...", ".keeek..", ".kemeek.", "..keeemk", "...kmeek", "...keeek", "....kkkk",
      ]))),
    tiered(7, "hat-knight-helmet", "hat", "קסדת אביר", free(
      px(17, -3, ["..kkkkkkk..", ".krrrrrrRk.", "krrrrrrrRRk", "krrrRkkkRRk", "krrk...kRRk", ".kk.....kk."]),
      sym(1, [
        ".......kkkkk", ".....kksssss", "...kksssssWW", "..ksssssssWW", ".kssssssssWW", ".kssssssssWW", "ksssssssssWW",
        "kSSSSSSSSSSS", "kSySSySSySSy", "kkkkkkkkkkkk",
        "kssk......kW", "kssk......kW", "kssk......kk", "ksSk........", "kSSk........", ".kk.........",
      ]))),
    tiered(9, "hat-wizard", "hat", "כובע קוסם", free(
      px(6, -3, [
        "................kkkkk.......",
        "..............kkvvvVk.......",
        ".............kvvvvkkk.......",
        "............kvvvvVk.........",
        "...........kvvyvvVVk........",
        "..........kvvvvvvvVk........",
        ".........kvvvvvvvvVVk.......",
        "........kvvvvxvvvvvVVk......",
        ".......kvvvvvvvvvyvvVVk.....",
        "......kvvvvvvvvvvvvvVVVk....",
        ".....kvvvvvvvvvvvvvvvVVVk...",
      ])) + CAT_EARS_SVG + free(
      sym(8, ["....kyyyyyyyyy", ".kkkkyyyyyyyyy", "kvvvvvvvvvvvvv", ".kkkkkkkkkkkkk"]))),

    // glasses and face
    tiered(1, "glasses-safety", "glasses", "משקפי מגן", free(sym(11, [
      "kkkkkkkkkkkk", "kBiiiiiiiiii", "kBiwiiiiiiii", "kBwiiiiiiiii", "kBiiiiiiiiik", ".kBBBBBBBBk.", "..kkkkkkkk..",
    ]))),
    tiered(2, "glasses-heart", "glasses", "משקפי לב", free(
      box(8, 13, 24, 1, "k"), box(18, 14, 4, 1, "o"), heart(11, 12), heart(22, 12))),
    tiered(4, "glasses-loupes", "glasses", "לופות מנתח", free(
      ...both(8, 13, ["kk"]), box(18, 13, 4, 1, "k"),
      ...both(10, 11, [".kkkkkk.", "kwiiiiik", "kikkkkik", "kkDDDDkk", "kkDwBDkk", "kkDBBDkk", ".kkkkkk."]))),
    tiered(6, "glasses-star", "glasses", "משקפי כוכב", free(
      ...both(8, 13, ["kkk"]), box(18, 13, 4, 1, "k"),
      ...both(10, 10, [
        "....k....", "...klk...", "kkkylykkk", "kyyyyyyyk", ".kyyyyyk.", ".kyyyyyk.", "kyyykyyyk", "kkkk.kkkk",
      ]))),
    tiered(7, "glasses-knight-visor", "glasses", "מגן פנים של אביר", free(sym(11, [
      ".kkkkkkkkkkk", "kWWWssssssss", "ksssssssssss", "kskkkgkkkskk", "kskkkgkkkskk", "kSSSSSSSSSSS", ".kkkkkkkkkkk",
    ]))),
    tiered(8, "glasses-wizard-beard", "glasses", "זקן קוסם", free(sym(16, [
      "kWWwwk...", "kWwwwwk..", ".kWwwwwkk", ".kwWwwwww", "..kWwwwww", "..kwWwwWw", "...kWwwWw", "...kwWwww",
      "....kWwwW", "....kwWwW", ".....kWww", ".....kwWw", "......kWw", "......kwW", ".......kW", "........k",
    ]))),
    tiered(10, "glasses-monster-eye", "glasses", "עין שלישית", free(sym(5, [
      "...kkk", ".kkwww", "kwwwgg", "kwwgKK", "kwwgKK", "kwwwgg", ".kkwww", "...kkk",
    ]), box(19, 8, 1, 1, "w"))),

    // shirts
    tiered(1, "shirt-internal", "shirt", "חולצת סבב פנימית", worn(torso([
      "wwwwwwWWWWWWWWWWwwwwww",
      "wwwwwwwWWWWWWWWwwwwwww",
      "wwwwwwwwwwrwwwwwwwwwww",
      "wwwwwwwwwrwrwwwwwwwwww",
      "wwwwwwrwwrwrwwwrwwwwww",
      "wwrrrrwrrwwrwrrwrrrrww",
      "wwwwwwwwwwwwrwwwwwwwww",
      "wwwwwwwwwwwwwwwwwwwwww",
      "....WWWWWWWWWWWWWW....",
    ]))),
    tiered(2, "shirt-stripes", "shirt", "חולצת פסים", worn(torso([
      "wwwwwwqqqqqqqqqqwwwwww",
      "bbbbbbbbbbbbbbbbbbbbbb",
      "wwwwwwwwwwwwwwwwwwwwww",
      "bbbbbbbbbbbbbbbbbbbbbb",
      "wwwwwwwwwwwwwwwwwwwwww",
      "bbbbbbbbbbbbbbbbbbbbbb",
      "wwwwwwwwwwwwwwwwwwwwww",
      "bbbbbbbbbbbbbbbbbbbbbb",
      "....wwwwwwwwwwwwww....",
    ]))),
    tiered(3, "shirt-night", "shirt", "חולצת משמרת לילה", worn(torso([
      "NNNNNNQQQQQQQQQQNNNNNN",
      "NNNNNNNQQQQQQQQNNNNNNN",
      "NNNNlNNNNyyyNNNNNNwNNN",
      "NNNNNNNNyyNNNNNNNNNNNN",
      "NNwNNNNNyyNNNNNlNNNNNN",
      "NNNNNNNNyyNNNyNNNNNlNN",
      "NNNNNwNNNyyyyNNNNNNNNN",
      "NNNNNNNNNNNNNNNNwNNNNN",
      "....QQQQQQQQQQQQQQ....",
    ]))),
    tiered(4, "shirt-monster", "shirt", "חולצת מפלצת קרועה", worn(torso(halves([
      "TTTTTTttttt", "TTTTTTTtttt", "TTTTTwwwTTT", "TTTTTwKwTTT", "TTTTTTTTTTT",
      "TTTTTkkkkkk", "TTTTTkwkwkw", "TTTTTTTTTTT", "TT.TTT.TTTT", ".T..T...TT.",
    ])))),
    tiered(5, "shirt-hawaiian", "shirt", "חולצת הוואי", worn(torso([
      "ttttttTTTTTTTTTTtttttt",
      "ttattTTTTTTTTTTttthttt",
      "ttttthttttttttttthHhtt",
      "ttthHhtttattthtttttttt",
      "ttttttttthHhtttttatttt",
      "ttattthttttttthHhttttt",
      "ttttthHhtttttttttthttt",
      "tttttthttttatttttttttt",
      "....TTTTTTTTTTTTTT....",
    ]))),
    tiered(7, "shirt-knight-tabard", "shirt", "טבארד אביר", worn(torso(halves([
      "wwwwwwWWWWW", "wwwwwwwwwwr", "wwwwwwwwwwr", "wwwwwwrrrrr", "wwwwwwrrrrr",
      "wwwwwwwwwwr", "wwwwwwwwwwr", "wwwwwwwwwwr", "yyyyyyyyyyy",
    ])))),
    tiered(9, "shirt-wizard", "shirt", "טוניקת קוסם", worn(torso([
      "vvvvvvVVVVVVVVVVvvvvvv",
      "vvxvvvvVVVVVVVVvvvvvvv",
      "vvvvvvvvvvyyvvvvvvvvvv",
      "vvvyvvvvvyyyyvvvvxvvvv",
      "vvvvvvvvvvyyvvvvvvvvvv",
      "vvvvvxvvvvvvvvvvvvyvvv",
      "yyyyyyyyyyyyyyyyyyyyyy",
      "vvvvvvvvvvvvvvvvvvvvvv",
      "....VVVVVVVVVVVVVV....",
    ]))),

    // pants
    tiered(1, "pants-cargo", "pants", "מכנסי דגמ״ח", worn(torso(halves([
      "MMMMMMMMMMy", "GGGGGGGGGGG", "GgggggGGGGG", "GgGGGgGGGGG", "GgggggGGGkk",
    ]), 27), cuffs("GGGG"))),
    tiered(2, "pants-sweat", "pants", "טרנינג", worn(torso(halves([
      "SSSSSSSSSSw", "sswssssssws", "sswssssssss", "sswssssssss", "sswsssssskk",
    ]), 27), cuffs("SSSS"))),
    tiered(3, "pants-pajama", "pants", "מכנסי פיג׳מה", worn(torso(halves([
      "xxxxxxxxxxx", "vvvyvvvvvvv", "vvyyyvvxvvv", "vvvyvvvvvvv", "vvvvvxvvvkk",
    ]), 27), cuffs("xxxx"))),
    tiered(5, "pants-knight", "pants", "מכנסי שריון", worn(torso(halves([
      "SSSSSSSSSSy", "SsSsSsSsSsS", "sSsSsSsSsSs", "SsSsSsSsSkk", "SSSSSSSSSkk",
    ]), 27), cuffs("SssS"))),
    tiered(6, "pants-monster", "pants", "מכנסי מפלצת", worn(torso(halves([
      "MMMMMMMMMMM", "mmMmmmmMmmm", "mmmmmMmmmmM", "mMmmmmmmMmm", "mm.mmMmm.kk",
    ]), 27), cuffs("m.Mm"))),
    tiered(8, "pants-wizard", "pants", "מכנסי קוסם", worn(torso(halves([
      "yyyyyyyyyyY", "VVVVVVVVVVV", "VVyVVVVxVVV", "VVVVVyVVVVV", "VVxVVVVVVkk",
    ]), 27), cuffs("yyyy"))),
    tiered(10, "pants-rainbow", "pants", "מכנסי קשת", worn(torso(halves([
      "rrrrrrrrrrr", "fffffffffff", "yyyyyyyyyyy", "ggggggggggg", "bbbbbbbbbkk",
    ]), 27), cuffs("vvvv"))),

    // coats
    tiered(2, "coat-pockets", "coat", "חלוק כיסים מלאים", worn(
      torso(tint(COAT_ROWS, { b: "w", B: "W", q: "w" })),
      px(12, 21, ["b.r", "b.r"]), px(25, 21, ["yyy", "yYy"]),
      ...both(11, 23, ["sssss", "sWWWs", "sssss"]),
      ...both(10, 27, ["SSSSSS", "sWWWWs", "sWWWWs", "ssssss"]))),
    tiered(3, "coat-teal", "coat", "חלוק טורקיז", worn(
      torso(tint(COAT_ROWS, { b: "t", B: "u", q: "T" })),
      px(12, 24, [".w.", "www", ".w."]), px(23, 26, ["y.w"]))),
    tiered(4, "coat-long", "coat", "חלוק ארוך", worn(
      torso(tint(COAT_ROWS, { b: "w", B: "W", q: "s" })),
      px(12, 23, [".r.", "rrr", ".r."]),
      ...both(9, 30, ["kwwwwwwk", "kWWWWWWk", "kkkkkkkk"]).map(over))),
    tiered(6, "coat-cape", "coat", "גלימת גיבור", worn(
      cloak("r", "R", [10, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 3, 3]),
      sym(20, ["rrrrrrry", "RRRRRRyl", "......Yy"]))),
    tiered(8, "coat-wizard", "coat", "גלימת קוסם", worn(
      cloak("V", "v", [10, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2]),
      torso(tint(COAT_ROWS, { b: "v", B: "x", q: "V" })),
      sym(20, [".k", "ky", "kY", ".k"]),
      px(12, 24, [".l.", "lll", ".l."]), px(26, 28, [".l.", "lll", ".l."]))),
    tiered(9, "coat-knight-armor", "coat", "שריון אביר", worn(
      cloak("r", "R", [10, 8, 7, 6, 6, 6, 5, 5, 5, 5, 4, 4, 4]),
      torso(tint(COAT_ROWS, { b: "s", B: "W", q: "S" })),
      sym(29, ["yyyyyyy..."]),
      sym(20, [".k", "ky", "kY", ".k"]),
      ...both(6, 19, [".kkkkkk.", "kWWssssk", "kWsssSSk", "kyyyyyYk", ".kkkkkk."]).map(over))),
    tiered(10, "coat-monster-wings", "coat", "כנפי מפלצת", worn(
      ...both(0, 10, [
        "kk..........",
        "kVk.........",
        "kVVkk.......",
        "kVvVVkk.....",
        "kVvvVVVkk...",
        "kVvvvVvVVkkk",
        "kVvvvVvvVVVV",
        "kVvvvVvvvVvv",
        "kVvvvVvvvVvv",
        "kVvvVvvvvVvv",
        "kVvvVvvvVvvv",
        "kVvkVvvvVvvv",
        "kVk.kVvkVvvv",
        "kk..kVk.kVvk",
        "....kk..kVk.",
        "........kk..",
      ]).map(behind))),

    // shoes
    tiered(1, "shoes-crocs-pink", "shoes", "קרוקס ורודים", free(...both(9, 31, [
      ".kkkkkk.", "khhhhhhk", "khRhRhhk", "khhRhRhk", "kHHHHHHk", ".kkkkkk.",
    ]))),
    tiered(3, "shoes-socks", "shoes", "גרבי דחיסה", free(...both(9, 29, [
      ".kkkkkk.", ".kBBBBk.", ".kbbbbk.", ".kBBBBk.", "kbbbbbbk", "kBBBBBBk", ".kkkkkk.",
    ]))),
    tiered(4, "shoes-running", "shoes", "נעלי ריצה", free(...both(9, 31, [
      ".kkkkkk.", "kfffwwFk", "kffwwfFk", "kfwwffFk", "kwwwwwwk", ".kkkkkk.",
    ]))),
    tiered(5, "shoes-slippers", "shoes", "נעלי בית", free(...both(9, 29, [
      ".kk..kk.", "kxxkkxxk", "kxxxxxxk", "kxKxxKxk", "kxxhhxxk", "kvvvvvvk", "kvvvvvvk", ".kkkkkk.",
    ]))),
    tiered(7, "shoes-monster-claws", "shoes", "טפרי מפלצת", free(...both(8, 30, [
      "..kkkkkk.", ".kGGGGGGk", ".kGgGGgGk", "kGGGGGGGk", "kGkGGkGGk", "kwkwwkwwk", ".k.kk.kk.",
    ]))),
    tiered(8, "shoes-wizard", "shoes", "נעלי קוסם מעוקלות", free(...both(6, 29, [
      ".kkk.......", "kyyk.......", "kkvk..kkkk.", ".kvkkkyyyyk", ".kvvvvvvxvk", "..kvvvvvvVk", "...kVVVVVVk", "....kkkkkk.",
    ]))),
    tiered(9, "shoes-knight-sabatons", "shoes", "מגפי אביר", free(...both(9, 29, [
      ".kkkkkk.", ".kWWssSk", ".kyyyyyk", ".kWsssSk", "kssssSSk", "kSsSsSSk", "kSSSSSSk", ".kkkkkk.",
    ]))),

    // items
    tiered(1, "item-backpack", "item", "תיק גב", free(
      ...both(4, 21, [
        "..kkkkkk", ".kbbbbbb", "kbbbbbbb", "kbBBBBbb", "kbBwwBbb", "kbBBBBbb", "kqqqqqqq", "kbbbbbbb", ".kkkkkkk",
      ]).map(behind),
      ...both(12, 21, ["qbq", "qbq", "qbq", "qyq", "qbq", "qbq", "qbq"]))),
    tiered(3, "item-book", "item", "ספר אנטומיה", free(
      px(0, 9, [
        "kkkkkkkk", "kRrrrrrk", "kRwwrwwk", "kRwwwwwk", "kRwwwwwk", "kRrwwwrk", "kRrrwrrk", "kRrrrrrk", "kRyyyyyk",
        "kRrrrrrk", "kwWWWWWk", "kkkkkkkk",
      ]), ARM)),
    tiered(4, "item-ivcoffee", "item", "קפה IV", free(
      box(0, -2, 1, 36, "k"), box(1, -2, 1, 36, "s"), box(2, -2, 1, 36, "k"),
      px(0, -3, ["kkkkkkkk", "ksssssSk", "kkkkkkSk"]),
      px(3, 0, [
        "...S...", ".kkkkk.", "kwwwwwk", "kmmmmmk", "kMMMMMk", "kMMwMMk", "kMwwwMk", "kMMwMMk", "kMMMMMk", ".kkMkk.",
      ]),
      box(6, 10, 1, 10, "M"), px(0, 34, ["kSkkSk", "k....k"]), ARM, px(6, 20, ["M", "W"]))),
    tiered(6, "item-headphones", "item", "אוזניות", free(
      sym(1, [
        "........kkkkkk", ".....kkkDDdddd", "....kDDDkkkkkk", "...kDDkk......", "..kDDk........", "..kDk.........",
        ".kDk..........", ".kDk..........", ".kDk..........",
      ]),
      ...both(5, 10, [".kkkk", "kDBBk", "kDBbk", "kDBbk", "kDBbk", "kDbbk", ".kkkk"]))),
    // Drawn on the left side so companions on the right never hide it.
    tiered(7, "item-monster-tail", "item", "זנב מפלצת", free(px(0, 17, [
      "...kk.......",
      "..kyyk......",
      ".kyyyyk.....",
      ".kkyykk.....",
      "..kGGk......",
      ".kkgGk......",
      "kykGgGk.....",
      ".kkGgGk.....",
      "..kGGgGk....",
      ".kkkGgGGk...",
      ".kykGGgGGk..",
      "..kkkGGgGGk.",
      "....kGGGgGGk",
      "....kkGGGgGk",
      ".....kkGGGGk",
      "......kkkkkk",
    ]))),
    tiered(9, "item-knight-sword-shield", "item", "חרב ומגן", free(
      px(3, -2, [".kk.", ...Array(18).fill("kWsk")]),
      px(1, 16, ["kkkkkkkk", "kyyyyyYk", "kkkkkkkk"]),
      px(3, 19, ["kmMk", "kmMk", "kmMk", "kmMk", "kmMk", "kyYk", ".kk."]), ARM,
      px(28, 19, [
        "kkkkkkkkkkk", "kyyyyyyyyyk", "kywwwrwwwyk", "kywwwrwwwyk", "kyrrrrrrryk", "kywwwrwwwyk", "kywwwrwwwyk",
        ".kywwrwwyk.", "..kywrwyk..", "...kyryk...", "....kkk....",
      ]))),
    tiered(10, "item-wizard-staff", "item", "מטה קסם", free(
      px(0, -3, [
        "....kkk....", "...kxxxk...", "..kxwwxvk..", ".kxwwxxvvk.", ".kxxxxxvvk.", "..kxxxvvk..", "...kvvvk...", "....kkk....",
      ]),
      box(4, 5, 1, 27, "k"), box(5, 5, 1, 27, "m"), box(6, 5, 1, 27, "k"), box(5, 14, 1, 18, "M"),
      px(3, 5, ["kyyyk", ".kkk."]), px(4, 32, ["kkk"]),
      glint(9, -1), glint(0, 7), ARM)),

    // backgrounds
    tiered(2, "bg-library", "bg", "ספרייה", scene(
      box(0, 0, 40, 40, "e"), box(0, 32, 40, 8, "m"), box(0, 31, 40, 1, "M"),
      box(0, 4, 10, 28, "M"), box(30, 4, 10, 28, "M"),
      ...[12, 20, 28].flatMap((y) => [box(0, y, 10, 1, "m"), box(30, y, 10, 1, "m")]),
      ...[
        [0, 5, "r.bbg.yy", "rrbbggyy"], [0, 13, "vv.ftt.b", "vvfftt.b"], [0, 21, "bb.t.vgg", "bbtttvgg"],
        [31, 5, "tt.vff.h", "ttvvff.h"], [31, 13, "g.yyr.tt", "ggyyrrtt"], [31, 21, ".hff.ybb", "hhffyybb"],
      ].map(([x, y, top, row]) => px(x, y, [top, row, row, row, row, row, row])),
      sym(0, ["....k", "....k", "...kG", "..kGg", ".kGgg", "kkkkk", "..lll"]))),
    tiered(3, "bg-lab", "bg", "מעבדה", scene(
      box(0, 0, 40, 40, "A"), box(0, 23, 40, 9, "E"), box(0, 32, 40, 8, "J"),
      ...tiles(33, "E"), ...tiles(37, "E"), box(0, 22, 40, 1, "S"), box(0, 23, 40, 1, "J"),
      px(1, 2, ["kkkkkkkk", "kwwwwwwk", "kwrSwwwk", "kwwSbSwk", "kwwwSwgk", "kwwyWwwk", "kkkkkkkk"]),
      px(31, 2, ["kkkkkkkk", "kwwwwwwk", "kwwwwrwk", "kwwywrwk", "kgwywrwk", "kgwywrwk", "kkkkkkkk"]),
      px(0, 13, ["..kkkk..", "..kiik..", "..kiik..", "..kiik..", ".kiiiik.", ".kaaaak.", "kagaaaak", "kaaagaak", "kkkkkkkk"]),
      px(32, 14, ["kikikik", "kikikik", "mmmmmmm", "kykhktk", "kykhktk", "kykhktk", "kykhktk", "mmmmmmm"]))),
    tiered(4, "bg-ambulance", "bg", "אמבולנס", scene(
      box(0, 0, 40, 40, "B"), box(0, 29, 40, 3, "g"), box(0, 32, 40, 8, "d"), box(0, 31, 40, 1, "k"),
      ...[1, 11, 21, 31].map((x) => box(x, 37, 6, 1, "w")),
      px(31, 2, ["...www..", ".wwwwww.", "wwwwwwww"]),
      box(0, 8, 31, 21, "w"), box(0, 7, 31, 1, "k"), box(31, 13, 9, 16, "w"), box(31, 12, 9, 1, "k"), box(30, 8, 1, 5, "k"),
      box(33, 14, 7, 6, "k"), box(34, 15, 6, 4, "A"), box(34, 15, 2, 1, "w"),
      box(0, 20, 40, 2, "r"), box(38, 23, 2, 2, "y"), box(0, 28, 40, 1, "k"),
      px(1, 10, ["..rr..", "..rr..", "rrrrrr", "rrrrrr", "..rr..", "..rr.."]),
      px(1, 4, [".kkkkk.", "krrkbbk", "krrkbbk"]),
      px(0, 25, [".kkkkk.", "kDDDDDk", "kDsssDk", "kDsssDk", "kDsssDk", "kDDDDDk", ".kkkkk."]),
      px(33, 25, [".kkkkk.", "kDDDDDk", "kDsssDk", "kDsssDk", "kDsssDk", "kDDDDDk", ".kkkkk."]))),
    tiered(5, "bg-beach", "bg", "חוף ים", scene(
      box(0, 0, 40, 18, "B"), box(0, 18, 40, 10, "b"), box(0, 28, 40, 12, "e"), box(0, 27, 40, 1, "w"),
      ...[[2, 20], [24, 20], [6, 24], [29, 25], [1, 25]].map(([x, y]) => box(x, y, 4, 1, "B")),
      px(2, 2, ["..yyyy..", ".yyyyyy.", "yyllyyyy", "yylyyyyy", "yyyyyyyy", "yyyyyyyy", ".yyyyyy.", "..yyyy.."]),
      ...Array.from({ length: 22 }, (_, i) => px(35 - Math.floor(i / 8), 9 + i, [i % 3 ? "kmmk" : "kMMk"])),
      px(28, 2, [
        "...kkkk.kkk.", ".kkGGGGkGGGk", "kGGggggGgggG", "kGkkkGgGgkkk", "kGk.kGgkGgGk", ".k..kGk.kGgG", "....kGk..kGk", ".....k....k.",
      ]),
      px(33, 7, ["MM.MM", "MM.MM"]),
      px(2, 32, ["..r..", "rrrrr", ".rrr.", ".r.r."]), px(34, 34, [".HH.", "HhHh", ".hh."]))),
    tiered(6, "bg-monster-cave", "bg", "מערת מפלצת", scene(
      box(0, 0, 40, 40, "D"), box(0, 32, 40, 8, "K"), box(0, 31, 40, 1, "d"),
      px(0, 0, [
        "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
        "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
        ".kkkk.kkkkkk.kkk..kkkk..kkkkkk.kkkkk.kkk",
        "..kk...kkkk...k....kk....kkkk...kkk...k.",
        "..kk....kk.........kk.....kk....kkk.....",
        "...k....kk.................k.....k......",
      ]),
      px(0, 21, [
        "...kk...", "..kttk..", "..ktuuk.", ".ktuutk.", ".ktuutk.", "ktuuuutk", "ktuuuutk", "ktuuuutk", "ktuuuutk", "kkkkkkkk",
      ]),
      px(32, 21, [
        "...kk...", "..kvvk..", ".kxxvk..", ".kvxxvk.", ".kvxxvk.", "kvxxxxvk", "kvxxxxvk", "kvxxxxvk", "kvxxxxvk", "kkkkkkkk",
      ]),
      px(1, 10, ["yy..yy", "yK..Ky"]), px(33, 9, ["gg..gg", "gK..Kg"]),
      px(2, 35, ["dddd"]), px(33, 37, ["dddd"]), px(18, 38, ["ddd"]))),
    tiered(8, "bg-knight-castle", "bg", "טירת אביר", scene(
      box(0, 0, 40, 32, "B"), box(0, 32, 40, 8, "g"), box(0, 31, 40, 1, "G"),
      px(15, 1, ["...www....", ".wwwwwwww.", "wwwwwwwwww"]),
      box(9, 17, 22, 14, "s"), ...[9, 13, 17, 21, 25, 29].map((x) => box(x, 15, 2, 2, "s")),
      ...[0, 31].flatMap((x) => [
        box(x, 12, 9, 19, "k"), box(x + 1, 12, 7, 19, "S"),
        px(x, 3, [
          "....yrr..", "....yrrr.", "....k....", "...krk...", "...krk...", "..krrRk..", ".krrrRRk.", ".krrrRRk.", "krrrrRRRk", "kkkkkkkkk",
        ]),
        px(x + 3, 15, [".k.", "kNk", "kyk", "kyk", "kkk"]),
        ...[[1, 14], [6, 21], [2, 24], [5, 27]].map(([dx, y]) => box(x + dx, y, 2, 1, "s")),
      ]),
      ...[[2, 35], [35, 34], [6, 38], [31, 37]].map(([x, y]) => px(x, y, ["G.G", ".G."])))),
    tiered(10, "bg-wizard-tower", "bg", "מגדל הקוסם", scene(
      box(0, 0, 40, 40, "Q"), box(0, 32, 40, 8, "M"), box(0, 31, 40, 1, "m"), box(0, 35, 40, 1, "m"),
      ...[[12, 2], [22, 5], [2, 15], [34, 16], [12, 9], [24, 1]].map(([x, y]) => box(x, y, 4, 1, "N")),
      px(0, 2, [
        "..kkkkk..", ".kbbbbbk.", "kbbllbbwk", "kbllbbbbk", "kbllbbbbk", "kbbllbbbk", "kwbbbbbbk", "kkkkkkkkk",
      ]),
      px(31, 2, [
        "..kkkkk..", ".kbbbbbk.", "kbwbbblbk", "kbbbbbbbk", "kbbblbbbk", "kwbbbbbwk", "kbbbbwbbk", "kkkkkkkkk",
      ]),
      ...[[1, { v: "v", x: "x" }], [33, { v: "t", x: "u" }]].map(([x, map]) =>
        px(x, 19, tint(["..kk..", "..mm..", "..kk..", ".kvvk.", "kvxvvk", "kvvvvk", "kvvvvk", ".kkkk."], map))),
      ...[0, 31].map((x) => px(x, 27, ["kkkkkkkkk", "kmmmmmmmk", "kkMMMMMkk", ".kMMMMMk."])),
      glint(12, 4), glint(25, 3), glint(3, 13), glint(34, 13))),

    // fx
    tiered(1, "fx-bubbles", "fx", "בועות סבון", draw([
      bigBubble(1, 3), bubble(33, 0), bigBubble(33, 13), bubble(1, 23), px(4, 14, [".B.", "BwB", ".B."]), px(34, 23, [".B.", "BwB", ".B."]),
    ], { className: "cat-anim-sparkle" })),
    tiered(2, "fx-notes", "fx", "תווי מוזיקה", draw([
      note(1, 2, "v"), note(33, 5, "h"), note(1, 21, "t"), note(34, 17, "y"),
    ], { className: "cat-anim-sparkle" })),
    tiered(3, "fx-confetti", "fx", "קונפטי", draw([
      ...[
        [2, 0, "r"], [15, -2, "t"], [32, -1, "b"], [5, 8, "y"], [34, 9, "g"], [1, 14, "v"], [35, 18, "h"], [3, 21, "f"], [1, 30, "b"],
      ].map(([x, y, color], i) => px(x, y, (i % 2 ? [".##", "##."] : ["##.", ".##"]).map((row) => row.replace(/#/g, color)))),
      ...[[7, 2, "h"], [24, -1, "y"], [36, 4, "r"], [1, 5, "g"], [33, 14, "f"], [5, 17, "t"], [37, 23, "v"], [5, 26, "r"]]
        .map(([x, y, color]) => box(x, y, 2, 2, color)),
    ], { className: "cat-anim-sparkle" })),
    tiered(5, "fx-monster-toxic", "fx", "בועות רעילות", draw([
      bubble(1, 1, TOXIC), bigBubble(33, 3, TOXIC), bubble(34, 16, TOXIC), bigBubble(1, 19, TOXIC),
      px(4, 9, [".G.", "GaG", ".G."]), px(2, 28, [".G.", "GaG", ".G."]), px(33, 23, ["GG", "GG"]),
    ], { className: "cat-anim-sparkle" })),
    tiered(8, "fx-knight-aura", "fx", "הילת זהב", draw([
      ...auraArc(), glint(0, 27), glint(36, 24),
    ], { className: "cat-anim-sparkle" })),
    tiered(9, "fx-wizard-magic", "fx", "ניצוצות קסם", draw([
      ...[[2, 1], [33, 6], [1, 20]].map(([x, y]) => px(x, y, tint(sparkle(0, 0).rows, { l: "x", y: "v" }))),
      ...[[34, 0], [4, 10], [35, 17], [3, 30]].map(([x, y]) => px(x, y, tint(glint(0, 0).rows, { l: "w", y: "h" }))),
      glint(28, -2), glint(8, -1), box(36, 13, 1, 1, "v"), box(2, 16, 1, 1, "x"), box(34, 24, 1, 1, "h"),
    ], { className: "cat-anim-sparkle" })),
    tiered(10, "fx-stars", "fx", "כוכבי לילה", draw([
      sparkle(2, 1), glint(3, 16), sparkle(1, 23), glint(28, -2), glint(8, -2), glint(34, 21),
      px(32, 4, ["...kkk.", "..klllk", ".klllk.", ".kllk..", ".kllk..", ".klllk.", "..klllk", "...kkk."]),
    ], { className: "cat-anim-sparkle" })),
  ];

  const FIRST_ITEMS = [
    // fur colors
    furColor("color-orange", "ג׳ינג׳י (המקורי)", "default", 0, 1, null),
    furColor("color-black", "שחור", "default", 0, 1, solid("#4a5064", "#373c4d", "#7a8298", "#5d6479")),
    furColor("color-white", "לבן", "default", 0, 1, solid("#f5f7fb", "#d3d9e5", "#ffffff", "#fbdde2")),
    furColor("color-blue", "כחול", "common", 80, 2, solid("#4a90e2", "#2f6cc0", "#e3f1ff", "#a9d0f7")),
    furColor("color-red", "אדום", "common", 80, 2, solid("#e0524d", "#b03236", "#ffe9e4", "#f7aaa0")),
    furColor("color-pink", "ורוד", "common", 80, 2, solid("#f78fb8", "#dc5e93", "#fff0f6", "#ffc4da")),
    furColor("color-turquoise", "טורקיז", "rare", 150, 3, solid("#2ec4b6", "#178f87", "#e2fbf6", "#9ce8df")),
    furColor("color-purple", "סגול", "rare", 150, 3, solid("#9b6ade", "#7443b8", "#f3eaff", "#cdb2f2")),
    furColor("color-lava", "לבה", "epic", 400, 5, lava),
    furColor("color-galaxy", "גלקסיה", "epic", 400, 5, galaxy),
    furColor("color-gold", "זהב", "legendary", 1000, 8, gold),
    furColor("color-rainbow", "קשת בענן", "legendary", 1000, 8, rainbow),

    // hats
    item("hat-none", "hat", "בלי כובע", "default", 0, 1, ""),
    item("hat-surgical", "hat", "כובע מנתחים", "common", 50, 1, free(
      px(8, 2, [
        ".........kkkkkk.........",
        ".......kkttttttkk.......",
        "......kttuttttuttk......",
        ".....kttuwuttuwuttk.....",
        "....ktttTuTttTuTtttk....",
        "...kttttttttttttttttk...",
        "..kttuttttttttttttuttk..",
        ".kttuwuttttttttttuwuttk.",
        ".kTTTTTTTTTTTTTTTTTTTTk.",
        ".kkkkkkkkkkkkkkkkkkkkkk.",
      ])) + CAT_EARS_SVG),
    item("hat-santa", "hat", "כובע סנטה", "common", 80, 2, CAT_EARS_SVG + free(
      px(8, -2, [
        "..........kkkkkk........",
        "........kkrrrrrrkkk.....",
        ".......krfrrrrrrRRRkkk..",
        "......krfrrrrrrrRRkwwwk.",
        "......krrrrrrrrRRkwwwwwk",
        ".....krfrrrrrrrRRkwwwWWk",
        ".....krrrrrrrrrRRkkwWWk.",
        "....krrrrrrrrrRRRRkkkk..",
        "....kRRRRRRRRRRRRRRk....",
        "...kkkkkkkkkkkkkkkkkk...",
        "..kwwwwwwwwwwwwwwwwwwk..",
        "..kwwWwwwWwwwWwwwWwwwk..",
        "..kWWWWWWWWWWWWWWWWWWk..",
        "...kkkkkkkkkkkkkkkkkk...",
      ]))),
    item("hat-crown", "hat", "כתר", "epic", 400, 5, free(
      px(12, 0, [
        ".kk....kk....kk.",
        "krrk..kbbk..krrk",
        "kRrk..kqbk..kRrk",
        ".kyk..kyyk..kyk.",
        ".kyykkylyykkyyk.",
        ".kylyyylyyyyyYk.",
        ".kylyyyyyyyyyYk.",
        ".kyrryybbyyrrYk.",
        ".kyrRyybqyyrRYk.",
        ".kYYYYYYYYYYYYk.",
        "..kkkkkkkkkkkk..",
      ]))),
    item("hat-halo", "hat", "הילה מלאכית", "legendary", 1000, 8, draw([
      px(11, -2, [
        ".....llllllll.....",
        "..lllyyyyyyyylll..",
        ".lyy..........yyl.",
        ".yyY..........Yyy.",
        "..YYYyyyyyyyyYYY..",
        ".....YYYYYYYY.....",
      ]), glint(5, 1), glint(32, 0)], { className: "cat-anim-float" })),

    // glasses
    item("glasses-none", "glasses", "בלי משקפיים", "default", 0, 1, ""),
    item("glasses-round", "glasses", "משקפיים עגולים", "common", 50, 1, free(px(9, 11, [
      "...MMMMM......MMMMM...",
      "..MwwiiiM....MwwiiiM..",
      "MMMwiiiiMMMMMMwiiiiMMM",
      "..MiiiiiM....MiiiiiM..",
      "..MiiiiiM....MiiiiiM..",
      "..MiiiiiM....MiiiiiM..",
      "...MMMMM......MMMMM...",
    ])) + draw([px(13, 13, HEAD.rows.slice(8, 11).map((row) => `${row.slice(5, 8)}........${row.slice(16, 19)}`))])),
    item("glasses-sun", "glasses", "משקפי שמש", "rare", 150, 3, free(px(9, 12, [
      "KKKKKKKKKKKKKKKKKKKKKK",
      "..KDBBDDDKKKKDBBDDDK..",
      "..KBBDDDDK..KBBDDDDK..",
      "..KBDDDDdK..KBDDDDdK..",
      "..KDDDDddK..KDDDDddK..",
      "...KKKKKK....KKKKKK...",
    ]))),
    item("glasses-monocle", "glasses", "מונוקל", "epic", 400, 5, free(px(22, 11, [
      "..yyyyy..",
      ".ylwiiiY.",
      "ylwiiiiiY",
      "yliiiiiiY",
      "yiiiiiiiY",
      "yiiiiiiiY",
      ".yiiiiiY.",
      "..YYYYYY.",
      ".......y.",
      "........Y",
      ".......y.",
      "......Y..",
      ".....y...",
      "....yY...",
    ])) + draw([px(24, 13, HEAD.rows.slice(8, 11).map((row) => row.slice(16, 19)))])),

    // shirts (under the coat, visible through its open front)
    item("shirt-none", "shirt", "בלי חולצה", "default", 0, 1, ""),
    item("shirt-tee", "shirt", "חולצת טי", "default", 0, 1, worn(torso([
      "bbbbbbqqqqqqqqqqbbbbbb",
      "bbBbbbbqqqqqqqqbbbbbbb",
      "bBBbbbbbbbbbbbbbbbbbbb",
      "bBbbbbbbbbwwbbbbbbbbbb",
      "bbbbqbbbbbwwbbbbbqbbbb",
      "qqqqqbbbwwwwwwbbbqqqqq",
      "....qbbbwwwwwwbbbq....",
      "....qbbbbbwwbbbbbq....",
      "....qbbbbbwwbbbbbq....",
      "....qqqqqqqqqqqqqq....",
    ]))),
    item("shirt-scrubs", "shirt", "חולצת סקרבס", "common", 80, 2, worn(torso([
      "tttttTTccccccccTTttttt",
      "ttuttTTTccccccTTTttttt",
      "tuuttttTTccccTTttttttt",
      "tuttttttTTccTTtttttttt",
      "ttttTttttTTTTttttTtttt",
      "ttttTtttttTTtttttTtttt",
      "TTTTTtttttttTTTTTTTTTT",
      "....TtttttttTwwtTT....",
      "....TtttttttTtttTT....",
      "....TTTTTTTTTTTTTT....",
    ]))),
    item("shirt-sweater", "shirt", "סוודר חג", "rare", 150, 3, worn(torso([
      "rrrrrRRRRRRRRRRRRrrrrr",
      "rrrrrrRrRrRrRrRrrrrrrr",
      "rrrrrrrrrryyrrrrrrrrrr",
      "rrrrrrrrryyyyrrrrrrrrr",
      "wrwrRrrrrrGGrrrrrRrwrw",
      "rwrwRrrrrGGGGrrrrRwrwr",
      "GGGGRrrrGyGGrGrrrRGGGG",
      "wrwrRrrGGGGyGGGrrRwrwr",
      "RRRRRRRRRRRRRRRRRRRRRR",
    ]))),
    item("shirt-hoodie", "shirt", "קפוצ׳ון", "epic", 400, 5, worn(torso([
      "vvvvVVVVVVVVVVVVVVvvvv",
      "vxvvvVVVVVVVVVVVVvvvvv",
      "xxvvvvVVwVVVVwVVvvvvvv",
      "xvvvvvvvwvvvvwvvvvvvvv",
      "vvvvVvvvwvvvvwvvvVvvvv",
      "vvvvVvvvsvvvvsvvvVvvvv",
      "vvvvVvvvvvvvvvvvvVvvvv",
      "vvvvVvvVVVVVVVVvvVvvvv",
      "xVxVxVxVxVxVxVxVxVxVxV",
    ]))),

    // pants
    item("pants-none", "pants", "בלי מכנסיים", "default", 0, 1, ""),
    item("pants-jeans", "pants", "ג׳ינס", "default", 0, 1, worn(
      torso(["MMMMMMMMMMyyMMMMMMMMMM", ...PANTS_ROWS], 27), cuffs("BBBB"))),
    item("pants-scrubs", "pants", "מכנסי סקרבס", "common", 80, 2, worn(
      torso(["TTTTTTTTTuTuTTTTTTTTTT", ...tint(PANTS_ROWS, { b: "t", q: "T", B: "u" })], 27),
      cuffs("TTTT"))),
    item("pants-shorts", "pants", "שורטס", "rare", 150, 3, worn(torso([
      "qqqqqqqqqwwwwqqqqqqqqq",
      "BBlBBBBBBBqqBBBBBBlBBB",
      "BlhlBBBBBBqqBBBBBlhlBB",
      "BBlBBBBBBBqqBBBBBBlBBB",
      "wwwwwwwwwkkkkwwwwwwwww",
    ], 27))),
    item("pants-suit", "pants", "מכנסי חליפה", "epic", 400, 5, worn(
      torso(["KKKKKKKKKKyyKKKKKKKKKK",
        "DDdDDdDDdDKKDdDDdDDdDD",
        "DDdDDdDDdDKKDdDDdDDdDD",
        "DDdDDdDDdDKKDdDDdDDdDD",
        "DDdDDdDDdkkkkdDDdDDdDD"], 27),
      cuffs("DdDd"))),

    // shoes
    item("shoes-none", "shoes", "בלי נעליים", "default", 0, 1, ""),
    item("shoes-sneakers", "shoes", "סניקרס", "default", 0, 1, pair(31, [
      ".kkkkkk.",
      "kwwsswwk",
      "kwrwwrwk",
      "kwwrrwWk",
      "krrrrrrk",
      ".kkkkkk.",
    ])),
    item("shoes-crocs", "shoes", "קרוקס", "common", 80, 2, pair(31, [
      ".kkkkkk.",
      "kaggggGk",
      "kgGgGgGk",
      "kggGggGk",
      "kaaaaaak",
      ".kkkkkk.",
    ])),
    item("shoes-boots", "shoes", "מגפיים", "rare", 150, 3, pair(29, [
      ".kkkkkk.",
      ".keeeek.",
      ".kmmmMk.",
      "kmmmmMMk",
      "kmemmmMk",
      "kKKKKKKk",
      ".kkkkkk.",
    ])),
    item("shoes-gold", "shoes", "נעלי זהב", "legendary", 1000, 8, free(
      ...[9, 23].map((x) => px(x, 31, [
        ".kkkkkk.",
        "klyyyyYk",
        "kwlyyYYk",
        "klyyyyYk",
        "kYYYYYYk",
        ".kkkkkk.",
      ])), glint(5, 29), glint(17, 34))),

    // coats
    item("coat-none", "coat", "בלי חלוק", "default", 0, 1, ""),
    // Same pixels as the original sprite's coat, opened at the neck and hem.
    item("coat-white", "coat", "החלוק המקורי", "default", 0, 1, worn(torso([
      "wwwwwwknnnnnnnnkwwwwww",
      "wwwwwwwkn....nkwwwwwww",
      "wwwwwwwwkn..nkwwwwwwww",
      "wwwwwwwwWknnkWwwwwwwww",
      "wwwwwwwwwknnkwwwwwwwww",
      "wwwwwwwwkbssbkbwwwwwww",
      "wwwwwwwwkbssbkWWWwwwww",
      "wwwwwwwwwkkkkwWWWwwwww",
      "wwwwwwwwwWkkWwwwwwwwww",
      "wwwwwwwwwWwwWwwwwwwwww",
      "wwwwwwwwwWkkWwwwwwwwww",
      "wwwwwwwwWk..kWwwwwwwww",
    ]))),
    item("coat-blue", "coat", "חלוק כחול", "common", 80, 2, worn(
      torso(COAT_ROWS), px(12, 24, ["wrw", "rrr", "wrw"]), px(23, 26, ["y.w"]))),
    item("coat-black", "coat", "חלוק שחור", "epic", 400, 5, worn(
      torso(tint(COAT_ROWS, { b: "D", q: "K", B: "d", k: "y" })),
      px(12, 24, [".y.", "yyy", ".y."]), px(23, 26, ["r.w"]))),
    item("coat-gold", "coat", "חלוק זהב", "legendary", 1000, 8, worn(
      torso(tint(COAT_ROWS, { b: "y", q: "Y", B: "l", k: "Y" })),
      px(12, 24, [".w.", "wlw", ".w."]), px(26, 22, ["w"]), px(11, 29, ["w"]), px(27, 30, ["l"]))),

    // items
    item("item-none", "item", "בלי אביזר", "default", 0, 1, ""),
    item("item-stethoscope", "item", "סטטוסקופ", "common", 50, 1, free(px(9, 19, [
      "....qq..........qq....",
      "....qb..........bq....",
      ".....qb........bq.....",
      ".....qb........bq.....",
      "......qb......bq......",
      ".......qbb..bbq.......",
      ".........qbbq.........",
      "..........qq..........",
      ".........kkkk.........",
      "........kswsSk........",
      "........kssSSk........",
      ".........kkkk.........",
    ]))),
    item("item-coffee", "item", "כוס קפה", "common", 80, 2, free(ARM, px(0, 12, [
      "..kkkkkk",
      "..kMmmMk",
      "kkkwwwWk",
      "k.kwrrWk",
      "k.krrrRk",
      "kkkwrRWk",
      "..kwwwWk",
      "..kWWWWk",
      "...kkkk.",
    ])) + draw([px(3, 6, [
      ".S...",
      "S..S.",
      ".S..S",
      "..S.S",
      ".S.S.",
    ])], { className: "cat-anim-steam" })),
    item("item-hammer", "item", "פטיש רפלקסים", "rare", 150, 3, free(
      px(0, 4, [
        "..kkkkkkk..",
        ".kfrrrrrRk.",
        ".krrrrrrRk.",
        "..krrrrRk..",
        "...krrRk...",
        "....kkk....",
      ]),
      box(4, 9, 1, 19, "k"), box(5, 9, 1, 19, "W"), box(6, 9, 1, 19, "k"),
      box(5, 15, 1, 13, "S"), box(4, 28, 3, 1, "k"), ARM)),
    item("item-syringe", "item", "מזרק ענק", "epic", 400, 5, free(
      px(1, -1, [
        "....s....",
        "....s....",
        "....s....",
        "....S....",
        "...kkk...",
        "...ksk...",
        ".kkkkkkk.",
        ".kwAAAEk.",
        ".kwAAkkk.",
        ".kwAAAEk.",
        ".klaakkk.",
        ".klaaagk.",
        ".klaakkk.",
        ".klaaagk.",
        ".klaakkk.",
        ".klaaagk.",
        ".klaakkk.",
        ".klaaagk.",
        ".kaagkkk.",
        ".kaagggk.",
        ".kaagkkk.",
        ".kaagggk.",
        ".kddddDk.",
        "kkkkkkkkk",
        "...ksk...",
        "...ksk...",
        "...ksk...",
        ".kkkkkkk.",
        ".kssssSk.",
        ".kkkkkkk.",
      ]), ARM)),

    // backgrounds
    item("bg-clinic", "bg", "מרפאה", "default", 0, 1, scene(
      box(0, 0, 40, 40, "A"), box(0, 23, 40, 8, "E"), box(0, 22, 40, 1, "J"),
      box(0, 31, 40, 1, "S"), box(0, 32, 40, 8, "J"), ...tiles(33, "E"), ...tiles(37, "E"),
      px(1, 3, [
        "SSSSSSS", "SwwwwwS", "SwwrwwS", "SwrrrwS", "SwwrwwS", "SwwwwwS", "SWWWWWS", "SwwwwwS", "SWWWwwS", "SSSSSSS",
      ]),
      px(32, 4, [
        "SSSSSSS", "SNNNNNS", "SNgNNNS", "SggNggS", "SNNgNNS", "SNNNNNS", "SSSSSSS", "...S...", "..SSS..",
      ]),
      px(33, 22, [
        "..G..G.", "G.gG.gG", "gGgGgG.", ".gGgGg.", "..GgG..", ".mmmmm.", ".mmmmM.", "..mmM..", "..mmM..",
      ]))),
    item("bg-or", "bg", "חדר ניתוח", "rare", 150, 3, scene(
      box(0, 0, 40, 40, "T"), box(0, 31, 40, 9, "t"), box(0, 30, 40, 1, "n"),
      ...[6, 14, 22].map((y) => box(0, y, 40, 1, "G")),
      ...[5, 13, 21, 29, 37].map((x) => box(x, 0, 1, 30, "G")),
      ...[33, 37].flatMap((y) => tiles(y, "T")),
      box(19, 0, 2, 2, "S"),
      px(8, 2, [
        "....kkkkkkkkkkkkkkkk....",
        "..kkWWWWWWWWWWWWWWWWkk..",
        ".kWWllWWllWWWWllWWllWWk.",
        ".kWlwwllwwlWWlwwllwwlWk.",
        "..kkllWWllWWWWllWWllkk..",
        "....kkkkkkkkkkkkkkkk....",
      ]),
      px(0, 13, [
        "kkkkkkkk", "kNNNNNNk", "kNgNNNNk", "kgNgNggk", "kNNNgNNk", "kNNNNNNk", "kNyyNrNk", "kkkkkkkk", "...kk...",
        "...kk...", "...kk...", "...kk...", "...kk...", "...kk...", "...kk...", "...kk...", "...kk...", "..kkkk..",
      ]),
      px(34, 12, [
        ".SSSS.", ".S..S.", ".kwwk.", ".kaak.", ".kaak.", ".kaak.", "..kk..", "..Ss..", "...s..", "...s..",
      ]))),
    item("bg-rooftop", "bg", "גג בית חולים", "epic", 400, 5, scene(
      box(0, 0, 40, 6, "v"), box(0, 6, 40, 6, "h"), box(0, 12, 40, 7, "f"), box(0, 19, 40, 13, "C"),
      ...[[5, "v"], [11, "h"], [18, "f"]].flatMap(([y, color]) =>
        Array.from({ length: 10 }, (_, i) => box(i * 4 + (y % 2), y + 1, 2, 1, color))),
      px(30, 9, ["..llll..", ".llllll.", "llllllll", "llllllll", "llllllll", ".llllll.", "..llll.."]),
      box(0, 18, 6, 14, "V"), box(6, 22, 5, 10, "Q"), box(29, 24, 5, 8, "Q"), box(33, 19, 7, 13, "V"),
      ...[[1, 20], [3, 20], [1, 23], [3, 26], [1, 29], [7, 24], [9, 27], [30, 26], [35, 21], [37, 21], [37, 24], [35, 27], [37, 27]]
        .map(([x, y]) => box(x, y, 1, 2, "y")),
      box(0, 31, 40, 1, "k"), box(0, 32, 40, 8, "d"), box(0, 32, 40, 1, "S"),
      box(2, 35, 36, 1, "y"), box(2, 39, 36, 1, "y"))),
    item("bg-space", "bg", "חלל", "legendary", 1000, 8, scene(
      box(0, 0, 40, 40, "N"),
      px(0, 6, ["....QQQQQ...........", "..QQQQQQQQQ.........", "QQQQQQQQQQQQQ.......", "..QQQQQQQQQQQQQ.....", "......QQQQQQQQQQQ..."]),
      px(20, 20, ["......QQQQQQ........", "...QQQQQQQQQQQQ.....", "QQQQQQQQQQQQQQQQQQQ.", "....QQQQQQQQQQQQQQQQ"]),
      ...[[2, 3], [9, 1], [16, 3], [26, 1], [36, 14], [4, 15], [1, 22], [38, 24], [6, 26], [35, 2], [22, 2], [33, 19]]
        .map(([x, y], i) => box(x, y, 1, 1, i % 3 ? "w" : "l")),
      px(4, 9, [".w.", "wlw", ".w."]),
      px(29, 5, [
        "....xxx....", "...xvvvv...", "..xvvvvVV..", "yyxvvvvVVyy", ".YYyyyyyYY.", "..vvvvVVV..", "...vVVVV...", "....VVV....",
      ]),
      box(0, 33, 40, 7, "S"), box(0, 32, 40, 1, "s"), box(4, 31, 32, 1, "s"),
      ...[[3, 34, 5], [30, 36, 6], [15, 38, 4], [35, 33, 3]].flatMap(([x, y, w]) => [box(x, y, w, 2, "d"), box(x + 1, y + 1, w - 1, 1, "s")]))),

    // fx
    item("fx-none", "fx", "בלי אפקט", "default", 0, 1, ""),
    item("fx-sparkles", "fx", "ניצוצות", "rare", 150, 3, draw([
      sparkle(2, 1), sparkle(33, 7), glint(34, 21), glint(1, 28), glint(29, -1), glint(36, 33),
    ], { className: "cat-anim-sparkle" })),
    item("fx-hearts", "fx", "לבבות", "epic", 400, 5, draw([
      heart(1, 0), heart(32, 3), heart(33, 17), px(1, 27, [".k.k.", "khkhk", "khhhk", ".khk.", "..k.."]),
    ], { className: "cat-anim-hearts" })),
  ];

  // Eye patches stamped over translucent glasses so each character keeps its own eyes.
  const CAT_ROUND_EYES_SVG = draw([px(13, 13, HEAD.rows.slice(8, 11).map((row) => `${row.slice(5, 8)}........${row.slice(16, 19)}`))]);
  const DOG_ROUND_EYES_SVG = draw([px(13, 12, DOG_HEAD.rows.slice(7, 9).map((row) => `${row.slice(5, 8)}........${row.slice(16, 19)}`))]);
  const PANDA_ROUND_EYES_SVG = draw([px(13, 12, PANDA_HEAD.rows.slice(7, 9).map((row) => `${row.slice(5, 8)}........${row.slice(16, 19)}`))]);
  const CAT_MONOCLE_EYE_SVG = draw([px(24, 13, HEAD.rows.slice(8, 11).map((row) => row.slice(16, 19)))]);
  const DOG_MONOCLE_EYE_SVG = draw([px(24, 12, DOG_HEAD.rows.slice(7, 9).map((row) => row.slice(16, 19)))]);
  const PANDA_MONOCLE_EYE_SVG = draw([px(24, 12, PANDA_HEAD.rows.slice(7, 9).map((row) => row.slice(16, 19)))]);

  // Daily expansion pack (25 entries: 23 new items + 2 free defaults for the
  // new main-character and companion-pet slots). Kept without `tiered: true`
  // so the 64-item level-spread invariant stays untouched.
  const DAILY1_ITEMS = [
    // fur colors
    furColor("color-mint-choco", "מנטה־שוקו", "rare", 150, 3,
      (key, x, y) => (key === "o" && (x * 3 + y * 5) % 13 === 0)
        ? "#643a21"
        : solid("#7fd8be", "#4aa88c", "#eafff6", "#b9f0dc")(key)),
    furColor("color-sunset", "שקיעה", "epic", 400, 5, banded(6, [
      solid("#7b4bb7", "#5a35a0", "#efe6ff", "#c9adf5"),
      solid("#e05a8a", "#b83a68", "#ffe9f2", "#ffb3cd"),
      solid("#f97b2c", "#d95d16", "#fff0e0", "#ffc48a"),
      solid("#f7b733", "#d98e12", "#fff6d6", "#ffe08a"),
      solid("#fde68a", "#eab308", "#fffbeb", "#fef3a5"),
    ])),

    // hats
    item("hat-chef", "hat", "כובע שף", "common", 80, 2, free(
      px(10, -2, [
        "...kkkk..kkkk..kkkk...",
        "..kwwwwkkwwwwkkwwwwk..",
        ".kwwWwwWwwwwwWwwWwwwk.",
        ".kwwWwwwwwwwwwwwWwwwk.",
        "..kwwWwwwwwwwwwWwwwk..",
        "...kwwwwwwwwwwwwwwk...",
        "..kWWWWWWWWWWWWWWWWk..",
        "..kwwwwwwwwwwwwwwwwk..",
        "..kkkkkkkkkkkkkkkkkk..",
      ]))),
    item("hat-astronaut", "hat", "קסדת אסטרונאוט", "epic", 400, 5, free(
      px(7, 0, [
        ".......kkkkkkkkkkkk.......",
        ".....kkwwwwwwwwwwwwkk.....",
        "...kkwwWWiiiiiiiiWWwwkk...",
        "..kwwWiiiiiiwwiiiiiiWwwk..",
        ".kwwWiiiiiiwiiiiiiiiWwwk..",
        ".kwWiiiiiiiiiiiiiiiiiWwk..",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        "kwWiiiiiiiiiiiiiiiiiiiWwk.",
        ".kwWiiiiiiiiiiiiiiiiiWwk..",
        ".kwwWiiiiiiiiiiiiiiiWwwk..",
        "..kwwWiiiiiiiiiiiiiWwwk...",
        "...kkwwwwwwwwwwwwwwwwkk...",
        ".....kssWWssssssWWssk.....",
        ".....kkkkkkkkkkkkkkkk.....",
      ]),
      px(5, 10, [".kk", "ksk", "kyk", "ksk", ".kk"]),
      px(32, 10, ["kk.", "ksk", "kyk", "ksk", "kk."]))),

    // glasses
    item("glasses-3d", "glasses", "משקפי תלת־ממד", "common", 50, 1, free(px(9, 12, [
      "KKKKKKKKKKKKKKKKKKKKKK",
      "KrwrrrrKKKKKKKKbbwbbbK",
      "KrrwrrrKKK..KKKbbbwbbK",
      "KrrrrrrK......KbbbbbbK",
      ".KKKKKK........KKKKKK.",
    ]))),
    item("glasses-pixel", "glasses", "משקפי פיקסל", "rare", 150, 3, free(px(9, 12, [
      "KKKKKKKKKKKKKKKKKKKKKK",
      "KKwwKKKKKKKKKKwwKKKKKK",
      ".KKwwKKKK....KKwwKKKK.",
      "..KKKKKK......KKKKKK..",
      "...KKKK........KKKK...",
    ]))),

    // shirts
    item("shirt-ecg", "shirt", "חולצת אק״ג", "common", 80, 2, worn(
      torso(Array(10).fill("NNNNNNNNNNNNNNNNNNNNNN")),
      px(16, 20, ["QQQQQQQQ", ".QQQQQQ."]),
      // Sinus rhythm: P wave, Q dip, tall R spike, S dip, T wave.
      px(9, 21, [
        "...........a..........",
        "...........g..........",
        "...........g..........",
        "..........gg..........",
        ".....aa...g.g...aaa...",
        "ggggg..ggg..g..g...ggg",
        "..........g..gg.......",
      ]))),
    item("shirt-sushi", "shirt", "חולצת סושי", "rare", 150, 3, worn(
      torso(Array(10).fill("QQQQQQQQQQQQQQQQQQQQQQ")),
      px(16, 20, ["tttttttt", ".tttttt."]),
      // Salmon nigiri (top-left) and maki rolls (right & bottom-center) on dark navy.
      px(11, 21, [".kkkk.", "kffffk", "kFffFk", "kwwwwk", ".kkkk."]),
      px(23, 22, [".kkkk.", "kGGGGk", "kgwwgk", "kgfrgk", ".kkkk."]),
      px(15, 25, [".kkkk.", "kffffk", "kwwkwk", "kwwwwk", ".kkkk."]))),

    // pants
    item("pants-checkered", "pants", "מכנסי משבצות", "common", 50, 1, worn(
      torso([
        "KKKKKKKKKKKKKKKKKKKKKK",
        "wwKKwwKKwwKKwwKKwwKKww",
        "KKwwKKwwKKwwKKwwKKwwKK",
        "wwKKwwKKwwKKwwKKwwKKww",
        "KKKKKKKKKkkkkKKKKKKKKK",
      ], 27), cuffs("wKwK"))),
    item("pants-astronaut", "pants", "מכנסי אסטרונאוט", "rare", 150, 3, worn(
      torso([
        "dSSSSSSSSSyySSSSSSSSSd",
        "rWWwwwwwwwSSwwwwwwwWWb",
        "rWwwwwwwwwSSwwwwwwwwWb",
        "rWwwSSSwWWSSWWwSSSwWWb",
        "wwwwwwwwwwkkkkwwwwwwww",
      ], 27), cuffs("SSSS"))),

    // coats
    item("coat-rain", "coat", "מעיל גשם צהוב", "rare", 150, 3, worn(
      torso(tint(COAT_ROWS, { b: "y", q: "Y", B: "l", k: "Y" })),
      px(9, 28, ["YYYYYYYYYY....YYYYYYYYYY"]),
      px(13, 22, ["d"]), px(13, 25, ["d"]), px(13, 28, ["d"]),
      px(26, 22, ["d"]), px(26, 25, ["d"]), px(26, 28, ["d"]))),
    item("coat-pink-lab", "coat", "חלוק מעבדה ורוד", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "h", q: "R", B: "H", k: "R" })),
      px(12, 24, [".w.", "www", ".w."]),
      px(23, 24, ["b.r", "b.r", "sss"]))),

    // shoes
    item("shoes-roller", "shoes", "גלגיליות", "epic", 400, 5, pair(29, [
      ".kkkkkk.",
      "kttttuTk",
      "ktwttttk",
      "kttttttk",
      "kSSSSSSk",
      "rK.K.K.r",
      ".k.k.k..",
    ])),
    item("shoes-ballet", "shoes", "נעלי בלט", "common", 80, 2, pair(31, [
      ".kkkkkk.",
      "kHHHHHHk",
      "khHHHHhk",
      "khhhhhhk",
      ".khhhhk.",
      "..kkkk..",
    ]) + free(px(10, 29, ["h..h", ".hh."]), px(24, 29, ["h..h", ".hh."]))),

    // accessories
    item("item-umbrella", "item", "מטרייה", "rare", 150, 3, free(
      box(11, -3, 1, 1, "k"),
      px(0, -2, [
        ".......kkkkkkkkkk.......",
        ".....kkrrwwrrwwrrkk.....",
        "...kkrrwwrrwwrrwwrrkk...",
        "..krrwwrrwwrrwwrrwwrrk..",
        ".krrwwrrwwrrwwrrwwrrwwk.",
        "kkrrwwrrwwrrwwrrwwrrwwkk",
        "k.kkkk.kkkk.kkkk.kkkk.kk",
      ]),
      box(11, 5, 1, 16, "k"),
      px(9, 21, ["kkk", "k.k", "kk."]), ARM)),
    item("item-balloon", "item", "בלון לב", "common", 50, 1, free(
      px(0, 0, [
        ".kkk...kkk.",
        "kHHHk.khhhk",
        "kHwHhhhhhhk",
        ".khhhhhhhk.",
        "..khhhhhk..",
        "...khhhk...",
        "....khk....",
        ".....k.....",
      ]),
      px(5, 8, [
        ".k", ".k", "k.", "k.", ".k", ".k", "k.", "k.", ".k", ".k", "k.", "k.",
      ]),
      ARM)),

    // backgrounds
    item("bg-garden", "bg", "גן בית החולים", "common", 80, 2, scene(
      box(0, 0, 40, 26, "A"), box(0, 26, 40, 14, "g"), box(0, 25, 40, 1, "a"),
      px(31, 2, [".llll.", "lyyyyl", "lyyyyl", ".llll."]),
      px(3, 4, ["..wwww..", ".wwwwww.", "wwwwwwww"]),
      px(20, 7, ["..wwww..", ".wwwwww.", "wwwwwwww"]),
      px(1, 10, [
        "...GGGG...", ".GGggggGG.", "GggGGggGGg", "GgGGggGgGG", ".GGggggGG.", "...GGGG...",
        "....mm....", "....mm....", "....mm....", "....mm....",
      ]),
      box(0, 21, 40, 1, "e"), box(0, 23, 40, 1, "e"),
      ...[1, 6, 11, 16, 21, 26, 31, 36].map((x) => box(x, 20, 1, 5, "m")),
      ...[[3, 30, "h"], [8, 34, "y"], [33, 31, "r"], [36, 35, "h"], [5, 37, "w"], [30, 37, "y"]]
        .map(([x, y, c]) => px(x, y, [c, "G"])),
      box(15, 32, 10, 8, "e"), box(17, 32, 6, 8, "C"))),
    item("bg-aquarium", "bg", "אקווריום", "epic", 400, 5, scene(
      box(0, 0, 40, 14, "b"), box(0, 14, 40, 12, "q"), box(0, 26, 40, 8, "n"),
      box(0, 34, 40, 6, "e"), box(0, 33, 40, 1, "C"),
      px(3, 6, [".kkkk..", "kfofofk", "kfffffk", ".kkkk.k"]),
      px(31, 10, ["..kkkk.", "khhohhk", "khhhhhk", "k.kkkk."]),
      px(5, 18, [".kkkk..", "kyoyoyk", "kyyyyyk", ".kkkk.k"]),
      ...[[12, 4], [14, 8], [27, 5], [35, 18], [8, 13], [24, 16]]
        .map(([x, y]) => px(x, y, [".BB.", "Bwii", "BiiB", ".BB."])),
      px(1, 24, ["G..G.", "G.GG.", ".GG..", "GG.G.", "G.GG.", ".GG..", "GG.G.", "G.GG.", ".GG..", "GGGG."]),
      px(35, 22, [".G..G", ".GG.G", "..GG.", ".G.GG", ".GG..", "..GG.", ".G.GG", ".GG..", "..GG.", "GGGGG", "GGGGG"]),
      px(30, 29, ["h.h.h", "hhhhh", ".hhh.", "hhhhh"]),
      px(4, 30, ["r.r..", "rrrr.", ".rrr.", "rrrr."]))),

    // fx
    item("fx-rain", "fx", "גשם", "common", 50, 1, draw([
      ...[[2, 2], [7, 6], [33, 3], [37, 9], [4, 15], [35, 18], [2, 25], [36, 27], [6, 32], [32, 33]]
        .map(([x, y]) => px(x, y, ["B.", "wb", ".q"])),
    ], { className: "cat-anim-sparkle" })),
    item("fx-fireflies", "fx", "גחליליות", "rare", 150, 3, draw([
      ...[[3, 4], [34, 2], [6, 14], [35, 15], [2, 24], [36, 26], [8, 33], [31, 34]]
        .map(([x, y]) => px(x, y, ["wyw", ".l."])),
      glint(12, 1), glint(28, 8),
    ], { className: "cat-anim-sparkle" })),

    // main character (alternative to Dr. Cat; shares clothes, colors, moods)
    item("character-cat", "character", "דוקטור חתול", "default", 0, 1, ""),
    item("character-dog", "character", "דוקטור כלב", "rare", 150, 3, DOG_BASE_BACK + DOG_BASE_HEAD),

    // companion animals (stand beside the main character)
    item("pet-none", "pet", "בלי מלווה", "default", 0, 1, ""),
    item("pet-dog", "pet", "כלב מלווה", "rare", 150, 3, free(px(26, 19, [
      "....kkkkkk....",
      ".kMMmmmmmmMMk.",
      ".kMMmmmmmmMMk.",
      ".kMMmmmmmmMMk.",
      ".kMMwKmmwKMMk.",
      ".kMMKKmmKKMMk.",
      ".kMMmeeeemMMk.",
      ".kMMmeKKemMMk.",
      ".kMMmeppemMMk.",
      "..kMMkkkkMMk..",
      "...krrrrrrkk..",
      "..kmmmmmmmmk..",
      "kkkmmeeeemmk..",
      "kMkmmeeeemmk..",
      "kekmmeeeemmk..",
      ".kkkcck.kcck..",
    ]))),
    item("pet-kitten", "pet", "חתול קטן", "common", 80, 2, free(px(27, 23, [
      ".kk.....kk...",
      ".ksk....ksk..",
      ".kpsk..kpsk..",
      ".kssssssssk..",
      ".kwKsssswKk..",
      ".kgKsppsgKk..",
      ".ksccccccsk..",
      "..ksssssk.kk.",
      "..kscccsk.Sk.",
      "..kscccsk.Sk.",
      "..kscccskkk..",
      "..kcckkcck...",
    ]))),
  ];

  // Daily expansion pack, day 2 (21 entries: 2 new items per category + panda
  // main character, no companion pet). Kept without `tiered: true` so the
  // 64-item level-spread invariant stays untouched.
  const DAILY2_ITEMS = [
    // fur colors
    furColor("color-honey-milk", "דבש־חלב", "common", 80, 2,
      (key, x, y) => (key === "o" && (x + y) % 9 < 2)
        ? "#d99a2b"
        : solid("#f2c14e", "#c98f1f", "#fff6e0", "#ffe3a3")(key)),
    furColor("color-aurora", "זוהר צפוני", "epic", 400, 5,
      (key, x, y) => {
        const star = (key === "o" || key === "O") && (x * 5 + y * 7) % 19 === 0;
        if (star) return "#ffffff";
        return banded(6, [
          solid("#1d7a6f", "#14594f", "#d9fff4", "#7fe3c8"),
          solid("#2fb5a5", "#1b7d78", "#e2fbf6", "#9ce8df"),
          solid("#3f8fe8", "#2a68b8", "#e0efff", "#a3cbfa"),
          solid("#7b4bb7", "#5a35a0", "#efe6ff", "#c9adf5"),
          solid("#2a2a72", "#1b1b4d", "#dcdcff", "#8a8ae0"),
        ])(key, x, y);
      }),

    // hats (CAT_EARS_SVG kept separate so dog & panda hide cat ears automatically)
    item("hat-beret", "hat", "ברט אמן", "common", 80, 2, free(
      px(7, 0, [
        "...........kk...........",
        "......kkkkkrrkkkkk......",
        "...kkkrrrrrrrrrrrrkkk...",
        "..krrfrrrrrrrrrrrrrrRk..",
        ".krrfrrrrrrrrrrrrrrrRRk.",
        ".krrrrrrrrrrrrrrrrrrRRk.",
        "..kRRRRRRRRRRRRRRRRRRk..",
        "...kkkkkkkkkkkkkkkkkk...",
      ])) + CAT_EARS_SVG),
    item("hat-mushroom", "hat", "כובע פטרייה", "rare", 150, 3, free(
      px(7, -1, [
        ".......kkkkkkkkkk.......",
        "....kkkrrwwrrrrrrkkk....",
        "..kkrrrrrwwrrrrwwrrrkk..",
        ".krrwwrrrrrrrrrwwrrrrrk.",
        "krrrwwrrrrwwrrrrrrrrrrrk",
        "krrrrrrrrrwwrrrrrrwwrrrk",
        "kRRRRRRRRRRRRRRRRRRRRRRk",
        ".kkkkkkkkkkkkkkkkkkkkkk.",
      ]),
      px(11, 7, [".kcccccccccccccck."]))),

    // glasses (translucent cloud lenses preserve each character's own eyes)
    item("glasses-cloud", "glasses", "משקפי ענן", "rare", 150, 3, free(px(8, 11, [
      "..kkk.kkk....kkk.kkk..",
      ".kwwwkwwwk..kwwwkwwwk.",
      "kwWwwiiiiwwwwiiiiwwWwk",
      "kwWwwiiiiwwwwiiiiwwWwk",
      "kWwwwiiiiwkkwiiiiwwwWk",
      ".kWWwkWWwk..kWWwkWWwk.",
      "..kkk.kkk....kkk.kkk..",
    ])) + CAT_ROUND_EYES_SVG),
    item("glasses-xray", "glasses", "משקפי רנטגן", "rare", 150, 3, free(px(9, 12, [
      "KKKKKKKKKKKKKKKKKKKKKK",
      "KBBBBBBKKKKKKKKBBBBBBK",
      "KBwKKwBKSS..SSKBwKKwBK",
      "KBBBBBBK......KBBBBBBK",
      ".KKKKKK........KKKKKK.",
    ]))),

    // shirts
    item("shirt-bamboo", "shirt", "חולצת במבוק", "common", 80, 2, worn(
      torso(Array(10).fill("aaaaaaaaaaaaaaaaaaaaaa")),
      px(16, 20, ["GGGGGGGG", ".GGGGGG."]),
      px(11, 20, ["G", "g", "G", "a", "G", "g", "G", "a", "G", "g"]),
      px(17, 21, ["G", "a", "G", "g", "G", "a", "G", "g", "G"]),
      px(23, 20, ["g", "G", "a", "G", "g", "G", "a", "G", "g", "G"]),
      px(12, 22, ["GG", ".G"]), px(24, 24, ["GG", "G."]), px(18, 26, [".GG", "G.."]))),
    item("shirt-icecream", "shirt", "חולצת גלידה", "rare", 150, 3, worn(
      torso(Array(10).fill("HHHHHHHHHHHHHHHHHHHHHH")),
      px(16, 20, ["hhhhhhhh", ".hhhhhh."]),
      px(16, 21, [
        "...krk..",
        ".kkwwkk.",
        "kwywwhwk",
        "khhwwhhk",
        ".kkkkkk.",
        "..keYe..",
        "..kYek..",
        "...kk...",
      ]),
      px(12, 22, ["h", ".h"]), px(26, 23, ["h", "h."]),
      px(12, 27, ["w"]), px(26, 27, ["w"]))),

    // pants (5 rows y=27..31 so bottom meets cuffs at y=32 cleanly)
    item("pants-corduroy", "pants", "מכנסי קורדרוי", "common", 50, 1, worn(
      torso([
        "MMMMMMMMMMyyMMMMMMMMMM",
        "mMmMmMmMmMmmMmMmMmMmMm",
        "mMmMmMmMmMmmMmMmMmMmMm",
        "mMmMmMmMmMmmMmMmMmMmMm",
        "mMmMmMmMmkkkkmMmMmMmMm",
      ], 27), cuffs("MMMM"))),
    item("pants-ski", "pants", "מכנסי סקי", "rare", 150, 3, worn(
      torso([
        "KKKKKKKKKKssKKKKKKKKKK",
        "bbbbbbbbbbqqbbbbbbbbbb",
        "bBBbbbbbbbqqbbbbbbbBBb",
        "wwwwwwwwwwqqwwwwwwwwww",
        "bbbbbbbbbbkkkkbbbbbbbb",
      ], 27), cuffs("wwww"))),

    // coats
    item("coat-denim", "coat", "ז׳קט ג׳ינס", "rare", 150, 3, worn(
      torso(COAT_ROWS),
      px(12, 23, ["y"]), px(12, 26, ["y"]), px(27, 23, ["y"]), px(27, 26, ["y"]),
      px(11, 28, ["qqqq", "qBBq"]), px(25, 28, ["qqqq", "qBBq"]))),
    item("coat-neon", "coat", "חלוק ניאון", "epic", 400, 5, worn(
      torso(tint(COAT_ROWS, { b: "N", q: "t", B: "v", k: "t" })),
      px(11, 22, ["t", "t", "t", "t", "t", "t", "t"]),
      px(28, 22, ["h", "h", "h", "h", "h", "h", "h"]),
      px(14, 21, ["l"]), px(25, 21, ["l"]),
      px(12, 28, ["t"]), px(27, 28, ["h"]))),

    // shoes
    item("shoes-rain-boots", "shoes", "מגפי גשם", "common", 80, 2, pair(29, [
      ".kkkkkk.",
      "kylyyyyk",
      "kylyyyyk",
      "kyyyyyyk",
      "kYYYYYYk",
      "kddddddk",
      ".kkkkkk.",
    ])),
    item("shoes-climbing", "shoes", "נעלי טיפוס", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "krrrrrrk",
      "kwwwwwwk",
      "krRRRRrk",
      "kKKKKKKk",
      ".kkkkkk.",
    ])),

    // accessories
    item("item-bamboo", "item", "קנה במבוק", "common", 50, 1, free(
      px(3, 6, ["kk", "gg", "GG", "gg", "gg", "GG", "gg", "gg", "GG", "gg", "gg", "GG", "gg", "gg"]),
      px(5, 8, ["kG.", "GGG", ".G."]), px(0, 11, [".Gk", "GGG", ".G."]), px(5, 14, ["GG", ".k"]),
      ARM)),
    item("item-microscope", "item", "מיקרוסקופ", "rare", 150, 3, free(
      px(0, 10, [
        "..kkkk...",
        ".kddddk..",
        ".kdBBdk..",
        "..kddk...",
        "...kdk...",
        "...kddk..",
        "..kdk.k..",
        ".kdy..k..",
        "kddddddk.",
        "kkkkkkkk.",
      ]), ARM)),

    // backgrounds
    item("bg-bamboo-forest", "bg", "יער במבוק", "common", 80, 2, scene(
      box(0, 0, 40, 29, "u"), box(0, 29, 40, 11, "g"), box(0, 28, 40, 1, "a"),
      // Soft distant bamboo silhouettes (kept calm behind the character)
      ...[11, 28].map((x) => box(x, 0, 2, 29, "a")),
      ...[1, 5, 33, 37].map((x) => box(x, 0, 2, 29, "G")),
      ...[1, 5, 33, 37].flatMap((x) => [6, 13, 20, 26].map((y) => box(x, y, 2, 1, "a"))),
      px(0, 0, ["GGGgGG", ".GG.GG"]), px(32, 0, ["GGGGGGGG", ".GG.GGG."]),
      px(3, 4, ["GGG", ".G."]), px(30, 8, ["GGG", ".G."]),
      px(7, 15, ["GG", ".G"]), px(34, 18, ["GGG", ".G."]),
      ...[[3, 33, "w"], [35, 35, "y"], [7, 36, "h"], [31, 33, "w"], [14, 37, "l"], [26, 36, "h"]]
        .map(([x, y, c]) => px(x, y, [c, "G"])))),
    item("bg-observatory", "bg", "מצפה כוכבים", "epic", 400, 5, scene(
      box(0, 0, 40, 29, "N"), box(0, 29, 40, 11, "Q"),
      box(0, 29, 40, 1, "d"), box(0, 30, 40, 1, "S"),
      // Distant purple mountain ridge + twinkling stars
      box(0, 27, 40, 2, "Q"),
      ...[[3, 3], [9, 6], [16, 2], [23, 4], [28, 7], [37, 2], [6, 10], [35, 11]]
        .map(([x, y]) => px(x, y, ["w"])),
      glint(12, 1), glint(29, 2),
      // Crescent moon (top-right, clear of every character)
      px(33, 3, [".lly.", "lyy..", "lyy..", "lyyy.", ".lly."]),
      // Observatory dome framed on the left side (stays visible beside the character)
      px(0, 14, [
        "..kkkkkk..",
        ".kssssssk.",
        "kssWWWWssk",
        "ksskkkkssk",
        "kssk..kssk",
        "kssk..kssk",
        "kssSSSSssk",
        "kkkkkkkkkk",
      ]),
      box(0, 22, 9, 7, "d"), box(2, 24, 2, 3, "l"),
      // Angled telescope on the right terrace (x=32..38 stays clear of every head)
      px(32, 14, [
        "....kkk",
        "...kBBk",
        "..kwwBk",
        ".ksskk.",
        "kkkkk..",
        "...k...",
        "..ksk..",
        "..k.k..",
        ".k...k.",
        ".k...k.",
        "k.....k",
        "k.....k",
        "k.....k",
        "k.....k",
        "k.....k",
      ]))),

    // fx
    item("fx-autumn-leaves", "fx", "עלי שלכת", "common", 50, 1, draw([
      ...[[2, 3, "f", "F"], [34, 2, "y", "Y"], [5, 13, "r", "R"], [35, 14, "f", "F"],
        [2, 23, "y", "Y"], [35, 25, "r", "R"], [7, 32, "f", "F"], [31, 33, "y", "Y"]]
        .map(([x, y, c, C], idx) => idx % 2 === 0
          ? px(x, y, [`.k${c}k.`, `k${c}${C}${c}k`, `..k${c}k`, "...k."])
          : px(x, y, [`..k${c}k`, `.k${c}${C}k`, `k${c}${c}k.`, "k...."])),
    ], { className: "cat-anim-sparkle" })),
    item("fx-butterflies", "fx", "פרפרים", "rare", 150, 3, draw([
      px(1, 3, [".kk..kk.", "khhkkhhk", "kHhkhhHk", ".k.kk.k.", ".khkkhk.", "..k..k.."]),
      px(31, 7, [".kk..kk.", "kvvkkvvk", "kxvkxvxk", ".k.kk.k.", ".kvkkvk.", "..k..k.."]),
      px(2, 21, [".kk..kk.", "kBBkkBBk", "kwBkBwBk", ".k.kk.k.", ".kBkkBk.", "..k..k.."]),
      px(31, 25, [".kk..kk.", "kyykkyyk", "klyklylk", ".k.kk.k.", ".kykkyk.", "..k..k.."]),
    ], { className: "cat-anim-sparkle" })),

    // main character (alternative to Dr. Cat & Dr. Dog; shares clothes, colors, moods)
    item("character-panda", "character", "דוקטור פנדה", "rare", 150, 3, PANDA_BASE_BACK + PANDA_BASE_HEAD),
  ];

  // The most expensive item in the shop. Level 1, so the price is the only condition.
  const PRESTIGE_ITEMS = [
    // bodyPaint colors the bare body alone, so the pink never reaches shoes or
    // companions. darkFur gives closed eyes and brows a light line.
    {
      ...furColor("color-granuloma", "אאוזנופיליק גרנולומה", "legendary", 9999, 1, GRANULOMA_FUR),
      bodyPaint: granulomaBody, darkFur: true,
    },
  ];

  // ---- Expansion of 2026-12-26: days 3-4, the swag set, facial hair and birds ----

  // Characters below draw their coat with the fur letters, so every fur color
  // repaints all of it. `natural` is their look under the default color.
  const eyePair = (y, rows) => [px(14, y, rows), px(24, y, rows)];

  // Whole-body fur colors (bodyPaint) also paint the feet, so they get plain ones.
  const PLAIN_FEET = px(FEET.x, FEET.y, tint(FEET.rows, { c: "o" }));

  // Amoeba: a wobbly cell with a purple nucleus and pseudopods.
  const AMOEBA_HEAD = px(8, 5, [
    "......kkkkk......kkk....",
    "....kkoooookkkkkkoookk..",
    "..kkoCCooovvvvoooooookk.",
    ".koooCooovxxVVvoooooook.",
    "koooooooovxVVVvooouuoook",
    "kooooooooovvvvoooouuoook",
    "koouuooooooooooooooooook",
    "koouowKKoooooooowKKooook",
    "kooooKKKooooooooKKKooook",
    "koCooKKKooooooooKKKooCok",
    "kopppoooooooooooooopppok",
    ".koooooookooookoooooook.",
    "..kkooooookkkkooooookk..",
    "....kkooooooooooooookk..",
    "......kkkkkkkkkkkkkk....",
  ]);
  const AMOEBA_BACK = draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    px(28, 23, ["....kkkk.", "..kkooook", ".koooCook", "kooooook.", "koooook..", "koookk...", "kkkk....."]),
    px(5, 27, [".kkk..", "kooook", "koCook", "kooook", ".kkkkk"]),
    px(BODY.x, BODY.y, tint(BODY.rows, { O: "o", c: "C" })),
    px(16, 24, [".uu.", "uiiu", "uiiu", ".uu."]), px(22, 27, ["vv", "vV"]),
    px(FEET.x, FEET.y, tint(FEET.rows, { c: "o" })),
  ], { className: "amoeba-base-back" });

  // Frog: eye domes above the head, wide mouth, folded hind legs.
  const FROG_HEAD = px(8, 5, [
    "....kkkk........kkkk....",
    "..kkCCookk....kkooCCkk..",
    ".kooooooookkkkooooooook.",
    ".koowwwwoooooooowwwwook.",
    "koowwwwwwoooooowwwwwwook",
    "koowwwwwwoooooowwwwwwook",
    "koowwKKKwoooooowKKKwwook",
    "koowwwKKwoooooowwKKwwook",
    "koowwKKKwoooooowKKKwwook",
    "kooowwwwooOooOoowwwwoook",
    "koppooooooooooooooooppok",
    "kookooooooooooooooookook",
    ".kookkkkkkkkkkkkkkkkook.",
    "..kooccccccccccccccook..",
    "...kkkkkkkkkkkkkkkkkk...",
  ]);
  const frogBack = (feet) => draw([
    box(11, 34, 20, 2, "z"), box(7, 35, 27, 1, "z"),
    ...both(5, 26, [".kkkk", "koook", "kCoOo", "koOoo", "koooo", "koooo", ".kkkk"]),
    px(BODY.x, BODY.y, tint(BODY.rows, { O: "o" })),
    feet,
  ], { className: "frog-base-back" });
  const FROG_BACK = frogBack(px(FEET.x, FEET.y, ["kCoCokkkkkkkkkkoCoCk", "kooook........kooook", ".kkkk..........kkkk."]));

  // Birds share one round head; the eyes are 2x3 pixels at (14,11) and (24,11).
  const BIRD_EYES = eyePair(11, ["wK", "KK", "KK"]);
  const BIRD_HEAD = sym(5, [
    "........kkkk", ".....kkkoooo", "....kooooooo", "...koooooooo", "..kooooooooo", "..kooooooooo", "..kooooooooo",
    "..kooooooooo", "..kooooooooo", "..kooooooooo", "..kooooooooo",
  ]);
  const birdFeet = (light, dark) => px(FEET.x, FEET.y, [
    `k${light}${light}${light}${light}kkkkkkkkkk${light}${light}${light}${light}k`,
    `k${light}${dark}${light}${dark}k........k${dark}${light}${dark}${light}k`,
    ".kkkk..........kkkk.",
  ]);

  // Rooster: comb (hidden under hats), beak with wattles, golden neck feathers, arched tail.
  const ROOSTER_COMB = draw([sym(0, [
    "....kk", ".kk.kr", "krrkrr", "krfrrr", "krfrrr", ".krrrr", ".krrrr",
  ])], { className: "rooster-comb" });
  const ROOSTER_BEAK = sym(13, ["..kk", ".kyy", "kyyl", "kYYY", ".kkk"]);
  const ROOSTER_HEAD = draw([
    BIRD_HEAD,
    sym(16, [".kCooooooooo", ".kCCoCoooooo", "kCCoCCoCoooo", "kCkCCkCCkCCk", ".k.kk.kk.kk."]),
    ...both(11, 15, ["rr", "rr"]), ...BIRD_EYES,
    sym(17, ["krrr", "krrR", "krrk", "kRrk", ".kk."]), ROOSTER_BEAK,
  ], { className: "rooster-base-head" });
  const roosterBack = (feet) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    px(28, 12, [
      "......kkkk..", "....kkGGGGk.", "...kGGggGGGk", "..kGGgkkkGGk", "..kGgkTTTkGk", ".kGgkTttTTkk",
      ".kGgkTtkkTTk", "kGGkTtk.kTTk", "kGGkTtk..kk.", "kGGkTtk.....", "kGGGTTk.....", "kGGGTk......", "kGGGk.......",
      "kGGk........", "kGk.........", "kk..........",
    ]),
    BODY, ...both(10, 23, [".OOO", "OoOo", "OOoO", "oOOo", ".OO."]), feet,
  ], { className: "rooster-base-back" });
  const ROOSTER_BACK = roosterBack(birdFeet("y", "Y"));

  // Goose: orange bill with a knob, neck running into the body, upturned tail.
  const GOOSE_BEAK = sym(10, ["..kk", ".kff", ".kfl", "..kf", ".kff", "kfFf", "kfff", "kFFF", ".kkk"]);
  const GOOSE_HEAD = draw([
    BIRD_HEAD,
    sym(16, ["....kooooooo", ".....koooooo", "......kooooo", "......kOoooo", "......koOooo"]),
    ...both(11, 15, ["pp"]), ...BIRD_EYES, GOOSE_BEAK,
  ], { className: "goose-base-head" });
  const gooseBack = (feet) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    px(28, 23, ["......kk", "....kkok", "..kkoook", "kkoooook", "koooOok.", "kooOOk..", "kkkkk..."]),
    px(BODY.x, BODY.y, tint(BODY.rows, { O: "o" })),
    ...both(11, 23, ["OOO..", "oooO.", "oooOO", "OOooO", "ooOO.", ".OO.."]), feet,
  ], { className: "goose-base-back" });
  const GOOSE_BACK = gooseBack(birdFeet("f", "F"));

  // Facial hair sits under the nose of every character; it shares the glasses
  // slot, so it replaces glasses. Birds get their beak drawn back over it.
  const whiskers = (entry) => ({ ...entry, whiskers: true });
  const CURLY = [
    ".kk........", "kMMk.......", "kMkk.MMMMM.", "kMMkkMmmMMM", ".kMMMMMMMkk", "..kkkkkkk..",
  ];
  const FULL_BEARD = [
    "kM.........", "kMM........", "kMMMMMMMMM.", "kMMMMMmmMMM", ".kMMmMMMMkk", ".kMMMMMkRRR", "..kMMmMMkkk",
    "...kMMMMmMM", "....kMMMMMM", ".....kkMMmM", ".......kkkk",
  ];

  // Two crossing strands with rungs: DNA along x (shirt) or y (effect).
  const helix = (from, to, center, reach, vertical) => {
    const cells = [];
    const dot = (along, across, color) => cells.push(vertical ? box(across, along, 1, 1, color) : box(along, across, 1, 1, color));
    for (let at = from; at <= to; at += 1) {
      const swing = Math.round(reach * Math.sin(((at - from) * Math.PI) / 5.5));
      const [low, high] = [Math.min(-swing, swing), Math.max(-swing, swing)];
      if (at % 2 === 0) for (let k = low + 1; k < high; k += 1) dot(at, center + k, "s");
      dot(at, center + swing, "h");
      dot(at, center - swing, "B");
    }
    return cells;
  };

  // 3x5 letters for signs.
  const LETTERS = {
    A: [".#.", "#.#", "###", "#.#", "#.#"], C: [".##", "#..", "#..", "#..", ".##"], D: ["##.", "#.#", "#.#", "#.#", "##."],
    J: ["..#", "..#", "..#", "#.#", ".#."], R: ["##.", "#.#", "##.", "#.#", "#.#"], T: ["###", ".#.", ".#.", ".#.", ".#."],
    Z: ["###", "..#", ".#.", "#..", "###"],
  };
  const sign = (x, y, text, colors) => [...text].flatMap((ch, i) => (LETTERS[ch]
    ? [px(x + i * 4, y, LETTERS[ch].map((row) => row.replace(/#/g, colors[i % colors.length])))] : []));

  const flower = (x, y, petal, heartColor = "y") => px(x, y, [`.${petal}.`, `${petal}${heartColor}${petal}`, `.${petal}.`]);

  const DAILY3_ITEMS = [
    furColor("color-matcha-milk", "מאצ׳ה־חלב", "common", 80, 2,
      (key, x, y) => ((key === "o" && (x + y) % 9 < 2) ? "#8fb35f" : solid("#a8c686", "#7ba23f", "#f7f3e3", "#d9e8c3")(key))),
    furColor("color-jellyfish", "מדוזה זוהרת", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 5 + y * 7) % 23 === 0) return "#d7fff6";
      return banded(6, [
        solid("#f9a8d4", "#ec4899", "#fff0f7", "#fbcfe8"),
        solid("#c084fc", "#9333ea", "#faf5ff", "#e9d5ff"),
        solid("#818cf8", "#6366f1", "#eef2ff", "#c7d2fe"),
        solid("#38bdf8", "#0284c7", "#f0f9ff", "#bae6fd"),
        solid("#2dd4bf", "#0d9488", "#f0fdfa", "#99f6e4"),
      ])(key, x, y);
    }),

    item("hat-sailor", "hat", "כובע מלח", "common", 80, 2, free(sym(0, [
      "......kkkkkk", "...kkkwwwwww", "..kwwwwwwwww", "..kwwwwwwwWW", "kkkkkkkkkkkk",
      "kwwwwwwwwwww", "kwbbbbbbbbbb", "kwwwwwwwwwww", "kWWWWWWWWWWW", ".kkkkkkkkkkk",
    ]))),
    item("hat-petridish", "hat", "צלחת פטרי", "rare", 150, 3, free(
      sym(0, [
        "......kkkkkk", "...kkkAAAAAA", ".kkAArrrrrrr", "kAArrrrrrrrr", "kArrrrrrrrrr", "kAArrrrrrrrr", "kAAAArrrrrrr",
        "kBAAAAAAAAAA", ".kkBBBBBBBBB", "...kkkkkkkkk",
      ]),
      px(14, 2, ["HH.", "HlH", ".H."]), px(20, 4, ["wH", "HH"]), px(25, 2, [".H.", "HwH", ".H."]), px(17, 5, ["l"]), px(23, 3, ["l"]),
    ) + CAT_EARS_SVG),

    item("glasses-infinity", "glasses", "משקפי אינסוף", "common", 80, 2, free(sym(11, [
      "..vvvvv....", ".vxiiivv...", "vxiiiiivv..", "vviiiiiivvv", "vviiiiivvVV", ".vviiivvV..", "..vvvvv....",
    ])) + CAT_ROUND_EYES_SVG),
    item("glasses-magnifier", "glasses", "משקפי זכוכית מגדלת", "rare", 150, 3, free(
      ...both(6, 17, ["...kmk", "..kmk.", ".kmk..", ".kk..."]),
      ...both(9, 9, [
        "..kkkkkk..", ".kYYYYYYk.", "kYwwwwwwYk", "kYwKKKKwYk", "kYwKwKKwYk", "kYwKKKKwYk", "kYwwwwwwYk", ".kYYYYYYk.", "..kkkkkk..",
      ]), box(19, 13, 2, 1, "k"))),

    item("shirt-watermelon", "shirt", "חולצת אבטיח", "common", 80, 2, worn(torso([
      "hhhhhhGGGGGGGGGGhhhhhh",
      "hhhhhhhaaaaaaaahhhhhhh",
      "hhhKhhhhhhKhhhhhhhKhhh",
      "hhhKhhhhhhKhhhhhhhKhhh",
      "hhhhhhKhhhhhhhKhhhhhhh",
      "hhhhhhKhhhhhhhKhhhhhhh",
      "HHHHHHHHHHHHHHHHHHHHHH",
      "aaaaaaaaaaaaaaaaaaaaaa",
      "GGGGGGGGGGGGGGGGGGGGGG",
    ]))),
    item("shirt-dna", "shirt", "חולצת DNA", "rare", 150, 3, worn(
      torso(Array(9).fill("N".repeat(22))), px(15, 20, ["QQQQQQQQQQ", ".QQQQQQQQ."]), ...helix(9, 30, 24, 2.4, false))),

    item("pants-khaki", "pants", "מכנסי חאקי", "common", 50, 1, worn(torso(halves([
      "MMMMMMMMMMy", "eemeeeeeeem", "eeemeeeeeem", "eeeeeeeeeem", "eeeeeeeeekk",
    ]), 27), cuffs("mmmm"))),
    item("pants-bubble", "pants", "מכנסי בועות", "rare", 150, 3, worn(torso([
      "bbbbbbbbbbbbbbbbbbbbbb",
      "BwuBBBBBuuBBBBwuBBBBBB",
      "BuuBBwuBuuBBBBuuBBuuBB",
      "BBBBBuuBBBBBuuBBBBuwBB",
      "BBwuBBBBBkkkkBBBwuBBBB",
    ], 27), cuffs("uuuu"))),

    item("coat-floral", "coat", "חלוק פרחוני", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "H", q: "H", B: "w", k: "h" })),
      flower(11, 21, "r"), flower(10, 26, "v"), flower(14, 28, "r"), flower(26, 21, "v"), flower(27, 26, "r"), flower(23, 28, "t"))),
    item("coat-hazmat", "coat", "חליפת מגן", "epic", 400, 5, worn(
      torso(halves([
        "SSSSSSSSSSS", "yyyyySSSSSD", "yyyyyyyyyyD", "yyyyYyyyyyD", "yyyYyyyyyyD", "yyyYyyyyyyD", "yyyYyyyyyyD",
        "KyKyKyKyKyK", "yKyKyKyKyKy", "yyyyyyyyyyY", "yyyyyyyyyyY", "YYYYYYYYYkk",
      ])),
      px(12, 22, ["KKKKK", "KyKyK", "KKyKK", "KyKyK", "KKKKK"]))),

    item("shoes-boat", "shoes", "נעלי סירה", "common", 50, 1, free(...both(9, 31, [
      ".kkkkkk.", "kmmwwmMk", "kmwmmwMk", "kmmmmmMk", "kwwwwwwk", ".kkkkkk.",
    ]))),
    item("shoes-flippers", "shoes", "סנפירים", "rare", 150, 3, free(...both(4, 30, [
      ".....kkkkkk.", "....kTTTTTTk", "...kttttttTk", "..ktuttuttk.", ".ktuttuttTk.", "ktuttutttTk.", ".kkkkkkkkk..",
    ]))),

    item("item-magnet", "item", "מגנט פרסה", "common", 50, 1, free(
      px(3, 6, ["y.y", ".l.", "y.y"]),
      px(0, 10, [
        "kkkk.kkkk", "kwWk.kwWk", "kwWk.kwWk", "krrk.krRk", "krrk.krRk", "krrk.krRk", "krrrkrrRk", "krfrrrrRk", ".krrrrRk.", "..kkkkk..",
      ]), ARM)),
    item("item-flask", "item", "ארלנמייר", "rare", 150, 3, free(
      px(3, 4, ["u..", "..t", ".u."]),
      px(0, 8, [
        "..kkkkk..", "...kwk...", "...kAk...", "...kAk...", "..kwAAk..", "..kwAAk..", ".kwAAAAk.", ".ktttttk.",
        "kttuttttk", "ktttttutk", "kTTTTTTTk", ".kkkkkkk.",
      ]), ARM)),

    item("bg-reef", "bg", "שונית אלמוגים", "common", 80, 2, scene(
      box(0, 0, 40, 10, "B"), box(0, 10, 40, 24, "b"), box(0, 34, 40, 6, "e"), box(0, 33, 40, 1, "l"),
      ...[[4, 0], [16, 0], [30, 0]].map(([x, y]) => px(x, y, ["uuu...", ".uuu..", "..uu..", "...uu.", "....u."])),
      px(0, 22, ["..kk..kk.", ".khhkkhhk", ".khhkkhhk", "kkhhkhhk.", "khhhhhk..", "khHhhhkkk", ".khhhhhhk", "..khhHhk.", "..khhhk..", "..khhhk..", "..khhhk.."]),
      px(32, 24, ["k.kk.kk.", "vkvvkvvk", "vkvvkvvk", "vvvvvvk.", "kvxvvvk.", ".kvvxk..", ".kvvvk..", ".kvvvk..", ".kvvvk.."]),
      px(0, 11, ["..kkkk..k", ".kyyyykyk", "kyKywyyyk", ".kyyyykyk", "..kkkk..k"]),
      px(32, 14, ["k..kkkk.", "kfkffffk", "kfffwfKk", "kfkffffk", "k..kkkk."]),
      ...[[3, 5], [35, 8], [6, 19], [36, 21]].map(([x, y]) => px(x, y, [".u.", "uwu", ".u."])),
      px(5, 36, ["r.r", ".r.", "r.r"]), px(33, 36, ["ww", "WW"]))),
    item("bg-petridish", "bg", "צלחת פטרי ענקית", "epic", 400, 5, scene(
      box(0, 0, 40, 40, "Q"), box(0, 35, 40, 5, "d"), box(0, 34, 40, 1, "S"),
      ...Array.from({ length: 37 }, (_, i) => {
        const y = i - 18;
        const half = Math.round(Math.sqrt(19.4 ** 2 - y * y));
        const inner = Math.abs(y) < 17 ? Math.round(Math.sqrt(17.2 ** 2 - y * y)) : 0;
        return px(20 - half, i, [`k${"A".repeat(half * 2 - 2)}k`].map((row) => (inner
          ? row.slice(0, half - inner) + "r".repeat(inner * 2) + row.slice(half + inner) : row)));
      }),
      ...[[5, 11], [32, 8], [3, 21], [33, 22], [12, 4], [25, 3]].map(([x, y], i) =>
        px(x, y, tint([".HHH.", "HbbbH", "HbwbH", "HbbbH", ".HHH."], { b: "lgw"[i % 3] }))),
      ...[[9, 7], [29, 13], [4, 17], [35, 18], [19, 3], [7, 28], [32, 29]].map(([x, y]) => px(x, y, ["Hl", "lH"])))),

    item("fx-spores", "fx", "נבגים מרחפים", "common", 50, 1, draw([
      ...[[1, 2], [34, 4], [2, 24], [34, 27]].map(([x, y]) => px(x, y, ["G.G.G", ".aaa.", "GaGaG", ".aaa.", "G.G.G"])),
      ...[[4, 13], [35, 16], [27, -2], [1, 32]].map(([x, y]) => px(x, y, [".v.", "vxv", ".v."])),
      ...[[8, 0], [1, 9], [37, 12], [6, 19], [38, 22]].map(([x, y]) => px(x, y, ["a"])),
    ], { className: "cat-anim-sparkle" })),
    item("fx-dna", "fx", "סלילי DNA", "rare", 150, 3, draw([
      ...helix(-2, 31, 3, 2.6, true), ...helix(-2, 31, 36, 2.6, true),
    ], { className: "cat-anim-sparkle" })),

    item("character-amoeba", "character", "דוקטור אמבה", "rare", 150, 3, AMOEBA_BACK + draw([AMOEBA_HEAD])),
  ];

  const DAILY4_ITEMS = [
    furColor("color-dewdrop", "טיפת טל", "common", 80, 2,
      (key, x, y) => ((key === "o" && (x * 5 + y * 3) % 17 === 0) ? "#ffffff" : solid("#7fd8c9", "#3aa88f", "#eafff8", "#b8f0df")(key))),
    furColor("color-firefly-night", "ליל גחליליות", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 7 + y * 5) % 19 === 0) return "#fef3a5";
      return banded(6, [
        solid("#2c3e78", "#1d2a57", "#dbeafe", "#7db4e6"),
        solid("#24598c", "#183f66", "#e0f2fe", "#7dd3fc"),
        solid("#1f7580", "#14525a", "#ecfeff", "#67e8f9"),
        solid("#218a7c", "#16645a", "#f0fdfa", "#5eead4"),
        solid("#2f8f5b", "#1f6b41", "#f0fdf4", "#86efac"),
      ])(key, x, y);
    }),

    item("hat-lily-pad", "hat", "כובע עלה נופר", "common", 80, 2, free(
      sym(3, [
        "........kkkkkk", "...kkkkkgggggg", ".kkgggggggaggg", "kgggaggggaggGg", "kggggaggagggGg", ".kkGGggggGGggg", "...kkkkkkkkkkk",
      ]),
      px(25, 6, ["..k.", ".kk.", "kkk."]),
      px(15, -3, ["....kk....", "..kkHHkk..", ".khkHHkhk.", "khhHllHhhk", "khhHllHhhk", ".khhhhhhk.", "..kkkkkk.."]),
    ) + CAT_EARS_SVG),
    item("hat-tophat", "hat", "כובע צילינדר", "rare", 150, 3, free(
      sym(-3, ["kkkkkkkk", "kSddDDDD", "kSdDDDDD", "kSdDDDDD", "kSdDDDDD", "kSdDDDDD", "krrrrrrr", "kRRRRRRR"]),
      sym(5, [".kkkkkkkkk", "kSddDDDDDD", ".kkkkkkkkk"])) + CAT_EARS_SVG),

    item("glasses-aviator", "glasses", "משקפי טייסים", "common", 80, 2, free(
      ...both(9, 11, ["yyyyyyyyy", "yKdSKKKKy", "yKSdKKKKy", "yKKKKKKKy", ".yKKKKKy.", "..yyyyy.."]),
      box(18, 11, 4, 1, "Y"), box(18, 13, 4, 1, "Y"), ...both(8, 11, ["Y"]))),
    item("glasses-frog-eyes", "glasses", "משקפי עיני צפרדע", "rare", 150, 3, free(
      ...both(9, 8, [
        "..kkkkkk..", ".kggaaggk.", "kgwwwwwwgk", "kgwwwwwwgk", "kgKKKKKKgk", "kgKKwKKKgk", "kgwwwwwwgk", ".kGggggGk.", "..kkkkkk..",
      ]), box(19, 12, 2, 1, "k"))),

    item("shirt-pond", "shirt", "חולצת בריכה", "common", 80, 2, worn(
      torso(["BBBBBBbbbbbbbbbbBBBBBB", "BBBBBBBbbbbbbbbBBBBBBB", ...Array(7).fill("B".repeat(22))]),
      px(11, 23, [".ggg..", "ggGggg", ".gggG."]), px(13, 22, ["h.h", ".y."]),
      px(23, 25, [".gggg.", "gggGgg", ".GG.g."]), px(17, 27, ["ww..ww"]), px(23, 22, ["uu.uu"]), px(18, 24, ["uu"]), px(12, 27, ["uu"]))),
    item("shirt-piano", "shirt", "חולצת פסנתר", "rare", 150, 3, worn(torso([
      "DDDDDDrrrrrrrrrrDDDDDD",
      "DDDDDDDRRRRRRRRDDDDDDD",
      "yyyyyyyyyyyyyyyyyyyyyy",
      "wwKKwKKwswwKKwKKwKKwsw",
      "wwKKwKKwswwKKwKKwKKwsw",
      "wwswwswwswwswwswwswwsw",
      "wwswwswwswwswwswwswwsw",
      "DDDDDDDDDDDDDDDDDDDDDD",
      "DDDDDDDDDDDDDDDDDDDDDD",
    ]))),

    item("pants-linen", "pants", "מכנסי פשתן", "common", 50, 1, worn(torso(halves([
      "sssssssssss", "WWWWWWWWWWW", "WsWWWsWWWsW", "WWWsWWWsWWs", "WsWWWsWWWkk",
    ]), 27), px(18, 28, ["m..m", "m..m"]), cuffs("ssss"))),
    item("pants-camo", "pants", "מכנסי הסוואה", "rare", 150, 3, worn(torso([
      "MMMMMMMMMMyyMMMMMMMMMM",
      "GGggGGmmGGGGaaGGGmmGGg",
      "gggGGmmmGGGGGaaGGGmGgg",
      "GgGaaGmGGGGggGGGaaGGGg",
      "mGGGaaGGGkkkkgGGGaGGmm",
    ], 27), cuffs("GmGg"))),

    item("coat-tuxedo", "coat", "טוקסידו", "rare", 150, 3, worn(
      box(15, 20, 10, 12, "w"), torso(tint(COAT_ROWS, { b: "D", q: "d", B: "S", k: "K" })),
      sym(20, ["rrk", "rrR", "rrk"]), box(19, 25, 1, 1, "K"), box(19, 28, 1, 1, "K"), px(11, 23, ["w.w", "www"]))),
    item("coat-poncho", "coat", "פונצ׳ו צבעוני", "epic", 400, 5, worn(...[
      sym(20, [
        "....krrrrrrrrr", "..kkrryrryrryr", ".kyyyyyyyyyyyy", ".kttttttttttTt", "kttwttwttwttwt", "ktwwwwwwwwwwww", "kttttttttttttt",
        "kvvvvvvvvvvvvv", "kvyvvyvvyvvyvv", "krrrrrrrrrrrrr", "kykykykykykyky", ".y.y.y.y.y.y.y",
      ]),
    ].map(over))),

    item("shoes-soccer", "shoes", "נעלי כדורגל", "common", 50, 1, free(...both(9, 31, [
      ".kkkkkk.", "kgGwwggk", "kggwgwgk", "kgwgwggk", "kwwwwwwk", "kk.kk.kk",
    ]))),
    item("shoes-platform", "shoes", "נעלי פלטפורמה", "rare", 150, 3, free(...both(9, 28, [
      ".kkkkkk.", "khHHhhhk", "khHhhhhk", "khhhhhhk", "kvvvvvvk", "kxyxyxyk", "kvvvvvvk", "kyxyxyxk", ".kkkkkk.",
    ]))),

    item("item-lantern", "item", "עששית נייר", "common", 50, 1, free(ARM, px(0, 23, [
      "....k....", "..kkkkk..", ".krrrrrk.", "krfyyyfrk", "krflllfrk", "krflllfrk", "krfyyyfrk", ".kRrrrRk.", "..kkkkk..",
      "...yky...", "....y....", "...y.y...",
    ]))),
    item("item-guitar", "item", "גיטרה", "rare", 150, 3, free(
      px(3, -1, [".kkkk.", "ykMMky", ".kMMk.", "ykMMky", ".kkkk."]),
      ...Array.from({ length: 19 }, (_, i) => px(4, 4 + i, [i % 4 === 3 ? "kssk" : "kDDk"])),
      px(0, 22, [
        "..kkkkkkkk..", ".kmmmmmmmMk.", ".kmmmmmmmMk.", "..kmmKKmMk..", "..kmKKKKMk..", ".kmmKKKKmMk.", "kmmmmKKmmmMk",
        "kmmmmssmmmMk", "kmmMMMMMMmMk", "kmmmmmmmmmMk", ".kmmmmmmMMk.", "..kkkkkkkk..",
      ]), ARM)),

    item("bg-pond", "bg", "בריכת נופרים", "common", 80, 2, scene(
      box(0, 0, 40, 14, "A"), box(0, 14, 40, 26, "B"), box(0, 12, 40, 2, "g"), box(0, 14, 40, 1, "b"),
      px(31, 1, [".yyyy.", "yyllyy", "ylyyyy", "yyyyyy", ".yyyy."]), px(3, 2, ["..www..", "wwwwwww"]), px(19, 4, ["..www..", "wwwwwww"]),
      ...[[1, 6], [5, 9], [33, 9], [37, 6]].map(([x, y]) =>
        px(x, y, [".M.", ".M.", ".M.", ".G.", ".G.", "GG.", ".GG", ".G.", ".G.", ".G.", ".G."])),
      ...[[0, 23], [32, 21], [0, 34], [31, 34]].map(([x, y]) => px(x, y, ["..kkkkk..", ".kggaggk.", "kgggggkkk", ".kGGGGGk.", "..kkkkk.."])),
      px(2, 20, [".khk.", "khHhk", "khyhk"]), px(33, 31, [".khk.", "khHhk", "khyhk"]),
      ...[[6, 18], [33, 18], [2, 30], [35, 28]].map(([x, y]) => px(x, y, ["uuu"])))),
    item("bg-jazz-club", "bg", "מועדון ג׳אז", "epic", 400, 5, scene(
      box(0, 0, 40, 33, "N"), box(0, 33, 40, 7, "M"), box(0, 32, 40, 1, "m"), box(0, 36, 40, 1, "m"),
      ...Array.from({ length: 24 }, (_, i) => box(17 - Math.floor(i / 2), 8 + i, 6 + 2 * Math.floor(i / 2), 1, "Q")),
      ...[0, 34].map((x) => px(x, 0, Array(32).fill("rRrrRr"))), box(0, 0, 40, 1, "R"),
      ...sign(12, 2, "JAZZ", "hytx"), box(11, 0, 1, 8, "Q"), box(28, 0, 1, 8, "Q"),
      box(0, 24, 6, 1, "y"), box(34, 24, 6, 1, "y"))),

    item("fx-ripples", "fx", "אדוות מים", "common", 50, 1, draw([
      ...[[0, 3], [32, 0], [32, 15], [0, 27]].map(([x, y]) =>
        px(x, y, ["..bbbb..", ".bBBBBb.", "bB.ww.Bb", ".bBBBBb.", "..bbbb.."])),
      ...[[2, 14], [34, 28], [28, -2]].map(([x, y]) => px(x, y, [".b.", "bBb", "bwb", ".b."])),
    ], { className: "cat-anim-sparkle" })),
    item("fx-snowflakes", "fx", "פתיתי שלג", "rare", 150, 3, draw([
      ...[[0, 1], [33, 4], [0, 25], [32, 24]].map(([x, y]) =>
        px(x, y, ["...w...", ".w.w.w.", "..wBw..", "wwBwBww", "..wBw..", ".w.w.w.", "...w..."])),
      ...[[3, 13], [35, 15], [28, -2], [9, -1], [2, 34]].map(([x, y]) => px(x, y, ["w.w", ".B.", "w.w"])),
      ...[[8, 5], [1, 10], [38, 1], [1, 20], [37, 21]].map(([x, y]) => px(x, y, ["w"])),
    ], { className: "cat-anim-sparkle" })),

    item("character-frog", "character", "דוקטור צפרדע", "rare", 150, 3, FROG_BACK + draw([FROG_HEAD])),
  ];

  const SWAG_ITEMS = [
    whiskers(item("glasses-mustache", "glasses", "שפם קלאסי", "common", 50, 1, free(sym(16, [
      "..MMMMM.", "kkMmmMMM", "kMMMMMMk", ".kkkkkk.",
    ])))),
    whiskers(item("glasses-mustache-curly", "glasses", "שפם מסולסל", "common", 80, 2, free(sym(14, CURLY)))),
    whiskers(item("glasses-mustache-thick", "glasses", "שפם עבות", "rare", 150, 3, free(sym(16, [
      "..SSSSSS.", ".kSssSSss", "kSSSsSSSs", "kSdSSSdSS", "kdSkdSkdS", ".kk.kk.kk",
    ])))),
    whiskers(item("glasses-mustache-gold", "glasses", "שפם זהב", "epic", 400, 5, free(
      sym(14, CURLY.map((row) => row.replace(/M/g, "y").replace(/m/g, "l"))), glint(6, 11), glint(32, 18)))),

    item("hat-swag-cap", "hat", "כובע הפוך", "rare", 150, 3, free(
      ...both(5, 8, ["kkkk", "krrr", ".kkk"]),
      sym(0, [
        ".......kkkkk", ".....kkrrrrr", "...kkrrrrrrR", "..krrfrrrrrR", ".krrfrrrrrrR", ".krrrrrrkkkk", "krrrrrrkDDDD", "krrrrrkDDDDD",
        "krrrrrk.....", "kRRRRkwwwwww", "kkkkkkkkkkkk",
      ]))),
    item("glasses-swag-gold", "glasses", "משקפי סוואג זהב", "rare", 150, 3, free(
      sym(11, [
        "kkkkkkkkkkkk", "kyllyyyyyyyy", "kyKdSKKKKKyy", "kyKSKKKKKKyk", ".kyKKKKKKyk.", "..kyyyyyyk..", "...kkkkkk...",
      ]), glint(30, 9))),
    item("shirt-basketball", "shirt", "גופיית כדורסל", "common", 80, 2, worn(
      torso(halves([
        "...wrrrw...", "...wrrrrwww", "..wrrrrrrrr", "..wrrrrrrrr", ".wrrrrrrrrr", "wrrrrrrrrrr", "wrrrrrrrrrr", "wrrrrrrrrrr", "wwwwwwwwwww",
      ])),
      px(16, 23, ["www..www", "..w....w", "www..www", "w......w", "www..www"]))),
    item("pants-baggy", "pants", "מכנסי באגי", "common", 80, 2, free(
      sym(26, [
        "...kkkkkkkkkk", "..kMMMMMMMMMy", ".kbBbbbbbbbbq", ".kbBbbbbbbbbq", "kbbBbbbbbbbkk", "kbbbbbbbbbbk.", "kBBBBBBBBBBk.", ".kkkkkkkkkk..",
      ]))),
    item("coat-fur", "coat", "מעיל פרווה", "epic", 400, 5, worn(
      torso(tint(COAT_ROWS, { b: "m", q: "m", B: "w", k: "s" })),
      ...[[10, 24], [13, 26], [11, 28], [14, 23], [26, 24], [28, 26], [25, 28], [23, 23], [28, 29], [12, 30]]
        .map(([x, y]) => px(x, y, ["M.", ".M"])),
      ...both(9, 20, ["kwWwwWww", "kWwwWwwW", "kwwWwwW.", ".kWkWkk."]).map(over),
      box(9, 31, 9, 1, "w"), box(22, 31, 9, 1, "w"))),
    item("shoes-high-tops", "shoes", "סניקרס גבוהות", "rare", 150, 3, free(...both(9, 28, [
      ".kkkkkk.", "krRrwwrk", "krRrrwrk", "krrrwwrk", "krrrrwrk", "kwwwrrrk", "kwwwwwwk", "kWWWWWWk", ".kkkkkk.",
    ]))),
    item("item-gold-chain", "item", "שרשרת זהב עבה", "epic", 400, 5, free(
      sym(20, ["kyk......", "kYyk.....", ".kyYk....", "..kYyk...", "...kyYkkk", "....kYyYy", ".....kkkk"]),
      px(16, 25, ["..kkkk..", ".kyllyk.", "kyyKKyyk", "kyKyyyYk", "kyyKKyYk", "kyyyyKYk", "kyyKKYYk", ".kYYYYk.", "..kkkk.."]))),
    item("item-boombox", "item", "בומבוקס", "rare", 150, 3, free(
      note(1, 2, "h"),
      px(0, 10, [
        "..kkkkkkkk..", "..k......k..", "kkkkkkkkkkkk", "kSrSyllySgSk", "kSSSSSSSSSSk", "kSKKKSSKKKSk", "kKKwKKKKwKKk", "kKwsKSSKwsKk",
        "kSKKKSSKKKSk", "kkkkkkkkkkkk",
      ]), ARM)),
    item("bg-graffiti", "bg", "קיר גרפיטי", "epic", 400, 5, scene(
      box(0, 0, 40, 34, "m"),
      ...Array.from({ length: 9 }, (_, i) => [box(0, 3 + i * 4, 40, 1, "M"),
        ...[0, 1, 2, 3, 4].map((n) => box(n * 8 + (i % 2) * 4 + 3, i * 4, 1, 3, "M"))]).flat(),
      box(0, 34, 40, 6, "d"), box(0, 33, 40, 1, "S"),
      ...[box(8, 0, 25, 7, "k"), box(9, 1, 23, 5, "N")], ...sign(9, 1, "DR.CAT", "yyyhhh"),
      px(0, 10, [".kkkkkk.", "kttttttk", "ktwtttwk", "ktKttKtk", "kttttttk", "ktkkkktk", "kttttttk", ".kkkkkk.", "..t..t..", "..t....."]),
      px(32, 11, [".kk.kk..", "khhkhhk.", "khwhhhk.", "khhhhhk.", ".khhhk..", "..khk...", "..hk....", "..h....."]),
      px(1, 24, ["...y...", "...y...", "yyyyyyy", ".yylyy.", "..yyy..", ".yy.yy.", ".y...y."]),
      px(33, 23, ["..vvv..", ".v...v.", "v.v.v.v", "v.....v", "v.vvv.v", ".v...v.", "..vvv.."]))),
    item("fx-bling", "fx", "בלינג", "rare", 150, 3, draw([
      ...[[0, 5], [31, 19], [0, 30]].map(([x, y]) => px(x, y, ["kkkkkkkkk", "kgGgggGgk", "kggglgggk", "kgGgggGgk", "kkkkkkkkk"])),
      ...[[32, 3], [1, 17]].map(([x, y]) => px(x, y, [".kkkkk.", "kuwuBuk", "kkkkkkk", ".kuBbk.", "..kBk..", "...k..."])),
      sparkle(26, -3), glint(8, 0), glint(35, 12), glint(35, 30), glint(2, 13),
    ], { className: "cat-anim-sparkle" })),
  ];

  // Requested on 2026-12-26: rooster and goose, hair ribbon and beards.
  const FARM_ITEMS = [
    item("character-rooster", "character", "דוקטור תרנגול", "rare", 150, 3, ROOSTER_BACK + ROOSTER_COMB + ROOSTER_HEAD),
    item("character-goose", "character", "דוקטור אווז", "rare", 150, 3, GOOSE_BACK + GOOSE_HEAD),
    item("pet-rooster", "pet", "תרנגול מלווה", "rare", 150, 3, free(px(26, 17, [
      "...kk.kk......",
      "..krrkrrk.kkk.",
      "..krrrrrkkGGGk",
      ".kffffffkGGTGk",
      ".kfwKfffkGTkGk",
      "kyfKKfffkGTkkk",
      "yyyffffFkGTk..",
      "kYkfffFFkGTk..",
      ".krkffFFFkTk..",
      ".krkfmmmmmmk..",
      "..kfmmmMMmmmk.",
      "..kmmmmMMMmmk.",
      "..kmmmmmmMmmk.",
      "...kmmmmmmmk..",
      "....kkkkkkk...",
      "....kyk.kyk...",
      "....kyk.kyk...",
      "...kyyykyyyk..",
    ]))),
    item("pet-goose", "pet", "אווז מלווה", "rare", 150, 3, free(px(26, 16, [
      "...kkkk.......",
      "..kwwwwk......",
      ".kwwKwwk......",
      "kffwwwwk......",
      "fffFwwsk......",
      "kkkkwwsk......",
      "...kwwsk......",
      "...kwwsk......",
      "...kwwsk...kk.",
      "...kwwwkkkkwwk",
      "..kwwwwwwwwwwk",
      "..kwwwwssswwsk",
      "..kwwwswwwswsk",
      "..kwwwwsssswk.",
      "...kwwwwwwsk..",
      "....kkkkkkk...",
      "....kfk.kfk...",
      "....kfk.kfk...",
      "...kfffkfffk..",
    ]))),
    item("hat-hair-ribbon", "hat", "סרט לשיער", "common", 80, 2, free(
      sym(7, ["kkkkkkkkkk", "khhhhhhhhh", "kRRRRRRRRR", "kkkkkkkkkk"])) + CAT_EARS_SVG + free(px(19, 0, [
      "kkk.......kkk",
      "khhkk...kkhhk",
      "khHhhkkkhhHhk",
      "khhhRkHkRhhhk",
      "khhhhkkkhhhhk",
      "khhkk...kkhhk",
      "kkk.......kkk",
    ]))),
    whiskers(item("glasses-beard-goatee", "glasses", "זקן תיש", "common", 80, 2, free(
      sym(16, ["..MMMMM.", ".kMmmMMM", "kMMkkkkk", "kMk.....", ".k......"]),
      sym(19, ["kkkk", "kMmM", "kMMm", "kMmM", ".kMM", "..kM", "...k"])))),
    whiskers(item("glasses-beard-full", "glasses", "זקן מלא", "rare", 150, 3, free(sym(14, FULL_BEARD)))),
    whiskers(item("glasses-beard-viking", "glasses", "זקן ויקינגי", "epic", 400, 5, free(
      sym(14, FULL_BEARD.map((row) => row.replace(/M/g, "F").replace(/m/g, "f"))),
      ...both(14, 23, ["kFfk", "kfFk", "kyYk", "kFfk", "kfFk", ".kk."])))),
  ];

  // ---- Expansion of 2026-12-27 (day 5): owl, library bat & night/study set ----

  // Owl: round feathered head with ear tufts (hidden under hats), twin cream
  // facial discs, golden beak (redrawn over facial hair), tucked side wings,
  // scalloped chest feathers and a short tail. Uses fur letters so every fur
  // color repaints the whole owl cleanly.
  const OWL_EYES = eyePair(12, ["wKK", "KKK", "KKK"]);
  const OWL_TUFTS = draw([sym(1, [
    "kk........",
    "kOk.......",
    "koOk......",
    "kcoOk.....",
    ".koOk.....",
    "..kOk.....",
  ])], { className: "owl-tufts" });
  const OWL_BEAK = sym(14, ["..kk", ".kyy", "kyyl", "kYYY", ".kkk"]);
  const OWL_HEAD = draw([
    sym(5, [
      "........kkkk",
      ".....kkkoooo",
      "....koOOoooo",
      "...kOooooooO",
      "..kOookcckkk",
      "..kOokcccccc",
      "..kooccccccc",
      "..kooccccccc",
      "..kooccccccc",
      "..kooccccccc",
      "..kOoccccccc",
      "...kOoCCCCCC",
      "...kOOoCCCCC",
      "....kkOOOOOO",
      "......kkkkkk",
    ]),
    // Cute V-shaped feathery brow ridge diving between the facial discs
    sym(9, ["..........oo", "..........oO", "...........O"]),
    ...both(11, 15, ["pp"]),
    ...OWL_EYES,
    OWL_BEAK,
  ], { className: "owl-base-head" });
  const owlBack = (feet) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    px(28, 26, ["...kkk", ".kkoOk", "koOOok", "koOok.", "kkkk.."]),
    px(BODY.x, BODY.y, tint(BODY.rows, { O: "o" })),
    // Scalloped owl belly plumage ticks
    px(16, 22, ["O..O..O"]), px(15, 24, ["O..O..O..O"]), px(16, 26, ["O..O..O"]), px(15, 28, ["O..O..O..O"]),
    // Tucked wings inside the silhouette so coats, held items and pets stay clear
    ...both(9, 22, ["OOO.", "oOOo", "ooOO", "oOoO", "oOO.", ".OO."]),
    feet,
  ], { className: "owl-base-back" });
  const OWL_BACK = owlBack(birdFeet("y", "Y"));
  const OWL_EYES_SVG = draw(OWL_EYES);

  const DAILY5_ITEMS = [
    // fur colors
    furColor("color-coffee-cream", "קפה־קרם", "common", 80, 2,
      (key, x, y) => ((key === "o" && (x * 3 + y * 5) % 13 === 0)
        ? "#f5dfc0"
        : solid("#8f5b34", "#5c361c", "#fff4e4", "#e6b482")(key))),
    furColor("color-moonlit", "אור ירח", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 5 + y * 7) % 19 === 0) return "#ffffff";
      if ((key === "o" || key === "O") && (x * 3 + y * 11) % 29 === 0) return "#fef3a5";
      return banded(6, [
        solid("#7e94bc", "#54688f", "#f2f6ff", "#c2d4f2"),
        solid("#96add4", "#667da8", "#f7faff", "#d2e0f7"),
        solid("#aec2e6", "#7b94bf", "#fbfdff", "#e1ebfb"),
        solid("#c8d7f2", "#96add4", "#ffffff", "#edf3ff"),
        solid("#e1ebfb", "#aec2e6", "#ffffff", "#f7faff"),
      ])(key, x, y);
    }),

    // hats
    item("hat-feather", "hat", "כובע נוצה", "common", 80, 2, free(
      px(22, -3, [
        ".......kkk.",
        "......ktuk.",
        ".....kttutk",
        "....kttuuk.",
        "...ktwtttk.",
        "..ktwtttk..",
        ".ktwttkk...",
        "kTwkk......",
        "kwk........",
      ]),
      sym(1, [
        ".......kkkkk",
        ".....kkmmmmm",
        "...kkmmMMMMm",
        "..kmmmmmmmmm",
        ".kmmmmMMMMMm",
        ".kMMMMMMMMMM",
        "kTtttttttttt",
        "kTTTTTTTTTTT",
        ".kkkkkkkkkkk",
      ]),
      px(19, 7, ["ly", "YY"]),
    ) + CAT_EARS_SVG),
    item("hat-nightcap", "hat", "כובע שינה כוכבים", "rare", 150, 3, free(
      sym(-2, [
        ".......kkkkk",
        ".....kknnnnn",
        "....knnynnnn",
        "...knnnnnnny",
        "..knnnnnnnnn",
        "..knnynnnnny",
        ".knnnnnnnnnn",
        ".kQQQQQQQQQQ",
      ]),
      px(24, -1, [
        "kk.kkk..",
        "nnkwwwk.",
        "nnwwwwwk",
        ".kwwWWwk",
        "..kWWwk.",
        "...kkk..",
      ]),
      sym(6, [
        "..kkkkkkkkkk",
        ".kwwwwwwwwww",
        "kwwWwwWwwWww",
        ".kWWWWWWWWWW",
        "..kkkkkkkkkk",
      ]),
    )),

    // glasses
    item("glasses-moon", "glasses", "משקפי ירח", "common", 80, 2, free(
      sym(11, [
        "..kYYYYY....",
        "lyyyliiiY...",
        "kyyiiiiiiY..",
        "kYiiiiiiiYYY",
        "kYiiiiiiiY..",
        ".kYyyyyyY...",
        "..kYYYYk....",
      ]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-owl-eyes", "glasses", "משקפי עיני ינשוף", "rare", 150, 3, free(
      ...both(9, 9, [
        "..kkkkkk..",
        ".kmmMMmmk.",
        "kmwwwwwwmk",
        "kmwwKKwwmk",
        "kmwwKwKKmk",
        "kmwwKKwwmk",
        "kMwwwwwwMk",
        ".kMMMMMMk.",
        "..kkkkkk..",
      ]),
      box(19, 12, 2, 2, "k"),
    )),

    // shirts (9 rows y=20..28 so bottom meets pants at y=27 seamlessly)
    item("shirt-books", "shirt", "חולצת ספרים", "common", 80, 2, worn(
      torso([
        "ccccccMMMMMMcccccccccc",
        "ccccccceeeeccccccccccc",
        "cccccccccccccccccccccc",
        "ccrMctMcvMcbMcyMctMcrM",
        "ccrMctMxvMcbMcyMctMcrM",
        "ccRMCTMxvMcqMcYMctMcrM",
        "cMMMMMMMMMMMMMMMMMMMMc",
        "cccccccccccccccccccccc",
        "ecccccccccccccccccccce",
      ].map((r) => r.replace("C", "c"))),
      px(15, 20, ["c", "c"]), px(24, 20, ["c", "c"]),
    )),
    item("shirt-moon", "shirt", "חולצת ירח", "rare", 150, 3, worn(
      torso([
        "nnnnnnQQQQQQnnnnnnnnnn",
        "nnnnnnnQQQQnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "nnnnnnnnnnnnnnnnnnnnnn",
        "QQQQQQQQQQQQQQQQQQQQQQ",
      ]),
      px(16, 21, [
        "..lyyy..",
        ".lyy....",
        "lyyy....",
        "lyyy....",
        "lyyyy...",
        ".lyyyyy.",
        "..yyyy..",
      ]),
      px(12, 21, ["w"]), px(26, 22, ["l"]), px(11, 26, ["l"]), px(27, 26, ["w"]), px(22, 22, ["w"]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-stars", "pants", "מכנסי כוכבים", "common", 50, 1, worn(
      torso([
        "QQQQQQQQQQyyQQQQQQQQQQ",
        "nnnynnnnnynnnnnnnynnnn",
        "nnnnnnlnnnnnnlnnnnnnnn",
        "nnnynnnnnnnnnnnnnnynnn",
        "nnnnnnnnnkkkknnnnnnnnn",
      ], 27), cuffs("QQQQ"))),
    item("pants-tweed", "pants", "מכנסי טוויד", "rare", 150, 3, worn(
      torso([
        "MMMMMMMMMMyyMMMMMMMMMM",
        "mmeMmemmMeqqmMmemmMemm",
        "emMmemmMeeqqemMmemmMem",
        "mmeMmemmMeqqmMmemmMemm",
        "emMmemmMMkkkkMmemmMemm",
      ], 27), cuffs("MMMM"))),

    // coats
    item("coat-librarian", "coat", "חלוק ספרן", "rare", 150, 3, worn(
      torso(tint(COAT_ROWS, { b: "m", q: "M", B: "e", k: "M" })),
      // Book corners peeking from both pockets + warm brass buttons
      px(11, 25, ["krk", "kRk"]), px(12, 24, ["y"]),
      px(26, 25, ["ktk", "kTk"]), px(27, 24, ["l"]),
      px(11, 27, ["MMMM", "MeeM", "MMMM"]),
      px(25, 27, ["MMMM", "MeeM", "MMMM"]),
      px(14, 24, ["y"]), px(14, 28, ["y"]), px(25, 24, ["y"]), px(25, 28, ["y"]),
    )),
    item("coat-night-cloak", "coat", "גלימת לילה", "epic", 400, 5, worn(
      cloak("N", "n", [10, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 2]),
      torso(tint(COAT_ROWS, { b: "n", q: "Q", B: "v", k: "N" })),
      // Golden moon clasp bridging the neckline
      sym(20, [".k", "ky", "yl", "Yk"]),
      px(11, 23, ["l"]), px(28, 22, ["y"]), px(12, 27, ["y"]), px(26, 27, ["l"]),
      px(10, 30, ["y.l.y.l"]), px(23, 30, ["l.y.l.y"]),
      box(9, 31, 7, 1, "Y"), box(24, 31, 7, 1, "Y"),
    )),

    // shoes (low slippers at y=30, moon boots at y=29, ending cleanly at y=35)
    item("shoes-owl-slippers", "shoes", "נעלי בית ינשוף", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "kmwwkwmk",
      "kmwKKwmk",
      "kmmYYmmk",
      "kMMMMMMk",
      ".kkkkkk.",
    ])),
    item("shoes-moon-boots", "shoes", "מגפי ירח", "rare", 150, 3, pair(29, [
      ".kkkkkk.",
      "kwWWWWwk",
      "kssyyssk",
      "kWWWWWWk",
      "kssssSSk",
      "kddddddk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly on the raised paw ARM)
    item("item-teapot", "item", "קומקום תה", "common", 50, 1, free(
      px(4, 6, ["w..", ".w.", "..w"]),
      px(0, 10, [
        ".....kkk....",
        "....klyyk...",
        "...kkkkkk...",
        "..kttttttk..",
        ".kttuutttkkk",
        "kktttttttktk",
        "ktkttttttktk",
        ".kttTTTTtktk",
        "..kTTTTTkkk.",
        "...kkkkkk...",
      ]),
      ARM)),
    item("item-telescope", "item", "טלסקופ", "rare", 150, 3, free(
      px(1, 3, ["l..y", ".w.."]),
      px(0, 7, [
        "kkkk........",
        "kuwwk.......",
        "kBBukk......",
        ".kBnnkk.....",
        "..kynnnk....",
        "...kyynnk...",
        "....knnnkk..",
        ".....kyynnk.",
        "......kmnnkk",
        ".......kmmmk",
        "........kmyk",
        ".........kkk",
      ]),
      ARM)),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-owl-tree", "bg", "עץ הינשוף", "common", 80, 2, scene(
      // Calm dusk-blue gradient sky (no harsh white box behind the character)
      box(0, 0, 40, 14, "q"), box(0, 14, 40, 13, "b"), box(0, 27, 40, 6, "B"),
      box(0, 33, 40, 7, "G"), box(0, 32, 40, 1, "g"),
      // Soft glowing moon & distant dusk stars
      px(31, 3, [".llll.", "llyyyl", "lyyyll", "llylll", ".llll."]),
      px(21, 3, ["l"]), px(27, 9, ["l"]), px(37, 13, ["l"]), px(24, 15, ["w"]),
      // Gentle distant rolling ridge on the right horizon
      px(20, 30, ["....gggggggggggggggg"]),
      px(14, 31, ["..gggggGGGGGGGGGGGGGGGGGGG"]),
      // Majestic curved oak trunk on the left with a warm glowing hollow
      box(0, 8, 7, 25, "M"), box(1, 8, 2, 25, "m"), box(6, 12, 1, 21, "m"),
      px(7, 29, ["mM"]), px(7, 30, ["MMm"]), px(7, 31, ["MMmm"]), px(7, 32, ["MMMMm"]),
      px(2, 18, [".MMM.", "MeYye", "Melye", ".MMM."]),
      // Curved oak branch extending gently toward center-top
      px(7, 9, ["...gg...g..."]),
      px(7, 10, ["mmMMMMmmMM.."]),
      px(7, 11, ["MMMMmmmmm..."]),
      // Lush layered oak canopy framing the upper-left corner
      px(0, 0, [
        "GGGGGGGGGGGGGGGGGGGG",
        "ggggGGggggGGggggGGgg",
        "ggGGgggGGggggGGgggGg",
        ".kggggggGGggggGGggk.",
        "..kkkkkggggggggkkk..",
        "......kkkkkkkkkk....",
      ]),
      px(0, 6, ["GGGGGGG", "gggGGgg", "kggggk.", ".kkkk.."]),
      // Quiet mossy floor tufts & tiny flowers
      px(2, 31, [".ggg.", "ggaag"]), px(30, 31, [".ggg.", "ggaag"]),
      px(10, 35, ["l", "g"]), px(33, 35, ["H", "g"]), px(26, 37, ["y", "g"]),
    )),
    item("bg-starry-meadow", "bg", "אחו כוכבים", "epic", 400, 5, scene(
      // Layered midnight indigo sky
      box(0, 0, 40, 12, "N"), box(0, 12, 40, 14, "Q"), box(0, 22, 40, 4, "n"),
      // Rolling meadow hills (instead of a flat line)
      px(0, 25, [
        ".....gggggg.............ggggggg.........",
        "...ggGGGGGGggg.......gggGGGGGGGggg......",
        "gggGGGGGGGGGGGgggggggGGGGGGGGGGGGGgggggg",
      ]),
      box(0, 28, 40, 12, "G"),
      px(0, 28, ["..ggg...g......ggg........g..ggg....g..."]),
      // Glowing crescent moon + halo
      px(30, 2, [
        "..lll...",
        ".lyyl...",
        "lyyyN...",
        "lyyyN...",
        "lyyyy...",
        ".lyyyl..",
        "..lll...",
      ]),
      // Crisp twinkling stars & distant sparkles
      glint(5, 3), glint(23, 6),
      ...[[2, 9], [11, 2], [17, 7], [26, 12], [7, 15], [35, 14], [14, 18], [29, 20], [37, 8], [1, 20]]
        .map(([x, y]) => px(x, y, ["l"])),
      ...[[13, 5], [33, 18], [4, 12]].map(([x, y]) => px(x, y, ["w"])),
      // Soft meadow wildflowers & glowing fireflies near bottom edge
      px(2, 31, ["h.h", ".G."]), px(34, 31, ["H.H", ".G."]),
      px(7, 34, ["l", "g"]), px(31, 35, ["l", "g"]), px(15, 36, ["y", "g"]), px(25, 34, ["u", "g"]),
      px(4, 23, ["l"]), px(36, 22, ["l"]),
    )),

    // fx (kept neatly in outer perimeter, never obscuring face)
    item("fx-feathers", "fx", "נוצות מרחפות", "common", 50, 1, draw([
      ...[[1, 3], [32, 2], [2, 20], [33, 22], [4, 32], [31, 33]].map(([x, y], i) =>
        px(x, y, i % 2 === 0
          ? ["...kk", "..kck", ".kewk", "kmek.", "kmk..", "k...."]
          : ["kk...", "kck..", ".kewk", "..kmk", "..kmk", "....k"])),
    ], { className: "cat-anim-sparkle" })),
    item("fx-moon-dust", "fx", "אבק ירח", "rare", 150, 3, draw([
      ...[[2, 3], [33, 2], [3, 17], [34, 16], [1, 28], [33, 29]]
        .map(([x, y]) => px(x, y, [".l.", "lyw", ".l."])),
      ...[[15, 1], [24, 3], [36, 10], [2, 11], [36, 24], [8, 35], [29, 35]]
        .map(([x, y], i) => px(x, y, [i % 2 === 0 ? "x" : "l"])),
      sparkle(20, -1),
      px(2, 22, [".ll", "ly.", ".ll"]),
    ], { className: "cat-anim-sparkle" })),

    // main character: owl replaces Dr. Cat on the exact same grid & clothes
    item("character-owl", "character", "דוקטור ינשוף", "rare", 150, 3, OWL_BACK + OWL_TUFTS + OWL_HEAD),

    // companion: hovering little library bat holding an open book beside the character
    item("pet-bat", "pet", "עטלף ספרייה", "rare", 150, 3, free(px(27, 16, [
      "..kk....kk...",
      ".kpk....kpk..",
      ".kvvkkkkvvk..",
      "..kvvvvvvk...",
      "kkVwKvvKwVkkk",
      "kVVvvppvvVVVk",
      ".kVvvvvvvVk..",
      "..k.kvvk.k...",
      "..krrkkrrk...",
      ".krwwkkwwrk..",
      ".krwwkkwwrk..",
      "..kYYkkYYk...",
      "...kkkkkk....",
    ]))),
  ];

  // ---- Expansion of 2026-12-28 (day 6): dragonfly, tadpole & pond/reeds set ----

  // Dragonfly: faceted sapphire compound eyes centered at the glasses line
  // (x=13..15, 24..26; y=12..14), slender translucent wings drawn in the back
  // layer so coats/clothes stay crisp, graceful segmented abdomen tail, and
  // curved antennae (`crest`) tucked cleanly under solid hats. Uses fur letters
  // (o/O/c/C) with `natural` teal so every fur color repaints the shell cleanly.
  const DRAGONFLY_EYES = [
    px(11, 10, [
      ".kkkk.",
      "kBBBBk",
      "kBwKBk",
      "kbBKKk",
      "kBBBBk",
      ".kkkk.",
    ]),
    px(23, 10, [
      ".kkkk.",
      "kBBBBk",
      "kBwKBk",
      "kbBKKk",
      "kBBBBk",
      ".kkkk.",
    ]),
  ];
  const DRAGONFLY_EYES_SVG = draw(DRAGONFLY_EYES);
  const DRAGONFLY_ANTENNAE = draw([sym(0, [
    "....ku....",
    "...kuyk...",
    "....kOk...",
    ".....ko...",
    "......ko..",
    ".......k..",
  ])], { className: "dragonfly-antennae" });
  const DRAGONFLY_HEAD = draw([
    sym(5, [
      "........kkkk",
      ".....kkkoooo",
      "....koOOoooo",
      "...kOooooooO",
      "..kOoooooooo",
      "..kooooooooo",
      "..kooooooooo",
      "..kooooooooo",
      "..kOoccccccc",
      "...koccccccc",
      "...kOoCCccck",
      "....kOCCCCCC",
      ".....kkOOOOO",
      "......kkkkkk",
    ]),
    // Glossy forehead highlight & subtle rosy cheeks + happy smile
    sym(7, ["..........CC", "...........c"]),
    ...both(11, 15, ["pp"]),
    px(18, 16, ["k..k", ".kk."]),
    ...DRAGONFLY_EYES,
  ], { className: "dragonfly-base-head" });
  const dragonflyBack = (feet) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    // Two slender translucent wing pairs swept gracefully up and out
    ...both(0, 7, [
      "..kkkkkkk...",
      ".kTTuuuuukk.",
      "kuBiuwiuuukk",
      "kuiiuBiiuuk.",
      ".kkuiiuuuk..",
      "...kkkkkk...",
    ]).map(behind),
    ...both(2, 14, [
      ".kkkkkk...",
      "kTuuuuuk..",
      "kuiiBiuk..",
      ".kkkkkk...",
    ]).map(behind),
    // Sleek segmented dragonfly abdomen peeking behind right flank
    px(28, 25, [
      "..kkkk..",
      ".koOOok.",
      ".kCCCCk.",
      "..kooOk.",
      "..kOOok.",
      "...kCok.",
      "...kOOk.",
      "....kkk.",
    ]),
    px(BODY.x, BODY.y, tint(BODY.rows, { O: "o" })),
    // Subtle thoracic segment sheen down the chest
    px(16, 22, ["O..O..O"]), px(15, 25, ["O..O..O..O"]),
    feet,
  ], { className: "dragonfly-base-back" });
  const DRAGONFLY_BACK = dragonflyBack(PLAIN_FEET);

  const DAILY6_ITEMS = [
    // fur colors
    furColor("color-reed", "ירוק קנים", "common", 80, 2, (key, x, y) => {
      if ((key === "o" || key === "O") && (x + Math.floor(y / 3)) % 7 === 0) {
        return key === "o" ? "#8dbb58" : "#4f7429";
      }
      if (key === "o" && (x * 5 + y * 3) % 19 === 0) return "#648f36";
      return solid("#79a846", "#4d7127", "#f0f6da", "#c5de92")(key);
    }),
    furColor("color-iridescent", "שפירית ססגונית", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 3 + y * 7) % 17 === 0) return "#ffffff";
      if ((key === "o" || key === "O") && (x * 5 + y * 11) % 29 === 0) return "#fef3a5";
      return banded(5, [
        solid("#2fb5a5", "#1b7d78", "#e6fbff", "#a5e8dc"),
        solid("#2f8fd6", "#1f639e", "#eaf6ff", "#a9d8f7"),
        solid("#8656d6", "#5a35a0", "#f3eaff", "#c9adf5"),
        solid("#f0568c", "#c23a6e", "#fff0f6", "#ffc2d6"),
        solid("#f2b84b", "#c98a1f", "#fff8e0", "#ffdf8a"),
        solid("#2fb5a5", "#1b7d78", "#e6fbff", "#a5e8dc"),
      ])(key, x, y);
    }),

    // hats (keep cat ears visible on Dr. Cat; stripped for other characters)
    item("hat-antennae", "hat", "קשת מחושים", "rare", 150, 3, free(
      ...both(9, -2, [
        ".ku.......",
        "kuyk......",
        "kTTk......",
        ".ktk......",
        "..ktk.....",
        "...ktk....",
        "....ktk...",
        ".....ktk..",
      ]),
      sym(6, [
        "..kkkkkkkk",
        ".ktttttttt",
        "ktTuTtTuTt",
        ".kkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),
    item("hat-reed", "hat", "כובע קנים", "common", 80, 2, free(
      ...both(9, -2, [
        "..kkk.....",
        ".kMMMk....",
        ".kMmMk..g.",
        ".kMMMk.gg.",
        "..kMk..g..",
        "...g..gg..",
        "..gg.gg...",
        "..g..g....",
      ]),
      px(18, 2, [".kk.", "klyk", ".gg.", ".gg."]),
      sym(6, [
        "..kkkkkkkk",
        ".kGGgGGgGG",
        "kggGggGggG",
        ".kkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),

    // glasses (symmetrically centered; dewdrop keeps each character's own eyes)
    item("glasses-compound", "glasses", "משקפי עיניים מורכבות", "rare", 150, 3, free(
      box(18, 13, 4, 1, "k"),
      sym(10, [
        "...kkkkkkk..",
        ".kkBwwBBBBk.",
        "kBBBBbBvvBBk",
        "kBbuBBbbvBBk",
        "kBBbBbbBKKBk",
        ".kTTBBBBBBk.",
        "..kkkkkkkk..",
      ]),
    )),
    item("glasses-dew", "glasses", "משקפי טל", "common", 80, 2, free(
      sym(10, [
        ".....kk.....",
        "...kBiiBk...",
        "..kwiBiiik..",
        ".kBiiiiiiik.",
        ".kBiiiiiiik.",
        ".kBiiiiiiik.",
        "..kBiiiiBk..",
        "...kkkkkk...",
      ]),
      box(18, 13, 4, 1, "B"),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-dragonfly", "shirt", "חולצת שפירית", "common", 80, 2, worn(
      torso([
        "EEEEEEttttttEEEEEEEEEE",
        "EEEEEEEttttEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEEEEEEEEEEEEEEEEEEEEE",
        "tttttttttttttttttttttt",
      ]),
      sym(22, [
        "..kBuiuk",
        ".kBwwuuk",
        "..kkkkkT",
        "...kuBkT",
        "....kkkT",
      ]),
      px(19, 21, ["yy"]),
    )),
    item("shirt-wing-veins", "shirt", "חולצת עורקי כנף", "rare", 150, 3, worn(
      torso([
        "uuuuuuTTTTTTuuuuuuuuuu",
        "uuuuuuuTTTTuuuuuuuuuuu",
        "AuBAtuAuBAtuAuBAtuAuBA",
        "uAtuuBuAtuuBuAtuuBuAtu",
        "tAAwAtBtAAwAtBtAAwAtBt",
        "uAtuuBuAtuuBuAtuuBuAtu",
        "AuBAtuAuBAtuAuBAtuAuBA",
        "uAtuuBuAtuuBuAtuuBuAtu",
        "TTTTTTTTTTTTTTTTTTTTTT",
      ]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-shallows", "pants", "מכנסי מים רדודים", "common", 50, 1, worn(
      torso([
        "bbbbbbbbbbuuBBBBbbbbbb",
        "BBBBwBBBuBBBBBwwBBuBBB",
        "BuBBBBBBwBBBBBBuBBwBBB",
        "bbbbuuBBBBBBwBBBBuBBBB",
        "bBBBBBBBBkkkkuBBBBBBBb",
      ], 27), cuffs("BwwB"))),
    item("pants-segmented", "pants", "מכנסי מקטעים", "rare", 150, 3, worn(
      torso([
        "TTTTTTTTTTyyTTTTTTTTTT",
        "ttttttttttqqtttttttttt",
        "TuuTTTTuuTqqTuuTTTTuuT",
        "vvvvvvvvvvqqvvvvvvvvvv",
        "TTTTTTTTTkkkkTTTTTTTTT",
      ], 27), cuffs("tTuT"))),

    // coats (wings drawn behind body outline so shoulders/head stay clear)
    item("coat-dragonfly-wings", "coat", "כנפי שפירית", "epic", 400, 5, worn(
      ...both(0, 5, [
        ".kkkkkkkkk....",
        "kTTTuuuuuukk..",
        "kTuBiuwiBiuuk.",
        "kuuiiBiiuiiuk.",
        ".kTuiiuuuBukk.",
        "..kkTTuuuiuk..",
        "....kkkkkkkk..",
      ]).map(behind),
      ...both(1, 12, [
        ".kkkkkkkkk..",
        "kTTuuuuuuuk.",
        "kuBixuwiBik.",
        ".kuuiBiiuuk.",
        "..kkkkkkkk..",
      ]).map(behind),
      torso(tint(COAT_ROWS, { b: "t", q: "T", B: "u", k: "T" })),
      sym(20, [".k", "ky", "yl", "Yk"]),
      px(11, 27, ["uuuu", "uBiu", "uuuu"]),
      px(25, 27, ["uuuu", "uiBu", "uuuu"]),
    )),
    item("coat-pond-mist", "coat", "חלוק ערפל בריכה", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "J", q: "S", B: "A", k: "S" })),
      px(10, 29, ["wA.AwA", "AAwAAw", "wwAAww"]),
      px(24, 29, ["AwA.Aw", "wAAwAA", "wwAAww"]),
      px(14, 23, ["u"]), px(14, 27, ["w"]),
      px(25, 23, ["u"]), px(25, 27, ["w"]),
    )),

    // shoes (grounded at y=35 matching existing shoes)
    item("shoes-water-strider", "shoes", "נעלי רץ מים", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "kTTTTTTk",
      "kttuuTtk",
      "kBBBBBBk",
      "uuwBBwuu",
      ".kkkkkk.",
    ])),
    item("shoes-pond-mud", "shoes", "מגפי בוץ", "common", 80, 2, pair(29, [
      ".kkkkkk.",
      "kggGGggk",
      "kGGGGGGk",
      "kGmGGmGk",
      "kmMGGMmk",
      "kMMMMMMk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly through raised paw ARM at x=4..5, y=20..23)
    item("item-cattail", "item", "קנה־סוף", "common", 50, 1, free(
      px(1, 2, [
        "...kk...",
        "..kMMk..",
        ".kMmMMk.",
        ".kMeMMk.",
        ".kMmMMk.",
        ".kMeMMk.",
        ".kMMMMk.",
        "..kMMk..",
        "...gk...",
        "g..gg..g",
        ".g.gg.g.",
        ".ggGGg..",
        "..gGG...",
        "..gGg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...gg...",
        "...kk...",
      ]),
      ARM,
    )),
    item("item-pond-net", "item", "רשת בריכה", "rare", 150, 3, free(
      px(0, 1, [
        "...kkkkkkk..",
        "..kBBuuuBBk.",
        ".kBiuwBuiiBk",
        "kBuiiBiiBuik",
        "kBiBiBiBiBik",
        ".kBuiBuiBik.",
        "..kBiiBiiBk.",
        "...kkkkkkk..",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        ".....kmk....",
        ".....kMk....",
        "......k.....",
      ]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-reed-pond", "bg", "בריכת קנים", "common", 80, 2, scene(
      // Layered sunlit morning sky
      box(0, 0, 40, 8, "E"), box(0, 8, 40, 9, "A"), box(0, 17, 40, 3, "u"),
      // Soft glowing sun & wispy clouds
      px(31, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      px(11, 3, ["..www..", "wwwwwww"]), px(21, 6, [".wwwww."]),
      // Tiny hovering dragonfly silhouette in upper sky
      px(14, 10, ["B.B.B", ".kTk."]),
      // Gentle distant green shoreline
      px(0, 18, ["ggggg.....ggg...............ggggg....ggg"]),
      box(0, 19, 40, 2, "G"), box(0, 20, 40, 1, "g"),
      // Layered calm pond water with shimmering ripples
      box(0, 21, 40, 10, "B"), box(0, 31, 40, 9, "b"),
      box(0, 21, 40, 1, "u"),
      px(9, 24, ["u.www"]), px(23, 27, ["ww.u"]), px(14, 34, ["B.u.B"]), px(26, 36, ["w.B"]),
      // Outlined curving cattails & reeds framing left & right edges
      px(0, 6, [
        ".kk....g..",
        "kMMk..gg..",
        "kMmk..g...",
        "kMMk.gg...",
        ".kk..g..g.",
        "..g..g.gg.",
        "..g.gg.g..",
        "..gg.g.g..",
        "..g..ggg..",
        "..g..g.g..",
        ".gg..g.g..",
        ".g..gg.g..",
        ".g..g..g..",
        ".g..g..g..",
      ]),
      px(31, 7, [
        "..g....kk.",
        ".gg...kMMk",
        "..g...kMmk",
        ".g.g..kMMk",
        ".g.g...kk.",
        ".g.gg..g..",
        ".g..g..g..",
        ".g.gg..gg.",
        ".g.g....g.",
        ".ggg....g.",
        "..g.g...g.",
        "..g.g...g.",
        "..g.g...g.",
      ]),
      // Lily pads with notch & tiny pink water lily
      px(3, 27, ["..kkk..", ".kgggk.", "kggaggk", ".kGGkk."]),
      px(5, 25, [".hk.", "kHhk"]),
      px(30, 30, ["..kkk..", ".kgggk.", "kgaggk.", ".kGGGk."]),
    )),
    item("bg-dragonfly-dusk", "bg", "שקיעת שפיריות", "epic", 400, 5, scene(
      // Smooth layered twilight sunset sky
      box(0, 0, 40, 5, "N"), box(0, 5, 40, 4, "Q"), box(0, 9, 40, 4, "V"),
      box(0, 13, 40, 4, "v"), box(0, 17, 40, 3, "h"), box(0, 20, 40, 2, "f"),
      box(0, 22, 40, 1, "y"),
      // Glowing sinking sun right on the horizon
      px(15, 16, [
        "...llll...",
        "..lyyyyl..",
        ".lyyyyyyl.",
        "lyyyyyyyyl",
        "lffffffffl",
        "ffffffffff",
        "yyyyyyyyyy",
      ]),
      // Deep indigo pond water + shimmering golden-rose sun reflection
      box(0, 23, 40, 8, "n"), box(0, 31, 40, 9, "N"),
      px(14, 23, ["yylyylyyyyyl"]), px(15, 24, ["ffyyffyfff"]),
      px(16, 26, ["y.ff.yy.f"]), px(17, 28, ["h.yy.h"]),
      px(18, 31, ["f.y.f"]), px(19, 34, ["y.h"]),
      // Crisp twinkling evening stars
      px(4, 2, ["l"]), px(12, 4, ["w"]), px(28, 3, ["l"]), px(35, 6, ["w"]), px(7, 8, ["l"]),
      // Graceful slender dragonfly silhouettes gliding across the dusk sky
      px(3, 6, ["w..w...w", ".kTkkTTk", "..kTTk..", "u..u...u"]),
      px(29, 9, ["w...w..w", "kTTkkTk.", "..kTTk..", "u...u..u"]),
      // Dark curved reeds & cattails framing far corners (leaving center open)
      px(0, 13, [
        "NN....", "NN....", "N.....", "NN...N", "NN..NN", "N..NN.", "N..N..", "N.NN..", "N.N...", "NNN...", "NN....", "NN....", "N.....",
      ]),
      px(34, 13, [
        "....NN", "....NN", ".....N", "N...NN", "NN..NN", ".NN..N", "..N..N", "..NN.N", "...N.N", "...NNN", "....NN", "....NN", ".....N",
      ]),
      // Warm evening fireflies & water sparkles
      px(5, 29, ["y"]), px(33, 27, ["l"]), px(8, 35, ["l"]), px(31, 34, ["y"]),
      px(26, 25, ["h"]), px(11, 25, ["h"]),
    )),

    // fx (framed neatly in outer perimeter, never obstructing face or pet)
    item("fx-water-sparkles", "fx", "נצנוצי מים", "common", 50, 1, draw([
      ...[[2, 3], [33, 2], [2, 19], [34, 14], [4, 31], [32, 33]]
        .map(([x, y]) => px(x, y, [".B.", "BwB", ".B."])),
      ...[[15, -1], [24, 0], [1, 11], [37, 6], [8, 35], [27, 36]]
        .map(([x, y]) => px(x, y, ["u"])),
      glint(19, -2),
    ], { className: "cat-anim-sparkle" })),
    item("fx-wing-glint", "fx", "הבזקי כנפיים", "rare", 150, 3, draw([
      // Symmetrical tiny crystalline micro-wings & sparkling flares at perimeter
      ...[[1, 4], [32, 3], [1, 24]]
        .map(([x, y]) => px(x, y, [
          "uu...uu",
          "uwi.iwu",
          ".kTTTk.",
          "...t...",
        ])),
      sparkle(33, 14), sparkle(3, 14),
      glint(19, -2), glint(34, 32), glint(5, 34),
    ], { className: "cat-anim-sparkle" })),

    // main character: dragonfly replaces Dr. Cat on exact same grid & clothes
    item("character-dragonfly", "character", "דוקטור שפירית", "rare", 150, 3,
      DRAGONFLY_BACK + DRAGONFLY_ANTENNAE + DRAGONFLY_HEAD),

    // companion: adorable little tadpole floating in a sparkling water bubble
    item("pet-tadpole", "pet", "ראשן קטן", "common", 80, 2, free(
      // Two tiny rising water bubbles above the main bubble
      px(34, 18, ["Bu", "uB"]),
      px(31, 20, ["u"]),
      // Main translucent bubble + cute tadpole hugging right side (x=28..39)
      px(28, 22, [
        "...BBBBBB...",
        "..BwwiiiiB..",
        ".BwiiKKKiiB.",
        "BiiKwwKKKiiB",
        "BiiKpKKKdKKB",
        "BiiKssuKKKTB",
        "BiiiKsuTTuTB",
        ".BiiiTTTTuB.",
        ".BiiiiTTiiB.",
        "..BiiiiiiB..",
        "...BBBBBB...",
      ]),
    )),
  ];

  // ---- Expansion of 2026-12-29 (day 7): turtle, crab & beach/shell set ----

  // Turtle: centered rounded head with glossy green skin (g/G), cute dark
  // eyes aligned to the glasses line (x=13..15, 24..26; y=12..14), rosy cheeks,
  // warm cream muzzle/belly (c/C) repainted by fur colors, behind-body scuted
  // shell dome, and tucked sea-turtle flippers. `plainBack` uses PLAIN_FEET so
  // whole-body fur colors (e.g., granuloma) paint cleanly.
  const TURTLE_EYES = [
    px(13, 12, ["wKK", "gKK", "ggg"]),
    px(24, 12, ["wKK", "gKK", "ggg"]),
  ];
  const TURTLE_EYES_SVG = draw(TURTLE_EYES);
  const TURTLE_HEAD = draw([
    sym(5, [
      "......kkkkkk",
      "....kkgggggg",
      "...kggGGgggg",
      "..kggGGggggg",
      ".kgggggggggg",
      "kggggggggggg",
      "kgGggggggggg",
      "kggggwKKgggg",
      "kgggggKKgggg",
      "kggggggggggg",
      "kgggppggcccc",
      ".kggggggcckk",
      "..kgggggckcc",
      "...kkgggcccc",
      "......kkkkkk",
    ]),
    // Bright crisp eyes (matching glasses line at x=13..15, 24..26) & subtle brow dots
    px(13, 12, ["wKK", "wKK"]),
    px(24, 12, ["wKK", "wKK"]),
    px(18, 17, ["k..k", ".kk."]),
  ], { className: "turtle-base-head" });
  const TURTLE_SHELL_SHAPE = behind(sym(16, [
    ".......kkkkkkkkkk",
    ".....kkmmmmmmmmmm",
    "...kkmmMMmmMMmmMM",
    "..kmmmmmmmmmmmmmm",
    ".kmmMMmmMMmmMMmmM",
    "kmmmmmmmmmmmmmmmm",
    "kmmMMmmMMmmMMmmMM",
    "kmmmmmmmmmmmmmmmm",
    "kmmMMmmMMmmMMmmMM",
    "kmmmmmmmmmmmmmmmm",
    ".kmmMMmmMMmmMMmmM",
    ".kmmmmmmmmmmmmmmm",
    "..kkmmMMmmMMmmMMm",
    "...kkmmmmmmmmmmmm",
    ".....kkkkkkkkkkkk",
  ]));
  const turtleBack = (feet, body = px(BODY.x, BODY.y, tint(BODY.rows, { o: "g", O: "G" }))) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    TURTLE_SHELL_SHAPE,
    ...both(2, 24, [
      ".kkkk.",
      "kggggk",
      "kggGGk",
      "kgGGgk",
      ".kggk.",
      "..kkk.",
    ]).map(behind),
    body,
    feet,
  ], { className: "turtle-base-back" });
  const TURTLE_BACK = turtleBack(px(FEET.x, FEET.y, tint(FEET.rows, { c: "a" })));
  const TURTLE_PLAIN_BACK = turtleBack(PLAIN_FEET);

  const DAILY7_ITEMS = [
    // fur colors
    furColor("color-sand-shell", "חול צדפים", "common", 80, 2, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 5 + y * 3) % 19 === 0) return "#f594a6";
      if (key === "o" && (x * 7 + y * 11) % 23 === 0) return "#fff6e0";
      return solid("#e8c98a", "#c9a35c", "#fff6e0", "#f2ddae")(key);
    }),
    furColor("color-deep-ocean", "אוקיינוס עמוק", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 7 + y * 5) % 19 === 0) return "#ffffff";
      if ((key === "o" || key === "O") && (x * 3 + y * 11) % 29 === 0) return "#a5e8dc";
      return banded(6, [
        solid("#7db4e6", "#2f6db2", "#eaf6ff", "#a9d8f7"),
        solid("#2f6db2", "#214f86", "#dff4ff", "#7db4e6"),
        solid("#214f86", "#163a5f", "#cfeaff", "#5b93c9"),
        solid("#163a5f", "#0f1830", "#bfe0f7", "#3f6d9e"),
        solid("#0f1830", "#0a1122", "#a9d8f7", "#2c4f78"),
      ])(key, x, y);
    }),

    // hats (keep cat ears visible on Dr. Cat; stripped for other characters)
    item("hat-shell", "hat", "כובע צדף", "common", 80, 2, free(
      sym(-2, [
        "....kkkk",
        "..kkHHHH",
        ".kHHhhhh",
        "kHHhHHHh",
        "kHhHHHHH",
        "kHhhHHHh",
        ".kHHhhhh",
        "..kkHHHH",
      ]),
      sym(6, [
        "..kkkkkkkk",
        ".kHHHHHHHH",
        "khhhHhhhHh",
        ".kkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),
    item("hat-lifeguard", "hat", "כובע מציל", "rare", 150, 3, free(
      sym(0, [
        "....kkkkk",
        "..kkrrrrr",
        ".krrrrrrw",
        "krrrrrrrw",
        "krrrrrwww",
        "krrrrrrrw",
        ".krrrrrrw",
      ]),
      sym(7, [
        "kkkkkkkkkkkk",
        "kRRRRRRRRRRR",
        ".kkkkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),

    // glasses (symmetrically centered; translucent lenses preserve character eyes)
    item("glasses-diving", "glasses", "משקפי צלילה", "rare", 150, 3, free(
      px(31, 0, [
        ".kkk",
        "kttk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        "ktTk",
        ".ktk",
        "..kk",
      ]),
      sym(10, [
        ".kkkkkkkkkkk",
        "kbbbbbbbbbbb",
        "kbiiiiiiiiib",
        "kbiiiiiiiiib",
        "kbiiiiiiiiiB",
        "kbbbbbbbbbbb",
        ".kkkkkkkkkkk",
      ]),
      box(19, 12, 2, 3, "b"),
      px(30, 12, ["kk", "tk", "kk"]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-shell", "glasses", "משקפי צדף", "common", 80, 2, free(
      box(18, 14, 4, 1, "H"),
      sym(11, [
        "..kkkkkkk..",
        ".kHHHHHHHk.",
        "kHHiiiiihHk",
        "kHiiiiiiiHk",
        "kHHiiiiihHk",
        ".kHhhhhhHk.",
        "..kkkkkkk..",
      ]),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-surf", "shirt", "חולצת גלישה", "common", 80, 2, worn(
      torso([
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "bbbbbbbbbbbbbbbbbbbbbb",
      ]),
      px(23, 21, [".yyyy.", "yyllly", "yyyyyy", ".yyyy."]),
      px(9, 24, [
        "ww...www...www...www..",
        ".ww.ww.ww.ww.ww.ww.ww.",
        "..www...www...www...ww",
      ]),
    )),
    item("shirt-scales", "shirt", "חולצת קשקשים", "rare", 150, 3, worn(
      torso([
        "ttttttTTTTTTtttttttttt",
        "TTTTTTTttttTTTTTTTTTTT",
        "TtTtTtTtTtTtTtTtTtTtTt",
        "tTtTtTtTtTtTtTtTtTtTtT",
        "TtTtTtTtTtTtTtTtTtTtTt",
        "tTtTtTtTtTtTtTtTtTtTtT",
        "TtTtTtTtTtTtTtTtTtTtTt",
        "tTtTtTtTtTtTtTtTtTtTtT",
        "TTTTTTTTTTTTTTTTTTTTTT",
      ]),
      px(12, 22, ["u..u..u..u..u..u"]),
      px(14, 24, ["u..u..u..u..u"]),
      px(12, 26, ["u..u..u..u..u..u"]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-surf", "pants", "מכנסי גלישה", "common", 50, 1, worn(
      torso([
        "tttttttttttttttttttttt",
        "tHhttHhttHhttHhttHhttt",
        "thHhthHhthHhthHhthHhtt",
        "tHhttHhttHhttHhttHhttt",
        "ttttttttttkkkktttttttt",
      ], 27), cuffs("tHtH"))),
    item("pants-sand", "pants", "מכנסי חול", "rare", 150, 3, worn(
      torso([
        "eeeeeeeeeeMMeeeeeeeeee",
        "eeemeeeemeeeeemeeeemee",
        "eeeeHeeeeemeeeeeHeeeee",
        "emeeeeeeememeeeeeeemee",
        "eeeeeeeeekkkkeeeeeeeee",
      ], 27), cuffs("eeme"))),

    // coats (shell drawn behind body outline so head/face stay completely clear)
    item("coat-turtle-shell", "coat", "שריון צב", "epic", 400, 5, worn(
      TURTLE_SHELL_SHAPE,
      torso(tint(COAT_ROWS, { b: "G", q: "M", B: "m", k: "M" })),
      px(11, 27, ["mmmm", "mMMm", "mmmm"]),
      px(25, 27, ["mmmm", "mMMm", "mmmm"]),
    )),
    item("coat-lifeguard", "coat", "חלוק מציל", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "r", q: "R", B: "w", k: "R" })),
      px(11, 24, [".w.", "www", ".w."]),
      px(25, 24, [".w.", "www", ".w."]),
      px(10, 29, ["wwwwww"]),
      px(24, 29, ["wwwwww"]),
    )),

    // shoes (grounded at y=35 matching existing shoes)
    item("shoes-flipflops", "shoes", "כפכפי חוף", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "krYrrYrk",
      "krrYYrrk",
      "keeeeeek",
      "keeeeeek",
      ".kkkkkk.",
    ])),
    item("shoes-sandals", "shoes", "סנדלי חוף", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "kmemmemk",
      "kmeMMemk",
      "kmemmemk",
      "kMMMMMMk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly through raised paw ARM at x=3..10, y=20..23)
    item("item-surfboard", "item", "גלשן", "rare", 150, 3, free(
      px(2, 3, [
        "...kk...",
        "..kttk..",
        ".kttttk.",
        ".ktYYtk.",
        "kttYYttk",
        "kttYYttk",
        "khhYYhhk",
        "khhYYhhk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        "khhYYhhk",
        "khhYYhhk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        "kttYYttk",
        ".kttttk.",
        ".kttttk.",
        "..kkkk..",
      ]),
      ARM,
    )),
    item("item-sand-bucket", "item", "דלי חוף", "common", 50, 1, free(
      px(1, 14, [
        "...kkkk...",
        "..k....k..",
        ".k..yy..k.",
        ".k.ylly.k.",
        ".kkkkkkkk.",
        "k.eeeeee.k",
        "krrrrrrrrk",
        "krRrrrrRrk",
        "krrrrrrrrk",
        "krrwrrwrrk",
        ".krrrrrrk.",
        "..kkkkkk..",
      ]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-shell-bay", "bg", "מפרץ צדפים", "common", 80, 2, scene(
      // Layered bright morning beach sky
      box(0, 0, 40, 7, "A"), box(0, 7, 40, 7, "E"),
      // Glowing sun & soft drifting clouds
      px(31, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      px(5, 3, [".wwwww.", "wwwwwww"]), px(17, 6, ["..www..", ".wwwww."]),
      // Distant coastal headland on left
      px(0, 12, ["gggggg....", "ggggGGGG.."]),
      // Calm layered turquoise cove water with foaming shoreline
      box(0, 14, 40, 1, "u"), box(0, 15, 40, 6, "B"), box(0, 21, 40, 4, "b"),
      px(4, 17, ["w.www"]), px(25, 19, ["www.w"]), px(13, 22, ["u.w"]),
      // Curving white foam & warm golden sand cove
      px(0, 24, ["wwwwwwww................................", "........wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww"]),
      px(0, 25, ["eeeeeeee................................"]),
      box(0, 26, 40, 14, "e"),
      px(0, 29, ["m..e..m...e..m...e..m...e..m...e..m...e."]),
      px(0, 35, ["m.m...e...e.m...e...e..m...e...e..m...e."]),
      // Scallop shells & coral starfish framing left & right sand
      px(2, 29, [".kkk.", "kHHHk", "khHhk", "kHHHk", ".kkk."]),
      px(32, 29, [".kkk.", "kHHHk", "khHhk", "kHHHk", ".kkk."]),
      px(5, 34, ["..f..", ".fYf.", "fYfyf", ".f.f.", "f...f"]),
      px(29, 34, [".kkk.", "kHwhk", "khHhk", ".kkk."]),
    )),
    item("bg-tropical-island", "bg", "אי טרופי", "epic", 400, 5, scene(
      // Vivid layered tropical sky
      box(0, 0, 40, 6, "A"), box(0, 6, 40, 7, "E"),
      // Golden sun & gentle breeze clouds
      px(3, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      px(14, 4, [".wwwww."]),
      // Distant emerald islet on left horizon
      px(2, 11, ["..gggg..", ".gGGGGg."]),
      // Deep ocean transitioning to sparkling turquoise lagoon
      box(0, 13, 40, 2, "u"), box(0, 15, 40, 9, "b"), box(0, 24, 40, 6, "B"),
      px(5, 17, ["w.www"]), px(17, 20, ["u.w"]), px(24, 25, ["w.u.w"]),
      // Lush golden island sand mound curving across the bottom
      px(0, 29, [
        "........wwwwwwwwwwwwwwwwwwwwwwww........",
        "......wweeeeeeeeeeeeeeeeeeeeeeeeww......",
        "...wwweeeeeeeeeeeeeeeeeeeeeeeeeeeewww...",
        "wweeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeww",
      ]),
      box(0, 33, 40, 7, "e"),
      px(4, 34, ["..h..", ".hyl.", "..h.."]),
      px(32, 35, [".kkk.", "kHHHk", ".kkk."]),
      // Sweeping palm tree framing the right edge (leaving center open)
      px(27, 4, [
        "ggg...ggg...",
        ".gggg.ggGG..",
        "..ggGGGGGGGg",
        "...gGggGGgg.",
        "....g..g....",
      ]),
      px(32, 9, ["mm", "mm", ".mm", ".mm", "..mm", "..mm", "..mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm", "...mm"]),
      px(30, 8, ["mM", "Mm"]),
    )),

    // fx (framed neatly in outer perimeter, never obstructing face or pet)
    item("fx-wave-foam", "fx", "קצף גלים", "common", 50, 1, draw([
      ...[[1, 3], [34, 3], [1, 20], [34, 19], [2, 32], [33, 33]]
        .map(([x, y]) => px(x, y, [".www.", "wBuBw", ".www."])),
      ...[[15, -2], [24, -1], [0, 12], [38, 11], [9, 36], [28, 36]]
        .map(([x, y]) => px(x, y, ["u"])),
      glint(19, -2),
    ], { className: "cat-anim-sparkle" })),
    item("fx-sand-sparkles", "fx", "נצנוצי חול", "rare", 150, 3, draw([
      sparkle(2, 4), sparkle(33, 3), sparkle(3, 24), sparkle(32, 23),
      ...[[15, -1], [24, 0], [2, 14], [36, 13], [8, 35], [30, 35]]
        .map(([x, y]) => px(x, y, ["e"])),
      glint(19, -2), glint(5, 33), glint(34, 33),
    ], { className: "cat-anim-sparkle" })),

    // main character: turtle replaces Dr. Cat on exact same grid & clothes
    item("character-turtle", "character", "דוקטור צב", "rare", 150, 3,
      TURTLE_BACK + TURTLE_HEAD),

    // companion: smiling little red beach crab grounded beside the right side
    item("pet-crab", "pet", "סרטן חוף", "common", 80, 2, free(px(26, 26, [
      ".kk......kk.",
      "krrk.kk.krrk",
      "krRk.wK.kRrk",
      ".krkkkkkkrk.",
      "..krrrrrrk..",
      ".krrppprrrk.",
      "..krrrrrrk..",
      ".k.k.kk.k.k.",
      "k..k....k..k",
    ]))),
  ];

  // ---- Expansion of 2026-12-30 (day 8): fox, squirrel & pine forest/campfire set ----

  // Fox: symmetrical pointed orange ears with crisp black tips, fluffy white
  // cheeks (c/C), tapered cream muzzle, dark fox eyes aligned to glasses line,
  // and a lush white-tipped tail sweeping cleanly behind the left flank so
  // companions on the right never hide it. `plainBack` uses PLAIN_FEET so
  // whole-body fur colors (e.g., granuloma) paint cleanly.
  const FOX_EYES = [
    px(13, 13, ["wKK", "fKK"]),
    px(24, 13, ["wKK", "fKK"]),
  ];
  const FOX_EYES_SVG = draw(FOX_EYES);
  const FOX_HEAD = draw([
    // Fluffy white cheek tufts extending symmetrically left & right
    ...both(5, 14, [
      "kk.....",
      "kcck...",
      "kcccck.",
      ".kCCck.",
      "..kkk..",
    ]),
    sym(5, [
      "....kk......",
      "...kKKk.....",
      "..kKKKKk....",
      "..kKffppkkkk",
      ".kffFFffffff",
      ".kffffffffFf",
      "kfffffffffff",
      "kfffffffffff",
      "kffffwKKffff",
      "kfffffKKffff",
      "kffffcccffff",
      "kffpccccccff",
      ".kffccccccff",
      "..kffcccckff",
      "...kkkkkcccc",
    ]),
    // Cute dark nose & smile on cream muzzle
    px(18, 16, ["kKKk", ".kk."]),
    px(18, 18, ["k..k", ".kk."]),
  ], { className: "fox-base-head" });
  const FOX_TAIL_SHAPE = behind(px(0, 17, [
    "...kkkkk.....",
    ".kkwwwwwkk...",
    "kwwwwwwwwfk..",
    "kwwffffffffk.",
    "kfffffffffFFk",
    "kffFFfffffFFk",
    "kfffFFffffFFk",
    ".kffFFffffFFk",
    "..kfffffffffk",
    "...kffFFffFk.",
    "....kffffffk.",
    ".....kffffk..",
    "......kkkkk..",
  ]));
  const foxBack = (feet, body = px(BODY.x, BODY.y, tint(BODY.rows, { o: "f", O: "F" }))) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    FOX_TAIL_SHAPE,
    body,
    feet,
  ], { className: "fox-base-back" });
  const FOX_BACK = foxBack(FEET);
  const FOX_PLAIN_BACK = foxBack(PLAIN_FEET, px(BODY.x, BODY.y, BODY.rows));

  const DAILY8_ITEMS = [
    // fur colors
    furColor("color-pine-cone", "חום אצטרובל", "common", 80, 2, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 3 + y * 5) % 13 === 0) return "#e8b27c";
      return solid("#9a5f35", "#643a21", "#fff0dd", "#e8b27c")(key);
    }),
    furColor("color-campfire-glow", "זוהר מדורה", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 7 + y * 3) % 17 === 0) return "#ffffff";
      if ((key === "o" || key === "O") && (x * 5 + y * 11) % 29 === 0) return "#fef3a5";
      return banded(6, [
        solid("#fbb414", "#c9850a", "#fff3c4", "#ffdb6b"),
        solid("#f97b2c", "#b9501a", "#ffe9c4", "#ffb36b"),
        solid("#e0524d", "#b03236", "#ffe0c2", "#f59a63"),
        solid("#a9271f", "#771a17", "#fbd2bf", "#dd735c"),
        solid("#7c1d1d", "#541313", "#f3c9bd", "#b8574a"),
      ])(key, x, y);
    }),

    // hats (keep cat ears visible on Dr. Cat; stripped for other characters)
    item("hat-acorn", "hat", "כובע בלוט", "common", 80, 2, free(
      px(18, -3, [".kk.", ".kmk", "kmk.", "kk.."]),
      sym(0, [
        "....kkkk",
        "..kkmmmm",
        ".kmMmMmM",
        "kmMmMmMm",
        "kMmMmMmM",
        "kmmmmmmm",
      ]),
      sym(6, [
        "..kkkkkkkk",
        ".kMMMMMMMM",
        "kmmmmmmmmm",
        ".kkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),
    item("hat-ranger", "hat", "כובע שומר יער", "rare", 150, 3, free(
      sym(0, [
        "....kkkk",
        "..kkGGGG",
        ".kGGgggg",
        "kGggggYY",
        "kGgggYll",
        "kGGgggYY",
        ".kkkkkkk",
      ]),
      sym(7, [
        "kkkkkkkkkkkkk",
        "kGGGGGGGGGGGG",
        ".kkkkkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),

    // glasses (symmetrically centered; translucent lenses preserve character eyes)
    item("glasses-wood-frame", "glasses", "משקפי עץ", "common", 80, 2, free(
      box(18, 14, 4, 1, "m"),
      sym(11, [
        "kkkkkkkkk..",
        "kmmmmmmmk..",
        "kmiiiiiimkk",
        "kmiiiiiim..",
        "kmiiiiiim..",
        "kMMMMMMMk..",
        ".kkkkkkk...",
      ]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-fox", "glasses", "משקפי שועל", "rare", 150, 3, free(
      ...both(9, 9, ["kk.", "kMk", "kmk"]),
      box(18, 14, 4, 1, "M"),
      sym(11, [
        "kkkkkkkkk..",
        "kMMMMMMMk..",
        "kMiiiiimk..",
        "kmiiiiimk..",
        "kMiiiiimk..",
        ".kMMMMMk...",
        "..kkkkk....",
      ]),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-plaid", "shirt", "חולצת משבצות", "common", 80, 2, worn(
      torso([
        "rrRRrrRRrrRRrrRRrrRRrr",
        "rrRRrrRRrrRRrrRRrrRRrr",
        "RRrrRRrrRRrrRRrrRRrrRR",
        "RRrrRRrrRRrrRRrrRRrrRR",
        "rrRRrrRRrrRRrrRRrrRRrr",
        "rrRRrrRRrrRRrrRRrrRRrr",
        "RRrrRRrrRRrrRRrrRRrrRR",
        "RRrrRRrrRRrrRRrrRRrrRR",
        "mmmmmmmmmmmmmmmmmmmmmm",
      ]),
      px(19, 20, ["mm", "mY", "mm", "mY", "mm", "mY", "mm", "mm"]),
    )),
    item("shirt-pine", "shirt", "חולצת אורן", "rare", 150, 3, worn(
      torso(Array(9).fill("eeeeeeeeeeeeeeeeeeeeee")),
      px(16, 20, [
        "...kk...",
        "..kGGk..",
        ".kgGGgk.",
        "kGGGGGGk",
        ".kgGGgk.",
        "kGGGGGGk",
        "...mm...",
        "..mmmm..",
      ]),
      px(11, 28, ["GGGGGGGGGGGGGGGGGGGG"]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-ember", "pants", "מכנסי גחלים", "common", 50, 1, worn(
      torso([
        "DDDDDDDDDDDDDDDDDDDDDD",
        "DDfDDDDyDDDDDfDDDDyDDD",
        "DDDDDDDDrDDDDDDDDDDfDD",
        "DDyDDDDDDDDfDDDDyDDDDD",
        "DDDDDDDDDDDkkkkDDDDDDD",
      ], 27), cuffs("DfDy"))),
    item("pants-bark", "pants", "מכנסי קליפת עץ", "rare", 150, 3, worn(
      torso([
        "mMmemMmemMmemMmemMmemM",
        "MmemMmemMmemMmemMmemMm",
        "memMmemMmemMmemMmemMme",
        "MmemMmemMmemMmemMmemMm",
        "mMmemMmemMkkkkmMmemMme",
      ], 27), cuffs("mMMe"))),

    // coats (giant fox tail drawn behind body outline so head/face stay clear)
    item("coat-fox-tail", "coat", "זנב שועל ענק", "epic", 400, 5, worn(
      FOX_TAIL_SHAPE,
      torso(tint(COAT_ROWS, { b: "f", q: "F", B: "c", k: "F" })),
      px(10, 29, ["cccccc"]),
      px(24, 29, ["cccccc"]),
    )),
    item("coat-ranger", "coat", "מעיל שומר יער", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "G", q: "m", B: "g", k: "M" })),
      px(11, 22, [".yy.", "ylyy", ".yy."]),
      px(24, 27, ["mmmm", "mMMm", "mmmm"]),
      px(11, 27, ["mmmm", "mMMm", "mmmm"]),
    )),

    // shoes (grounded at y=35 matching existing shoes)
    item("shoes-acorn", "shoes", "נעלי בלוט", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "kMMMMMMk",
      "kmMMmmMk",
      "keeeeeek",
      "keeeeeek",
      ".kkkkkk.",
    ])),
    item("shoes-fox-paws", "shoes", "כפות שועל", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "kffffffk",
      "kFffffFk",
      "kwwwwwwk",
      "kwkwwkwk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly through raised paw ARM at x=3..10, y=20..23)
    item("item-marshmallow", "item", "שיפוד מרשמלו", "common", 50, 1, free(
      px(0, 4, [
        ".kkkkkk..",
        "kwwwwwwk.",
        "kwweeeewk",
        "kweeeeeek",
        "kwwwwwwk.",
        ".kkkkkk..",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kmk...",
        "...kk....",
      ]),
      ARM,
    )),
    item("item-acorn-basket", "item", "סל בלוטים", "rare", 150, 3, free(
      px(0, 14, [
        "...kk....kk...",
        "..kMMk..kMMk..",
        ".keeeeMMeeeek.",
        "kmmmmmmmmmmmmk",
        "kMmMmMmMmMmMmk",
        "kmmmmmmmmmmmmk",
        ".kMmMmMmMmMmk.",
        ".kmmmmmmmmmmk.",
        "..kkkkkkkkkk..",
      ]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-pine-forest", "bg", "יער אורנים", "common", 80, 2, scene(
      // Crisp morning mountain sky
      box(0, 0, 40, 8, "A"), box(0, 8, 40, 8, "E"),
      px(32, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      px(8, 4, [".wwwww."]),
      // Distant hazy alpine ridge
      px(0, 13, ["....JJJJJ...............JJJJJJJ.........", "..JJJJJJJJJ...........JJJJJJJJJJJ......."]),
      box(0, 15, 40, 15, "g"), box(0, 28, 40, 12, "G"),
      // Tall layered pine trees framing left & right edges (clear center)
      px(0, 4, [
        "...kk...",
        "..kGGk..",
        ".kgGGgk.",
        "kGGGGGGk",
        "..kGGk..",
        ".kgGGgk.",
        "kGGGGGGk",
        "kgGGGGgk",
        "kGGGGGGk",
        "...mm...",
        "...mm...",
        "...mm...",
        "...mm...",
        "...mm...",
        "...mm...",
      ]),
      px(31, 6, [
        "...kk...",
        "..kGGk..",
        ".kgGGgk.",
        "kGGGGGGk",
        "..kGGk..",
        ".kgGGgk.",
        "kGGGGGGk",
        "...mm...",
        "...mm...",
        "...mm...",
        "...mm...",
        "...mm...",
      ]),
      px(2, 22, ["..kk..", ".kGGk.", "kGGGGk", "..mm.."]),
      px(30, 23, ["..kk..", ".kGGk.", "kGGGGk", "..mm.."]),
      // Mossy floor tufts, red mushroom & warm cones
      px(4, 32, [".kk.", "krrk", "kwwk", ".cc."]),
      px(32, 34, ["m.m", ".M."]),
      px(10, 36, ["g.g"]), px(27, 36, ["a.a"]),
    )),
    item("bg-campfire-night", "bg", "מדורה בלילה", "epic", 400, 5, scene(
      // Deep starry midnight sky
      box(0, 0, 40, 14, "N"), box(0, 14, 40, 12, "Q"),
      // Glowing crescent moon & twinkling stars
      px(31, 2, [
        "..lll...",
        ".lyyl...",
        "lyyyN...",
        "lyyyN...",
        "lyyyy...",
        ".lyyyl..",
        "..lll...",
      ]),
      glint(6, 3), glint(23, 6),
      px(3, 9, ["l"]), px(14, 2, ["w"]), px(26, 12, ["l"]), px(36, 10, ["w"]), px(11, 13, ["l"]),
      // Dark pine silhouette horizon & warm mossy ground
      px(0, 20, ["..k..k.....k.............k..k.....k.....", ".kkk.kk...kkk...........kkk.kk...kkk....", "kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk"]),
      box(0, 23, 40, 17, "Q"),
      box(0, 29, 40, 11, "G"),
      // Warm stone-ringed glowing campfire on left (clear of character center)
      px(1, 20, [
        "....y.......",
        "...f..y.....",
        "....krk.....",
        "...krfrk....",
        "..krfyyfrk..",
        ".krfyyyyfrk.",
        ".kfyylllyyfk",
        "kfyyllyyyYfk",
        ".kkkkkkkkkk.",
        "kSSdSSdSSdSk",
        ".kMMMMMMMMk.",
      ]),
      // Camp log bench on right + subtle ember glow dots
      px(29, 30, ["mmmmmmmm", "mMmMmMmM", ".kkkkkk."]),
      px(5, 35, ["f.y"]), px(33, 36, ["e.f"]),
    )),

    // fx (framed neatly in outer perimeter, never obstructing face or pet)
    item("fx-embers", "fx", "גצים עולים", "common", 50, 1, draw([
      ...[[3, 5], [33, 4], [4, 16], [35, 15], [3, 27], [34, 26], [14, -1], [25, 0]]
        .map(([x, y]) => px(x, y, ["f"])),
      ...[[6, 10], [32, 21], [7, 33], [31, 34], [19, -2]]
        .map(([x, y]) => px(x, y, ["y"])),
      glint(4, 22), glint(34, 9), glint(19, -2),
    ], { className: "cat-anim-sparkle" })),
    item("fx-pine-needles", "fx", "מחטי אורן", "rare", 150, 3, draw([
      ...[[1, 4], [34, 3], [2, 20], [34, 21], [2, 32], [33, 33]]
        .map(([x, y]) => px(x, y, ["g.g", ".g.", "g.g"])),
      ...[[15, -2], [24, -1], [1, 13], [37, 14], [10, 36], [28, 36]]
        .map(([x, y]) => px(x, y, ["G"])),
      px(3, 27, [".kk.", "kmmk", ".kk."]),
      px(34, 11, [".kk.", "kmmk", ".kk."]),
    ], { className: "cat-anim-sparkle" })),

    // main character: fox replaces Dr. Cat on exact same grid & clothes
    item("character-fox", "character", "דוקטור שועל", "rare", 150, 3,
      FOX_BACK + FOX_HEAD),

    // companion: fluffy little squirrel holding an acorn beside the right side
    item("pet-squirrel", "pet", "סנאי קטן", "common", 80, 2, free(px(25, 22, [
      ".k.k......kkkk.",
      "km.mk...kmmMMMk",
      ".kmmmk.kmmMMMMk",
      ".kmwKmkmmMMmMMk",
      ".kmmmmmkmmmmMMk",
      ".kmppmmkmmMMmMk",
      ".kmccmmkmmmMMMk",
      "kmceecmkmmmMMk.",
      "kmcMMcmkmmmmk..",
      ".kmmmmmkmmmk...",
      ".kmm.kkk.kkk...",
      ".kkk..k........",
    ]))),
  ];

  // ---- Expansion of 2026-12-31 (day 9): penguin, seal pup & ice/winter set ----

  // Penguin: symmetrical black-and-white hood (K/D), crisp centered eyes at
  // (13..15, 24..26; y=12..14), rosy cheeks, tapered orange beak (`beak` layer
  // drawn over mustaches/beards), orange feet, and behind-body flippers.
  // `plainBack` uses PLAIN_FEET so whole-body fur colors (e.g., granuloma) work.
  const PENGUIN_EYES = [
    px(13, 12, ["wKK", "cKK"]),
    px(24, 12, ["wKK", "cKK"]),
  ];
  const PENGUIN_EYES_SVG = draw(PENGUIN_EYES);
  const PENGUIN_BEAK = px(18, 15, [
    "ffff",
    "fFFf",
    ".ff.",
  ]);
  const PENGUIN_HEAD = draw([
    sym(5, [
      "......kkkkkk",
      "....kkKKKKKK",
      "..kkKKKKKKKK",
      ".kKKKccccccc",
      "kKKKcccccccc",
      "kKKccccccccc",
      "kKcccccccccc",
      "kKcccwKKcccc",
      "kKcccKKKcccc",
      "kKcccccccccc",
      "kKccppcccccc",
      ".kKKcccccccc",
      "..kKKccccccc",
      "...kkKKccccc",
      "......kkkkkk",
    ]),
    PENGUIN_BEAK,
  ], { className: "penguin-base-head" });
  const PENGUIN_FLIPPERS_SHAPE = both(5, 21, [
    ".kkkkkk",
    "kKKKKKk",
    "kKKKKKk",
    "kKKKKKk",
    "kKKKKk.",
    ".kKKKk.",
    "..kkk..",
  ]).map(behind);
  const penguinBack = (feet, body = px(BODY.x, BODY.y, tint(BODY.rows, { o: "K", O: "D" }))) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    ...PENGUIN_FLIPPERS_SHAPE,
    body,
    feet,
  ], { className: "penguin-base-back" });
  const PENGUIN_BACK = penguinBack(px(FEET.x, FEET.y, tint(FEET.rows, { c: "f" })));
  const PENGUIN_PLAIN_BACK = penguinBack(PLAIN_FEET, px(BODY.x, BODY.y, BODY.rows));

  const DAILY9_ITEMS = [
    // fur colors
    furColor("color-glacier", "כחול קרחון", "common", 80, 2, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 5 + y * 3) % 13 === 0) return "#ffffff";
      return solid("#7db4e6", "#2f6db2", "#eef7ff", "#a4c1d6")(key);
    }),
    furColor("color-blizzard", "סופת שלגים", "epic", 400, 5, (key, x, y) => {
      if ((key === "o" || key === "O") && (x * 7 + y * 5) % 11 === 0) return "#ffffff";
      return banded(6, [
        solid("#dbeafe", "#93c5fd", "#ffffff", "#bfdbfe"),
        solid("#bfdbfe", "#60a5fa", "#eff6ff", "#93c5fd"),
        solid("#93c5fd", "#3b82f6", "#dbeafe", "#60a5fa"),
        solid("#60a5fa", "#2563eb", "#bfdbfe", "#3b82f6"),
        solid("#3b82f6", "#1d4ed8", "#93c5fd", "#2563eb"),
      ])(key, x, y);
    }),

    // hats (keep cat ears visible on Dr. Cat; stripped for other characters)
    item("hat-earmuffs", "hat", "מחממי אוזניים", "common", 80, 2, free(
      sym(2, [
        "......kkkkkk",
        "...kkkrrrrrr",
        "..krrkkkkkkk",
        ".krrk.......",
        "krrk........",
        "krk.........",
        "krk.........",
      ]),
      ...both(4, 9, [
        ".kkkkk.",
        "krrrrrk",
        "krwwwrk",
        "krwwwrk",
        "krrrrrk",
        ".kkkkk.",
      ]),
    ) + CAT_EARS_SVG),
    item("hat-igloo", "hat", "כובע איגלו", "rare", 150, 3, free(
      sym(-1, [
        "....kkkkkk",
        "..kkAAAAAA",
        ".kAAEEAAEE",
        "kAAEEAAEEB",
        "kEEEEEEEEE",
        "kAAEEAAEEk",
        "kAAEEAAEkN",
        ".kkkkkkkkN",
      ]),
    ) + CAT_EARS_SVG),

    // glasses (symmetrically centered; translucent lenses preserve character eyes)
    item("glasses-icicle", "glasses", "משקפי נטיפי קרח", "common", 80, 2, free(
      box(18, 14, 4, 1, "B"),
      sym(11, [
        "kkkkkkkkk..",
        "kBBBBBBBk..",
        "kBiiiiiBk..",
        "kBiiiiiBk..",
        "kBiiiiiBk..",
        "kBBBBBBBk..",
        ".kkkkkkk...",
      ]),
      ...both(10, 18, ["B.B", "uBu", ".B.", ".u."]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-penguin", "glasses", "משקפי פינגווין", "rare", 150, 3, free(
      ...both(6, 13, ["kk.", "kKk", "kKk"]),
      box(18, 14, 4, 1, "f"),
      sym(11, [
        "kkkkkkkkk..",
        "kKKKKKKKKk.",
        "kKiiiiiKKk.",
        "kKiiiiiKKk.",
        "kKiiiiiKKk.",
        "kKKKKKKKKk.",
        ".kkkkkkkk..",
      ]),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-penguin", "shirt", "חולצת פינגווין", "common", 80, 2, worn(
      torso([
        "KKKKKKKKKKKKKKKKKKKKKK",
        "KKKKKKKccccccccKKKKKKK",
        "KKKKKKccccccccccKKKKKK",
        "KKKKKccccccccccccKKKKK",
        "KKKKKccccccccccccKKKKK",
        "KKKKKccccffffccccKKKKK",
        "KKKKKKccccffccccKKKKKK",
        "KKKKKKKccccccccKKKKKKK",
        "KKKKKKKKKKKKKKKKKKKKKK",
      ]),
    )),
    item("shirt-snowman", "shirt", "חולצת איש שלג", "rare", 150, 3, worn(
      torso(Array(9).fill("BBBBBBBBBBBBBBBBBBBBBB")),
      px(15, 20, [
        "...kkkk...",
        "..kwwwwk..",
        "..kwKwwk..",
        ".krrrrrrk.",
        "..kwwwwkr.",
        ".kwwwwwwk.",
        ".kwwKwwwk.",
        ".kwwwwwwk.",
        "..kkkkkk..",
      ]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-ice", "pants", "מכנסי קרח", "common", 50, 1, worn(
      torso([
        "EEEEEEEEEEEEEEEEEEEEEE",
        "EEAEAAABqAAAAEEAEAAqEE",
        "EAAEqAAAEAAAAqEAAAEAAE",
        "EEBAAAAAEAAABAAAAqEAAE",
        "EEAEAAAAEkkkkEEAEAAAAE",
      ], 27), cuffs("AEBA"))),
    item("pants-snowboard", "pants", "מכנסי סנובורד", "rare", 150, 3, worn(
      torso([
        "tttttttttttttttttttttt",
        "ttyyttttttttttttyytttt",
        "ttttyyttttttttyytttttt",
        "ttttttyyttttyytttttttt",
        "ttttttyyttttyyttkkkktt",
      ], 27), cuffs("tTty"))),

    // coats (penguin flippers drawn behind body outline so shoulders stay clear)
    item("coat-penguin-flippers", "coat", "כנפי פינגווין", "epic", 400, 5, worn(
      ...PENGUIN_FLIPPERS_SHAPE,
      torso(tint(COAT_ROWS, { b: "K", q: "D", B: "c", k: "K" })),
      px(11, 27, ["cccc", "cWWc", "cccc"]),
      px(25, 27, ["cccc", "cWWc", "cccc"]),
    )),
    item("coat-parka", "coat", "מעיל פארקה", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "r", q: "R", B: "w", k: "M" })),
      px(11, 20, ["wwwwwwwwwwwwwwwwww"]),
      px(11, 27, ["MMMM", "MwwM", "MMMM"]),
      px(25, 27, ["MMMM", "MwwM", "MMMM"]),
    )),

    // shoes (grounded at y=35 matching existing shoes)
    item("shoes-ice-skates", "shoes", "מחליקיים לקרח", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "kwwwwwwk",
      "kwBBwwBk",
      "kwwwwwwk",
      ".k.k..k.",
      "sssssWWs",
    ])),
    item("shoes-snowshoes", "shoes", "נעלי שלג", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "kmssssmk",
      "kmsBBsmk",
      "kmssssmk",
      "kmmmmmmk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly through raised paw ARM at x=3..10, y=20..23)
    item("item-snowball", "item", "כדור שלג", "common", 50, 1, free(
      px(0, 11, [
        "...kkkkk...",
        ".kkwwwwwkk.",
        "kwwwwwwwwwk",
        "kwwBwwwwwwk",
        "kwwwwwwWWwk",
        "kwwWWWWWssk",
        ".kkWWssskk.",
        "...kkkkk...",
        "....ksk....",
        "...ksssk...",
      ]),
      ARM,
    )),
    item("item-hot-cocoa", "item", "שוקו חם", "rare", 150, 3, free(
      px(1, 10, [
        "..s...s...",
        ".s...s....",
        "..s...s...",
        ".kkkkkkk..",
        "kmmmmmmmk.",
        "kwwmwwmmk.",
        "krrrrrrrkk",
        "krrwwrrrk.",
        "krrrrrrrkk",
        "krrrrrrrk.",
        ".kkkkkkk..",
      ]),
      px(11, 17, ["k"]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-igloo", "bg", "איגלו", "common", 80, 2, scene(
      // Crisp sunlit arctic sky
      box(0, 0, 40, 10, "B"), box(0, 10, 40, 9, "A"),
      px(32, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      // Gentle snowy hills & sparkling snowdrifts
      px(0, 18, ["..........wwwwwwwwwwwwwwwwww............", "....wwwwwwwwwwwwwwwwwwwwwwwwwwwwww......"]),
      box(0, 19, 40, 13, "w"), box(0, 32, 40, 8, "E"),
      // Illustrated shaded igloo on left (leaving center open)
      px(0, 16, [
        "....kkkkkkkkkk....",
        "..kkAAAAAAAAAAkk..",
        ".kAAEEAAEEAAEEAAk.",
        "kAAEEAAEEAAEEAAEEk",
        "kEEEEEEEEEEEEEEEEk",
        "kAAEEAAEEkkkkEEAAk",
        "kAAEEAAEkNNNNkEAAk",
        "kAAEEAAEkNNNNkEAAk",
      ]),
      // Tiny distant friendly penguin on the right
      px(31, 24, [
        ".kkkk.",
        "kKKKKk",
        "kKccKk",
        "kKffKk",
        "kKccKk",
        ".kffk.",
      ]),
      px(4, 34, ["B.B"]), px(29, 36, ["B.B"]), px(16, 37, ["u"]),
    )),
    item("bg-glacier", "bg", "קרחון", "epic", 400, 5, scene(
      // Deep polar twilight sky with shimmering aurora ribbon
      box(0, 0, 40, 14, "N"), box(0, 14, 40, 10, "Q"),
      px(0, 4, ["......uuuuuuBBBB........................", "...uuuuuBBBBBvvvBBuu....................", "uuuuBBBvvvvvvvvvvBBuuuuuuuu............."]),
      // Crescent moon & twinkling arctic stars
      px(31, 2, [
        "..lll...",
        ".lyyl...",
        "lyyyN...",
        "lyyyN...",
        "lyyyy...",
        ".lyyyl..",
        "..lll...",
      ]),
      glint(8, 3), px(16, 2, ["w"]), px(24, 9, ["l"]), px(36, 12, ["w"]), px(4, 12, ["l"]),
      // Majestic faceted glacier peaks framing left & right
      px(0, 10, [
        "......kk........",
        ".....kAAk.......",
        "....kAAEEk......",
        "...kAAEEAAk.....",
        "..kAAEEBBAAk....",
        ".kAAEEBBBBAAk...",
        "kAAEEBBBBBBAAk..",
        "kEEBBBBBBBBEEk..",
        "kAAEEAAEEAAEEk..",
        "kBBBBBBBBBBBBk..",
        ".kkkkkkkkkkkk...",
      ]),
      px(27, 14, [
        "....kk....",
        "...kAAk...",
        "..kAAEEk..",
        ".kAAEEBAk.",
        "kAAEEBBAAk",
        "kBBBBBBBBk",
        ".kkkkkkkk.",
      ]),
      // Reflective deep indigo sea with floating ice floes
      box(0, 24, 40, 16, "n"),
      px(2, 27, ["wwwwwww", ".EEEEE."]),
      px(28, 30, ["wwwwwwww", ".EEEEEE."]),
      px(6, 35, ["B.u.B"]), px(24, 37, ["u.B"]),
    )),

    // fx (framed neatly in outer perimeter, never obstructing face or pet)
    item("fx-icicles", "fx", "נטיפי קרח", "common", 50, 1, draw([
      px(1, -3, ["BBBBBB", "uBuBuB", ".B.B..", ".u...."]),
      px(33, -3, ["BBBBBB", "uBuBuB", "..B.B.", "....u."]),
      px(2, 13, ["B.B", "uBu", ".B."]),
      px(35, 13, ["B.B", "uBu", ".B."]),
      px(3, 28, ["B"]), px(36, 28, ["B"]), px(19, -2, ["w"]),
      glint(5, 24), glint(34, 22),
    ], { className: "cat-anim-sparkle" })),
    item("fx-ice-crystals", "fx", "גבישי קרח", "rare", 150, 3, draw([
      px(2, 25, [
        "..u...",
        ".uBu..",
        "uBEBu.",
        "uBBBBu",
        ".kkkk.",
      ]),
      px(32, 25, [
        "...u..",
        "..uBu.",
        ".uBEBu",
        "uBBBBu",
        ".kkkk.",
      ]),
      px(3, 5, [".B.", "BuB", ".B."]),
      px(34, 5, [".B.", "BuB", ".B."]),
      px(19, -2, ["w"]), px(7, 15, ["B"]), px(32, 15, ["B"]),
      glint(19, -1), glint(5, 34), glint(34, 34),
    ], { className: "cat-anim-sparkle" })),

    // main character: penguin replaces Dr. Cat on exact same grid & clothes
    item("character-penguin", "character", "דוקטור פינגווין", "rare", 150, 3,
      PENGUIN_BACK + PENGUIN_HEAD),

    // companion: sweet white-gray seal pup resting beside the right side
    item("pet-seal-pup", "pet", "גור כלב ים", "common", 80, 2, free(px(25, 25, [
      "..kkkkkk......",
      ".kssssssk.....",
      "kssKssKssk.kk.",
      "kssppKKsskkssk",
      ".ksssssskksssk",
      "ksswwwwsssssk.",
      "kswwwwwwssssk.",
      "ksswwwwssssk..",
      ".kksssskk.kk..",
      "...k..k..kssk.",
    ]))),
  ];

  // ---- Expansion of 2027-01-01 (day 10): snail, ladybug & garden set ----

  // Snail: soft green rounded head/body (a/g/G), symmetrical eyestalks
  // (`crest` hidden under hats), glossy eyes aligned to the glasses line
  // (x=13..15, 24..26; y=13..14), rosy cheeks, cream muzzle/belly (c/C)
  // repainted by fur colors, and a behind-body spiral shell (m/e/f).
  // `plainBack` uses BODY + PLAIN_FEET so whole-body fur colors (e.g., granuloma) work.
  const SNAIL_EYES = [
    px(13, 13, ["wKK", "KKK"]),
    px(24, 13, ["wKK", "KKK"]),
  ];
  const SNAIL_EYES_SVG = draw(SNAIL_EYES);
  const SNAIL_STALKS = draw([
    ...both(12, -1, [
      ".kkk.",
      "kKKKk",
      "kKKKk",
      ".kgk.",
      ".kgk.",
      ".kak.",
      ".kgg.",
    ]),
    px(13, 0, ["w"]),
    px(24, 0, ["w"]),
  ], { className: "snail-stalks" });
  const SNAIL_HEAD = draw([
    sym(5, [
      "......kkkkkk",
      "....kkaaaaaa",
      "..kkaaaaaaaa",
      ".kaaaaaaaaaa",
      "kaaaaaaaaaaa",
      "kaaaaaaaaaaa",
      "kGaaaaaaaaaa",
      "kGaaaaaaaaaa",
      "kGaaaKKKaaaa",
      "kGaaaKKKaaaa",
      "kGaaappaaacc",
      ".kGaaaaacccc",
      "..kGaaaacccc",
      "...kkGGaaccc",
      "......kkkkkk",
    ]),
    ...SNAIL_EYES,
    px(18, 17, ["k..k", ".kk."]),
  ], { className: "snail-base-head" });
  const SNAIL_SHELL_SHAPE = behind(px(23, 13, [
    ".....kkkkkk.....",
    "...kkmmmmmmkk...",
    "..kmmmeeeemmmk..",
    ".kmmmeffffemmmk.",
    ".kmeffkkkkffemk.",
    "kmefkmmmmmmkfemk",
    "kmefkmkkkkmkfemk",
    "kmefkmkffkmkfemk",
    ".kmefkmkkkmkfmk.",
    ".kmmmeffffemmmk.",
    "..kmmmeeeemmmk..",
    "...kkmmmmmmkk...",
    ".....kkkkkk.....",
  ]));
  const SNAIL_FOOT = px(8, 32, [
    "kaaaaaaaaaaaaaaaaaaaaaak",
    "kGGaaaaaaaaaaaaaaaaaaGGk",
    ".kkkkkkkkkkkkkkkkkkkkkk.",
  ]);
  const snailBack = (feet, body = px(BODY.x, BODY.y, tint(BODY.rows, { o: "a", O: "g" }))) => draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    SNAIL_SHELL_SHAPE,
    body,
    feet,
  ], { className: "snail-base-back" });
  const SNAIL_BACK = snailBack(SNAIL_FOOT);
  const SNAIL_PLAIN_BACK = snailBack(PLAIN_FEET, px(BODY.x, BODY.y, BODY.rows));

  const DAILY10_ITEMS = [
    // fur colors
    furColor("color-lettuce", "חסה רעננה", "common", 80, 2, (key, x, y) => {
      if ((key === "o" || key === "O") && (x + y) % 7 === 0) return "#d9f99d";
      return solid("#a6e3a1", "#33804b", "#f7fee7", "#bef264")(key);
    }),
    furColor("color-spiral-shell", "ספירלת קונכייה", "epic", 400, 5, (key, x, y) => banded(5, [
      solid("#f59e0b", "#b45309", "#fff7ed", "#fbbf24"),
      solid("#e8b27c", "#9a5f35", "#ffffff", "#f59e0b"),
      solid("#f0568c", "#be185d", "#fff1f2", "#f9a8d4"),
      solid("#9a5f35", "#643a21", "#fef3c7", "#e8b27c"),
      solid("#fbbf24", "#d97706", "#fffbeb", "#fde68a"),
    ])(key, x, y)),

    // hats (keep cat ears visible on Dr. Cat; stripped for other characters)
    item("hat-eyestalks", "hat", "קשת עיני חילזון", "rare", 150, 3, CAT_EARS_SVG + free(
      ...both(12, -1, [
        ".kkk.",
        "kKKKk",
        "kKKKk",
        ".kgk.",
        ".kgk.",
        ".kgk.",
        ".kgk.",
      ]),
      px(13, 0, ["w"]),
      px(24, 0, ["w"]),
      sym(5, [
        ".kkkkkkkk",
        "kGGGGGGGG",
        ".kkkkkkkk",
      ]),
    )),
    item("hat-straw-garden", "hat", "כובע קש לגינה", "common", 80, 2, free(
      sym(0, [
        "....kkkk",
        "..kkyyyy",
        ".kyyYyyy",
        "kyyyyYyy",
        "kGGGGGGG",
      ]),
      sym(5, [
        "..kkkkkkkkkk",
        "kkyyyyYyyyYy",
        "kyyYyyyyyYyy",
        ".kkkkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG),

    // glasses (symmetrically centered; translucent lenses preserve character eyes)
    item("glasses-spiral", "glasses", "משקפי ספירלה", "rare", 150, 3, free(
      box(18, 14, 4, 1, "m"),
      sym(11, [
        "kkkkkkkkk..",
        "kfeeeemmk..",
        "kmeiiiimk..",
        "kmiiiiimk..",
        "kmiiiiemk..",
        "kmmmmmmmk..",
        ".kkkkkkk...",
      ]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-leaf", "glasses", "משקפי עלים", "common", 80, 2, free(
      ...both(7, 9, [
        "a..",
        "aa.",
        "gGa",
      ]),
      box(18, 14, 4, 1, "G"),
      sym(11, [
        "kkkkkkkkk..",
        "kGGGGGGGk..",
        "kGiiiiigk..",
        "kGiiiiigk..",
        "kGiiiiigk..",
        "kGGGGGGGk..",
        ".kkkkkkk...",
      ]),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-lettuce", "shirt", "חולצת חסה", "common", 80, 2, worn(
      torso([
        "GGGGGGGGGGGGGGGGGGGGGG",
        "GaaGGGaaGGaaGGaaGGGaaG",
        "GGaaGGaaGGaaGGaaGGaaGG",
        "GaaGGGaaGGaaGGaaGGGaaG",
        "GGGGGGGGGGGGGGGGGGGGGG",
        "GaaGGGaaGGaaGGaaGGGaaG",
        "GGaaGGaaGGaaGGaaGGaaGG",
        "GaaGGGaaGGaaGGaaGGGaaG",
        "GGGGGGGGGGGGGGGGGGGGGG",
      ]),
    )),
    item("shirt-snail-trail", "shirt", "חולצת שובל חילזון", "rare", 150, 3, worn(
      torso(Array(9).fill("BBBBBBBBBBBBBBBBBBBBBB")),
      px(13, 20, [
        "....kkkkkk....",
        "..kkmmmmmmkk..",
        ".kmmmeeeemmmk.",
        ".kmeffkkffemk.",
        "..kmmeeeemmk..",
        "...kkmmmmkk...",
      ]),
      px(11, 27, ["u..u..u..u..u..u"]),
      px(13, 28, ["w..w..w..w..w"]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-garden", "pants", "מכנסי גינה", "common", 50, 1, worn(
      torso([
        "GGGGGGGGGGGGGGGGGGGGGG",
        "GaaGGGGGGGGGGGGGGGGaaG",
        "GGGGGaaGGGGGGGGaaGGGGG",
        "GGGGGGGGGGggggGGGGGGGG",
        "GGGGGGGGGGkkkkGGGGGGGG",
      ], 27), cuffs("GgGa"))),
    item("pants-spiral", "pants", "מכנסי ספירלה", "rare", 150, 3, worn(
      torso([
        "mmmmmmmmmmmmmmmmmmmmmm",
        "meeemmmmmmmmmmmmmmeeem",
        "mefemmmmmmmmmmmmmmfemm",
        "meeemmmmmmmmmmmmmmeeem",
        "mmmmmmmmmmkkkkmmmmmmmm",
      ], 27), cuffs("mMef"))),

    // coats (snail shell drawn behind body outline so head/shoulders stay clear)
    item("coat-snail-shell", "coat", "קונכיית חילזון", "epic", 400, 5, worn(
      SNAIL_SHELL_SHAPE,
      torso(tint(COAT_ROWS, { b: "a", q: "G", B: "c", k: "G" })),
      px(11, 27, ["GGGG", "GaaG", "GGGG"]),
      px(25, 27, ["GGGG", "GaaG", "GGGG"]),
    )),
    item("coat-gardener", "coat", "מעיל גנן", "common", 80, 2, worn(
      torso(tint(COAT_ROWS, { b: "G", q: "g", B: "a", k: "M" })),
      px(11, 20, ["mmmmmmmmmmmmmmmmmm"]),
      px(11, 27, ["yyyy", "yGyy", "yyyy"]),
      px(25, 27, ["yyyy", "yyGy", "yyyy"]),
    )),

    // shoes (grounded at y=35 matching existing shoes)
    item("shoes-garden-clogs", "shoes", "קבקבי גינה", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "kGGGGGGk",
      "kGaaGGak",
      "kGGGGGGk",
      "kmmmmmmk",
      ".kkkkkk.",
    ])),
    item("shoes-slime-trail", "shoes", "נעלי שובל ריר", "rare", 150, 3, pair(30, [
      ".kkkkkk.",
      "kBBBBBBk",
      "kBuuuuBk",
      "ktBBBBtk",
      "kttttttk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly to raised paw ARM at x=3..10, y=20..23)
    item("item-watering-can", "item", "משפך גינה", "common", 50, 1, free(
      px(0, 12, [
        ".....kkkkkk..",
        "....kttttttk.",
        "....ktuuuutkk",
        ".kk.ktttttttk",
        "kBBkkttttttkk",
        ".kBtttttttttk",
        "..kkttttttttk",
        "....ktBBBBtk.",
        "....kkkkkkkk.",
      ]),
      px(0, 17, ["u"]),
      px(1, 19, ["B"]),
      ARM,
    )),
    item("item-potted-sprout", "item", "עציץ עם נבט", "rare", 150, 3, free(
      px(2, 10, [
        ".kk...kk..",
        "kagk.kagk.",
        "kGGk.kGGk.",
        ".kkGkGkk..",
        "...kGk....",
        "...kGk....",
        ".kkkkkkkk.",
        "kMMMMMMMMk",
        "kffffffffk",
        ".kfFFfFFk.",
        "..kkkkkk..",
      ]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39)
    item("bg-vegetable-garden", "bg", "גינת ירק", "common", 80, 2, scene(
      // Sunlit morning sky + soft cloud + golden sun
      box(0, 0, 40, 8, "A"), box(0, 8, 40, 10, "E"),
      px(32, 2, [".llll.", "llyyyl", "lyllly", "llyyyl", ".llll."]),
      px(4, 3, [".wwwww.", "wwwwwww"]), px(18, 6, ["..www.."]),
      // Low rustic wooden fence across horizon
      px(0, 14, [
        "mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        "mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..",
        "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      ]),
      // Lush meadow grass & furrowed rich brown soil garden beds
      box(0, 18, 40, 9, "g"), box(0, 27, 40, 13, "m"),
      px(0, 29, ["MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"]),
      px(0, 33, ["MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"]),
      px(0, 37, ["MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"]),
      // Framed garden crops on left & right edges (center open for character)
      px(1, 18, [
        "..kGk...",
        ".kGaGk..",
        ".kGaGk..",
        "..kkk...",
        "..krrk..",
        ".krrrk..",
        "..kkk...",
      ]),
      px(32, 18, [
        "..kGk...",
        ".kGaGk..",
        ".kGaGk..",
        "..kGk...",
        "..kffk..",
        "..kffk..",
        "...kk...",
      ]),
      px(2, 28, ["..aa..", ".aGGa.", "aGaaGa", ".GGGG."]),
      px(31, 29, [".kk.", "krrk", "kRrk", ".kk."]),
      px(4, 34, ["g.g", "f.f", ".F."]),
      px(33, 35, ["a.a", "gGa"]),
    )),
    item("bg-mushroom-grove", "bg", "חורשת פטריות ענק", "epic", 400, 5, scene(
      // Deep twilight forest sky & twinkling stars/spores
      box(0, 0, 40, 12, "N"), box(0, 12, 40, 12, "Q"),
      glint(18, 3), px(6, 3, ["l"]), px(25, 4, ["w"]), px(35, 6, ["l"]), px(14, 9, ["u"]), px(30, 10, ["u"]),
      // Distant dark woodland canopy framing left & right
      px(0, 17, [
        "..............ddd........dd.............",
        "...dddd.....ddddddd....dddddd...ddddd...",
        "dddddddd..dddddddddd..dddddddd.ddddddd..",
      ]),
      box(0, 20, 40, 4, "d"),
      box(0, 24, 40, 16, "G"),
      px(0, 25, ["g..g...g..g...g..g...g..g...g..g...g..g."]),
      // Oversized red-and-cream toadstool on left (clear of center)
      px(0, 9, [
        "....kkkkkkk...",
        "..kkrrrrrrrkk.",
        ".krwwrrrrwwrrk",
        "krrrrrwwrrrrrk",
        "kRRrrrrrrrrRRk",
        ".kkkkkkkkkkkk.",
        "....kwwwwk....",
        "....kwWWwk....",
        "....kwwwwk....",
        "....kwWWwk....",
        "....kwwwwk....",
        "....kkkkkk....",
      ]),
      // Violet glowing toadstool on right
      px(27, 13, [
        "...kkkkkkk..",
        ".kkvvvvvvvkk",
        "kvxvvvwwvvxk",
        "kvvwwvvvvvvk",
        ".kkkkkkkkkk.",
        "....kwwwwk..",
        "....kwWWwk..",
        "....kwwwwk..",
        "....kwWWwk..",
        "....kkkkkk..",
      ]),
      // Moss tufts & tiny glowing undergrowth mushrooms
      px(3, 31, [".kk.", "krrk", "kwwk", ".cc."]),
      px(32, 32, [".kk.", "kvvk", "kxxk", ".cc."]),
      px(6, 36, ["u.a.u"]), px(28, 37, ["a.u.a"]),
    )),

    // fx (framed neatly in outer perimeter, never obstructing face or pet)
    item("fx-slime-sparkle", "fx", "נצנוצי שובל", "common", 50, 1, draw([
      ...[[2, 5], [34, 4], [2, 21], [35, 20], [3, 33], [34, 33]]
        .map(([x, y]) => px(x, y, [".t.", "tuu", ".t."])),
      ...[[14, -2], [25, -2], [1, 13], [37, 12], [9, 36], [29, 36]]
        .map(([x, y]) => px(x, y, ["T"])),
      px(18, -3, [".T.", "tuu", ".T."]),
    ], { className: "cat-anim-sparkle" })),
    item("fx-pollen", "fx", "אבקני פרחים", "rare", 150, 3, draw([
      ...[[2, 7], [34, 6], [2, 23], [34, 22]]
        .map(([x, y]) => px(x, y, ["Y.y", ".f."])),
      ...[[14, -2], [25, -1], [1, 15], [37, 14], [8, 35], [30, 35]]
        .map(([x, y]) => px(x, y, ["y"])),
      glint(4, 32), glint(34, 32), glint(19, -2),
    ], { className: "cat-anim-sparkle" })),

    // main character: snail replaces Dr. Cat on exact same grid & clothes
    item("character-snail", "character", "דוקטור חילזון", "rare", 150, 3,
      SNAIL_BACK + SNAIL_STALKS + SNAIL_HEAD),

    // companion: smiling ladybug grounded beside the right side (clear of monster tail)
    item("pet-ladybug", "pet", "חיפושית משה רבנו", "common", 80, 2, free(px(27, 28, [
      "....kkkkkk..",
      "...krrrrrrk.",
      "..krKrrKrrrk",
      ".kKrrKrrrrKk",
      "kwKrrrrKrrrk",
      "kKKrrrrrrrrk",
      "kKpkkkkkkkk.",
      ".kkk.k..k.k.",
    ]))),
  ];

  // ---- Expansion of 2027-01-02 (day 11): Iran/war humor home-front & Persian set ----
  // One-off humorous, satirical, non-graphic set: Persian leopard main
  // character, peace dove companion, desert/pistachio-tea colors, home-front
  // helmet & tambel hat, gas mask & NVG goggles, uniform & pistachio shirts,
  // desert & mamad pajama pants, protective vest & single Persian-carpet coat,
  // mamad slippers & desert boots, pistachio bowl & Persian tea glass, mamad
  // room & Iron Dome sky, gentle perimeter interception & siren wave fx.

  // Persian leopard: rounded ears (no cat ear tips underneath), tan/sand coat
  // (e/m) with dark rosette spots (K), amber-golden eyes aligned to the glasses
  // line (x=13..15, 24..26; y=13..15), cream muzzle/belly (c/C) repainted by fur
  // colors, and a thick spotted tail sweeping behind the left flank so pets on
  // the right never hide it. `plainBack` uses BODY + TAIL + PLAIN_FEET so
  // whole-body fur colors (e.g., color-granuloma) paint cleanly.
  const LEOPARD_EYES = [
    px(13, 13, ["wKK", "yKK", "YYY"]),
    px(24, 13, ["wKK", "yKK", "YYY"]),
  ];
  const LEOPARD_EYES_SVG = draw(LEOPARD_EYES);
  const LEOPARD_HEAD = draw([
    sym(4, [
      "...kkkk.....",
      "..keeeek....",
      ".keKpeekkkkk",
      ".kemppeemmme",
      ".keeKeeekeee",
      ".keeeeeKeeee",
      "keeeKeeeeeee",
      "kmeeeeeeKeee",
      "kmeeeeeKeeee",
      "keeeeKKKeeee",
      "keeeeKKKeeee",
      "keeeeKKKeeee",
      "keppceeeecpp",
      ".keCCeeckcck",
      "..keeekcckkc",
      "...kkkkeeeee",
    ]),
    ...LEOPARD_EYES,
    // Re-center exact cat-compatible nose/muzzle/smile so beards & mustaches sit cleanly
    px(18, 16, ["cppc"]),
    px(17, 17, ["ckcckc"]),
    px(17, 18, ["cckkcc"]),
    px(17, 19, ["eeeeee"]),
    // Clean symmetric forehead rosette flecks (keep eye sockets bright & clear)
    ...both(9, 10, ["K"]),
    ...both(15, 7, ["K"]),
  ], { className: "leopard-base-head" });
  const LEOPARD_TAIL_SHAPE = behind(px(1, 17, [
    "...kkkkk....",
    "..kccccck...",
    ".kceeeeek...",
    ".keeeKKek...",
    ".keeeeeek...",
    ".keKKeeek...",
    ".keeeeeek...",
    "..keKKeeek..",
    "..keeeeeek..",
    "...keKKeeek.",
    "...keeeKKek.",
    "....keeeeeek",
    "....kmmmeee.",
    ".....kkmee..",
  ]));
  const LEOPARD_BODY_SPOTS = px(9, 20, [
    "......................",
    "...K..............K...",
    "..KK..............KK..",
    "......................",
    ".K..................K.",
    "......................",
    "...K..............K...",
    "......................",
    ".KK................KK.",
    "......................",
    "......................",
    "......................",
  ]);
  const LEOPARD_BACK = draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    LEOPARD_TAIL_SHAPE,
    px(BODY.x, BODY.y, tint(BODY.rows, { o: "e", O: "m" })),
    LEOPARD_BODY_SPOTS,
    FEET,
  ], { className: "leopard-base-back" });
  const LEOPARD_PLAIN_BACK = draw([
    box(11, 34, 20, 2, "z"), box(9, 35, 25, 1, "z"),
    TAIL, BODY, PLAIN_FEET,
  ], { className: "leopard-base-back" });

  const DAILY11_ITEMS = [
    // fur colors
    furColor("color-desert-camo", "הסוואת מדבר", "rare", 150, 3, (key, x, y) => {
      if (key === "o" || key === "O") {
        const n = (x * 5 + y * 7) % 17;
        if (n < 3) return "#8a6d3b";
        if (n < 5) return "#5f7247";
        if (n === 5) return "#c9a86a";
      }
      return solid("#e3c98f", "#b8934f", "#fdf3d8", "#e8d5a3")(key);
    }),
    furColor("color-pistachio-tea", "פיסטוק־תה", "epic", 400, 5, (key, x, y) => banded(5, [
      solid("#7fb069", "#527a3a", "#f2f7e4", "#cfe3a8"),
      solid("#a7c957", "#6a994e", "#f7fbe9", "#dde5b6"),
      solid("#e0aa3e", "#b97e1e", "#fdf0d5", "#f4d58d"),
      solid("#bc6c25", "#8c4a12", "#fdebd3", "#e8b27c"),
      solid("#386641", "#24452b", "#e9f5db", "#a7c957"),
    ])(key, x, y)),

    // hats (CAT_EARS_SVG kept separate so non-cat characters hide cat ears automatically;
    // brim draws after CAT_EARS_SVG at y=7..8 so ear tips peek cleanly above an unbroken brim)
    item("hat-homefront-helmet", "hat", "קסדת עורף", "rare", 150, 3, free(
      sym(0, [
        ".......kkkkk",
        ".....kkGGGGG",
        "....kGGGGGyy",
        "...kGGggGGyy",
        "..kGGGGGGGyy",
        "..kGggGGGGGG",
        ".kGGGGGGGGGG",
      ]),
    ) + CAT_EARS_SVG + free(
      sym(7, [
        "kkkkkkkkkkkk",
        ".kM.........",
        ".kM.........",
        "..kk........",
      ]),
    )),
    item("hat-tambel", "hat", "כובע טמבל עורף", "common", 80, 2, free(
      sym(0, [
        ".......kkkkkkk",
        ".....kkeeeeeee",
        "....keemeeeeee",
        "...keemeeeeeee",
        "...keeeeeGGGGG",
        "...keeeegggggg",
        "..kkkkkkkkkkkk",
      ]),
    ) + CAT_EARS_SVG + free(
      sym(7, [
        ".keeeeemeeeeee",
        ".kkkkkkkkkkkkk",
      ]),
    )),

    // glasses (symmetrically centered; translucent lenses preserve character eyes)
    item("glasses-gas-mask", "glasses", "מסכת אב״כ", "epic", 400, 5, free(
      ...both(5, 13, ["kkk", "kdk"]),
      sym(11, [
        "....kkkkkkkk",
        "...kdddddddd",
        "...kdBiiiiid",
        "...kdBiiiiid",
        "...kdBiiiiid",
        "...kdddddddd",
        "....kkkkkkk.",
      ]),
      // Centered circular gray canister filter over muzzle
      sym(16, [
        "..kkkk",
        ".kdddd",
        "kdssss",
        "kdsKss",
        "kdssss",
        ".kdddd",
        "..kkkk",
      ]),
    ) + CAT_ROUND_EYES_SVG),
    item("glasses-night-vision", "glasses", "משקפי ראיית לילה", "rare", 150, 3, free(
      sym(9, [
        "kkkkkkkkkkkk",
        "kDDDDDDDDDDk",
      ]),
      sym(11, [
        "..kkkkkkkkk.",
        ".kDDDDDDDDDk",
        ".kDagiiigaDk",
        ".kDagiiigaDk",
        ".kDagiiigaDk",
        ".kDDDDDDDDDk",
        "..kkkkkkkkk.",
      ]),
      px(18, 13, ["kkkk", "kddk"]),
    ) + CAT_ROUND_EYES_SVG),

    // shirts (9 rows y=20..28 meeting pants at y=27 seamlessly)
    item("shirt-uniform", "shirt", "חולצת מדי־ב׳", "rare", 150, 3, worn(
      torso([
        "GGyyGGGGkkkkGGGGyyGGGG",
        "GggGGGGGGkcckGGGGGGggG",
        "GGGGGGGGGGkkGGGGGGGGGG",
        "GGkkkkkGGGGGGGGkkkkkGG",
        "GGkgggkGGGkkGGGkgggkGG",
        "GGkkkkkGGGkkGGGkkkkkGG",
        "GGGGGGGGGGkkGGGGGGGGGG",
        "GggGGGGGGGkkGGGGGGGggG",
        "GGGGGGGGGGGGGGGGGGGGGG",
      ]),
    )),
    item("shirt-pistachio", "shirt", "חולצת פיסטוק", "common", 80, 2, worn(
      torso(halves([
        "aaaaaaaaaaa",
        "aGGaaGGaaGG",
        "aaaaaaaaaaa",
        "aaGGaaGGaaa",
        "aaaaaaaaaaa",
        "aGGaaGGaaGG",
        "aaaaaaaaaaa",
        "aaGGaaGGaaa",
        "aaaaaaaaaaa",
      ])),
      // Crisp split-shell pistachio emblem on left chest
      px(11, 22, [
        ".kkkk.",
        "kcGGck",
        "keagck",
        "keGGck",
        ".kcck.",
        "..kk..",
      ]),
    )),

    // pants (5 rows y=27..31 meeting cuffs at y=32 cleanly)
    item("pants-desert", "pants", "מכנסי מדבר", "common", 50, 1, worn(
      torso([
        "mmmmmmmmmmmmmmmmmmmmmm",
        "mmGGmmmmmmmmeemmmmGGmm",
        "mmeemmmmmmGGGGmmmmmmmm",
        "mmmmGGmmmmmmmmmmmmeemm",
        "mmmmmmmmmmkkkkmmmmmmmm",
      ], 27), cuffs("mGmG"))),
    item("pants-mamad-pajama", "pants", "מכנסי פיג׳מת ממ״ד", "rare", 150, 3, worn(
      torso([
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BwwBBwwBBwwBBwwBBwwBBw",
        "BBBBBBBBBBBBBBBBBBBBBB",
        "BwwBBwwBBwwBBwwBBwwBBw",
        "BBBBBBBBBBkkkkBBBBBBBB",
      ], 27), cuffs("BwBw"),
      px(19, 27, ["yy", "y."]))),

    // coats (vest & the single Persian carpet coat)
    item("coat-protective-vest", "coat", "אפוד מגן", "rare", 150, 3, worn(
      torso(tint(COAT_ROWS, { b: "G", q: "g", B: "d", k: "D" })),
      ...both(10, 22, ["yyyyyy", "yyyyyy"]),
      ...both(11, 27, ["MMMM", "MggM", "MMMM"]),
    )),
    item("coat-persian-carpet", "coat", "חלוק שטיח פרסי", "epic", 400, 5, worn(
      torso(tint(COAT_ROWS, { b: "r", q: "R", B: "y", k: "M" })),
      // Woven geometric rug borders strictly on the left/right coat panels
      ...both(10, 22, ["yytwy", "RttwR"]),
      ...both(10, 27, ["yywy", "RtRy", "ytty", "yywy"]),
      over(sym(33, ["y.y.y.y.y."])),
    )),

    // shoes (grounded solidly at y=35 matching existing shoes)
    item("shoes-mamad-slippers", "shoes", "נעלי בית ממ״ד", "common", 80, 2, pair(30, [
      ".kkkkkk.",
      "kBBBBBBk",
      "kByyBBBk",
      "kBBBBBBk",
      "kwwwwwwk",
      ".kkkkkk.",
    ])),
    item("shoes-desert-boots", "shoes", "מגפי מדבר", "rare", 150, 3, pair(28, [
      ".kkkkkk.",
      "kmmmmmmk",
      "kmMyymMk",
      "kmmmmmmk",
      "kmMyymMk",
      "kMMMMMMk",
      "kMMMMMMk",
      ".kkkkkk.",
    ])),

    // accessories (anchored cleanly to raised paw ARM at x=3..10, y=20..23)
    item("item-pistachio-bowl", "item", "קערת פיסטוקים", "common", 50, 1, free(
      px(0, 11, [
        "...kkkkkk...",
        "..kcaGagck..",
        ".kcaGcagcek.",
        "kceGacGaecek",
        ".kkkkkkkkkk.",
        "kttttttttttk",
        "kttTTTTTTttk",
        ".kttttttttk.",
        "..kkkkkkkk..",
      ]),
      ARM,
    )),
    item("item-persian-tea", "item", "כוס תה פרסי", "rare", 150, 3, free(
      // Curling steam in mid-tone slate/blue (visible on both light & dark themes)
      px(2, 6, [
        "...B...s...",
        "..s...B....",
        "...s...B...",
        "..B...s....",
        "...s...B...",
      ]),
      // Waisted estekan glass resting squarely on ARM at y=20 (bottom row y=19)
      px(1, 11, [
        "..kkkkkkk..",
        ".kcyyyyyck.",
        ".kRffRffRk.",
        "..kRRRRRk..",
        ".kRffRffRk.",
        ".kYyyyyyYk.",
        "kYYYYYYYYYk",
        ".kMMMMMMMk.",
        "..kkkkkkk..",
      ]),
      ARM,
    )),

    // backgrounds (scene frame coordinates: 0..39 x 0..39, solid 40x40 coverage)
    item("bg-mamad", "bg", "ממ״ד ביתי", "common", 80, 2, scene(
      box(0, 0, 40, 40, "W"),
      box(0, 31, 40, 1, "d"),
      box(0, 32, 40, 8, "s"),
      // Heavy steel blast door on left with wheel handle & hinges
      box(2, 4, 10, 28, "D"),
      box(3, 5, 8, 26, "d"),
      px(1, 8, ["kk", "kk"]), px(1, 23, ["kk", "kk"]),
      px(4, 15, [".kkk.", "ksssk", "ksKsk", "ksssk", ".kkk."]),
      // Emergency lamp & ventilation filter box on right
      px(28, 2, ["kkkkkkkk", "kyyyyyyk", "kykkykyk", "kkkkkkkk"]),
      px(29, 10, ["kkkkkkk", "ksssssk", "ksdddsk", "ksssssk", "kkkkkkk"]),
      // Water-bottles & snack shelf on right wall (center clear for character)
      px(27, 21, ["kkkkkkkkkkk", "kBBkBBkrrrk", "kBBkBBkryrk", "kBBkBBkrrrk", "kkkkkkkkkkk"]),
      // Cozy Persian runner across the mamad floor
      px(2, 34, [
        "rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr",
        "ryryryryryryryryryryryryryryryryryry",
        "rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr",
        "yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy",
      ]),
    )),
    item("bg-iron-dome", "bg", "כיפת ברזל מעל העיר", "epic", 400, 5, scene(
      box(0, 0, 40, 40, "Q"),
      box(0, 30, 40, 10, "N"),
      // Crescent moon & twinkling night stars
      px(33, 2, [".ww.", "wwl.", "wwl.", ".ww."]),
      px(4, 3, ["l"]), px(11, 2, ["w"]), px(24, 2, ["l"]), px(29, 5, ["w"]),
      // Symmetric glowing cyan protective dome arc over the skyline
      px(2, 13, ["uu", "uu"]), px(4, 10, ["uu"]), px(6, 8, ["uu"]), px(8, 6, ["uu"]),
      px(11, 5, ["uu"]), px(14, 4, ["uu"]), px(17, 3, ["uuuuuu"]),
      px(24, 4, ["uu"]), px(27, 5, ["uu"]), px(30, 6, ["uu"]), px(32, 8, ["uu"]),
      px(34, 10, ["uu"]), px(36, 13, ["uu", "uu"]),
      // Distant gentle interception puffs along the high dome perimeter
      glint(10, 9), glint(29, 9),
      // City skyline framing left & right (center open for character)
      px(1, 21, ["kkkk", "kDDk", "kDyk", "kDDk", "kDyk", "kDDk", "kDDk", "kDDk", "kDDk"]),
      px(6, 17, ["kkkkkk", "kDDDDk", "kDyyDk", "kDDDDk", "kDyDDk", "kDDDDk", "kDDyDk", "kDDDDk", "kDDDDk", "kDDDDk", "kDDDDk", "kDDDDk", "kDDDDk"]),
      px(27, 19, ["kkkkkk", "kDDDDk", "kDyyDk", "kDDDDk", "kDDDDk", "kDyDDk", "kDDDDk", "kDDyDk", "kDDDDk", "kDDDDk", "kDDDDk"]),
      px(34, 23, ["kkkk", "kDDk", "kDyk", "kDDk", "kDyk", "kDDk", "kDDk"]),
    )),

    // fx (framed strictly in outer perimeter, clear of head/hat/face/pet)
    item("fx-interceptions", "fx", "יירוטים בשמיים", "rare", 150, 3, draw([
      px(1, 8, [".....yy", "....ly.", "...ll..", "..ll...", ".sl...."]),
      px(32, 8, ["yy.....", ".yl....", "..ll...", "...ll..", "....ls."]),
      px(4, 2, ["www", "sss"]), px(33, 2, ["www", "sss"]),
      glint(7, 6), glint(31, 6),
      glint(2, 22), glint(36, 20),
    ], { className: "cat-anim-sparkle" })),
    item("fx-siren-waves", "fx", "גלי אזעקה", "common", 50, 1, draw([
      // Symmetric radiating sound arcs on left & right margins only
      px(1, 4, ["..r", ".r.", "r..", ".r.", "..r"]),
      px(4, 5, [".y.", "y..", ".y."]),
      px(36, 4, ["r..", ".r.", "..r", ".r.", "r.."]),
      px(33, 5, [".y.", "..y", ".y."]),
      glint(2, 16), glint(35, 16),
      glint(3, 33), glint(34, 33),
    ], { className: "cat-anim-sparkle" })),

    // main character: Persian leopard on exact same grid & clothes
    item("character-persian-leopard", "character", "דוקטור נמר פרסי", "rare", 150, 3,
      LEOPARD_BACK + LEOPARD_HEAD),

    // companion: 3/4 side-view white peace dove with olive sprig on the right (x=28..39, clear of monster tail)
    item("pet-peace-dove", "pet", "יונת שלום", "common", 80, 2, free(px(28, 24, [
      "...kkkk.....",
      "..kwwwwk....",
      ".kwwKKwwk...",
      "ykwwwwwwk...",
      "ga.kwwwwkk..",
      "a.kwwSSwwwk.",
      "..kwSSSSwwk.",
      "..kwwSSwwwkk",
      "...kwwwwwwk.",
      "....kkwwkk..",
      ".....y..y...",
      ".....Y..Y...",
    ]))),
  ];

  // Shown in the shop from the first level to the last.
  const CATALOG = [...FIRST_ITEMS, ...TIERED_ITEMS, ...DAILY1_ITEMS, ...DAILY2_ITEMS, ...PRESTIGE_ITEMS,
    ...DAILY3_ITEMS, ...DAILY4_ITEMS, ...SWAG_ITEMS, ...FARM_ITEMS, ...DAILY5_ITEMS, ...DAILY6_ITEMS,
    ...DAILY7_ITEMS, ...DAILY8_ITEMS, ...DAILY9_ITEMS, ...DAILY10_ITEMS, ...DAILY11_ITEMS]
    .sort((a, b) => a.level - b.level || a.price - b.price);

  const SLOTS = [
    { id: "character", label: "דמות" },
    { id: "color", label: "צבע" },
    { id: "hat", label: "כובעים" },
    { id: "glasses", label: "משקפיים וזקנים" },
    { id: "shirt", label: "חולצות" },
    { id: "pants", label: "מכנסיים" },
    { id: "coat", label: "חלוקים" },
    { id: "shoes", label: "נעליים" },
    { id: "item", label: "אביזרים" },
    { id: "pet", label: "מלווה" },
    { id: "bg", label: "רקע" },
    { id: "fx", label: "אפקט" },
  ];
  // Layer order bottom -> top. The base body goes under the pants and the base
  // head over the coat (see renderCatSvg).
  const LAYER_ORDER = ["bg", "pants", "shoes", "shirt", "coat", "glasses", "hat", "item", "pet", "fx"];

  function byId(id) {
    return CATALOG.find((entry) => entry.id === id) || null;
  }

  function escapeAttr(value) {
    return String(value)
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Faces of the mascot's moods (assets/dr-gemma/*.png), drawn over the head so
  // the dressed cat keeps its expressions on the chat button.
  const face = (rows) => draw([px(10, 11, rows)], { className: "cat-face" });
  const BLANK = "....................";
  const MOOD_FACES = {
    thinking: face([BLANK, "...KKw........KKw...", "...K.g........K.g...", "....gg.........gg...",
      "...ooo........ooo...", ".C................C.", "........ckkc........", ".........cck........"]),
    talking: face([BLANK, BLANK, BLANK, BLANK, BLANK, BLANK, BLANK, "........kRRk........", ".........kk........."]),
    happy: face([BLANK, BLANK, "...oko........oko...", "...kok........kok...", ".ppooo........ooopp.",
      ".C................C.", BLANK, ".........RR.........", ".........kk........."]),
    sleeping: face([BLANK, BLANK, "...ooo........ooo...", "...kkk........kkk...", "...ooo........ooo..."]),
    sad: face([BLANK, "...k............k...", "..kooo........oook..", "...w..........w.....",
      "....B..........B....", "...bB...............", "...b....ckkc........", "........kcck........"]),
    confused: face(["..............kkk...", BLANK, "..............ooo...", "..............kkk...",
      "...............K....", BLANK, "........ck.c........", ".........c.........."]),
  };

  // Dog mood faces, aligned to the dog's eyes (y=12..13) and muzzle/tongue.
  const dogFace = (pieces) => draw(pieces, { className: "cat-face" });
  const DOG_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kk"]), px(24, 10, ["kk"]),
      px(14, 12, ["oo", "oo"]), px(24, 12, ["oo", "oo"])]),
    talking: dogFace([px(19, 17, ["RR", "RR", ".R."])]),
    happy: dogFace([px(13, 12, [".kk.", "k..k"]), px(23, 12, [".kk.", "k..k"]),
      px(12, 15, ["pp"]), px(26, 15, ["pp"]), px(19, 18, ["pp", ".p."])]),
    sleeping: dogFace([px(13, 12, ["oooo", ".kkk"]), px(23, 12, ["oooo", ".kkk"]),
      px(19, 17, ["cc", "cc"]), px(33, 6, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k.", ".k"]), px(25, 10, [".k", "k."]),
      px(13, 14, ["B", "B"]), px(19, 17, ["cc", "cc"])]),
    confused: dogFace([px(13, 9, ["kk"]), px(32, 6, ["y.y", ".y.", "y.y"])]),
  };

  // Panda mood faces, aligned to the black eye patches (y=11..14) and muzzle.
  // Light marks (c/w) stay crisp over the black patches (K).
  const PANDA_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kk"]), px(24, 10, ["kk"]),
      px(14, 12, ["cc", "cc"]), px(25, 12, ["cc", "cc"])]),
    talking: dogFace([px(19, 17, ["RR", "kk"])]),
    happy: dogFace([px(13, 12, [".cc.", "c..c"]), px(23, 12, [".cc.", "c..c"]),
      px(11, 15, ["pp"]), px(27, 15, ["pp"]), px(19, 17, ["pp"])]),
    sleeping: dogFace([px(13, 12, ["ccc."]), px(23, 12, [".ccc"]),
      px(13, 13, ["KKKK"]), px(23, 13, ["KKKK"]),
      px(33, 6, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k.", ".k"]), px(25, 10, [".k", "k."]),
      px(13, 12, ["wK", "KK"]), px(25, 12, ["Kw", "KK"]),
      px(13, 14, ["B", "B"]), px(19, 17, ["cc"])]),
    confused: dogFace([px(13, 9, ["kk"]), px(32, 6, ["y.y", ".y.", "y.y"])]),
  };

  // Closed eyes and brows are drawn in the outline color, which disappears on
  // black fur, so these moods use a light line there.
  const LINE_MOODS = new Set(["happy", "sleeping", "sad", "confused"]);
  function moodFace(character, mood, color) {
    const svg = character.faces[mood] || "";
    return color?.darkFur && LINE_MOODS.has(mood) ? svg.replaceAll(PALETTE.k, PALETTE.s) : svg;
  }

  // Amoeba: eyes at (13..15,12..14), smile at y 16..17.
  const AMOEBA_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kkk"]), px(24, 9, ["kkk"]), px(13, 12, ["KKw", "KKK", "ooo"]), px(24, 12, ["KKw", "KKK", "ooo"])]),
    talking: dogFace([px(17, 16, ["okkkko", "okRRko", "ookkoo"])]),
    happy: dogFace([px(13, 12, ["oko", "kok", "ooo"]), px(24, 12, ["oko", "kok", "ooo"]), px(18, 17, ["RRRR"])]),
    sleeping: dogFace([px(13, 12, ["ooo", "ooo", "kkk"]), px(24, 12, ["ooo", "ooo", "kkk"]), px(33, 4, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(12, 10, ["..k", "kk."]), px(25, 10, ["k..", ".kk"]), px(13, 15, ["B", "B"]),
      px(17, 16, ["okkkko", "kooook"])]),
    confused: dogFace([px(13, 9, ["kkk"]), px(18, 17, ["ko", "ok"]), px(32, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Frog: the eyelids close over the white of the eyes, x 11..16 and 23..28.
  const frogLids = (rows) => [px(11, 8, rows), px(23, 8, rows)];
  const FROG_MOOD_FACES = {
    thinking: dogFace(frogLids([".oooo.", "oooooo", "kkkkkk"])),
    talking: dogFace([sym(17, ["..kkkkkk", "..kRRRRR", "...kkkkk"])]),
    happy: dogFace([...frogLids([".oooo.", "oooooo", "oooooo", "ookkoo", "okooko", "oooooo", ".oooo."]), sym(18, ["..kRRRRR", "...kkkkk"])]),
    sleeping: dogFace([...frogLids([".oooo.", "oooooo", "oooooo", "oooooo", "oooooo", "kkkkkk", ".oooo."]),
      px(33, 1, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(11, 8, [".ooo.", "ooo", "o"]), px(23, 8, ["..ooo.", "...ooo", ".....o"]), px(13, 15, ["B", "B"]),
      sym(16, ["..kkkkkk", ".kcccccc"])]),
    confused: dogFace([px(11, 8, [".oooo.", "oooooo", "kkkkkk"]), px(33, 1, ["y.y", ".y.", "y.y"])]),
  };

  // Birds: eyes at (14..15,11..13); only the beak differs.
  const birdFaces = (openBeak) => ({
    thinking: dogFace([px(13, 9, ["kkk"]), px(24, 8, ["kkk"]), ...eyePair(11, ["Kw", "KK", "oo"])]),
    talking: dogFace([openBeak]),
    happy: dogFace([px(13, 11, ["okko", "kook", "oooo"]), px(23, 11, ["okko", "kook", "oooo"]), openBeak]),
    sleeping: dogFace([px(13, 11, ["oooo", "oooo", "kkkk"]), px(23, 11, ["oooo", "oooo", "kkkk"]),
      px(33, 4, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(12, 9, ["..kk", "kk.."]), px(24, 9, ["kk..", "..kk"]), px(14, 14, ["B", "B"])]),
    confused: dogFace([px(13, 8, ["kkk"]), px(24, 9, ["kkk"]), px(32, 3, ["y.y", ".y.", "y.y"])]),
  });
  const ROOSTER_MOOD_FACES = birdFaces(sym(16, ["kRRR", "kYYY", ".kkk"]));
  const GOOSE_MOOD_FACES = birdFaces(sym(17, ["kRRR", "kFFF", ".kkk"]));
  const BIRD_EYES_SVG = draw(BIRD_EYES);

  // Owl mood faces, aligned to OWL_EYES at (13..15,12..14) / (24..26,12..14) and OWL_BEAK.
  const OWL_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kkk"]), px(24, 10, ["kkk"]),
      px(13, 12, ["KwK", "KKK", "ccc"]), px(24, 12, ["KwK", "KKK", "ccc"])]),
    talking: dogFace([sym(17, ["kRRR", "kYYY", ".kkk"])]),
    happy: dogFace([px(13, 12, ["ckc", "kck", "ccc"]), px(24, 12, ["ckc", "kck", "ccc"]),
      px(11, 15, ["hh"]), px(27, 15, ["hh"]), sym(17, ["kRRR", "kYYY", ".kkk"])]),
    sleeping: dogFace([px(13, 12, ["ccc", "ccc", "kkk"]), px(24, 12, ["ccc", "ccc", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k..", ".k."]), px(24, 10, ["..k", ".k."]),
      px(13, 15, ["B", "B"])]),
    confused: dogFace([px(13, 10, ["kkk"]), px(24, 9, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Dragonfly mood faces, aligned to DRAGONFLY_EYES (11..16, 23..28; y=10..15).
  // Eyelids use o/O so every fur color repaints them cleanly.
  const DRAGONFLY_MOOD_FACES = {
    thinking: dogFace([px(12, 9, ["kkk"]), px(24, 9, ["kkk"]),
      px(12, 11, ["ooOO", "oKKo"]), px(24, 11, ["ooOO", "oKKo"])]),
    talking: dogFace([px(18, 16, ["kRRk", ".kk."])]),
    happy: dogFace([px(12, 12, [".kk.", "k..k"]), px(24, 12, [".kk.", "k..k"]),
      px(11, 15, ["hh"]), px(27, 15, ["hh"]), px(18, 16, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(12, 12, ["oooo", ".kkk"]), px(24, 12, ["oooo", ".kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(12, 9, ["k..", ".k."]), px(25, 9, ["..k", ".k."]),
      px(12, 15, ["B", "B"])]),
    confused: dogFace([px(12, 8, ["kkk"]), px(24, 9, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Turtle mood faces, aligned to TURTLE_EYES (13..15, 24..26; y=12..13).
  const TURTLE_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kkk"]), px(24, 10, ["kkk"]),
      px(13, 12, ["ggg", "ggg"]), px(24, 12, ["ggg", "ggg"])]),
    talking: dogFace([px(18, 17, ["kRRk", ".kk."])]),
    happy: dogFace([px(13, 12, [".kk.", "k..k"]), px(24, 12, [".kk.", "k..k"]),
      px(12, 15, ["hh"]), px(26, 15, ["hh"]), px(18, 17, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(13, 12, ["ggg", "kkk"]), px(24, 12, ["ggg", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k..", ".k."]), px(24, 10, ["..k", ".k."]),
      px(13, 14, ["B", "B"])]),
    confused: dogFace([px(13, 9, ["kkk"]), px(24, 10, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Fox mood faces, aligned to FOX_EYES (13..15, 24..26; y=13..14).
  const FOX_MOOD_FACES = {
    thinking: dogFace([px(13, 11, ["kkk"]), px(24, 11, ["kkk"]),
      px(13, 13, ["fff", "fff"]), px(24, 13, ["fff", "fff"])]),
    talking: dogFace([px(18, 18, ["kRRk", ".kk."])]),
    happy: dogFace([px(13, 13, [".kk.", "k..k"]), px(24, 13, [".kk.", "k..k"]),
      px(11, 16, ["hh"]), px(27, 16, ["hh"]), px(18, 18, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(13, 13, ["fff", "kkk"]), px(24, 13, ["fff", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 11, ["k..", ".k."]), px(24, 11, ["..k", ".k."]),
      px(13, 15, ["B", "B"])]),
    confused: dogFace([px(13, 10, ["kkk"]), px(24, 11, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Penguin mood faces, aligned to PENGUIN_EYES (13..15, 24..26; y=12..13).
  const PENGUIN_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kkk"]), px(24, 10, ["kkk"]),
      px(13, 12, ["ccc", "ccc"]), px(24, 12, ["ccc", "ccc"])]),
    talking: dogFace([px(18, 16, ["kRRk", ".kk."])]),
    happy: dogFace([px(13, 12, [".kk.", "k..k"]), px(24, 12, [".kk.", "k..k"]),
      px(12, 15, ["hh"]), px(26, 15, ["hh"]), px(18, 16, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(13, 12, ["ccc", "kkk"]), px(24, 12, ["ccc", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k..", ".k."]), px(24, 10, ["..k", ".k."]),
      px(13, 15, ["B", "B"])]),
    confused: dogFace([px(13, 9, ["kkk"]), px(24, 10, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Snail mood faces, aligned to SNAIL_EYES (13..15, 24..26; y=13..14).
  const SNAIL_MOOD_FACES = {
    thinking: dogFace([px(13, 10, ["kkk"]), px(24, 10, ["kkk"]),
      px(13, 14, ["aaa"]), px(24, 14, ["aaa"])]),
    talking: dogFace([px(18, 17, ["kRRk", ".kk."])]),
    happy: dogFace([px(13, 13, ["aaa", "aaa"]), px(24, 13, ["aaa", "aaa"]),
      px(12, 13, [".kk.", "k..k"]), px(24, 13, [".kk.", "k..k"]),
      px(11, 15, ["hh"]), px(27, 15, ["hh"]), px(18, 17, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(13, 13, ["aaa", "kkk"]), px(24, 13, ["aaa", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 10, ["k..", ".k."]), px(24, 10, ["..k", ".k."]),
      px(13, 15, ["B", "B"])]),
    confused: dogFace([px(13, 10, ["kkk"]), px(24, 11, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Persian leopard mood faces, aligned to LEOPARD_EYES (13..15, 24..26; y=13..15).
  const LEOPARD_MOOD_FACES = {
    thinking: dogFace([px(13, 11, ["kkk"]), px(24, 11, ["kkk"]),
      px(13, 13, ["eee", "eee"]), px(24, 13, ["eee", "eee"])]),
    talking: dogFace([px(18, 18, ["kRRk", ".kk."])]),
    happy: dogFace([px(13, 13, ["eee", "eee", "eee"]), px(24, 13, ["eee", "eee", "eee"]),
      px(13, 13, [".k.", "k.k"]), px(24, 13, [".k.", "k.k"]),
      px(11, 16, ["pp"]), px(27, 16, ["pp"]), px(18, 18, ["kRRk", ".kk."])]),
    sleeping: dogFace([px(13, 13, ["eee", "eee", "kkk"]), px(24, 13, ["eee", "eee", "kkk"]),
      px(33, 3, ["BBB", "..B", ".B.", "BBB"])]),
    sad: dogFace([px(13, 11, ["k..", ".k."]), px(24, 11, ["..k", ".k."]),
      px(13, 16, ["B", "B"])]),
    confused: dogFace([px(13, 10, ["kkk"]), px(24, 11, ["kkk"]),
      px(33, 3, ["y.y", ".y.", "y.y"])]),
  };

  // Hats that leave the top of the head free, so the rooster keeps its comb,
  // the owl keeps its ear tufts, and the dragonfly keeps its antennae, and the snail keeps its eyestalks.
  const OPEN_HATS = new Set(["hat-none", "hat-halo"]);

  // Main characters swap base body/head/mood faces while sharing all clothes,
  // fur colors, hats, glasses, companions, backgrounds and effects.
  const CHARACTERS = {
    "character-cat": {
      label: "דוקטור חתול", back: BASE_BACK, head: BASE_HEAD, faces: MOOD_FACES, hasCatFeatures: true,
    },
    "character-dog": {
      label: "דוקטור כלב", back: DOG_BASE_BACK, head: DOG_BASE_HEAD, faces: DOG_MOOD_FACES,
      hasCatFeatures: false, roundEyes: DOG_ROUND_EYES_SVG, monocleEye: DOG_MONOCLE_EYE_SVG,
    },
    "character-panda": {
      label: "דוקטור פנדה", back: PANDA_BASE_BACK, plainBack: PANDA_PLAIN_BACK, head: PANDA_BASE_HEAD, faces: PANDA_MOOD_FACES,
      hasCatFeatures: false, roundEyes: PANDA_ROUND_EYES_SVG, monocleEye: PANDA_MONOCLE_EYE_SVG,
    },
    // `natural` colors the coat until the user picks a fur color.
    "character-amoeba": {
      label: "דוקטור אמבה", back: AMOEBA_BACK, head: draw([AMOEBA_HEAD], { className: "amoeba-base-head" }), faces: AMOEBA_MOOD_FACES,
      hasCatFeatures: false, natural: solid("#9bdc7a", "#5fae52", "#e6fbd0", "#c9f2ac"),
      roundEyes: draw([px(13, 12, ["wKK", "KKK", "KKK"]), px(24, 12, ["wKK", "KKK", "KKK"])]),
      monocleEye: draw([px(24, 12, ["wKK", "KKK", "KKK"])]),
    },
    "character-frog": {
      label: "דוקטור צפרדע", back: FROG_BACK, plainBack: frogBack(PLAIN_FEET), head: draw([FROG_HEAD], { className: "frog-base-head" }), faces: FROG_MOOD_FACES,
      hasCatFeatures: false, natural: solid("#5fbf6e", "#33804b", "#f1f7c9", "#a6e3a1"),
      roundEyes: draw([px(13, 11, ["KKK", "wKK", "KKK"]), px(24, 11, ["KKK", "wKK", "KKK"])]),
      monocleEye: draw([px(24, 11, ["KKK", "wKK", "KKK"])]),
    },
    "character-rooster": {
      label: "דוקטור תרנגול", back: ROOSTER_BACK, plainBack: roosterBack(PLAIN_FEET), head: ROOSTER_HEAD, crest: ROOSTER_COMB, faces: ROOSTER_MOOD_FACES,
      hasCatFeatures: false, natural: solid("#b9562b", "#86371b", "#eab05a", "#f2b84b"),
      roundEyes: BIRD_EYES_SVG, monocleEye: draw([BIRD_EYES[1]]), beak: draw([ROOSTER_BEAK]),
    },
    "character-goose": {
      label: "דוקטור אווז", back: GOOSE_BACK, plainBack: gooseBack(PLAIN_FEET), head: GOOSE_HEAD, faces: GOOSE_MOOD_FACES,
      hasCatFeatures: false, natural: solid("#fbfdff", "#c3d0de", "#ffffff", "#e6edf5"),
      roundEyes: BIRD_EYES_SVG, monocleEye: draw([BIRD_EYES[1]]), beak: draw([GOOSE_BEAK]),
    },
    "character-owl": {
      label: "דוקטור ינשוף", back: OWL_BACK, plainBack: owlBack(PLAIN_FEET), head: OWL_HEAD, crest: OWL_TUFTS, faces: OWL_MOOD_FACES,
      hasCatFeatures: false, natural: solid("#9a653e", "#6b4226", "#fff4e2", "#e3c598"),
      roundEyes: OWL_EYES_SVG, monocleEye: draw([OWL_EYES[1]]), beak: draw([OWL_BEAK]),
    },
    "character-dragonfly": {
      label: "דוקטור שפירית", back: DRAGONFLY_BACK, plainBack: DRAGONFLY_BACK, head: DRAGONFLY_HEAD, crest: DRAGONFLY_ANTENNAE,
      faces: DRAGONFLY_MOOD_FACES, hasCatFeatures: false,
      natural: solid("#2fb5a5", "#1b7d78", "#d7f7f0", "#7fe0d0"),
      roundEyes: DRAGONFLY_EYES_SVG, monocleEye: draw([DRAGONFLY_EYES[1]]),
    },
    "character-turtle": {
      label: "דוקטור צב", back: TURTLE_BACK, plainBack: TURTLE_PLAIN_BACK, head: TURTLE_HEAD,
      faces: TURTLE_MOOD_FACES, hasCatFeatures: false,
      roundEyes: TURTLE_EYES_SVG, monocleEye: draw([TURTLE_EYES[1]]),
    },
    "character-fox": {
      label: "דוקטור שועל", back: FOX_BACK, plainBack: FOX_PLAIN_BACK, head: FOX_HEAD,
      faces: FOX_MOOD_FACES, hasCatFeatures: false,
      roundEyes: FOX_EYES_SVG, monocleEye: draw([FOX_EYES[1]]),
    },
    "character-penguin": {
      label: "דוקטור פינגווין", back: PENGUIN_BACK, plainBack: PENGUIN_PLAIN_BACK, head: PENGUIN_HEAD,
      faces: PENGUIN_MOOD_FACES, hasCatFeatures: false,
      roundEyes: PENGUIN_EYES_SVG, monocleEye: draw([PENGUIN_EYES[1]]), beak: draw([PENGUIN_BEAK]),
    },
    "character-snail": {
      label: "דוקטור חילזון", back: SNAIL_BACK, plainBack: SNAIL_PLAIN_BACK, head: SNAIL_HEAD, crest: SNAIL_STALKS,
      faces: SNAIL_MOOD_FACES, hasCatFeatures: false,
      roundEyes: SNAIL_EYES_SVG, monocleEye: draw([SNAIL_EYES[1]]),
    },
    "character-persian-leopard": {
      label: "דוקטור נמר פרסי", back: LEOPARD_BACK, plainBack: LEOPARD_PLAIN_BACK, head: LEOPARD_HEAD,
      faces: LEOPARD_MOOD_FACES, hasCatFeatures: false,
      roundEyes: LEOPARD_EYES_SVG, monocleEye: draw([LEOPARD_EYES[1]]),
    },
  };

  // Adapts cat-ear cutouts and translucent-glasses eye patches to the active character.
  function adaptLayerForCharacter(svg, slot, character) {
    if (character.hasCatFeatures) return svg;
    if (slot === "hat") return svg.replaceAll(CAT_EARS_SVG, "");
    if (slot === "glasses") {
      return svg
        .replaceAll(CAT_ROUND_EYES_SVG, character.roundEyes)
        .replaceAll(CAT_MONOCLE_EYE_SVG, character.monocleEye);
    }
    return svg;
  }

  // The chosen background alone, in the same frame as the full picture.
  function renderBackdropSvg(equipped) {
    const entry = byId((equipped || {}).bg);
    if (!entry || entry.slot !== "bg" || !entry.svg) return "";
    return `<svg class="cat-backdrop-svg" viewBox="0 0 400 400" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${entry.svg}</svg>`;
  }

  // options: label (accessible name, may be user text), noBackground (cat only,
  // framed exactly like the 40x40 sprite, for the small chat button), mood.
  function renderCatSvg(equipped, options = {}) {
    const eq = equipped || {};
    const character = CHARACTERS[eq.character] || CHARACTERS["character-cat"];
    const color = byId(eq.color);
    const parts = [];
    // The natural coat colors only the body and the paw that holds an item.
    const own = (svg) => (!color?.paint && character.natural ? recolorFur(svg, character.natural) : svg);
    let scenery = "";
    for (const slot of LAYER_ORDER) {
      if (slot === "pants") parts.push(color?.bodyPaint ? recolorFur(character.plainBack || character.back, color.bodyPaint) : own(character.back));
      if (slot === "glasses") {
        if (character.crest && OPEN_HATS.has(eq.hat || "hat-none")) parts.push(own(character.crest));
        parts.push(own(character.head), own(moodFace(character, options.mood, color)));
      }
      const entry = byId(eq[slot]);
      if (!entry || !entry.svg) continue;
      if (slot === "bg") scenery = options.noBackground ? "" : entry.svg;
      else {
        const layer = adaptLayerForCharacter(entry.svg, slot, character);
        parts.push(slot === "item" ? own(layer) : layer);
      }
      if (entry.whiskers && character.beak) parts.push(character.beak);
    }
    const label = escapeAttr(options.label || character.label);
    const paint = color?.paint;
    const figure = paint ? recolorFur(parts.join(""), paint) : parts.join("");
    const cat = options.noBackground
      ? figure
      : `${scenery}<g transform="translate(0 ${HEADROOM * CELL})">${figure}</g>`;
    return `<svg class="cat-svg" viewBox="0 0 400 400" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${cat}</svg>`;
  }

  // Pixel icons for the shop and cat area windows (12x12 grid, current text color).
  const ICONS = {
    paw: "M3 1h2v3h-2zM7 1h2v3h-2zM0 4h2v3h-2zM10 4h2v3h-2zM4 5h4v1h1v1h1v3h-1v1h-2v-1h-2v1h-2v-1h-1v-3h1v-1h1z",
    bag: "M4 0h4v1h1v2h2v9h-10v-9h2v-2h1zM4 1v2h4v-2zM3 5v1h1v1h4v-1h1v-1h-1v1h-4v-1z",
    heart: "M1 2h4v1h2v-1h4v1h1v3h-1v1h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-1h-1v-1h-1v-3h1z",
    lock: "M4 1h4v1h1v3h1v6h-8v-6h1v-3h1zM5 3v2h2v-2zM5 7v2h2v-2z",
    share: "M5 0h2v1h1v1h1v1h-2v5h-2v-5h-2v-1h1v-1h1zM1 6h2v4h6v-4h2v6h-10z",
    close: "M1 1h2v1h1v1h1v1h2v-1h1v-1h1v-1h2v2h-1v1h-1v1h-1v2h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1h-2v1h-1v1h-1v1h-2v-2h1v-1h1v-1h1v-2h-1v-1h-1v-1h-1z",
  };
  const COIN = '<path fill="#7a4a10" d="M4 1h4v1h2v2h1v4h-1v2h-2v1h-4v-1h-2v-2h-1v-4h1v-2h2z" /><path fill="#ffcf4a" d="M4 2h4v1h1v1h1v4h-1v1h-1v1h-4v-1h-1v-1h-1v-4h1v-1h1z" /><path fill="#fff3b8" d="M4 3h2v1h-2v2h-1v-2h1z" /><path fill="#c47f1c" d="M6 4h1v4h-1z" />';
  function icon(name) {
    const body = name === "coin" ? COIN : `<path fill-rule="evenodd" d="${ICONS[name]}" />`;
    return `<svg class="cat-ico cat-ico-${name}" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
  }

  const api = {
    icon, CATALOG, DAILY1_ITEMS, DAILY2_ITEMS, DAILY3_ITEMS, DAILY4_ITEMS, SWAG_ITEMS, FARM_ITEMS, DAILY5_ITEMS, DAILY6_ITEMS, DAILY7_ITEMS, DAILY8_ITEMS, DAILY9_ITEMS, DAILY10_ITEMS, DAILY11_ITEMS, SLOTS, LAYER_ORDER, PALETTE, HEAD_ROWS: HEAD.rows,
    BASE, BASE_BACK, BASE_HEAD, CHARACTERS, byId, renderCatSvg, renderBackdropSvg, MOOD_FACES,
  };
  if (typeof window !== "undefined") window.CatCosmetics = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
