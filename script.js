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
    roles: ["Computer science student", "Driverless team, Bremergy", "Data analyst", "Building chess-coach"],
    strap: "LEANDRO PAOLICELLI ✦ BREMEN ✦ ",
    title: { w: "White to move, mate in two", b: "Black to move, mate in two" },
    board: { w: "Chess board, seen from White’s side", b: "Chess board, seen from Black’s side" },
    empty: "empty",
    names: { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" },
    white: "white",
    black: "black",
    play: "Play",
    pause: "Pause",
    wrong1: "Legal, but not mate in two. Try another move.",
    wrong2: "Legal, but not mate. Try another move.",
  },
  de: {
    langButton: "EN",
    langLabel: "Switch to English",
    toLight: "Zum hellen Modus wechseln",
    toDark: "Zum dunklen Modus wechseln",
    roles: ["Informatikstudent", "Driverless-Team, Bremergy", "Data Analyst", "Baut an chess-coach"],
    strap: "LEANDRO PAOLICELLI ✦ BREMEN ✦ ",
    title: { w: "Weiß am Zug, Matt in zwei", b: "Schwarz am Zug, Matt in zwei" },
    board: { w: "Schachbrett aus Sicht von Weiß", b: "Schachbrett aus Sicht von Schwarz" },
    empty: "leer",
    names: { K: "König", Q: "Dame", R: "Turm", B: "Läufer", N: "Springer", P: "Bauer" },
    white: "Weiß",
    black: "Schwarz",
    play: "Abspielen",
    pause: "Anhalten",
    wrong1: "Erlaubt, aber damit ist es kein Matt in zwei. Probier einen anderen Zug.",
    wrong2: "Erlaubt, aber kein Matt. Probier einen anderen Zug.",
  },
};

/* ---- Sprache: Standard Deutsch ---- */

let lang = store.get("lang") === "en" ? "en" : "de";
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
  showPlace(true);
  showPlay();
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

const menuOpen = () => menu.classList.contains("open");

const menuList = menu.querySelector("ol");
const menuLinks = [...menuList.querySelectorAll("a")];
const placeBox = document.querySelector(".place");
let here = 0; // Abschnitt, in dem man gerade ist

// Die gelbe Fläche gleitet zu diesem Eintrag, bei -1 verschwindet sie
function glideTo(index) {
  menuLinks.forEach((link, i) => link.classList.toggle("on", i === index));
  if (index >= 0) menuList.style.setProperty("--at", index);
  menuList.getBoundingClientRect(); // War sie weg, erscheint sie direkt am Eintrag statt heranzufliegen
  menuList.classList.toggle("lit", index >= 0);
}

async function setMenu(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  root.classList.toggle("menu-open", open);
  menu.inert = !open;
  if (open) {
    menu.hidden = false;
    menu.style.setProperty("--w0", `${menuToggle.offsetWidth}px`);
    glideTo(-1);
    menu.getBoundingClientRect(); // Startzustand festhalten, sonst gibt es keinen Übergang
    menu.classList.add("open");
    menuLinks[here].focus({ preventScroll: true });
    return;
  }
  menu.classList.remove("open");
  // Erst verstecken, wenn die Animation durch ist und niemand wieder geöffnet hat
  await Promise.allSettled(menu.getAnimations({ subtree: true }).map((animation) => animation.finished));
  if (!menuOpen()) menu.hidden = true;
}

menuToggle.addEventListener("click", () => setMenu(!menuOpen()));
for (const type of ["pointerover", "focusin"]) {
  menuList.addEventListener(type, (event) => {
    const link = event.target.closest("a");
    // Der Fokus zählt nur bei Tastaturbedienung
    if (link && (type === "pointerover" || link.matches(":focus-visible"))) glideTo(menuLinks.indexOf(link));
  });
}
menuList.addEventListener("pointerleave", () => glideTo(-1));
document.addEventListener("click", (event) => {
  // Ein Eintrag oder ein Klick daneben schließt das Menü, die Knöpfe daneben lassen es offen
  if (menuOpen() && (event.target.closest(".menu a") || !event.target.closest(".menu, .tools"))) setMenu(false);
});
document.addEventListener("focusin", (event) => {
  if (menuOpen() && !event.target.closest(".menu, .tools")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuOpen()) {
    setMenu(false);
    menuToggle.focus();
  }
});

// Oben links steht, wo man ist. Der neue Name rollt in Scrollrichtung herein.
function showPlace(down) {
  const text = here ? menuLinks[here].querySelector("span").textContent : "Portfolio";
  const old = placeBox.lastElementChild;
  if (old.textContent === text) return;
  while (placeBox.firstElementChild !== old) placeBox.firstElementChild.remove();
  const next = document.createElement("span");
  next.textContent = text;
  const from = placeBox.offsetWidth;
  old.style.position = "absolute";
  old.style.left = 0;
  placeBox.append(next);
  if (reduceMotion.matches) return old.remove();
  const move = { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
  const [enter, leave] = down ? ["0 100%", "0 -100%"] : ["0 -100%", "0 100%"];
  placeBox.animate({ width: [`${from}px`, `${placeBox.offsetWidth}px`] }, move);
  next.animate({ translate: [enter, "0 0"] }, move);
  old.animate({ translate: ["0 0", leave] }, { ...move, fill: "forwards" }).finished.then(() => old.remove());
}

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
  const from = innerHeight * 0.85;
  // Fertig, kurz bevor der Abschnitt oben ankommt, aber erst wenn die letzte Zeile zu sehen ist
  const offset = rect.top - statement.parentElement.getBoundingClientRect().top;
  const to = Math.min(offset + innerHeight * 0.06, innerHeight * 0.9 - rect.height);
  const progress = reduceMotion.matches ? 1 : clamp((from - rect.top) / (from - to), 0, 1);
  const lit = Math.round(progress * words.length);
  words.forEach((word, i) => word.classList.toggle("lit", i < lit));
}

/* ---- Scrollen ---- */

const sections = menuLinks.map((link) => document.querySelector(link.hash));
const visuals = document.querySelectorAll(".project-visual");
let lastY = scrollY;

function updatePlace() {
  const atEnd = scrollY + innerHeight > root.scrollHeight - 4;
  const now = atEnd ? sections.length - 1 : sections.findLastIndex((el) => el.getBoundingClientRect().top < innerHeight * 0.4);
  const down = scrollY >= lastY;
  lastY = scrollY;
  if (now === here || now < 0) return;
  here = now;
  menuLinks.forEach((link, i) => (i === here ? link.setAttribute("aria-current", "location") : link.removeAttribute("aria-current")));
  showPlace(down);
}

// Wie weit jedes Projektbild hereingescrollt ist. Die Bewegungen dazu stehen in style.css.
function updateVisuals() {
  if (reduceMotion.matches) return;
  visuals.forEach((el) => {
    const top = el.getBoundingClientRect().top;
    if (top < innerHeight * 1.2) el.style.setProperty("--p", clamp((innerHeight - top) / (innerHeight * 0.8), 0, 1).toFixed(4));
  });
}

function onScroll() {
  updateWords();
  updatePlace();
  updateVisuals();
}

let scrollQueued = false;
addEventListener(
  "scroll",
  () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      onScroll();
    });
  },
  { passive: true },
);

addEventListener("resize", onScroll);
updatePlace();
updateVisuals();

/* ---- Home Data System: der Player aus der App ---- */

// Höhe der Balken in Prozent, abgelesen aus den Screenshots
const pulse = "41 38 38 38 38 38 29 29 20 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 14 17 26 29 29 26 29 26 32 29 29 29 26 29 26 32 29 29 29 26 29 29 29 29 32 29 26 29 26 29 26 32 29 45 84 72 84 81 29 32 35 38 35 38 35 38 35";
const light = "52 52 52 52 52 52 57 48 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 13 98 98 52 13 13 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 48 57 39 13 13 13 98 98 83 57 57 57 57 57 57 57";
const load = "52 48 57 57 61 57 17 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 22 30 26 26 26 26 35 26 30 26 22 30 65 87 83 35 26 26 26 22 26 4 35 30 26 26 4 4 4 4 4 4 4 48 52 48 57 57 52 13";
const areas = [
  { track: pulse, tone: "#ededea" },
  { track: pulse, tone: "#3cbfad" },
  { track: pulse, tone: "#9196f7" },
  { track: light, tone: "#f0b13f" },
  { track: load, tone: "#4c9bf5" },
];
const AREA_TIME = 6500;

const hdis = document.querySelector(".hdis");
const playButton = hdis.querySelector(".play");
const wave = hdis.querySelector(".wave");
const areaButtons = [...hdis.querySelectorAll(".areas button")];
const areaWindow = hdis.querySelector(".window");
const areaImages = [...areaWindow.querySelectorAll("img")];
let area = 0;
let playing = !reduceMotion.matches;
let onScreen = false;
let covered = false; // die nächste Karte liegt schon darüber
let wipe;

const bars = pulse.split(" ").map((_, i) => {
  const bar = document.createElement("i");
  bar.style.setProperty("--i", i);
  return bar;
});
wave.style.setProperty("--n", bars.length);
wave.append(...bars);

const run = wave.animate({ "--t": [0, 1] }, { duration: AREA_TIME, fill: "both" });
run.pause();
run.onfinish = () => showArea((area + 1) % areas.length);

function syncPlayer() {
  const go = playing && onScreen && !covered && !document.querySelector("dialog[open]");
  if (go) run.play();
  else run.pause();
}

function showPlay() {
  playButton.classList.toggle("on", playing);
  playButton.setAttribute("aria-label", strings[lang][playing ? "pause" : "play"]);
}

function drawTrack() {
  hdis.style.setProperty("--tone", areas[area].tone);
  areas[area].track.split(" ").forEach((height, i) => bars[i].style.setProperty("--h", height / 100));
  areaButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === area)));
}

function showArea(next) {
  const forward = next > area || (area === areas.length - 1 && next === 0);
  if (next !== area) {
    wipe?.cancel();
    areaImages.forEach((img, i) => {
      img.classList.toggle("back", i === area);
      img.classList.toggle("front", i === next);
    });
    area = next;
    drawTrack();
    // Kante und Bild hängen am selben Wert, sonst laufen sie auseinander
    areaWindow.classList.toggle("reverse", !forward);
    if (!reduceMotion.matches) wipe = areaWindow.animate({ "--w": [0, 1] }, { duration: 900, easing: "cubic-bezier(0.65, 0, 0.2, 1)" });
  }
  run.currentTime = 0;
  syncPlayer();
}

playButton.addEventListener("click", () => {
  playing = !playing;
  showPlay();
  syncPlayer();
});
areaButtons.forEach((button, i) => button.addEventListener("click", () => showArea(i)));

new IntersectionObserver(
  ([entry]) => {
    onScreen = entry.isIntersecting;
    syncPlayer();
  },
  { threshold: 0.3 },
).observe(hdis);
new IntersectionObserver(
  ([entry]) => {
    covered = entry.isIntersecting || entry.boundingClientRect.top < 0;
    syncPlayer();
  },
  { rootMargin: "0px 0px -60% 0px" },
).observe(hdis.closest(".project").nextElementSibling);
new MutationObserver(syncPlayer).observe(document.body, { subtree: true, attributeFilter: ["open"] });
drawTrack();

// Der Stammbaum folgt der Maus
for (const el of document.querySelectorAll(".tree")) {
  el.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--at", clamp((event.clientX - box.left) / box.width, 0, 1).toFixed(3));
  });
  el.addEventListener("pointerleave", () => el.style.removeProperty("--at"));
}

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

/* ---- Großansicht der Projektbilder ---- */

const lightbox = document.getElementById("lightbox");
const lbStage = document.getElementById("lb-stage");
const lbZoom = document.getElementById("lb-zoom");
const lbImg = document.getElementById("lb-img");
let shots = [];
let shot = 0;

const isZoomed = () => lbZoom.getAttribute("aria-pressed") === "true";

function setZoom(on, event) {
  // Klickpunkt merken, damit er nach dem Vergrößern in der Mitte liegt. Die Tastatur meldet keinen (detail 0).
  const rect = lbImg.getBoundingClientRect();
  const x = event?.detail ? (event.clientX - rect.left) / rect.width : 0.5;
  const y = event?.detail ? (event.clientY - rect.top) / rect.height : 0.5;
  lbZoom.setAttribute("aria-pressed", String(on));
  lbImg.style.width = on ? `${Math.max(rect.width * 1.6, Math.min(lbImg.naturalWidth, 1600))}px` : "";
  if (!on) return;
  lbStage.scrollLeft = x * lbImg.offsetWidth - lbStage.clientWidth / 2;
  lbStage.scrollTop = y * lbImg.offsetHeight - lbStage.clientHeight / 2;
}

function showShot(index) {
  shot = (index + shots.length) % shots.length;
  const source = shots[shot];
  setZoom(false);
  lbImg.width = source.getAttribute("width");
  lbImg.height = source.getAttribute("height");
  lbImg.src = source.src;
  lbImg.alt = source.alt;
  document.getElementById("lb-caption").textContent =
    source.closest("figure")?.querySelector("figcaption").textContent ?? source.alt;
  document.getElementById("lb-count").textContent = `${shot + 1} / ${shots.length}`;
}

function openLightbox(gallery, src) {
  shots = [...gallery.querySelectorAll("img")];
  showShot(shots.findIndex((img) => img.src === src));
  lightbox.showModal();
}

document.querySelectorAll("dialog .gallery").forEach((gallery) => {
  gallery.querySelectorAll("img").forEach((img) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "enlarge";
    img.replaceWith(button);
    button.append(img);
    button.addEventListener("click", () => openLightbox(gallery, img.src));
  });
});

// In den Karten öffnet sich das angeklickte Bild, sonst das vorderste
document.querySelectorAll("[data-shots]").forEach((stack) => {
  stack.addEventListener("click", (event) => {
    const visible = [...stack.querySelectorAll("img")].find((img) => img.offsetParent);
    const img = event.target.closest("img") ?? stack.querySelector(".front img, img.front") ?? visible;
    openLightbox(document.querySelector(`#more-${stack.dataset.shots} .gallery`), img.src);
  });
});

lbZoom.addEventListener("click", (event) => setZoom(!isZoomed(), event));
lbStage.addEventListener("click", (event) => {
  if (event.target === lbStage) lightbox.close();
});
document.getElementById("lb-prev").addEventListener("click", () => showShot(shot - 1));
document.getElementById("lb-next").addEventListener("click", () => showShot(shot + 1));
lightbox.addEventListener("keydown", (event) => {
  // Vergrößert scrollen die Pfeiltasten das Bild
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (step && !isZoomed()) showShot(shot + step);
});

// Mausrad und Trackpad: Eine Bewegung blättert ein Bild weiter. Danach zählt in derselben Bewegung
// nur ein kräftiger Impuls (nächste Raste, neuer Wisch), nicht der abklingende Nachlauf des Trackpads.
const WHEEL_STEP = 50;
const wheel = { sum: 0, size: 0, last: 0, lock: 0, stepped: false };
lightbox.addEventListener(
  "wheel",
  (event) => {
    if (isZoomed() || event.ctrlKey) return; // vergrößert wird gescrollt, Strg zoomt die Seite
    event.preventDefault();
    const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const delta = event.deltaMode ? raw * 40 : raw; // Firefox meldet beim Mausrad Zeilen statt Pixel
    const size = Math.abs(delta);
    const now = performance.now();
    if (now - wheel.last > 200) {
      wheel.sum = 0;
      wheel.stepped = false;
    }
    const fading = wheel.stepped && size < Math.max(wheel.size, WHEEL_STEP);
    wheel.last = now;
    wheel.size = size;
    if (now < wheel.lock || fading) return;
    wheel.sum += delta;
    if (Math.abs(wheel.sum) < WHEEL_STEP) return;
    showShot(shot + Math.sign(wheel.sum));
    wheel.sum = 0;
    wheel.stepped = true;
    wheel.lock = now + 300;
  },
  { passive: false },
);

// Wischen auf dem Handy
let swipe = null;
lbStage.addEventListener(
  "touchstart",
  (event) => {
    const pinched = (window.visualViewport?.scale ?? 1) > 1.01;
    const touch = event.touches[0];
    swipe = event.touches.length === 1 && !pinched && !isZoomed() ? { x: touch.clientX, y: touch.clientY } : null;
  },
  { passive: true },
);
lbStage.addEventListener("touchend", (event) => {
  if (!swipe) return;
  const dx = event.changedTouches[0].clientX - swipe.x;
  const dy = event.changedTouches[0].clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showShot(shot - Math.sign(dx));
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

/* ---- Schachaufgabe: drei Puzzles, beim Laden zufällig eins, danach der Reihe nach ----
   Alle sind Matt in zwei mit genau einer Lösung und nur einer Antwort des Gegners.
   Die legalen Züge sind mit python-chess vorberechnet, deshalb braucht die Seite keine Schachbibliothek. */

const puzzles = [
  // 3k1K2/8/P7/8/R3P1B1/p4P2/8/8, Weiß am Zug. 1. Tc4! a2 2. Tc8#
  {
    side: "w",
    pieces: {"f8": "wK", "d8": "bK", "a6": "wP", "g4": "wB", "e4": "wP", "a4": "wR", "f3": "wP", "a3": "bP"},
    steps: [
      { legal: {"f8": "g8 g7 f7", "g4": "c8 d7 e6 h5 f5 h3", "a4": "a5 d4 c4 b4 a3", "a6": "a7", "e4": "e5", "f3": "f4"}, move: ["a4", "c4"] },
      { legal: {"f8": "g8 g7 f7", "g4": "c8 d7 e6 h5 f5 h3", "c4": "c8 c7 c6 c5 d4 b4 a4 c3 c2 c1", "a6": "a7", "e4": "e5", "f3": "f4"}, move: ["c4", "c8"] },
    ],
    reply: ["a3", "a2"],
    text: {
      en: {"hint1": "The black king can only escape along the c-file. Close it.", "hint2": "Now check it on the back rank.", "reply": "Rc4, exactly. Black has only a2 left. Now finish it.", "solved": "Rc8 is mate."},
      de: {"hint1": "Der schwarze König kann nur noch über die c-Linie fliehen. Mach sie zu.", "hint2": "Jetzt Schach auf der Grundreihe.", "reply": "Tc4, genau. Schwarz bleibt nur a2. Jetzt mach es zu Ende.", "solved": "Tc8 ist matt."},
    },
  },
  // 8/3P4/8/6P1/4R3/5Kp1/7p/4N2k, Weiß am Zug. 1. Sg2! Kg1 2. Te1#
  {
    side: "w",
    pieces: {"d7": "wP", "g5": "wP", "e4": "wR", "g3": "bP", "f3": "wK", "h2": "bP", "h1": "bK", "e1": "wN"},
    steps: [
      { legal: {"e4": "e8 e7 e6 e5 h4 g4 f4 d4 c4 b4 a4 e3 e2", "f3": "g4 f4 g3 e3 e2", "e1": "d3 g2 c2", "d7": "d8", "g5": "g6"}, move: ["e1", "g2"] },
      { legal: {"e4": "e8 e7 e6 e5 h4 g4 f4 d4 c4 b4 a4 e3 e2 e1", "f3": "g4 f4 g3 e3 e2", "g2": "h4 f4 e3 e1", "d7": "d8", "g5": "g6"}, move: ["e4", "e1"] },
    ],
    reply: ["h1", "g1"],
    text: {
      en: {"hint1": "Black can only move the king. Leave it exactly one square.", "hint2": "The first rank is open.", "reply": "Ng2, exactly. Black’s only move is Kg1. Now finish it.", "solved": "Re1 is mate."},
      de: {"hint1": "Schwarz kann nur noch mit dem König ziehen. Lass ihm genau ein Feld.", "hint2": "Die erste Reihe ist frei.", "reply": "Sg2, genau. Schwarz hat nur noch Kg1. Jetzt mach es zu Ende.", "solved": "Te1 ist matt."},
    },
  },
  // 8/p6k/3q4/Kp6/4P3/4P1b1/8/8, Schwarz am Zug. 1… a6! 2. e5 Le1#
  {
    side: "b",
    pieces: {"h7": "bK", "a7": "bP", "d6": "bQ", "b5": "bP", "a5": "wK", "e4": "wP", "g3": "bB", "e3": "wP"},
    steps: [
      { legal: {"h7": "h8 g8 g7 h6 g6", "d6": "f8 d8 b8 e7 d7 c7 h6 g6 f6 e6 c6 b6 a6 e5 d5 c5 f4 d4 b4 d3 a3 d2 d1", "g3": "e5 h4 f4 h2 f2 e1", "a7": "a6", "b5": "b4"}, move: ["a7", "a6"] },
      { legal: {"h7": "h8 g8 g7 h6 g6", "d6": "f8 d8 b8 e7 d7 c7 h6 g6 f6 e6 c6 b6 e5 d5 c5 d4 b4 d3 a3 d2 d1", "g3": "e5 h4 f4 h2 f2 e1", "b5": "b4"}, move: ["g3", "e1"] },
    ],
    reply: ["e4", "e5"],
    text: {
      en: {"hint1": "The white king is almost stuck. Take away its last square.", "hint2": "Look for a long diagonal to the king.", "reply": "a6, exactly. White’s only move is e5. Now finish it.", "solved": "Be1 is mate."},
      de: {"hint1": "Der weiße König ist fast eingesperrt. Nimm ihm das letzte Feld.", "hint2": "Such eine lange Diagonale zum König.", "reply": "a6, genau. Weiß bleibt nur e5. Jetzt mach es zu Ende.", "solved": "Le1 ist matt."},
    },
  },
];

const shapes = {
  P: "M22.5 9a5.5 5.5 0 0 0-3.6 9.7c-3 1.7-4.6 4.4-4.6 7.3h4.2c-.5 4-2.6 6.8-6.5 9V39h21v-4c-3.9-2.2-6-5-6.5-9h4.2c0-2.9-1.6-5.6-4.6-7.3A5.5 5.5 0 0 0 22.5 9z",
  R: "M11 8v9l4 3.5V31l-4 4v4h23v-4l-4-4V20.5l4-3.5V8h-5v4h-4V8h-5v4h-4V8z",
  B: "M22.5 5a3 3 0 0 0-2 5.2C15 14 12.5 18.5 12.5 23c0 3.5 1.8 6 4.5 7.5L15.5 35H11v4h23v-4h-4.5L28 30.5c2.7-1.5 4.5-4 4.5-7.5 0-2.5-.8-5-2.5-7.4l-6 7-2-1.7 6.2-7.3a24 24 0 0 0-3.7-3.4 3 3 0 0 0-2-5.2z",
  K: "M20.5 4v3.5H17v4h3.5V15c-1 .4-1.8 1-2.4 1.8C11.5 14.5 6.5 18 6.5 23c0 4 3 7 6 9v7h20v-7c3-2 6-5 6-9 0-5-5-8.5-11.6-6.2-.6-.8-1.4-1.4-2.4-1.8v-3.5H28v-4h-3.5V4z",
  Q: "M8 13.5a2.5 2.5 0 1 1 3.4 2.3L14 27l4.6-13.3a2.5 2.5 0 1 1 3.3-.4L22.5 26l.6-12.7a2.5 2.5 0 1 1 3.3.4L31 27l2.6-11.2A2.5 2.5 0 1 1 37 13.5a2.5 2.5 0 0 1-1.5 2.3L32 31H13L9.5 15.8A2.5 2.5 0 0 1 8 13.5zM12.5 33h20v2.5l1.5 1V39H11v-2.5l1.5-1z",
  N: "M21 9c-1.8 0-3.2 1-4 2.5-2.6.6-4.6 2.6-5.7 5.4L8.6 23c-.7 1.6.1 3.3 1.7 3.9l1.2.4c1.1.4 2.3 0 3-1l2.1-2.8c1.2.2 2.5-.2 3.5-1-1.6 4-4.9 6.9-6.1 10.5V39h21v-6.5C35 20 29.5 9.5 21 9z",
};

const board = document.getElementById("board");
const feedback = document.getElementById("feedback");
const title = document.getElementById("puzzle-title");
const tones = { hint1: "hint", hint2: "hint", wrong1: "wrong", wrong2: "wrong", reply: "right", solved: "right" };
const squares = {};

let puzzle = Math.floor(Math.random() * puzzles.length);
let files; // von links nach rechts, die Seite am Zug sitzt unten
let order; // Felder in der Reihenfolge der Buttons, für die Pfeiltasten
let pieces; // Feld -> { code, el }
let step;
let selected;
let message;
let busy = false;
let lastMove = [];
let tried = null; // falscher Zug: { from, to }

const current = () => puzzles[puzzle];
const rowOf = (rank) => (current().side === "w" ? 8 - rank : rank - 1);

// Brett neu aufbauen, weil sich mit der Seite am Zug die Blickrichtung ändert
function buildSquares() {
  board.querySelectorAll(".square").forEach((el) => el.remove());
  const white = current().side === "w";
  files = white ? "abcdefgh" : "hgfedcba";
  order = [];
  for (let i = 0; i < 64; i++) {
    const row = Math.floor(i / 8);
    const name = files[i % 8] + (white ? 8 - row : row + 1);
    const square = document.createElement("button");
    square.type = "button";
    square.className = "square";
    if ((i + row) % 2 === 1) square.classList.add("dark");
    square.dataset.square = name;
    square.tabIndex = name === current().steps[0].move[0] ? 0 : -1;
    squares[name] = square;
    order.push(name);
    board.append(square);
  }
}

function place(el, square) {
  const x = files.indexOf(square[0]);
  const y = rowOf(Number(square[1]));
  el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
}

function setUp() {
  board.querySelectorAll(".piece").forEach((el) => el.remove());
  pieces = {};
  for (const [square, code] of Object.entries(current().pieces)) {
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
  const moves = selected && current().steps[step]?.legal[selected];
  return moves ? moves.split(" ") : [];
}

const solved = () => step === current().steps.length;

function drawBoard() {
  if (!pieces) return;
  const t = strings[lang];
  const side = current().side;
  const open = targets();
  title.textContent = t.title[side];
  board.setAttribute("aria-label", t.board[side]);
  feedback.textContent = message in tones ? (current().text[lang][message] ?? t[message]) : "";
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
  pieces[to]?.el.remove(); // geschlagene Figur
  const piece = pieces[from];
  delete pieces[from];
  pieces[to] = piece;
  place(piece.el, to);
  lastMove = [from, to];
}

function tryMove(to) {
  const from = selected;
  selected = null;
  const [rightFrom, rightTo] = current().steps[step].move;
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
  if (solved()) {
    say("solved");
    drawBoard();
    return;
  }
  say("reply");
  busy = true;
  drawBoard();
  setTimeout(() => {
    movePiece(...current().reply);
    busy = false;
    drawBoard();
  }, 600);
}

function pick(name) {
  if (busy || solved()) return;
  tried = null;
  if (targets().includes(name)) {
    tryMove(name);
    return;
  }
  const own = pieces[name]?.code[0] === current().side;
  selected = own && name !== selected ? name : null;
  drawBoard();
}

function focusSquare(name) {
  board.querySelector('.square[tabindex="0"]').tabIndex = -1;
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
  dragFrom = event.pointerType === "mouse" && pieces[name]?.code[0] === current().side ? name : null;
});

board.addEventListener("pointerup", (event) => {
  const name = event.target.closest(".square")?.dataset.square;
  if (!dragFrom || !name || name === dragFrom || busy || solved()) return;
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
  const index = order.indexOf(name);
  const next = index + offset;
  const leavesRow = Math.abs(offset) === 1 && Math.floor(next / 8) !== Math.floor(index / 8);
  if (next < 0 || next > 63 || leavesRow) return;
  focusSquare(order[next]);
});

document.getElementById("hint").addEventListener("click", () => {
  if (busy || solved()) return;
  tried = null;
  say(step === 0 ? "hint1" : "hint2");
  drawBoard();
});

document.getElementById("reset").addEventListener("click", () => {
  if (busy) return;
  setUp();
  drawBoard();
});

document.getElementById("next-puzzle").addEventListener("click", () => {
  if (busy) return;
  puzzle = (puzzle + 1) % puzzles.length;
  buildSquares();
  setUp();
  drawBoard();
});

/* ---- Start ---- */

buildSquares();
setUp();
applyLang();
fillStrap();
setUpLanyard(!reduceMotion.matches);
