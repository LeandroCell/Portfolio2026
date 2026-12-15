const root = document.documentElement;

/* ---- Sprache ---- */

// Texte, die erst durch JavaScript entstehen. Alles andere steht in index.html.
const strings = {
  en: {
    themeDark: "Night",
    themeLight: "Day",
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
    themeDark: "Nacht",
    themeLight: "Tag",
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

let lang = localStorage.getItem("lang") === "de" ? "de" : "en";
const langToggle = document.getElementById("lang-toggle");

function applyLang() {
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
  langToggle.textContent = lang === "en" ? "Deutsch" : "English";
  langToggle.lang = lang === "en" ? "de" : "en";
  showTheme();
  drawBoard();
}

langToggle.addEventListener("click", () => {
  lang = lang === "en" ? "de" : "en";
  localStorage.setItem("lang", lang);
  applyLang();
});

/* ---- Hell und dunkel ---- */

const themeToggle = document.getElementById("theme-toggle");
const systemDark = matchMedia("(prefers-color-scheme: dark)");

function isDark() {
  return root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches;
}

function showTheme() {
  themeToggle.textContent = strings[lang][isDark() ? "themeLight" : "themeDark"];
  document.dispatchEvent(new CustomEvent("theme"));
}

themeToggle.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
  showTheme();
});

systemDark.addEventListener("change", showTheme);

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
  P: "M22.5 9a5.5 5.5 0 0 0-3.6 9.7c-3 1.7-4.6 4.4-4.6 7.3h4.2c-.5 4-2.6 6.800-6.500 9V39h21v-4c-3.900-2.200-6-5-6.500-9h4.200c0-2.900-1.600-5.600-4.600-7.300A5.500 5.500 0 0 0 22.500 9z",
  R: "M11 8v9l4 3.500V31l-4 4v4h23v-4l-4-4V20.500l4-3.500V8h-5v4h-4V8h-5v4h-4V8z",
  B: "M22.500 5a3 3 0 0 0-2 5.200C15 14 12.500 18.500 12.500 23c0 3.500 1.800 6 4.500 7.500L15.500 35H11v4h23v-4h-4.500L28 30.500c2.700-1.500 4.500-4 4.500-7.500 0-2.500-.8-5-2.500-7.400l-6 7-2-1.700 6.200-7.300a24 24 0 0 0-3.700-3.400 3 3 0 0 0-2-5.200z",
  K: "M20.500 4v3.500H17v4h3.500V15c-1 .4-1.800 1-2.400 1.800C11.500 14.500 6.500 18 6.500 23c0 4 3 7 6 9v7h20v-7c3-2 6-5 6-9 0-5-5-8.500-11.600-6.200-.6-.8-1.400-1.400-2.400-1.800v-3.500H28v-4h-3.500V4z",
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
let tried = null; // falscher Zug: { from, to, out }, "out" solange die Figur dort steht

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

// Rückmeldungen erscheinen groß am Brett, links steht weiter die Aufgabe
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
  const t = strings[lang];
  const open = targets();
  board.setAttribute("aria-label", t.board);
  statusLine.textContent = t.start;
  feedback.textContent = message in tones ? t[message] : "";
  for (const [name, el] of Object.entries(squares)) {
    const code = pieces[name]?.code;
    const label = code
      ? `${code[0] === "w" ? t.white : t.black} ${t.names[code[1]]}`
      : t.empty;
    el.setAttribute("aria-label", `${name}, ${label}`);
    el.setAttribute("aria-pressed", String(name === selected));
    el.classList.toggle("selected", name === selected);
    el.classList.toggle("target", open.includes(name));
    el.classList.toggle("taken", Boolean(code));
    el.classList.toggle("last", lastMove.includes(name));
    el.classList.toggle("wrong", tried?.to === name);
  }
  // scene.js zeichnet dasselbe Brett in 3D
  document.dispatchEvent(new CustomEvent("board"));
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
    tried = { from, to, out: true };
    place(el, to);
    say(step === 0 ? "wrong1" : "wrong2");
    busy = true;
    drawBoard();
    setTimeout(() => {
      place(el, from);
      tried.out = false;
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

setUp();
applyLang();

// Schnittstelle für scene.js
window.chess = {
  pick,
  targets,
  files,
  get pieces() {
    return pieces;
  },
  get selected() {
    return selected;
  },
  get lastMove() {
    return lastMove;
  },
  get tried() {
    return tried;
  },
  get solved() {
    return step === steps.length;
  },
};
window.isNight = isDark;
