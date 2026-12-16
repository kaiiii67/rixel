(() => {
  "use strict";

  /* ------------------------------------------------------------------
     1. SETTINGS - the part to personalise
     ------------------------------------------------------------------ */
  // The message is in index.html, not here.
  const CONFIG = {
    spinSpeed: 0.35,         // turns faster as this goes up, 0 = still
    detail: 28,              // higher = smaller, finer characters (try 20 to 40)
    glow: 0.45,              // light around the characters, 0 = none, 1 = strong
    waves: 1,                // how fast the sea moves

    // 15 flowers: 3 on top, 5 in the middle ring, 7 around the outside.
    // Kinds: "rose", "dahlia", "carnation", "tulip", "calla"
    flowers: [
      "dahlia", "rose", "carnation",
      "calla", "rose", "tulip", "calla", "dahlia",
      "rose", "dahlia", "calla", "carnation", "rose", "tulip", "carnation",
    ],
  };

  const COLOURS = {
    // [main, edge, shadow, light]: the edge colours the rose's spiral and the
    // petal tips. Shadow and light are painted behind those two.
    rose: ["#ff2038", "#ff9a94", "#7d0718", "#c8162e"],
    dahlia: ["#e8183e", "#ff9484", "#5a041c", "#b01232"],
    carnation: ["#d60f2c", "#ff6a64", "#560412", "#a30f24"],
    tulip: ["#ff3a26", "#ffa27a", "#8f1710", "#c8381c"],
    calla: ["#f0202f", "#ffbca8", "#85101c", "#c23236"],
    spadix: "#ffd23f",       // the yellow finger inside a calla lily
    leaf: "#8fdc74", stem: "#6cbc56", green: "#1c4f26", paper: "#ffe6c8", card: "#8f5a4c", ribbon: "#ffc861", filler: "#fff1dc",
    rex: "#63e07a", skin: "#1f8a41", belly: "#e9ffb8", tummy: "#79b84a", outline: "#c8ffb4", cheek: "#ffc2cf", blush: "#e0607f", mouth: "#8c1a33", teeth: "#ffffff",
    sun: "#ffd772", foam: "#fff0e2", sand: "#c98a78", gull: "#ffe9d6",
    sea: ["#ffd98a", "#ffae6b", "#f58a78", "#d977a0", "#a67fd6", "#7f9be0"],   // horizon to shore
    floating: ["#ff7a8a", "#ffb08a", "#ffd98a", "#ff9ec0"],
  };

  // Dark to bright. A brighter point picks a character with more ink.
  const RAMPS = {
    petal: ".:+*#%@",
    centre: "ooO0@",
    leaf: ":+*%%&",
    stem: ".:|+",
    paper: "..:--==",
    ribbon: "-~=*#",
    filler: ".'*",
    blank: " ",
    sun: "=+*#%@@",
  };

  // Text art for the T-rex. It holds the flowers in its tiny hand, the "E".
  //   :  is its skin    =  is its belly    @  is a pink cheek
  // A space is see-through. (Each \\ is one backslash on screen.)
  const REX = [
    "                 .-\"\"\"\"\"\"-._        ",
    "               .'::::::::::::`-.    ",
    "              /::::::oO:::::::::\\   ",
    "             |:::::::OO:::::::'::|  ",
    "             |::@@@::::::::::::::|  ",
    "             |::::::::.__________/  ",
    "            ^/::::::::\\wVwVwVwV     ",
    "            /::::::::::::::::::::)  ",
    "  .-.      ^/::::::::::::::`-----'  ",
    " /:::\\     /:::::::=========\\____,  ",
    " \\::::\\   ^/::::::===========::::::E",
    "  \\::::`--':::::::===========|\"\"\"\"  ",
    "   `.:::::::::::::===========/      ",
    "     `-.:::::::::::=========/       ",
    "        `-._:::::::::::_.-'         ",
    "           |::::|  |::::|           ",
    "           (_vvv_) (_vvv_)          ",
  ];
  const HAND = { col: 35, row: 10 };          // where that "E" is


  const FLOATERS = [
    { count: 5,  art: [" _  _ ", "( \\/ )", " \\  / ", "  \\/  "], rise: 0.030 },
    { count: 10, art: ["<3"], rise: 0.035 },
    { count: 3,  art: [" | ", "-*-", " | "], rise: 0.012 },
    { count: 10, art: ["*"], rise: 0.015 },
    { count: 10, art: ["+"], rise: 0.010 },
    { count: 20, art: ["."], rise: 0.006 },
    { count: 9,  art: ["~"], rise: -0.030 },   // loose petals fall
  ];

  /* ------------------------------------------------------------------
     2. SMALL HELPERS
     ------------------------------------------------------------------ */
  const TAU = Math.PI * 2;
  const rad = (deg) => deg * Math.PI / 180;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const pop = (t) => {                       // overshoots a little, then settles
    const k = clamp(t) - 1;
    return 1 + 2.2 * k * k * k + 1.2 * k * k;
  };
  const random = (lo, hi) => lo + Math.random() * (hi - lo);

  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const unit = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  // Every colour is stored once, in 10 steps from dark to light.
  const SHADES = 10;
  const inks = [];
  const inkIds = new Map();
  function ink(hex) {
    if (!inkIds.has(hex)) {
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      inkIds.set(hex, inks.length);
      for (let s = 0; s < SHADES; s++) {
        const k = 0.40 + 0.60 * (s / (SHADES - 1));
        inks.push(`rgb(${rgb.map((c) => Math.round(c * k)).join(",")})`);
      }
    }
    return inkIds.get(hex);
  }

  /* ------------------------------------------------------------------
     3. THE MODEL - every part is a cloud of 3D points
     Each point knows:
       bud     where it sits before the part opens
       open    where it ends up
       normal  which way its surface faces (used for lighting)
       reveal  0 to 1, how far the part must have grown to show it
     y points up. The bouquet is about 2 units tall.
     ------------------------------------------------------------------ */
  const parts = [];

  // Colours painted behind the characters, so solid things look solid
  const PAINT = [null, "rgba(24, 6, 22, 0.50)", "rgba(24, 6, 22, 0.72)",
    COLOURS.green, COLOURS.card, "#8a4a1c"];

  function makePart({ start, grow = 1, bloom = 1, wait = 0.75, path = null, sway = 0 }) {
    const part = { start, grow, bloom, wait, path, sway, phase: Math.random() * TAU, points: [] };
    parts.push(part);
    return part;
  }

  function addPoint(part, bud, open, normal, color, ramp, reveal = 0, tone = 0, behind = 0) {
    const n = unit(normal);
    part.points.push({
      bx: bud[0], by: bud[1], bz: bud[2],
      x: open[0], y: open[1], z: open[2],
      nx: n[0], ny: n[1], nz: n[2],
      color: ink(color), ramp: RAMPS[ramp], reveal, tone, behind, shine: false,
      paint: { blank: 1, petal: 2, centre: 2, filler: 0, leaf: 3, stem: 3, paper: 4, ribbon: 5 }[ramp],
    });
  }

  // --- Flowers -------------------------------------------------------
  // A flower is rings of petals. lift is how steeply a petal stands up
  // (0 = flat, 90 = upright) and curl bends it along its length.
  //   swirl  paints a spiral        frill  cuts a ruffled, zigzag edge
  //   cup    an upright egg shape   trumpet  one petal rolled into a funnel
  //   spiky  pointed petals          shine    a soft red light of its own
  const KINDS = {
    rose:      { size: 0.21, shine: true, swirl: 0.34,
                 rings: [{ n: 2, length: 0.08, width: 0.050, lift: 80, curl: 10 },
                         { n: 3, length: 0.13, width: 0.075, lift: 56, curl: 4 },
                         { n: 4, length: 0.17, width: 0.095, lift: 34, curl: -8 },
                         { n: 5, length: 0.22, width: 0.110, lift: 12, curl: -14 }] },
    carnation: { size: 0.19, frill: 0.24,
                 rings: [{ n: 4, length: 0.11, width: 0.060, lift: 78, curl: 0 },
                         { n: 5, length: 0.16, width: 0.085, lift: 58, curl: -6 },
                         { n: 6, length: 0.20, width: 0.100, lift: 36, curl: -14 },
                         { n: 7, length: 0.23, width: 0.105, lift: 14, curl: -22 }] },
    tulip:     { cup: 0.125,
                 rings: [{ n: 3, length: 0.30, width: 0.130 },
                         { n: 3, length: 0.28, width: 0.120 }] },
    dahlia:    { size: 0.235, spiky: true,
                 rings: [{ n: 4,  length: 0.07, width: 0.034, lift: 78, curl: 0 },
                         { n: 6,  length: 0.12, width: 0.040, lift: 58, curl: 0 },
                         { n: 8,  length: 0.18, width: 0.048, lift: 36, curl: -4 },
                         { n: 11, length: 0.25, width: 0.052, lift: 12, curl: -12 }] },
    calla:     { trumpet: 0.30, rings: [] },
  };

  function addFlower(part, kindName, facing) {
    const kind = KINDS[kindName] || KINDS.rose;
    const [color, edge] = COLOURS[kindName] || COLOURS.rose;

    // Three directions that make up the flower's own space.
    // Cup-shaped flowers stand up straighter than the open ones.
    const up = unit(kind.cup ? [facing[0] * 0.35, 1, facing[2] * 0.35]
      : kind.trumpet ? [facing[0] * 0.75, 1, facing[2] * 0.75] : facing);
    const side = unit(cross(up, Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const front = cross(up, side);
    const place = (a, b, c) => [                       // flower space to bouquet space
      side[0] * a + front[0] * b + up[0] * c,
      side[1] * a + front[1] * b + up[1] * c,
      side[2] * a + front[2] * b + up[2] * c,
    ];

    const STEP = 0.0125;                               // gap between points
    kind.rings.forEach((ring, r) => {
      for (let i = 0; i < ring.n; i++) {
        const angle = (i + r * 0.5) / ring.n * TAU;
        const ca = Math.cos(angle), sa = Math.sin(angle);
        for (let s = 0.04; s <= 1; s += STEP / ring.length) {
          const half = kind.frill
            ? ring.width * Math.pow(s, 0.7)            // a fan, widest at the edge
            : ring.width * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75) * 0.94), 0.7);
          const lift = rad(ring.lift + ring.curl * s);
          const out = 0.02 + ring.length * s * Math.cos(lift);
          const high = ring.length * s * Math.sin(lift);
          const across = Math.max(1, Math.ceil(half / STEP));
          for (let j = -across; j <= across; j++) {
            const w = j / across, t = w * half;
            const bo = 0.012 + 0.030 * Math.sin(Math.PI * s), bt = t * 0.22;
            // as a bud the petal is short, narrow and stands upright
            const bud = place(ca * bo - sa * bt, sa * bo + ca * bt, ring.length * s * 0.42);
            const seam = Math.abs(w) > 0.8 ? 0.16 : 0;

            if (kind.cup) {                            // wrap the petal around an egg shape
              const round = (kind.cup - r * 0.012) * Math.pow(Math.sin(Math.PI * (0.06 + 0.72 * s)), 0.6);
              const q = angle + t / kind.cup;
              const a = Math.cos(q), b = Math.sin(q), c = ring.length * s;
              addPoint(part, bud, place(a * round, b * round, c), place(a, b, 0.35), s > 0.84 ? edge : color, "petal", 0,
                0.30 * (s - 0.45) - seam * 1.6 - r * 0.12);
              // a slightly bigger blank copy, pushed back, gives it a dark outline
              addPoint(part, place(0, 0, 0), place(a * (round + 0.04), b * (round + 0.04), c * 1.22 - 0.03),
                up, color, "blank", 0, 0, 0.16);
              continue;
            }

            const ruffle = Math.cos(w * Math.PI * 3);
            if (kind.frill && s > 1 - kind.frill * (0.5 - 0.5 * ruffle)) continue;

            const open = place(ca * out - sa * t, sa * out + ca * t, high + w * w * half * 0.35);
            // light the whole bloom like one soft dome, so it reads as a flower
            const normal = place(ca * 0.6 + sa * w * 0.2, sa * 0.6 - ca * w * 0.2, 1);
            // deep in the creases, bright at the rim
            let tone = 0.35 * (s - 0.62) - seam, tint = s > 0.86 ? edge : color;
            if (kind.swirl) {                          // paint a spiral into the rose
              const spiral = Math.sin(Math.hypot(out, t) / 0.115 * TAU - angle - t / out);
              tone = kind.swirl * spiral;
              tint = spiral > 0.45 ? edge : color;
            }
            if (kind.spiky) {                          // dark between the petals, light tips
              tone = 1.1 * (s - 0.78) - (Math.abs(w) > 0.6 ? 0.40 : 0);
              tint = s > 0.45 && Math.abs(w) < 0.6 ? edge : color;
            }
            if (kind.frill) {                          // light ruffled edge, dark folds
              const rim = s > 0.89 - kind.frill * (0.5 - 0.5 * ruffle);
              tone = rim ? 0.15 : 0.8 * (s - 0.75);
              tint = rim ? edge : color;
            }
            addPoint(part, bud, open, normal, tint, "petal", 0, tone);
          }
        }
      }
    });

    // A blank disc just behind the bloom hides whatever is further back,
    // which leaves a thin dark outline around it.
    for (let r = 0.02; kind.size && r < kind.size + 0.045; r += 0.016) {
      const count = Math.ceil(r * TAU / 0.016);
      for (let i = 0; i < count; i++) {
        const q = i / count * TAU, a = Math.cos(q) * r, b = Math.sin(q) * r;
        addPoint(part, place(0, 0, 0), place(a, b, -0.045), up, color, "blank");
      }
    }

    if (kind.trumpet) {
      // Which way, in the flower's own space, points back to the middle of the
      // bouquet. The tall tip goes there, so the open side faces out.
      const back = [-facing[0], 0, -facing[2]], dot = (v) => back[0] * v[0] + back[1] * v[1] + back[2] * v[2];
      const tip = Math.atan2(dot(front), dot(side));
      for (let s = 0; s <= 1; s += 0.034) {
        const flare = 0.020 + 0.125 * Math.pow(s, 1.9);
        const count = Math.ceil(flare * TAU / 0.011);
        for (let i = 0; i < count; i++) {
          const q = i / count * TAU, toTip = Math.cos(q - tip), peak = Math.pow(Math.max(0, toTip), 6);
          const r = flare * (1 + 0.20 * toTip * s + 0.30 * peak * s);
          const high = kind.trumpet * s * (0.86 + 0.22 * toTip * s + 0.18 * peak * s);
          const a = Math.cos(q), b = Math.sin(q);
          const bud = place(a * 0.018, b * 0.018, kind.trumpet * 0.7 * s);
          addPoint(part, bud, place(a * r, b * r, high), place(a, b, -0.25), s > 0.90 ? edge : color, "petal", 0,
            0.25 * (s - 0.5));
          addPoint(part, place(0, 0, 0), place(a * (r + 0.035), b * (r + 0.035), high * 1.10), up, color, "blank", 0, 0, 0.22);
        }
      }
      for (let h = 0.08; h < 0.25; h += 0.010) {
        for (let k = 0; k < 6; k++) {
          const a = Math.cos(k / 6 * TAU), b = Math.sin(k / 6 * TAU);
          addPoint(part, place(0, 0, 0.02), place(a * 0.015, b * 0.015, h), place(a, b, 0.5), COLOURS.spadix, "petal", 0, 0.3);
        }
      }
    }

    const shadow = PAINT.push(...(COLOURS[kindName] || COLOURS.rose).slice(2)) - 2, light = shadow + 1;
    for (const p of part.points) {
      if (p.ramp === RAMPS.blank) continue;
      p.paint = p.color === ink(edge) ? light : shadow;
      p.shine = !!kind.shine;
    }
  }

  // Where each bloom sits, and the curved stem that leads to it
  const NECK = -0.50;                                  // height where the paper is tied
  const heads = [];
  for (let i = 0; i < 3; i++) heads.push({ angle: i / 3 * TAU + 0.5, out: 0.22, y: 0.98 - 0.05 * i, face: 0.70 });
  for (let i = 0; i < 5; i++) heads.push({ angle: i / 5 * TAU, out: 0.47, y: 0.68 + 0.06 * (i % 2), face: 0.45 });
  for (let i = 0; i < 7; i++) heads.push({ angle: i / 7 * TAU + 0.4, out: 0.70, y: 0.32 + 0.08 * (i % 2), face: 0.30 });

  heads.forEach((head, i) => {
    const cx = Math.cos(head.angle), cz = Math.sin(head.angle);
    const from = [cx * 0.04, NECK, cz * 0.04];
    const bend = [cx * head.out * 0.45, 0.15, cz * head.out * 0.45];
    const to = [cx * head.out, head.y, cz * head.out];
    const stemAt = (t) => [0, 1, 2].map((k) =>         // a quadratic Bezier curve
      (1 - t) * (1 - t) * from[k] + 2 * (1 - t) * t * bend[k] + t * t * to[k]);

    const start = 1.0 + i * 0.25;

    const stem = makePart({ start, grow: 1.5 });
    for (let t = 0; t <= 1; t += 0.008) {
      const p = stemAt(t);
      addPoint(stem, p, p, [cx, 0.2, cz], COLOURS.stem, "stem", t);
      addPoint(stem, add(p, [cz, 0, -cx], 0.014), add(p, [cz, 0, -cx], 0.014), [cz, 0.2, -cx], COLOURS.stem, "stem", t);
    }

    const bloom = makePart({ start, grow: 1.5, bloom: 1.7, path: stemAt, sway: 0.012 });
    addFlower(bloom, CONFIG.flowers[i % CONFIG.flowers.length], [cx, head.face, cz]);
  });

  // --- Paper cone ----------------------------------------------------
  {
    const paper = makePart({ start: 0.1, grow: 1.6, bloom: 1.9, wait: 0.1 });
    for (let v = 0; v <= 1; v += 0.014) {
      const radius = mix(0.085, 0.50, Math.pow(v, 0.85));
      const count = Math.ceil(radius * TAU / 0.0135);
      for (let i = 0; i < count; i++) {
        const a = i / count * TAU;
        const fold = Math.cos(a * 9) * v;              // gentle pleats, deeper at the rim
        const r = radius * (1 + fold * 0.05);
        const y = NECK + v * 0.62 + fold * 0.035 * v;
        const open = [Math.cos(a) * r, y, Math.sin(a) * r];
        const bud = [Math.cos(a) * 0.06, y, Math.sin(a) * 0.06];
        const twist = Math.sin(a * 9) * 0.45 * v;
        addPoint(paper, bud, open,
          [Math.cos(a) - Math.sin(a) * twist, -0.45, Math.sin(a) + Math.cos(a) * twist],
          COLOURS.paper, "paper", v, v > 0.95 ? 0.40 : 0.12);
      }
    }
  }

  // --- Leaves around the rim -----------------------------------------
  for (let i = 0; i < 9; i++) {
    const a = (i + 0.5) / 9 * TAU, ca = Math.cos(a), sa = Math.sin(a);
    const leaf = makePart({ start: 1.7 + i * 0.12, grow: 0.2, bloom: 1.6, sway: 0.006 });
    const length = 0.38 + 0.05 * (i % 3), droop = 0.09 + 0.08 * (i % 2);
    for (let s = 0; s <= 1; s += 0.024) {
      const half = 0.125 * Math.sin(Math.PI * Math.pow(s, 0.75));
      const out = 0.40 + length * s, y = 0.05 + 0.20 * s - droop * 1.5 * s * s;
      for (let j = -8; j <= 8; j++) {
        const w = j / 8, t = w * half;
        addPoint(leaf, [ca * 0.4, 0.02, sa * 0.4],
          [ca * out - sa * t, y + Math.abs(w) * half * 0.35, sa * out + ca * t],
          [ca * (s - 0.3) + sa * w * 0.6, 1, sa * (s - 0.3) - ca * w * 0.6],
          COLOURS.leaf, "leaf", 0, j === 0 ? -0.35 : -0.08);
      }
    }
  }

  // --- Tiny filler flowers between the blooms ------------------------
  {
    const filler = makePart({ start: 4.4, grow: 1.6 });
    for (let i = 0; i < 90; i++) {
      const a = random(0, TAU), h = random(0.1, 1);
      const r = 0.80 * Math.sqrt(1 - h * h * 0.9);
      const p = [Math.cos(a) * r, 0.18 + h * 0.86, Math.sin(a) * r];
      addPoint(filler, p, p, [0, 1, 0.3], COLOURS.filler, "filler", i / 90, random(-0.5, 0.3));
    }
  }

  // --- Ribbon and the ends of the stems ------------------------------
  {
    const ribbon = makePart({ start: 1.5, grow: 0.7, bloom: 0.9 });
    const knot = [0, NECK + 0.02, 0.10];
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * TAU;
      for (const y of [-0.015, 0.015, 0.045]) {
        const p = [Math.cos(a) * 0.112, NECK + y, Math.sin(a) * 0.112];
        addPoint(ribbon, p, p, [Math.cos(a), 0.3, Math.sin(a)], COLOURS.ribbon, "ribbon", i / 90, 0.15);
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 70; i++) {                   // two loops
        const a = i / 70 * TAU;
        for (let k = 0.45; k <= 1; k += 0.11) {
          const p = [knot[0] + s * (0.10 - 0.10 * Math.cos(a)) * k,
                     knot[1] + (0.065 * Math.sin(a) + 0.03 * (1 - Math.cos(a)) / 2) * k, knot[2] + 0.02];
          addPoint(ribbon, knot, p, [s * 0.2, 0.5 * Math.sin(a), 1], COLOURS.ribbon, "ribbon", 0.6);
        }
      }
      for (let t = 0; t <= 1; t += 0.03) {             // two tails
        for (const dx of [-0.012, 0.004, 0.02]) {
          addPoint(ribbon, knot,
            [s * (0.02 + 0.10 * t) + dx, knot[1] - 0.25 * t, knot[2] + 0.02 + 0.02 * Math.sin(t * 6)],
            [0, 0.3, 1], COLOURS.ribbon, "ribbon", 0.7);
        }
      }
    }

    const ends = makePart({ start: 0.3, grow: 1 });
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.2, r = i % 2 ? 0.055 : 0.035;
      for (let t = 0; t <= 1; t += 0.02) {
        const spread = r * (1 + t * 0.35);
        const p = [Math.cos(a) * spread, NECK - t * 0.42, Math.sin(a) * spread];
        addPoint(ends, p, p, [Math.cos(a), 0.2, Math.sin(a)], COLOURS.stem, "stem", t, 0.1);
      }
    }
  }

  /* ------------------------------------------------------------------
     4. THE SCREEN - a grid of characters on a canvas
     ------------------------------------------------------------------ */
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const messageBox = document.getElementById("message");
  const halo = document.createElement("canvas");       // a tiny copy, used for the glow
  const haloCtx = halo.getContext("2d");
  const FONT = getComputedStyle(document.documentElement).getPropertyValue("--mono") || "monospace";

  let cols, rows, cellW, cellH, scale, originX, originY;
  let rexTop, horizon, shore, sunX, sunR;              // where the scene sits, in pixels or rows
  let chars, colours, depth, shine, paint, pixels = 1;
  let quietTop, quietHalf;                             // keeps shells away from the message

  function resize() {
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = pixels = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    halo.width = Math.ceil(W / 7);
    halo.height = Math.ceil(H / 7);

    // How many pixels one unit of the model takes, so it all fits
    const foot = messageBox.offsetHeight + 40;         // room for the message
    scale = Math.min((H - foot) / 2.46, W / 2.24);
    const fontSize = Math.max(6.5, scale / CONFIG.detail);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `600 ${fontSize}px ${FONT}`;
    ctx.textBaseline = "top";
    cellW = ctx.measureText("M").width;
    cellH = fontSize * 1.04;
    cols = Math.ceil(W / cellW);
    rows = Math.ceil(H / cellH);

    const height = 2.08 * scale + (REX.length - HAND.row) * cellH;
    originX = W / 2;
    originY = (H - foot - height) * 0.6 + 1.30 * scale;  // screen height of y = 0
    rexTop = Math.round((originY + 0.78 * scale) / cellH) - HAND.row;
    
    horizon = Math.round((originY + 0.58 * scale) / cellH);
    shore = rexTop + REX.length - 3;
    sunX = originX + scale * 0.30;
    sunR = scale * 0.46;
    const page = document.body.style;
    page.setProperty("--horizon", `${horizon * cellH}px`);
    page.setProperty("--shore", `${shore * cellH}px`);
    page.setProperty("--sun", `${sunX}px`);
    quietTop = messageBox.offsetTop - 12;
    quietHalf = messageBox.offsetWidth / 2 + 16;

    chars = new Array(cols * rows);
    colours = new Uint16Array(cols * rows);
    depth = new Float32Array(cols * rows);
    shine = new Uint8Array(cols * rows);
    paint = new Uint8Array(cols * rows);
  }

  // Put one character in the grid, unless something nearer is already there
  function print(col, row, char, z, colour, light, shines = false, backing = 1) {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return;
    const i = row * cols + col;
    if (z <= depth[i]) return;
    depth[i] = z;
    chars[i] = char;
    shine[i] = shines ? 1 : 0;
    if (backing) paint[i] = z > 8 && z < 55 ? backing : 0;     // 0 keeps what is there
    colours[i] = colour + Math.round(clamp(light) * (SHADES - 1));
  }

  /* ------------------------------------------------------------------
     5. DRAWING THE 3D PARTS
     ------------------------------------------------------------------ */
  const LIGHT = unit([0.60, 0.50, 0.65]);              // from the right, where the sun is
  const CAMERA = 5;                                    // distance from the bouquet
  const TILT = 0.30;                                   // looking down a little
  const cosT = Math.cos(TILT), sinT = Math.sin(TILT);

  function drawPart(part, time, yaw) {
    const age = time - part.start;
    if (age <= 0) return;
    const grown = easeOut(age / part.grow);
    const opened = pop((age - part.grow * part.wait) / part.bloom);
    const at = part.path ? part.path(grown) : [0, 0, 0];
    const sway = part.sway * Math.sin(time * 1.3 + part.phase);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

    for (const p of part.points) {
      if (p.reveal > grown) continue;

      // from bud to open
      const x = at[0] + p.bx + (p.x - p.bx) * opened + sway;
      const y = at[1] + p.by + (p.y - p.by) * opened;
      const z = at[2] + p.bz + (p.z - p.bz) * opened + sway;

      // turn around the y axis, then tilt towards the viewer
      const x1 = x * cosY + z * sinY, z1 = z * cosY - x * sinY;
      const y2 = y * cosT - z1 * sinT, z2 = y * sinT + z1 * cosT;

      // things further away look smaller
      const near = CAMERA / (CAMERA - z2);
      const col = Math.floor((originX + x1 * near * scale) / cellW);
      const row = Math.floor((originY - y2 * near * scale) / cellH);

      // the same turn for the normal, then light it
      const nx = p.nx * cosY + p.nz * sinY, nz1 = p.nz * cosY - p.nx * sinY;
      const ny = p.ny * cosT - nz1 * sinT, nz = p.ny * sinT + nz1 * cosT;
      const face = nz < 0 ? -1 : 1;                    // seen from behind: flip it
      const lit = Math.max(0, face * (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]));
      const light = clamp((0.30 + 0.72 * lit + p.tone) * (0.74 + 0.36 * z2) * (face < 0 ? 0.85 : 1));

      print(col, row, p.ramp[Math.min(p.ramp.length - 1, Math.floor(light * p.ramp.length))],
        z2 + 10 - p.behind, p.color, 0.25 + 0.80 * light, p.shine, p.paint);
    }
  }

  /* ------------------------------------------------------------------
     6. THE T-REX, THE SUN, THE SEA, THE FLOATING THINGS AND THE MESSAGE
     ------------------------------------------------------------------ */
  // What is painted behind each kind of character on the T-rex
  const SKIN = PAINT.length;
  PAINT.push(COLOURS.skin, COLOURS.tummy, "#07140c", COLOURS.blush, COLOURS.mouth);
  const REX_INKS = {
    ":": [ink(COLOURS.rex), 0.80, SKIN], "=": [ink(COLOURS.belly), 1, SKIN + 1], "'": [ink(COLOURS.rex), 0, SKIN],
    "@": [ink(COLOURS.cheek), 1, SKIN + 3], "V": [ink(COLOURS.teeth), 1, SKIN + 4], "w": [ink(COLOURS.teeth), 0, SKIN + 4],
    "o": [ink(COLOURS.teeth), 1, SKIN + 2], "O": [ink(COLOURS.teeth), 0, SKIN + 2],
  };

  const OUTLINE = [ink(COLOURS.outline), 1];

  function drawRex(time) {
    const left = Math.round(originX / cellW) - 1 - HAND.col;
    const shown = Math.floor((time - 0.2) * 12);       // appears line by line
    const blink = time % 3.7 < 0.16;
    const eye = (r, c) => "oO".includes((REX[r] || "")[c] || " ");
    REX.slice(0, Math.max(0, shown)).forEach((line, r) => {
      [...line].forEach((char, c) => {
        if (char === " ") return;
        // big eyes: the "o" is the sparkle, each "O" is dark. A blink closes them.
        if (blink && eye(r, c)) char = eye(r + 1, c) ? ":" : "-";
        const inside = char !== "'" || (line[c - 1] === ":" && line[c + 1] === ":");    // the nostril
        const [colour, light, backing] = (inside && REX_INKS[char]) || OUTLINE;
        print(left + c, rexTop + r, "Ow".includes(char) ? " " : char, 50, colour, light, false, backing);
      });
    });
  }

  const SUN = ink(COLOURS.sun), FOAM = ink(COLOURS.foam), SAND = ink(COLOURS.sand), GULL = ink(COLOURS.gull);
  const SEA = COLOURS.sea.map(ink);

  function drawSun(time) {
    const ramp = RAMPS.sun, y = horizon * cellH, up = clamp(time / 2);
    for (let row = Math.floor((y - sunR) / cellH); row < horizon; row++) {
      for (let col = Math.floor((sunX - sunR) / cellW); col <= (sunX + sunR) / cellW; col++) {
        const u = ((col + 0.5) * cellW - sunX) / sunR, v = ((row + 0.5) * cellH - y) / sunR, d = u * u + v * v;
        if (d > 1) continue;
        const light = (1 - 0.45 * d) * up;
        print(col, row, ramp[Math.min(ramp.length - 1, Math.floor(light * ramp.length))], 2, SUN, light);
      }
    }
  }

  function drawSea(time) {
    const t = time * CONFIG.waves;
    const tide = 1.7 * Math.sin(t * 0.7);              // the edge washes up and slides back
    for (let col = 0; col < cols; col++) {
      const edge = shore + tide + 0.9 * Math.sin(col * 0.09 + t * 0.35) + 0.6 * Math.sin(col * 0.23 - t * 0.5);
      const fromSun = Math.abs((col + 0.5) * cellW - sunX) / sunR;

      for (let row = horizon; row < rows; row++) {
        if (row < edge - 0.5) {
          const near = clamp((row - horizon) / (shore - horizon));     // 0 far away, 1 at your feet
          const ripple = Math.sin(col * mix(0.85, 0.26, near) + t * mix(0.6, 1.7, near) * (row % 2 ? 1 : -0.7)
            + 2.4 * Math.sin(row * 1.7 + t * 0.3));
          const swell = Math.sin(Math.pow(near, 0.6) * 15 - t * 1.6 + col * 0.02);   // rolls towards the beach
          const wave = 0.65 * ripple + 0.45 * swell;

          // the path of light under the sun
          const path = fromSun / (0.45 + 0.75 * near);
          if (path < 1 && Math.sin(col * 1.3 + t * 2.6 + row * 2.1) + 0.8 * ripple > path * 1.6 - 0.5) {
            print(col, row, ripple > 0.3 ? "=" : "~", 3, SUN, 1 - 0.45 * path);
          } else if (wave > 0.05) {
            const colour = SEA[Math.min(SEA.length - 1, Math.floor(near * SEA.length))];
            print(col, row, wave > 0.70 ? "=" : wave > 0.35 ? "~" : "-", 3, colour, 0.25 + 0.75 * wave);
          }
        } else if (row < edge + 0.5) {                 // foam
          print(col, row, "~o~~.~-~"[(col * 7 + Math.floor(t * 2)) % 8], 3, FOAM, 0.75 + 0.25 * Math.sin(col * 0.5 + t));
        } else if (row < edge + 1.5) {                 // the wet bit it leaves behind
          if ((col * 13 + row * 7) % 5 < 2) print(col, row, ".", 3, FOAM, 0.15);
        } else {                                       // dry sand, with a few shells and starfish
          const grain = (col * 7919 + row * 104729 + col * row * 31) % 997;
          if (row * cellH > quietTop && Math.abs(col * cellW - originX) < quietHalf) continue;
          if (grain < 46) print(col, row, grain < 30 ? "." : ",", 3, SAND, 0.15 + grain / 120);
          else if (grain < 50) print(col, row, grain < 48 ? "*" : "@", 3, grain < 48 ? REX_INKS["@"][0] : FOAM, 0.6);
        }
      }
    }
  }

  function drawGulls(time) {
    for (let i = 0; i < 4; i++) {
      const x = ((time * (0.012 + 0.004 * i) + i * 0.29 + 0.06) % 1.1) * cols;
      const y = horizon * (0.16 + 0.17 * i) + Math.sin(time * 0.6 + i * 2) * 1.2;
      const wings = Math.sin(time * 5 + i * 1.7) > 0 ? "\\v/" : "-v-";
      [...wings].forEach((char, c) => print(Math.floor(x) + c, Math.round(y), char, 4, GULL, 0.8 * clamp(time - 3)));
    }
  }

  const floating = [];
  for (const kind of FLOATERS) {
    for (let i = 0; i < kind.count; i++) {
      floating.push({
        art: kind.art, x: Math.random(), y: Math.random(),
        rise: kind.rise * random(0.7, 1.3),
        phase: random(0, TAU), appear: 4.5 + random(0, 3.5),
        color: ink(COLOURS.floating[Math.floor(Math.random() * COLOURS.floating.length)]),
      });
    }
  }
  const taps = [];                                     // hearts from a click or tap

  function drawArt(art, x, y, color, light) {
    const col = Math.round(x / cellW - art[0].length / 2), row = Math.round(y / cellH);
    art.forEach((line, r) => [...line].forEach((char, c) => {
      if (char !== " ") print(col + c, row + r, char, 4, color, light);
    }));
  }

  function drawFloating(time, dt) {
    const W = window.innerWidth, H = window.innerHeight;
    const clearWidth = messageBox.offsetWidth / 2 + 24, clearTop = messageBox.offsetTop - 4 * cellH;
    for (const f of floating) {
      f.y -= f.rise * dt;
      if (f.y < -0.08) { f.y = 1.02; f.x = Math.random(); }
      if (f.y > 1.04) { f.y = -0.04; f.x = Math.random(); }
      const visible = clamp(time - f.appear);
      if (!visible) continue;
      if (f.y * H > clearTop && Math.abs(f.x * W - W / 2) < clearWidth) continue;   // keep the message readable
      const twinkle = 0.65 + 0.35 * Math.sin(time * 1.8 + f.phase);
      const drift = Math.sin(time * 0.5 + f.phase) * 0.012;
      drawArt(f.art, (f.x + drift) * W, f.y * H, f.color, twinkle * visible);
    }
    for (let i = taps.length - 1; i >= 0; i--) {
      const h = taps[i];
      h.life -= dt;
      if (h.life <= 0) { taps.splice(i, 1); continue; }
      h.x += h.vx * dt; h.y += h.vy * dt; h.vy -= 20 * dt;
      const col = Math.round(h.x / cellW), row = Math.round(h.y / cellH);
      print(col, row, "<", 60, h.color, h.life);
      print(col + 1, row, "3", 60, h.color, h.life);
    }
  }

  // Split the message into letters, so each one can glow its own blue
  const words = messageBox.textContent.trim().replace(/\s+/g, " ");
  messageBox.textContent = "";
  const split = (text) => (window.Intl && Intl.Segmenter   // keeps emoji in one piece
    ? Array.from(new Intl.Segmenter().segment(text), (piece) => piece.segment) : [...text]);
  const letters = [];
  words.split(" ").forEach((text, w) => {
    const word = document.createElement("span");
    word.className = "word";
    for (const char of split(text)) {
      const letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = char;
      letter.style.animationDelay = `${-letters.length * 0.35}s, ${-letters.length * 0.16}s`;
      word.append(letter);
      letters.push(letter);
    }
    messageBox.append(w ? " " : "", word);
  });
  function typeMessage(time) {
    const count = Math.floor((time - 6) * 16);
    letters.forEach((letter, i) => letter.classList.toggle("on", i < count));
  }

  /* ------------------------------------------------------------------
     7. DRAG TO SPIN, TAP FOR HEARTS
     ------------------------------------------------------------------ */
  let yaw = 0.3, push = 0, drag = null;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, moved: 0 };
    push = 0;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx);
    yaw += dx * 0.008;
    push = dx * 0.25;                                  // keeps turning after you let go
  });
  canvas.addEventListener("pointerup", (e) => {
    if (drag && drag.moved < 6) {
      for (let i = 0; i < 10; i++) {
        taps.push({
          x: e.clientX, y: e.clientY, vx: random(-90, 90), vy: random(-130, -10),
          life: random(0.9, 1.8), color: ink(COLOURS.floating[i % COLOURS.floating.length]),
        });
      }
    }
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => { drag = null; });

  /* ------------------------------------------------------------------
     8. THE LOOP - runs about 30 times a second
     ------------------------------------------------------------------ */
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = calm ? 30 : 0;                            // calm: skip straight to the full bouquet
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!calm) time += dt;

    if (!drag) yaw += ((calm ? 0 : CONFIG.spinSpeed) + push) * dt;
    push *= Math.pow(0.08, dt);

    // 1. empty the grid
    chars.fill("");
    depth.fill(0);
    shine.fill(0);
    paint.fill(0);

    // 2. print everything into it
    for (const part of parts) drawPart(part, time, yaw);
    drawSun(time);
    drawSea(time);
    drawGulls(time);
    drawRex(time);
    drawFloating(time, calm ? 0 : dt);
    typeMessage(time);

    // 3. copy the grid to the canvas, one run of the same colour at a time
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // paint behind the flowers and the T-rex, so they stand out from the sky
    const snap = (v) => Math.round(v * pixels) / pixels;
    for (let r = 0; r < rows; r++) {
      const top = snap(r * cellH), bottom = snap((r + 1) * cellH);
      for (let c = 0, end; c < cols; c = end) {
        const kind = paint[r * cols + c];
        for (end = c + 1; end < cols && paint[r * cols + end] === kind;) end++;
        if (!kind) continue;
        ctx.fillStyle = PAINT[kind];
        ctx.fillRect(snap(c * cellW), top, snap(end * cellW) - snap(c * cellW), bottom - top);
      }
    }
    for (let r = 0; r < rows; r++) {
      let c = 0;
      while (c < cols) {
        const i = r * cols + c;
        if (!chars[i]) { c++; continue; }
        let run = chars[i], end = c + 1;
        while (end < cols && chars[r * cols + end] && colours[r * cols + end] === colours[i]) {
          run += chars[r * cols + end++];
        }
        ctx.fillStyle = inks[colours[i]];
        ctx.fillText(run, c * cellW, r * cellH);
        c = end;
      }
    }

    // 4. the glow: shrink the picture, then add it back on top, blurred by the stretch
    if (CONFIG.glow) {
      haloCtx.clearRect(0, 0, halo.width, halo.height);
      haloCtx.imageSmoothingQuality = "high";
      haloCtx.drawImage(canvas, 0, 0, halo.width, halo.height);
      haloCtx.fillStyle = `rgba(255, 24, 48, ${0.55 + 0.20 * Math.sin(time * 1.6)})`;   // the roses pulse
      for (let i = 0; i < shine.length; i++) {
        if (shine[i]) haloCtx.fillRect((i % cols) * cellW / 7, Math.floor(i / cols) * cellH / 7, cellW / 7 + 0.4, cellH / 7 + 0.4);
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = CONFIG.glow;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(halo, 0, 0, window.innerWidth, window.innerHeight);
      ctx.restore();
    }
  }

  window.addEventListener("resize", resize);
  resize();
  if (document.fonts) document.fonts.ready.then(resize);   // the message may change height
  requestAnimationFrame(frame);
})();
