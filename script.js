const root = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

// localStorage kann im privaten Modus fehlen oder werfen
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/* ---- Texte, die erst durch JavaScript entstehen. Alles andere steht in index.html. ---- */

const strings = {
  en: {
    langButton: "DE",
    langLabel: "Auf Deutsch umschalten",
    toLight: "Switch to light mode",
    toDark: "Switch to dark mode",
    roles: ["Computer science student", "Driverless team, Bremergy", "Chess player", "Building chess-coach"],
    strap: "LEANDRO PAOLICELLI ✦ BREMEN ✦ ",
    board: "Chess board, seen from Black’s side",
    empty: "empty",
    names: { K: "king", R: "rook", B: "bishop", P: "pawn" },
    white: "white",
    black: "black",
    start: "From one of my blitz games, February 2024. I had Black. Your move.",
    hint1: "The white king can’t go forward. Which piece can stop it from going sideways?",
    hint2: "The king is trapped. Check it along the first rank.",
    wrong1: "Legal, but not mate in two. Try another move.",
    wrong2: "Legal, but not mate. Try another move.",
    reply: "Rd7, exactly. White’s only legal move is Kf1. Now finish it.",
    solved: "Rd1 is mate. That’s how the game ended, too.",
  },
  de: {
    langButton: "EN",
    langLabel: "Switch to English",
    toLight: "Zum hellen Modus wechseln",
    toDark: "Zum dunklen Modus wechseln",
    roles: ["Informatikstudent", "Driverless-Team, Bremergy", "Schachspieler", "Baut an chess-coach"],
    strap: "LEANDRO PAOLICELLI ✦ BREMEN ✦ ",
    board: "Schachbrett aus Sicht von Schwarz",
    empty: "leer",
    names: { K: "König", R: "Turm", B: "Läufer", P: "Bauer" },
    white: "Weiß",
    black: "Schwarz",
    start: "Aus einer Blitzpartie von mir, Februar 2024. Ich hatte Schwarz. Du bist dran.",
    hint1: "Der weiße König kommt nicht nach vorn. Welche Figur kann ihm den Weg zur Seite nehmen?",
    hint2: "Der König kommt nicht mehr weg. Gib ihm auf der Grundreihe Schach.",
    wrong1: "Erlaubt, aber damit ist es kein Matt in zwei. Probier einen anderen Zug.",
    wrong2: "Erlaubt, aber kein Matt. Probier einen anderen Zug.",
    reply: "Td7, genau. Weiß hat nur noch Kf1. Jetzt mach es zu Ende.",
    solved: "Td1 ist matt. So ging auch die Partie zu Ende.",
  },
};

/* ---- Sprache: Standard Englisch ---- */

let lang = store.get("lang") === "de" ? "de" : "en";
const langToggle = document.getElementById("lang-toggle");

function applyLang() {
  const t = strings[lang];
  root.lang = lang;
  document.querySelectorAll("[data-de]").forEach((el) => {
    el.dataset.en ??= el.textContent.trim().replace(/\s+/g, " ");
    el.textContent = el.dataset[lang];
  });
  document.querySelectorAll("[data-de-alt]").forEach((el) => {
    el.dataset.enAlt ??= el.alt;
    el.alt = el.dataset[`${lang}Alt`];
  });
  document.querySelectorAll("[data-de-label]").forEach((el) => {
    el.dataset.enLabel ??= el.getAttribute("aria-label");
    el.setAttribute("aria-label", el.dataset[`${lang}Label`]);
  });
  langToggle.textContent = t.langButton;
  langToggle.setAttribute("aria-label", t.langLabel);
  langToggle.lang = lang === "en" ? "de" : "en";
  showTheme();
  splitWords();
  startRoles();
  tickClock();
  drawBoard();
}

langToggle.addEventListener("click", () => {
  lang = lang === "en" ? "de" : "en";
  store.set("lang", lang);
  applyLang();
});

/* ---- Hell und dunkel: Standard dunkel ---- */

const themeToggle = document.getElementById("theme-toggle");

const isDark = () => root.dataset.theme !== "light";

function showTheme() {
  themeToggle.setAttribute("aria-label", strings[lang][isDark() ? "toLight" : "toDark"]);
}

themeToggle.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  store.set("theme", root.dataset.theme);
  showTheme();
});

/* ---- Menü ---- */

const menu = document.getElementById("menu");
const menuToggle = document.getElementById("menu-toggle");

function setMenu(open) {
  menu.hidden = !open;
  menu.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  root.classList.toggle("menu-open", open);
  if (open) menu.querySelector("a").focus();
}

menuToggle.addEventListener("click", () => setMenu(menu.hidden));
menu.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !menu.hidden) {
    setMenu(false);
    menuToggle.focus();
  }
});

/* ---- Rolle unter dem Namen, Buchstabe für Buchstabe ---- */

const roleEl = document.getElementById("role");
let roleTimer;

function startRoles() {
  clearTimeout(roleTimer);
  const roles = strings[lang].roles;
  let index = 0;
  let shown = roles[0].length;
  let deleting = false;
  roleEl.textContent = roles[0];

  if (reduceMotion.matches) {
    const swap = () => {
      index = (index + 1) % roles.length;
      roleEl.textContent = roles[index];
      roleTimer = setTimeout(swap, 2600);
    };
    roleTimer = setTimeout(swap, 2600);
    return;
  }

  const tick = () => {
    const word = roles[index];
    if (deleting) {
      shown--;
      if (shown === 0) {
        deleting = false;
        index = (index + 1) % roles.length;
      }
    } else if (shown < word.length) {
      shown++;
    } else {
      deleting = true;
      roleTimer = setTimeout(tick, 2200);
      return;
    }
    roleEl.textContent = roles[index].slice(0, shown) || "​";
    roleTimer = setTimeout(tick, deleting ? 35 : 70);
  };
  roleTimer = setTimeout(tick, 2200);
}

/* ---- Über mich: Wörter leuchten beim Scrollen auf ---- */

const statement = document.querySelector(".statement");
let words = [];

function splitWords() {
  statement.querySelectorAll(".words").forEach((el) => {
    const text = el.textContent.trim();
    el.textContent = "";
    text.split(/\s+/).forEach((word, i) => {
      if (i) el.append(" ");
      const span = document.createElement("span");
      span.className = "w";
      span.textContent = word;
      el.append(span);
    });
  });
  words = [...statement.querySelectorAll(".w")];
  updateWords();
}

function updateWords() {
  const rect = statement.getBoundingClientRect();
  const progress = reduceMotion.matches
    ? 1
    : clamp((innerHeight * 0.85 - rect.top) / (rect.height + innerHeight * 0.35), 0, 1);
  const lit = Math.round(progress * words.length);
  words.forEach((word, i) => word.classList.toggle("lit", i < lit));
}

/* ---- Werdegang: seitlich scrollen, solange der Abschnitt steht ---- */

const exp = document.querySelector(".exp");
const expSticky = exp.querySelector(".exp-sticky");
const expTrack = exp.querySelector(".exp-track");
const wide = matchMedia("(min-width: 900px)");
let expDistance = 0;

function layoutExp() {
  const on = wide.matches && !reduceMotion.matches;
  exp.classList.toggle("horizontal", on);
  if (!on) {
    exp.style.height = "";
    expTrack.style.transform = "";
    expDistance = 0;
    return;
  }
  const style = getComputedStyle(expSticky);
  const inner = expSticky.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  expDistance = Math.max(0, expTrack.scrollWidth - inner);
  exp.style.height = `${innerHeight + expDistance}px`;
  updateExp();
}

function updateExp() {
  if (!expDistance) return;
  const progress = clamp(-exp.getBoundingClientRect().top / expDistance, 0, 1);
  expTrack.style.transform = `translate3d(${-progress * expDistance}px, 0, 0)`;
  exp.style.setProperty("--p", progress.toFixed(4));
}

wide.addEventListener("change", layoutExp);
reduceMotion.addEventListener("change", layoutExp);

/* ---- Scrollen ---- */

let scrollQueued = false;
addEventListener(
  "scroll",
  () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      updateWords();
      updateExp();
    });
  },
  { passive: true },
);

addEventListener("resize", () => {
  layoutExp();
  updateWords();
});

// Einblenden, sobald etwas ins Bild kommt
document.querySelectorAll(".section-head, .project-visual").forEach((el) => el.classList.add("reveal"));
const revealer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      revealer.unobserve(entry.target);
    });
  },
  { rootMargin: "0px 0px -8% 0px" },
);
document.querySelectorAll(".reveal").forEach((el) => revealer.observe(el));

/* ---- Uhr im Kontaktbereich, Bremer Zeit ---- */

const clock = document.getElementById("clock");

function tickClock() {
  clock.textContent = new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  }).format(new Date());
}
setInterval(tickClock, 1000);
document.getElementById("year").textContent = new Date().getFullYear();

/* ---- Detailansichten ---- */

document.querySelectorAll("[data-more]").forEach((button) => {
  button.addEventListener("click", () => document.getElementById(`more-${button.dataset.more}`).showModal());
});

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    // Klick neben das Fenster trifft den dialog selbst
    if (event.target === dialog || event.target.closest("[data-close]")) dialog.close();
  });
  dialog.addEventListener("close", () => (dialog.scrollTop = 0));
});

/* ---- Namensschild am Band ----
   Das Band ist eine Kette aus Punkten (Verlet-Integration), das Schild hängt als starrer Stab
   aus zwei Punkten daran: oben die Klemme, unten die Unterkante. Ziehen verschiebt den
   gegriffenen Punkt des Schilds, beim Loslassen schwingt alles mit der letzten Geschwindigkeit weiter. */

const lanyard = document.getElementById("lanyard");
const badge = document.getElementById("badge");
const strapPath = document.getElementById("strap-path");
const strapText = document.getElementById("strap-text");
let STRAP_TOP = 140; // so weit reicht das SVG über das Feld nach oben, siehe --strap-top in style.css
const SEGMENTS = 14;
const GRAVITY = 0.55;

let rope = [];
let tail; // Unterkante des Schilds
let segment = 0;
let badgeW = 0;
let badgeH = 0;
let grab = null; // { f, x, y }: Anteil entlang des Schilds und Zielpunkt
let running = false;
let quiet = 0;
let maxReach = 0;

function point(x, y) {
  return { x, y, px: x, py: y };
}

function setUpLanyard(swing) {
  const w = lanyard.clientWidth;
  const h = lanyard.clientHeight;
  lanyardWidth = w;
  STRAP_TOP = parseFloat(getComputedStyle(lanyard).getPropertyValue("--strap-top")) || 140;
  badgeW = badge.offsetWidth;
  badgeH = badge.offsetHeight;
  const anchorX = w * 0.5;
  const anchorY = -STRAP_TOP;
  const visible = clamp(h - badgeH - 60, 50, 240);
  const length = visible + STRAP_TOP;
  segment = length / SEGMENTS;
  maxReach = length + badgeH;

  rope = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const share = i / SEGMENTS;
    // Zum Start seitlich ausgelenkt, dann pendelt es sich ein
    const offset = swing ? share * share * Math.min(160, w * 0.22) : 0;
    rope.push(point(anchorX + offset, anchorY + share * length));
  }
  const end = rope[SEGMENTS];
  tail = point(end.x + (swing ? 40 : 0), end.y + badgeH);
  wake();
}

function integrate(p) {
  // Begrenzt, damit ein schneller Wurf das Schild nicht aus dem Bild schleudert
  const vx = clamp((p.x - p.px) * 0.985, -28, 28);
  const vy = clamp((p.y - p.py) * 0.985, -28, 28);
  p.px = p.x;
  p.py = p.y;
  p.x += vx;
  p.y += vy + GRAVITY;
}

function pull(a, b, length, weightA, rigid) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  if (!rigid && dist <= length) return; // ein Band lässt sich stauchen, aber nicht dehnen
  const diff = (dist - length) / dist;
  a.x += dx * diff * weightA;
  a.y += dy * diff * weightA;
  b.x -= dx * diff * (1 - weightA);
  b.y -= dy * diff * (1 - weightA);
}

function stepLanyard() {
  const end = rope[SEGMENTS];
  for (let i = 1; i <= SEGMENTS; i++) integrate(rope[i]);
  integrate(tail);

  for (let k = 0; k < 18; k++) {
    for (let i = 0; i < SEGMENTS; i++) {
      // Der Aufhängepunkt bewegt sich nie, das Schild ist schwerer als das Band
      const weight = i === 0 ? 0 : i + 1 === SEGMENTS ? 0.85 : 0.5;
      pull(rope[i], rope[i + 1], segment, weight, false);
    }
    pull(end, tail, badgeH, 0.5, true);
    if (grab) {
      const gx = end.x + (tail.x - end.x) * grab.f;
      const gy = end.y + (tail.y - end.y) * grab.f;
      const dx = grab.x - gx;
      const dy = grab.y - gy;
      end.x += dx;
      end.y += dy;
      tail.x += dx;
      tail.y += dy;
    }
  }
}

function drawLanyard() {
  const end = rope[SEGMENTS];
  const angle = -Math.atan2(tail.x - end.x, tail.y - end.y);
  badge.style.transform = `translate(${end.x - badgeW / 2}px, ${end.y}px) rotate(${angle}rad)`;

  // Weiche Kurve durch die Punkte, bis kurz unter die Klemme
  let d = `M${rope[0].x.toFixed(1)} ${(rope[0].y + STRAP_TOP).toFixed(1)}`;
  for (let i = 1; i < SEGMENTS; i++) {
    const a = rope[i];
    const b = rope[i + 1];
    d += ` Q${a.x.toFixed(1)} ${(a.y + STRAP_TOP).toFixed(1)} ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2 + STRAP_TOP).toFixed(1)}`;
  }
  d += ` L${end.x.toFixed(1)} ${(end.y + STRAP_TOP - 4).toFixed(1)}`;
  strapPath.setAttribute("d", d);
}

function frame() {
  stepLanyard();
  drawLanyard();
  const motion = rope.reduce((sum, p) => sum + Math.abs(p.x - p.px) + Math.abs(p.y - p.py), 0) +
    Math.abs(tail.x - tail.px) + Math.abs(tail.y - tail.py);
  quiet = motion < 0.08 && !grab ? quiet + 1 : 0;
  if (quiet > 45) {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
}

function wake() {
  quiet = 0;
  if (running) return;
  running = true;
  requestAnimationFrame(frame);
}

function localPoint(event) {
  const rect = lanyard.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function aim(event) {
  const p = localPoint(event);
  // Nicht weiter ziehen, als Band und Schild lang sind
  const ax = rope[0].x;
  const ay = rope[0].y;
  const reach = maxReach * 0.98;
  const dist = Math.hypot(p.x - ax, p.y - ay);
  if (dist > reach) {
    p.x = ax + ((p.x - ax) / dist) * reach;
    p.y = ay + ((p.y - ay) / dist) * reach;
  }
  grab.x = p.x;
  grab.y = p.y;
}

badge.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  badge.setPointerCapture(event.pointerId);
  const p = localPoint(event);
  const end = rope[SEGMENTS];
  const ux = tail.x - end.x;
  const uy = tail.y - end.y;
  const f = clamp(((p.x - end.x) * ux + (p.y - end.y) * uy) / (badgeH * badgeH), 0.05, 0.95);
  grab = { f, x: p.x, y: p.y };
  badge.classList.add("dragging");
  lanyard.classList.add("touched");
  wake();
});

badge.addEventListener("pointermove", (event) => {
  if (!grab) return;
  aim(event);
  wake();
});

function letGo() {
  grab = null;
  badge.classList.remove("dragging");
}
badge.addEventListener("pointerup", letGo);
badge.addEventListener("pointercancel", letGo);
badge.addEventListener("lostpointercapture", letGo);

function fillStrap() {
  strapText.textContent = strings[lang].strap.repeat(8);
}

let lanyardWidth = 0;
new ResizeObserver(() => {
  // Nur bei echter Größenänderung neu aufhängen, nicht bei jedem Scrollen auf dem Handy
  if (Math.abs(lanyard.clientWidth - lanyardWidth) < 2 && rope.length) return;
  lanyardWidth = lanyard.clientWidth;
  setUpLanyard(false);
}).observe(lanyard);

/* ---- Schachaufgabe ----
   Stellung: 8/p5r1/Pk5p/2b1p2P/8/5p2/5P2/4K3, Schwarz am Zug.
   Lösung: 1… Td7 2. Kf1 (einziger Zug) Td1#
   Die legalen Züge sind vorberechnet, deshalb braucht die Seite keine Schachbibliothek. */

const startPieces = {
  e1: "wK", f2: "wP", a6: "wP", h5: "wP",
  b6: "bK", g7: "bR", c5: "bB", a7: "bP", h6: "bP", e5: "bP", f3: "bP",
};

const otherMoves = {
  b6: "c7 c6 a6 b5 a5",
  c5: "f8 e7 d6 d4 b4 e3 a3 f2",
  e5: "e4",
};

const steps = [
  { legal: { g7: "g8 h7 f7 e7 d7 c7 b7 g6 g5 g4 g3 g2 g1", ...otherMoves }, from: "g7", to: "d7" },
  { legal: { d7: "d8 h7 g7 f7 e7 c7 b7 d6 d5 d4 d3 d2 d1", ...otherMoves }, from: "d7", to: "d1" },
];

const shapes = {
  P: "M22.5 9a5.5 5.5 0 0 0-3.6 9.7c-3 1.7-4.6 4.4-4.6 7.3h4.2c-.5 4-2.6 6.8-6.5 9V39h21v-4c-3.9-2.2-6-5-6.5-9h4.2c0-2.9-1.6-5.6-4.6-7.3A5.5 5.5 0 0 0 22.5 9z",
  R: "M11 8v9l4 3.5V31l-4 4v4h23v-4l-4-4V20.5l4-3.5V8h-5v4h-4V8h-5v4h-4V8z",
  B: "M22.5 5a3 3 0 0 0-2 5.2C15 14 12.5 18.5 12.5 23c0 3.5 1.8 6 4.5 7.5L15.5 35H11v4h23v-4h-4.5L28 30.5c2.7-1.5 4.5-4 4.5-7.5 0-2.5-.8-5-2.5-7.4l-6 7-2-1.7 6.2-7.3a24 24 0 0 0-3.7-3.4 3 3 0 0 0-2-5.2z",
  K: "M20.5 4v3.5H17v4h3.5V15c-1 .4-1.8 1-2.4 1.8C11.5 14.5 6.5 18 6.5 23c0 4 3 7 6 9v7h20v-7c3-2 6-5 6-9 0-5-5-8.5-11.6-6.2-.6-.8-1.4-1.4-2.4-1.8v-3.5H28v-4h-3.5V4z",
};

const board = document.getElementById("board");
const statusLine = document.getElementById("status");
const feedback = document.getElementById("feedback");
const tones = { hint1: "hint", hint2: "hint", wrong1: "wrong", wrong2: "wrong", reply: "right", solved: "right" };
const squares = {};
const files = "hgfedcba"; // Schwarz sitzt unten

let pieces; // Feld -> { code, el }
let step;
let selected;
let message;
let busy = false;
let lastMove = [];
let tried = null; // falscher Zug: { from, to }

for (let i = 0; i < 64; i++) {
  const name = files[i % 8] + (Math.floor(i / 8) + 1);
  const square = document.createElement("button");
  square.type = "button";
  square.className = "square";
  if ((i + Math.floor(i / 8)) % 2 === 1) square.classList.add("dark");
  square.dataset.square = name;
  square.tabIndex = name === "g7" ? 0 : -1;
  squares[name] = square;
  board.append(square);
}

function place(el, square) {
  const x = files.indexOf(square[0]);
  const y = Number(square[1]) - 1;
  el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
}

function setUp() {
  board.querySelectorAll(".piece").forEach((el) => el.remove());
  pieces = {};
  for (const [square, code] of Object.entries(startPieces)) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    el.setAttribute("viewBox", "0 0 45 45");
    el.setAttribute("aria-hidden", "true");
    el.classList.add("piece", code[0] === "w" ? "white" : "black");
    el.innerHTML = `<path d="${shapes[code[1]]}"/>`;
    place(el, square);
    board.append(el);
    pieces[square] = { code, el };
  }
  step = 0;
  selected = null;
  lastMove = [];
  tried = null;
  say("start");
}

function say(key) {
  message = key;
  feedback.classList.remove("show");
  void feedback.offsetWidth; // Einblenden auch dann neu starten, wenn die Meldung gleich bleibt
  feedback.dataset.tone = tones[key] ?? "";
  feedback.classList.toggle("show", key in tones);
}

function targets() {
  const moves = selected && steps[step]?.legal[selected];
  return moves ? moves.split(" ") : [];
}

function drawBoard() {
  if (!pieces) return;
  const t = strings[lang];
  const open = targets();
  board.setAttribute("aria-label", t.board);
  statusLine.textContent = t.start;
  feedback.textContent = message in tones ? t[message] : "";
  for (const [name, el] of Object.entries(squares)) {
    const code = pieces[name]?.code;
    const label = code ? `${code[0] === "w" ? t.white : t.black} ${t.names[code[1]]}` : t.empty;
    el.setAttribute("aria-label", `${name}, ${label}`);
    el.setAttribute("aria-pressed", String(name === selected));
    el.classList.toggle("selected", name === selected);
    el.classList.toggle("target", open.includes(name));
    el.classList.toggle("taken", Boolean(code));
    el.classList.toggle("last", lastMove.includes(name));
    el.classList.toggle("wrong", tried?.to === name);
  }
}

function movePiece(from, to) {
  const piece = pieces[from];
  delete pieces[from];
  pieces[to] = piece;
  place(piece.el, to);
  lastMove = [from, to];
}

function tryMove(to) {
  const from = selected;
  selected = null;
  const { from: rightFrom, to: rightTo } = steps[step];
  if (from !== rightFrom || to !== rightTo) {
    // Zug kurz zeigen, dann zurücknehmen
    const { el } = pieces[from];
    tried = { from, to };
    place(el, to);
    say(step === 0 ? "wrong1" : "wrong2");
    busy = true;
    drawBoard();
    setTimeout(() => {
      place(el, from);
      busy = false;
      drawBoard();
    }, 750);
    return;
  }
  movePiece(from, to);
  step++;
  if (step === steps.length) {
    say("solved");
    drawBoard();
    return;
  }
  say("reply");
  busy = true;
  drawBoard();
  setTimeout(() => {
    movePiece("e1", "f1");
    busy = false;
    drawBoard();
  }, 600);
}

function pick(name) {
  if (busy || step === steps.length) return;
  tried = null;
  if (targets().includes(name)) {
    tryMove(name);
    return;
  }
  const own = pieces[name]?.code[0] === "b";
  selected = own && name !== selected ? name : null;
  drawBoard();
}

function focusSquare(name) {
  board.querySelector('[tabindex="0"]').tabIndex = -1;
  squares[name].tabIndex = 0;
  squares[name].focus();
}

board.addEventListener("click", (event) => {
  const square = event.target.closest(".square");
  if (!square) return;
  focusSquare(square.dataset.square);
  pick(square.dataset.square);
});

// Ziehen mit der Maus: Figur drücken, auf dem Zielfeld loslassen
let dragFrom = null;

board.addEventListener("pointerdown", (event) => {
  const name = event.target.closest(".square")?.dataset.square;
  dragFrom = event.pointerType === "mouse" && pieces[name]?.code[0] === "b" ? name : null;
});

board.addEventListener("pointerup", (event) => {
  const name = event.target.closest(".square")?.dataset.square;
  if (!dragFrom || !name || name === dragFrom || busy || step === steps.length) return;
  selected = dragFrom;
  dragFrom = null;
  if (targets().includes(name)) tryMove(name);
  else {
    selected = null;
    drawBoard();
  }
});

board.addEventListener("keydown", (event) => {
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
  const name = event.target.dataset.square;
  if (!offset || !name) return;
  event.preventDefault();
  const index = files.indexOf(name[0]) + (Number(name[1]) - 1) * 8;
  const next = index + offset;
  const leavesRow = Math.abs(offset) === 1 && Math.floor(next / 8) !== Math.floor(index / 8);
  if (next < 0 || next > 63 || leavesRow) return;
  focusSquare(files[next % 8] + (Math.floor(next / 8) + 1));
});

document.getElementById("hint").addEventListener("click", () => {
  if (busy || step === steps.length) return;
  tried = null;
  say(step === 0 ? "hint1" : "hint2");
  drawBoard();
});

document.getElementById("reset").addEventListener("click", () => {
  if (busy) return;
  setUp();
  drawBoard();
});

/* ---- Start ---- */

setUp();
applyLang();
fillStrap();
layoutExp();
setUpLanyard(!reduceMotion.matches);
