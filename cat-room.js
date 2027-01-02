(() => {
  "use strict";
  // Living Cat Library ("ספריית החתולים החיה", pixel-agents) for Dr. Cat Area.
  // Self-contained classic script + CommonJS module: 24x13 library map,
  // 4-directional BFS pathfinder, deterministic 5-state cat FSM, crisp-edges
  // SVG tile renderer, and persistent-DOM room controller.

  const ROOM_COLS = 24;
  const ROOM_ROWS = 13;
  const TILE_SIZE = 32;
  const MAX_ROOM_CATS = 18;
  const WALK_SPEED_TILES_PER_SEC = 2.6;
  const SVG_CACHE_LIMIT = 240;
  const ROOM_BGM_SRC = "assets/cat-room/bgm.mp3";
  const ROOM_MUTE_KEY = "med_exam_cluster2_cat_room_muted_v1";
  const ROOM_BGM_VOLUME = 0.25;

  // 24x13 deterministic library blueprint:
  // W = wall, G = window, B = bookshelf, . = floor, R = rug, D = desk, S = desk_seat, C = cat_bed, P = plant
  const BLUEPRINT = [
    "WWGBBBWWGGGGGGGGWWBBBWWW",
    "W.BBBB............BBBB.W",
    "W......................W",
    "W..S.DD.S......S.DD.S..W",
    "W......................W",
    "W......RRRRRRRRRR......W",
    "W.C....RRRRRRRRRR....P.W",
    "W......RRRRRRRRRR......W",
    "W..S.DD.S......S.DD.S..W",
    "W......................W",
    "W.C.....S.DD.S.......C.W",
    "W.P..........P.........W",
    "WWWWWWWWWWWWWWWWWWWWWWWW",
  ];

  function charToTile(ch) {
    switch (ch) {
      case "W": return "wall";
      case "G": return "window";
      case "B": return "bookshelf";
      case "R": return "rug";
      case "D": return "desk";
      case "S": return "desk_seat";
      case "C": return "cat_bed";
      case "P": return "plant";
      default: return "floor";
    }
  }

  const ROOM_GRID = BLUEPRINT.map((rowStr) =>
    Array.from({ length: ROOM_COLS }, (_, col) => charToTile(rowStr[col] || "."))
  );

  const WALKABLE_TILES = new Set(["floor", "rug", "desk_seat", "cat_bed"]);

  function getTileAt(col, row) {
    if (col < 0 || col >= ROOM_COLS || row < 0 || row >= ROOM_ROWS) return "wall";
    return (ROOM_GRID[row] && ROOM_GRID[row][col]) || "wall";
  }

  function isWalkable(col, row) {
    return WALKABLE_TILES.has(getTileAt(col, row));
  }

  const WALKABLE_CELLS = [];
  for (let r = 0; r < ROOM_ROWS; r += 1) {
    for (let c = 0; c < ROOM_COLS; c += 1) {
      if (isWalkable(c, r)) WALKABLE_CELLS.push({ col: c, row: r });
    }
  }

  const ROOM_ANCHORS = [
    // 6 desk seats
    { id: "seat-1", kind: "desk_seat", col: 3, row: 3, facing: "right" },
    { id: "seat-2", kind: "desk_seat", col: 8, row: 3, facing: "left" },
    { id: "seat-3", kind: "desk_seat", col: 15, row: 3, facing: "right" },
    { id: "seat-4", kind: "desk_seat", col: 20, row: 3, facing: "left" },
    { id: "seat-5", kind: "desk_seat", col: 3, row: 8, facing: "right" },
    { id: "seat-6", kind: "desk_seat", col: 20, row: 8, facing: "left" },
    // 4 bookshelf reading spots (row 2 right below shelves)
    { id: "book-1", kind: "bookshelf_spot", col: 3, row: 2, facing: "left" },
    { id: "book-2", kind: "bookshelf_spot", col: 5, row: 2, facing: "right" },
    { id: "book-3", kind: "bookshelf_spot", col: 18, row: 2, facing: "left" },
    { id: "book-4", kind: "bookshelf_spot", col: 20, row: 2, facing: "right" },
    // 3 cat beds + 2 cozy rug nap spots
    { id: "bed-1", kind: "cat_bed", col: 2, row: 6, facing: "right" },
    { id: "bed-2", kind: "cat_bed", col: 2, row: 10, facing: "right" },
    { id: "bed-3", kind: "cat_bed", col: 21, row: 10, facing: "left" },
    { id: "rug-1", kind: "rug_spot", col: 9, row: 6, facing: "right" },
    { id: "rug-2", kind: "rug_spot", col: 14, row: 6, facing: "left" },
  ];

  function getRoomPalette(theme, uiStyle) {
    if (uiStyle === "rpg") {
      return theme === "dark"
        ? {
            wall: "#241654",
            wallTrim: "#4e3994",
            windowGlass: "#35c9e8",
            windowFrame: "#e9b44c",
            floorA: "#2b1c5e",
            floorB: "#251852",
            floorPlankLine: "#1a103d",
            rugBase: "#4c2f8f",
            rugBorder: "#e9b44c",
            rugPattern: "#704dc4",
            woodDark: "#190f3b",
            woodMid: "#3c2778",
            woodLight: "#5a3fa3",
            deskTop: "#8a5a1c",
            seatCushion: "#e9b44c",
            bedOuter: "#5b3fc4",
            bedInner: "#ffe9a6",
            plantPot: "#a56c22",
            plantLeaf: "#4cc38a",
            bookColors: ["#e9b44c", "#35c9e8", "#a18bf5", "#6ee79a"],
          }
        : {
            wall: "#e9defa",
            wallTrim: "#b19cdb",
            windowGlass: "#b6fbff",
            windowFrame: "#a56c22",
            floorA: "#efe4d4",
            floorB: "#e6d8c3",
            floorPlankLine: "#d2bf9f",
            rugBase: "#7a58c9",
            rugBorder: "#e9b44c",
            rugPattern: "#9c7de3",
            woodDark: "#46308a",
            woodMid: "#6f53b5",
            woodLight: "#987fd9",
            deskTop: "#c88f45",
            seatCushion: "#e9b44c",
            bedOuter: "#5b3fc4",
            bedInner: "#ffe08a",
            plantPot: "#b47d1e",
            plantLeaf: "#1b8a47",
            bookColors: ["#5b3fc4", "#e9b44c", "#1587b8", "#1b8a47"],
          };
    }

    if (theme === "dark") {
      return {
        wall: "#1e1f24",
        wallTrim: "#2e3038",
        windowGlass: "#233247",
        windowFrame: "#4b4e5a",
        floorA: "#222026",
        floorB: "#1e1c22",
        floorPlankLine: "#161519",
        rugBase: "#2d263b",
        rugBorder: "#7c65b8",
        rugPattern: "#3b324e",
        woodDark: "#141418",
        woodMid: "#3b332d",
        woodLight: "#52463d",
        deskTop: "#645346",
        seatCushion: "#4f4668",
        bedOuter: "#3b3252",
        bedInner: "#c4b5fd",
        plantPot: "#7b533e",
        plantLeaf: "#3b8c66",
        bookColors: ["#8b72c9", "#5c85b8", "#4ca379", "#c79a4b"],
      };
    }

    // Light Warm Library (Classic)
    return {
      wall: "#efe9df",
      wallTrim: "#d6cab8",
      windowGlass: "#dbeafe",
      windowFrame: "#8c7a65",
      floorA: "#ebd9c1",
      floorB: "#e3ceb3",
      floorPlankLine: "#cfb696",
      rugBase: "#6d48a8",
      rugBorder: "#c4b5fd",
      rugPattern: "#845ec2",
      woodDark: "#5c422c",
      woodMid: "#8a6646",
      woodLight: "#b48961",
      deskTop: "#d4aa7d",
      seatCushion: "#5b3296",
      bedOuter: "#7c58b3",
      bedInner: "#f5efe4",
      plantPot: "#a96b45",
      plantLeaf: "#2f855a",
      bookColors: ["#5b3296", "#2563eb", "#b45309", "#16a34a"],
    };
  }

  // ---- 4-directional BFS Pathfinding ----
  const DIRS = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];

  function keyOf(col, row) {
    return row * ROOM_COLS + col;
  }

  function runBfs(start, goal, isWalkableFn, occupied) {
    const total = ROOM_COLS * ROOM_ROWS;
    const visited = new Uint8Array(total);
    const parent = new Int16Array(total).fill(-1);
    const queue = [];

    const startKey = keyOf(start.col, start.row);
    const goalKey = keyOf(goal.col, goal.row);

    visited[startKey] = 1;
    queue.push(startKey);

    let head = 0;
    let found = false;

    while (head < queue.length) {
      const cur = queue[head];
      head += 1;
      if (cur === goalKey) {
        found = true;
        break;
      }

      const curRow = Math.floor(cur / ROOM_COLS);
      const curCol = cur % ROOM_COLS;

      for (const d of DIRS) {
        const nc = curCol + d.col;
        const nr = curRow + d.row;
        if (nc < 0 || nc >= ROOM_COLS || nr < 0 || nr >= ROOM_ROWS) continue;
        if (!isWalkableFn(nc, nr)) continue;

        const nKey = keyOf(nc, nr);
        if (visited[nKey]) continue;

        if (occupied && nKey !== goalKey && occupied.has(`${nc},${nr}`)) {
          continue;
        }

        visited[nKey] = 1;
        parent[nKey] = cur;
        queue.push(nKey);
      }
    }

    if (!found) return [];

    const path = [];
    let cursor = goalKey;
    while (cursor !== -1 && cursor !== startKey) {
      path.push({ col: cursor % ROOM_COLS, row: Math.floor(cursor / ROOM_COLS) });
      cursor = parent[cursor] !== undefined ? parent[cursor] : -1;
    }
    path.reverse();
    return path;
  }

  function findPath(start, goal, isWalkableFn, occupied) {
    if (
      !start || !goal ||
      start.col < 0 || start.col >= ROOM_COLS ||
      start.row < 0 || start.row >= ROOM_ROWS ||
      goal.col < 0 || goal.col >= ROOM_COLS ||
      goal.row < 0 || goal.row >= ROOM_ROWS
    ) {
      return [];
    }

    if (!isWalkableFn(goal.col, goal.row)) return [];
    if (start.col === goal.col && start.row === goal.row) return [];

    if (occupied && occupied.size > 0) {
      const soft = runBfs(start, goal, isWalkableFn, occupied);
      if (soft.length > 0) return soft;
    }

    return runBfs(start, goal, isWalkableFn);
  }

  // ---- Deterministic Cat Agent FSM ----
  function hashId(id) {
    const str = String(id || "");
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function nextRand(state) {
    const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return [next / 4294967296, next || 1];
  }

  function clampGrid(col, row) {
    return {
      col: Math.max(0, Math.min(ROOM_COLS - 1, col)),
      row: Math.max(0, Math.min(ROOM_ROWS - 1, row)),
    };
  }

  function anchorToState(anchor) {
    if (anchor.kind === "desk_seat") return "STUDYING";
    if (anchor.kind === "bookshelf_spot") return "READING";
    return "NAPPING";
  }

  function pickDurationSec(state, rngState) {
    const [u, nextRng] = nextRand(rngState);
    if (state === "STUDYING") return [6 + u * 8, nextRng];
    if (state === "READING") return [4 + u * 5, nextRng];
    if (state === "NAPPING") return [8 + u * 8, nextRng];
    return [1.8, nextRng];
  }

  function pickNextDestination(agent, occupiedAnchors, occupiedCells) {
    let rng = agent.rngState;
    const freeAnchors = ROOM_ANCHORS.filter(
      (a) => !occupiedAnchors.has(a.id) && (a.col !== agent.col || a.row !== agent.row)
    );
    const candidatePool = freeAnchors.length > 0 ? freeAnchors : ROOM_ANCHORS;

    const [uAnchor, rng1] = nextRand(rng);
    rng = rng1;

    // 75% chance to head toward a library activity anchor; 25% stroll to any walkable tile
    const [uMode, rng2] = nextRand(rng);
    rng = rng2;

    if (uMode < 0.75 && candidatePool.length > 0) {
      const anchor = candidatePool[Math.floor(uAnchor * candidatePool.length)];
      const path = findPath(
        { col: agent.col, row: agent.row },
        { col: anchor.col, row: anchor.row },
        isWalkable,
        occupiedCells
      );
      if (path.length > 0) {
        agent.targetAnchor = anchor;
        agent.path = path;
        agent.rngState = rng;
        return;
      }
    }

    if (WALKABLE_CELLS.length > 0) {
      const [uCell, rng3] = nextRand(rng);
      rng = rng3;
      const cell = WALKABLE_CELLS[Math.floor(uCell * WALKABLE_CELLS.length)];
      const path = findPath({ col: agent.col, row: agent.row }, cell, isWalkable, occupiedCells);
      agent.targetAnchor = null;
      agent.path = path;
      agent.rngState = rng;
      return;
    }

    agent.targetAnchor = null;
    agent.path = [];
    agent.rngState = rng;
  }

  function createAgent(catId, takenCells) {
    let rng = hashId(catId);
    const walkable = WALKABLE_CELLS;
    let spawn = walkable[0] || { col: 10, row: 6 };

    if (walkable.length > 0) {
      const [uStart, rng1] = nextRand(rng);
      rng = rng1;
      const baseIdx = Math.floor(uStart * walkable.length);
      for (let offset = 0; offset < walkable.length; offset += 1) {
        const candidate = walkable[(baseIdx + offset) % walkable.length];
        const k = `${candidate.col},${candidate.row}`;
        if (!takenCells.has(k)) {
          spawn = candidate;
          takenCells.add(k);
          break;
        }
      }
    }

    const [uFace, rng2] = nextRand(rng);
    rng = rng2;
    const [uPause, rng3] = nextRand(rng);
    rng = rng3;

    return {
      catId,
      state: "ROAMING",
      x: spawn.col,
      y: spawn.row,
      col: spawn.col,
      row: spawn.row,
      facing: uFace < 0.5 ? "left" : "right",
      path: [],
      targetAnchor: null,
      stateTimerSec: 0.4 + uPause * 1.4,
      wavePrevState: null,
      rngState: rng,
      hearts: [],
      nextHeartId: 1,
    };
  }

  function syncAgentsWithCats(existing, catIds) {
    const limitedIds = (catIds || []).slice(0, MAX_ROOM_CATS);
    const byId = new Map((existing || []).map((a) => [a.catId, a]));
    const taken = new Set();
    for (const id of limitedIds) {
      const found = byId.get(id);
      if (found) taken.add(`${found.col},${found.row}`);
    }

    return limitedIds.map((id) => {
      const found = byId.get(id);
      if (found) return found;
      return createAgent(id, taken);
    });
  }

  function stepRoomAgents(agents, rawDtSec) {
    const dt = Math.max(0, Math.min(0.1, Number(rawDtSec) || 0));
    if (dt === 0) return [...agents];

    const occupiedCells = new Set();
    const occupiedAnchors = new Set();
    for (const a of agents) {
      occupiedCells.add(`${a.col},${a.row}`);
      if (a.targetAnchor) occupiedAnchors.add(a.targetAnchor.id);
    }

    return agents.map((orig) => {
      const agent = {
        ...orig,
        path: [...orig.path],
        hearts: orig.hearts
          .map((h) => ({ ...h, elapsedSec: h.elapsedSec + dt }))
          .filter((h) => h.elapsedSec < 1.4),
      };

      if (agent.state === "WAVING") {
        agent.stateTimerSec -= dt;
        if (agent.stateTimerSec <= 0) {
          agent.state = agent.wavePrevState || "ROAMING";
          agent.wavePrevState = null;
          if (agent.state === "ROAMING") {
            agent.stateTimerSec = 0.4;
          } else {
            const [dur, nextRng] = pickDurationSec(agent.state, agent.rngState);
            agent.stateTimerSec = dur * 0.5;
            agent.rngState = nextRng;
          }
        }
        return agent;
      }

      if (agent.state === "STUDYING" || agent.state === "READING" || agent.state === "NAPPING") {
        agent.stateTimerSec -= dt;
        if (agent.stateTimerSec <= 0) {
          if (agent.targetAnchor) occupiedAnchors.delete(agent.targetAnchor.id);
          agent.targetAnchor = null;
          agent.state = "ROAMING";
          agent.stateTimerSec = 0.25;
        }
        return agent;
      }

      // ROAMING
      if (agent.path.length === 0) {
        agent.stateTimerSec -= dt;
        if (agent.stateTimerSec <= 0) {
          pickNextDestination(agent, occupiedAnchors, occupiedCells);
          if (agent.targetAnchor) occupiedAnchors.add(agent.targetAnchor.id);
          if (agent.path.length === 0) {
            agent.stateTimerSec = 1.0;
          }
        }
        return agent;
      }

      let remainingMove = WALK_SPEED_TILES_PER_SEC * dt;
      while (remainingMove > 0 && agent.path.length > 0) {
        const wp = agent.path[0];
        const dx = wp.col - agent.x;
        const dy = wp.row - agent.y;
        const dist = Math.hypot(dx, dy);

        if (Math.abs(dx) > 0.01) {
          agent.facing = dx < 0 ? "left" : "right";
        }

        if (dist <= remainingMove) {
          agent.x = wp.col;
          agent.y = wp.row;
          const clamped = clampGrid(wp.col, wp.row);
          agent.col = clamped.col;
          agent.row = clamped.row;
          agent.path.shift();
          remainingMove -= dist;
        } else {
          agent.x += (dx / dist) * remainingMove;
          agent.y += (dy / dist) * remainingMove;
          const clamped = clampGrid(Math.round(agent.x), Math.round(agent.y));
          agent.col = clamped.col;
          agent.row = clamped.row;
          remainingMove = 0;
        }
      }

      if (agent.path.length === 0) {
        if (agent.targetAnchor) {
          const nextState = anchorToState(agent.targetAnchor);
          const [dur, nextRng] = pickDurationSec(nextState, agent.rngState);
          agent.state = nextState;
          agent.facing = agent.targetAnchor.facing;
          agent.stateTimerSec = dur;
          agent.rngState = nextRng;
        } else {
          const [uWait, nextRng] = nextRand(agent.rngState);
          agent.stateTimerSec = 0.6 + uWait * 1.4;
          agent.rngState = nextRng;
        }
      }

      return agent;
    });
  }

  function triggerCatWave(agents, catId, withHeart = false) {
    return agents.map((a) => {
      if (a.catId !== catId) return a;
      const prevState = a.state === "WAVING" ? a.wavePrevState : a.state;
      return {
        ...a,
        state: "WAVING",
        wavePrevState: prevState || "ROAMING",
        stateTimerSec: 1.8,
        hearts: withHeart ? [...a.hearts, { id: a.nextHeartId, elapsedSec: 0 }] : a.hearts,
        nextHeartId: withHeart ? a.nextHeartId + 1 : a.nextHeartId,
      };
    });
  }

  function agentStateToMood(state) {
    switch (state) {
      case "STUDYING": return "thinking";
      case "READING": return "happy";
      case "NAPPING": return "sleeping";
      case "WAVING": return "happy";
      default: return "idle";
    }
  }

  function agentStateLabelHe(state) {
    switch (state) {
      case "STUDYING": return "לומד ליד שולחן";
      case "READING": return "קורא ליד המדף";
      case "NAPPING": return "מנמנם";
      case "WAVING": return "מנפנף לשלום";
      default: return "מטייל בספרייה";
    }
  }

  // ---- Crisp-Edges Pixel Tile Map SVG Renderer ----
  function renderLibraryTile(col, row, tile, palette) {
    const x = col * TILE_SIZE;
    const y = row * TILE_SIZE;
    const isAlt = (col + row) % 2 === 0;
    const baseFloor =
      `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="${TILE_SIZE}" fill="${isAlt ? palette.floorA : palette.floorB}"/>` +
      `<rect x="${x}" y="${y + 15}" width="${TILE_SIZE}" height="1" fill="${palette.floorPlankLine}" opacity="0.45"/>` +
      `<rect x="${x + (isAlt ? 10 : 22)}" y="${y}" width="1" height="${TILE_SIZE}" fill="${palette.floorPlankLine}" opacity="0.35"/>`;

    if (tile === "wall") {
      return (
        `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="${TILE_SIZE}" fill="${palette.wall}"/>` +
        `<rect x="${x}" y="${y + TILE_SIZE - 4}" width="${TILE_SIZE}" height="4" fill="${palette.wallTrim}"/>`
      );
    }

    if (tile === "window") {
      return (
        `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="${TILE_SIZE}" fill="${palette.wall}"/>` +
        `<rect x="${x + 2}" y="${y + 4}" width="${TILE_SIZE - 4}" height="${TILE_SIZE - 8}" fill="${palette.windowFrame}"/>` +
        `<rect x="${x + 4}" y="${y + 6}" width="${TILE_SIZE - 8}" height="${TILE_SIZE - 12}" fill="${palette.windowGlass}"/>` +
        `<rect x="${x + 15}" y="${y + 6}" width="2" height="${TILE_SIZE - 12}" fill="${palette.windowFrame}"/>` +
        `<rect x="${x + 4}" y="${y + 16}" width="${TILE_SIZE - 8}" height="2" fill="${palette.windowFrame}"/>`
      );
    }

    if (tile === "bookshelf") {
      const [b0, b1, b2, b3] = palette.bookColors;
      return (
        baseFloor +
        `<rect x="${x + 1}" y="${y + 2}" width="${TILE_SIZE - 2}" height="${TILE_SIZE - 3}" fill="${palette.woodDark}"/>` +
        `<rect x="${x + 3}" y="${y + 4}" width="${TILE_SIZE - 6}" height="11" fill="${palette.woodMid}"/>` +
        `<rect x="${x + 3}" y="${y + 17}" width="${TILE_SIZE - 6}" height="11" fill="${palette.woodMid}"/>` +
        `<rect x="${x + 5}" y="${y + 6}" width="4" height="9" fill="${b0}"/>` +
        `<rect x="${x + 10}" y="${y + 5}" width="4" height="10" fill="${b1}"/>` +
        `<rect x="${x + 15}" y="${y + 7}" width="4" height="8" fill="${b2}"/>` +
        `<rect x="${x + 21}" y="${y + 6}" width="5" height="9" fill="${b3}"/>` +
        `<rect x="${x + 5}" y="${y + 19}" width="5" height="9" fill="${b2}"/>` +
        `<rect x="${x + 11}" y="${y + 18}" width="4" height="10" fill="${b3}"/>` +
        `<rect x="${x + 17}" y="${y + 20}" width="4" height="8" fill="${b0}"/>` +
        `<rect x="${x + 22}" y="${y + 19}" width="4" height="9" fill="${b1}"/>`
      );
    }

    if (tile === "rug") {
      return (
        baseFloor +
        `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="${TILE_SIZE}" fill="${palette.rugBase}"/>` +
        (row === 5 ? `<rect x="${x}" y="${y}" width="${TILE_SIZE}" height="3" fill="${palette.rugBorder}"/>` : "") +
        (row === 7 ? `<rect x="${x}" y="${y + TILE_SIZE - 3}" width="${TILE_SIZE}" height="3" fill="${palette.rugBorder}"/>` : "") +
        (col === 7 ? `<rect x="${x}" y="${y}" width="3" height="${TILE_SIZE}" fill="${palette.rugBorder}"/>` : "") +
        (col === 16 ? `<rect x="${x + TILE_SIZE - 3}" y="${y}" width="3" height="${TILE_SIZE}" fill="${palette.rugBorder}"/>` : "") +
        `<rect x="${x + 12}" y="${y + 12}" width="8" height="8" fill="${palette.rugPattern}" opacity="0.35"/>`
      );
    }

    if (tile === "desk") {
      return (
        baseFloor +
        `<rect x="${x + 1}" y="${y + 6}" width="${TILE_SIZE - 2}" height="20" fill="${palette.woodDark}"/>` +
        `<rect x="${x + 2}" y="${y + 7}" width="${TILE_SIZE - 4}" height="14" fill="${palette.deskTop}"/>` +
        `<rect x="${x + 6}" y="${y + 10}" width="9" height="7" fill="#ffffff"/>` +
        `<rect x="${x + 10}" y="${y + 10}" width="1" height="7" fill="${palette.woodDark}" opacity="0.4"/>` +
        `<rect x="${x + 20}" y="${y + 9}" width="6" height="5" fill="${palette.seatCushion}"/>` +
        `<rect x="${x + 4}" y="${y + 24}" width="4" height="5" fill="${palette.woodDark}"/>` +
        `<rect x="${x + TILE_SIZE - 8}" y="${y + 24}" width="4" height="5" fill="${palette.woodDark}"/>`
      );
    }

    if (tile === "desk_seat") {
      return (
        baseFloor +
        `<rect x="${x + 7}" y="${y + 8}" width="18" height="16" fill="${palette.woodDark}"/>` +
        `<rect x="${x + 9}" y="${y + 10}" width="14" height="12" fill="${palette.seatCushion}"/>`
      );
    }

    if (tile === "cat_bed") {
      return (
        baseFloor +
        `<rect x="${x + 3}" y="${y + 6}" width="26" height="20" fill="${palette.bedOuter}"/>` +
        `<rect x="${x + 6}" y="${y + 9}" width="20" height="14" fill="${palette.bedInner}"/>`
      );
    }

    if (tile === "plant") {
      return (
        baseFloor +
        `<rect x="${x + 9}" y="${y + 18}" width="14" height="10" fill="${palette.plantPot}"/>` +
        `<rect x="${x + 7}" y="${y + 16}" width="18" height="3" fill="${palette.woodDark}" opacity="0.35"/>` +
        `<rect x="${x + 10}" y="${y + 6}" width="12" height="11" fill="${palette.plantLeaf}"/>` +
        `<rect x="${x + 7}" y="${y + 9}" width="5" height="7" fill="${palette.plantLeaf}"/>` +
        `<rect x="${x + 20}" y="${y + 9}" width="5" height="7" fill="${palette.plantLeaf}"/>`
      );
    }

    return baseFloor;
  }

  function renderRoomTilesSvg(palette) {
    const pal = palette || getRoomPalette("light", "classic");
    const cells = [];
    for (let r = 0; r < ROOM_ROWS; r += 1) {
      for (let c = 0; c < ROOM_COLS; c += 1) {
        cells.push(renderLibraryTile(c, r, ROOM_GRID[r][c], pal));
      }
    }
    return `<svg class="cat-room-map" viewBox="0 0 ${ROOM_COLS * TILE_SIZE} ${ROOM_ROWS * TILE_SIZE}" shape-rendering="crispEdges" aria-hidden="true">${cells.join("")}</svg>`;
  }

  // ---- Pixel Control Icons (12x12 crisp SVG) ----
  const PAUSE_ICON = '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="3" height="8"/><rect x="7" y="2" width="3" height="8"/></svg>';
  const PLAY_ICON = '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M3 2h2v1h2v1h2v1h1v2h-1v1h-2v1h-2v1h-2z"/></svg>';
  const VOLUME_ON_ICON = '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 4h2v4h-2zM3 3h1v6h-1zM4 2h2v8h-2z"/><rect x="8" y="4" width="1" height="4"/><rect x="10" y="2" width="1" height="8"/></svg>';
  const VOLUME_OFF_ICON = '<svg class="cat-ico" viewBox="0 0 12 12" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 4h2v4h-2zM3 3h1v6h-1zM4 2h2v8h-2z"/><path d="M8 3h1v1h1v-1h1v2h-1v2h1v2h-1v-1h-1v1h-1v-2h1v-2h-1z"/></svg>';

  function readMutedPref() {
    try {
      return localStorage.getItem(ROOM_MUTE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function saveMutedPref(muted) {
    try {
      localStorage.setItem(ROOM_MUTE_KEY, muted ? "1" : "0");
    } catch {}
  }

  // ---- Interactive Persistent-DOM Room Controller ----
  function createRoomController(containerEl, options = {}) {
    const { cosmetics, getCatLabel, onSelectCat } = options;
    const heartHtml = cosmetics && typeof cosmetics.icon === "function" ? cosmetics.icon("heart") : "";

    const root = document.createElement("div");
    root.className = "cat-room";
    root.innerHTML = `
      <div class="cat-room-head">
        <div class="cat-room-title">
          <span class="cat-room-dot" aria-hidden="true"></span>
          <span class="cat-room-name">ספריית החתולים החיה</span>
          <span class="cat-room-count tabular-text"></span>
        </div>
        <div class="cat-room-actions">
          <button type="button" class="cat-hud-btn is-small is-quiet cat-room-mute" aria-pressed="false" aria-label="השתק מוזיקת רקע" title="השתק מוזיקה"></button>
          <button type="button" class="cat-hud-btn is-small is-quiet cat-room-pause" aria-pressed="false" aria-label="השהיית תנועת חתולים">
            ${PAUSE_ICON}<span>השהיה</span>
          </button>
        </div>
      </div>
      <div class="cat-room-stage">
        <div class="cat-room-map-wrap"></div>
        <div class="cat-room-agents"></div>
      </div>
    `;
    containerEl.innerHTML = "";
    containerEl.appendChild(root);

    const dotEl = root.querySelector(".cat-room-dot");
    const countEl = root.querySelector(".cat-room-count");
    const muteBtn = root.querySelector(".cat-room-mute");
    const pauseBtn = root.querySelector(".cat-room-pause");
    const mapWrap = root.querySelector(".cat-room-map-wrap");
    const agentsLayer = root.querySelector(".cat-room-agents");

    const svgCache = new Map();
    const hoverWaveAt = new Map();
    const nodeById = new Map();

    let catsList = [];
    let catById = new Map();
    let agents = [];
    let paused = false;
    let muted = readMutedPref();
    let autoplayBlocked = false;
    let audioEl = null;
    let inView = true;
    let tabVisible = typeof document !== "undefined" ? document.visibilityState === "visible" : true;
    let active = false;
    let rafId = 0;
    let lastTs = 0;
    let lastPaletteKey = "";

    function currentThemeAndStyle() {
      const docEl = document.documentElement;
      const theme = docEl.getAttribute("data-theme") === "dark" ? "dark" : "light";
      const uiStyle = docEl.getAttribute("data-ui-style") === "rpg" ? "rpg" : "classic";
      return { theme, uiStyle };
    }

    function renderMapIfNeeded() {
      const { theme, uiStyle } = currentThemeAndStyle();
      const key = `${theme}|${uiStyle}`;
      if (key === lastPaletteKey) return;
      lastPaletteKey = key;
      mapWrap.innerHTML = renderRoomTilesSvg(getRoomPalette(theme, uiStyle));
    }

    function labelForCat(cat) {
      if (typeof getCatLabel === "function") return getCatLabel(cat);
      return cat.emoji || "🐱";
    }

    function getAvatarUri(cat, mood) {
      const eqKey = JSON.stringify(cat.equipped || {});
      const cacheKey = `${cat.catId}|${mood}|${eqKey}`;
      const hit = svgCache.get(cacheKey);
      if (hit) return hit;

      const svgMood = mood === "idle" ? undefined : mood;
      const svg = cosmetics.renderCatSvg(cat.equipped, {
        mood: svgMood,
        noBackground: true,
        label: `החתול של ${labelForCat(cat)}`,
      });
      const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      if (svgCache.size >= SVG_CACHE_LIMIT) {
        const firstKey = svgCache.keys().next().value;
        if (firstKey !== undefined) svgCache.delete(firstKey);
      }
      svgCache.set(cacheKey, uri);
      return uri;
    }

    function createAgentNode(catId) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-room-agent";
      btn.dataset.catId = catId;

      const heartsEl = document.createElement("div");
      heartsEl.className = "cat-room-hearts";
      heartsEl.setAttribute("aria-hidden", "true");

      const badgeEl = document.createElement("span");
      badgeEl.className = "cat-room-badge hidden";
      badgeEl.setAttribute("aria-hidden", "true");

      const spriteWrap = document.createElement("span");
      spriteWrap.className = "cat-room-sprite-wrap";
      const img = document.createElement("img");
      img.className = "cat-room-sprite";
      img.alt = "";
      img.draggable = false;
      spriteWrap.appendChild(img);

      const pillEl = document.createElement("span");
      pillEl.className = "cat-room-pill tabular-text";

      btn.append(heartsEl, badgeEl, spriteWrap, pillEl);

      btn.addEventListener("click", () => {
        const cat = catById.get(catId);
        if (cat && typeof onSelectCat === "function") onSelectCat(cat);
      });

      btn.addEventListener("mouseenter", () => {
        const now = Date.now();
        const prevTs = hoverWaveAt.get(catId) || 0;
        if (now - prevTs > 2500) {
          hoverWaveAt.set(catId, now);
          agents = triggerCatWave(agents, catId, false);
          renderAgentsDom();
        }
      });

      return {
        btn,
        heartsEl,
        badgeEl,
        img,
        pillEl,
        lastSrc: "",
        lastFacing: "",
        lastBadge: "",
        lastAria: "",
        lastPill: "",
        lastMine: null,
        heartNodes: new Map(),
      };
    }

    function syncHeartsDom(entry, hearts) {
      const activeIds = new Set(hearts.map((h) => h.id));
      for (const [id, span] of entry.heartNodes.entries()) {
        if (!activeIds.has(id)) {
          span.remove();
          entry.heartNodes.delete(id);
        }
      }
      for (const h of hearts) {
        let span = entry.heartNodes.get(h.id);
        if (!span) {
          span = document.createElement("span");
          span.className = "cat-room-heart";
          span.innerHTML = heartHtml;
          entry.heartsEl.appendChild(span);
          entry.heartNodes.set(h.id, span);
        }
        const progress = Math.min(1, h.elapsedSec / 1.4);
        span.style.transform = `translateY(${-Math.round(progress * 20)}px)`;
        span.style.opacity = String(Math.max(0, 1 - progress));
      }
    }

    function renderAgentsDom() {
      const activeIds = new Set(agents.map((a) => a.catId));
      for (const [id, entry] of nodeById.entries()) {
        if (!activeIds.has(id)) {
          entry.btn.remove();
          nodeById.delete(id);
        }
      }

      for (const agent of agents) {
        const cat = catById.get(agent.catId);
        if (!cat) continue;
        let entry = nodeById.get(agent.catId);
        if (!entry) {
          entry = createAgentNode(agent.catId);
          nodeById.set(agent.catId, entry);
          agentsLayer.appendChild(entry.btn);
        }

        const leftPct = ((agent.x + 0.5) / ROOM_COLS) * 100;
        const topPct = ((agent.y + 0.55) / ROOM_ROWS) * 100;
        entry.btn.style.left = `${leftPct}%`;
        entry.btn.style.top = `${topPct}%`;
        entry.btn.style.zIndex = String(10 + Math.round(agent.y * 10));

        const isMine = Boolean(cat.isMine);
        if (entry.lastMine !== isMine) {
          entry.lastMine = isMine;
          entry.btn.classList.toggle("is-mine", isMine);
        }

        const mood = agentStateToMood(agent.state);
        const src = getAvatarUri(cat, mood);
        if (entry.lastSrc !== src) {
          entry.lastSrc = src;
          entry.img.src = src;
        }

        if (entry.lastFacing !== agent.facing) {
          entry.lastFacing = agent.facing;
          entry.img.style.transform = agent.facing === "left" ? "scaleX(-1)" : "";
        }

        let badgeKey = "";
        let badgeText = "";
        if (agent.state === "STUDYING") {
          badgeKey = "is-studying";
          badgeText = "✎";
        } else if (agent.state === "READING") {
          badgeKey = "is-reading";
          badgeText = "▤";
        } else if (agent.state === "NAPPING") {
          badgeKey = "is-napping";
          badgeText = "Zzz";
        }
        if (entry.lastBadge !== badgeKey) {
          entry.lastBadge = badgeKey;
          entry.badgeEl.className = badgeKey ? `cat-room-badge ${badgeKey}` : "cat-room-badge hidden";
          entry.badgeEl.textContent = badgeText;
        }

        const emoji = labelForCat(cat);
        const pillText = `${emoji} · ר׳ ${cat.level}${isMine ? " (אני)" : ""}`;
        if (entry.lastPill !== pillText) {
          entry.lastPill = pillText;
          entry.pillEl.textContent = pillText;
        }

        const ariaText = `החתול של ${emoji}${isMine ? " (אני)" : ""} · רמה ${cat.level} · ${agentStateLabelHe(agent.state)} · ${Number(cat.likes) || 0} לייקים`;
        if (entry.lastAria !== ariaText) {
          entry.lastAria = ariaText;
          entry.btn.setAttribute("aria-label", ariaText);
        }

        syncHeartsDom(entry, agent.hearts);
      }
    }

    function updateHeaderUi() {
      const shown = agents.length;
      const total = catsList.length;
      countEl.textContent =
        total > MAX_ROOM_CATS
          ? `${shown} מתוך ${total} מחוברים`
          : shown === 1
            ? "חתול 1 מחובר"
            : `${shown} חתולים מחוברים`;

      const running = active && inView && tabVisible && !paused && agents.length > 0;
      dotEl.classList.toggle("is-running", running);
      pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      pauseBtn.setAttribute("aria-label", paused ? "המשך תנועת חתולים" : "השהיית תנועת חתולים");
      pauseBtn.innerHTML = paused ? `${PLAY_ICON}<span>המשך</span>` : `${PAUSE_ICON}<span>השהיה</span>`;
    }

    function ensureAudio() {
      if (audioEl) return audioEl;
      const AudioCtor = typeof window !== "undefined" ? window.Audio : null;
      const el = AudioCtor ? new AudioCtor(ROOM_BGM_SRC) : document.createElement("audio");
      if (!AudioCtor) el.src = ROOM_BGM_SRC;
      el.preload = "none";
      el.loop = true;
      el.volume = ROOM_BGM_VOLUME;
      audioEl = el;
      return el;
    }

    function updateMuteUi() {
      const showOff = muted || autoplayBlocked;
      muteBtn.innerHTML = showOff ? VOLUME_OFF_ICON : VOLUME_ON_ICON;
      muteBtn.classList.toggle("is-muted", showOff);
      muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
      const label = showOff ? "הפעל מוזיקת רקע" : "השתק מוזיקת רקע";
      muteBtn.setAttribute("aria-label", label);
      muteBtn.title = showOff ? "הפעל מוזיקה" : "השתק מוזיקה";
    }

    function syncAudio() {
      const shouldPlay = active && tabVisible && !muted && agents.length > 0;
      if (!shouldPlay) {
        autoplayBlocked = false;
        if (audioEl && !audioEl.paused) {
          try { audioEl.pause(); } catch {}
        }
        updateMuteUi();
        return;
      }
      const el = ensureAudio();
      el.volume = ROOM_BGM_VOLUME;
      el.loop = true;
      if (!el.paused) {
        autoplayBlocked = false;
        updateMuteUi();
        return;
      }
      try {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === "function") {
          playPromise.then(
            () => {
              if (!active || !tabVisible || muted || agents.length === 0) {
                try { el.pause(); } catch {}
                return;
              }
              autoplayBlocked = false;
              updateMuteUi();
            },
            () => {
              autoplayBlocked = true;
              updateMuteUi();
            }
          );
        } else {
          autoplayBlocked = false;
        }
      } catch {
        autoplayBlocked = true;
      }
      updateMuteUi();
    }

    function stopRaf() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function syncLoop() {
      const shouldRun = active && inView && tabVisible && !paused && agents.length > 0;
      updateHeaderUi();
      syncAudio();
      if (!shouldRun) {
        stopRaf();
        return;
      }
      if (rafId) return;
      lastTs = window.performance ? window.performance.now() : Date.now();
      const frame = (now) => {
        const dtSec = (now - lastTs) / 1000;
        lastTs = now;
        agents = stepRoomAgents(agents, dtSec);
        renderAgentsDom();
        if (active && inView && tabVisible && !paused && agents.length > 0) {
          rafId = window.requestAnimationFrame(frame);
        } else {
          rafId = 0;
          updateHeaderUi();
        }
      };
      rafId = window.requestAnimationFrame(frame);
    }

    muteBtn.addEventListener("click", () => {
      if (!muted && autoplayBlocked) {
        autoplayBlocked = false;
        syncAudio();
        return;
      }
      muted = !muted;
      saveMutedPref(muted);
      syncAudio();
    });

    const onRootPointerDown = (event) => {
      if (!active || !tabVisible || muted || !autoplayBlocked) return;
      if (event.target && event.target.closest && event.target.closest(".cat-room-mute")) return;
      autoplayBlocked = false;
      syncAudio();
    };
    root.addEventListener("pointerdown", onRootPointerDown);

    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      syncLoop();
    });

    const onVisibility = () => {
      tabVisible = document.visibilityState === "visible";
      syncLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    let io = null;
    if (typeof window.IntersectionObserver === "function") {
      io = new window.IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            inView = entry.isIntersecting;
            syncLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(root);
    }

    let mo = null;
    if (typeof window.MutationObserver === "function") {
      mo = new window.MutationObserver(() => {
        renderMapIfNeeded();
      });
      mo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "data-ui-style"],
      });
    }

    renderMapIfNeeded();
    updateHeaderUi();
    updateMuteUi();

    return {
      setCats(nextCats) {
        catsList = Array.isArray(nextCats) ? nextCats : [];
        catById = new Map(catsList.map((c) => [c.catId, c]));
        agents = syncAgentsWithCats(agents, catsList.map((c) => c.catId));
        renderMapIfNeeded();
        renderAgentsDom();
        syncLoop();
      },
      pulseLike(catId) {
        agents = triggerCatWave(agents, catId, true);
        renderAgentsDom();
      },
      start() {
        active = true;
        renderMapIfNeeded();
        syncLoop();
      },
      stop() {
        active = false;
        syncLoop();
      },
      destroy() {
        active = false;
        stopRaf();
        document.removeEventListener("visibilitychange", onVisibility);
        root.removeEventListener("pointerdown", onRootPointerDown);
        if (audioEl) {
          try { audioEl.pause(); } catch {}
          audioEl.removeAttribute("src");
          try { audioEl.load(); } catch {}
          audioEl = null;
        }
        if (io) io.disconnect();
        if (mo) mo.disconnect();
        nodeById.clear();
        svgCache.clear();
        containerEl.innerHTML = "";
      },
    };
  }

  const api = {
    ROOM_COLS,
    ROOM_ROWS,
    TILE_SIZE,
    ROOM_GRID,
    WALKABLE_CELLS,
    ROOM_ANCHORS,
    MAX_ROOM_CATS,
    WALK_SPEED_TILES_PER_SEC,
    ROOM_BGM_SRC,
    ROOM_MUTE_KEY,
    ROOM_BGM_VOLUME,
    getTileAt,
    isWalkable,
    getRoomPalette,
    findPath,
    syncAgentsWithCats,
    stepRoomAgents,
    triggerCatWave,
    agentStateToMood,
    agentStateLabelHe,
    renderRoomTilesSvg,
    createRoomController,
  };

  if (typeof window !== "undefined") window.MikbatzCatRoom = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
