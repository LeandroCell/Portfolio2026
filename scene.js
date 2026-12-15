// Die 3D-Welt hinter der Seite. Alle Modelle entstehen hier im Code.
// Scrollen bewegt "progress" von Halt zu Halt; Kamera, Wagen und Farben hängen daran.
import * as THREE from "./vendor/three.module.min.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.getElementById("world");
const root = document.documentElement;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  // Kein WebGL: style.css zeigt dann das normale 2D-Brett
}
if (renderer) start();

function start() {
  root.classList.add("has-3d");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const INK = "#2a2420";
  const CREAM = "#f3ead9";
  const YELLOW = "#e3b23c";
  const BLUE = "#33629c";
  const RED = "#b5532f";
  const GREEN = "#5f7a3d";
  const ORANGE = "#cf8238";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 260);
  const ground = new THREE.Color(); // Wiese
  const air = new THREE.Color(); // Himmel und Dunst
  scene.background = air;
  scene.fog = new THREE.Fog(air, 34, 125);

  const { lerp, clamp, damp, smoothstep } = THREE.MathUtils;
  const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

  function add(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (top, bottom, h, n = 32) => new THREE.CylinderGeometry(top, bottom, h, n);
  const ball = (r) => new THREE.SphereGeometry(r, 28, 20);
  const lathe = (points, n = 48) =>
    new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

  function picture(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return { g: c.getContext("2d"), texture };
  }

  /* ---- Licht ---- */

  const sky = new THREE.HemisphereLight("#ffffff", "#b9c8b4", 1.9);
  const sun = new THREE.DirectionalLight("#fff4dc", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.normalBias = 0.04;
  scene.add(sky, sun, sun.target);

  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 600),
    new THREE.ShadowMaterial({ opacity: 0.26 }),
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.z = -100;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  const groundMat = new THREE.MeshBasicMaterial();
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(500, 700), groundMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(0, -0.02, -120);
  scene.add(meadow);

  /* ---- Strecke: Slalom um die Stationen, die auf x = 0 stehen ---- */

  const GAP = 38;
  const trackX = (z) => -7.2 * Math.cos((z * Math.PI) / GAP);
  const trackAngle = (z) => Math.atan(((7.2 * Math.PI) / GAP) * Math.sin((z * Math.PI) / GAP));
  const Z_START = 34;
  const Z_FINISH = -5.5 * GAP; // dort quert die Strecke die Mitte
  const Z_END = Z_FINISH - 60;

  {
    const points = [];
    const index = [];
    let i = 0;
    for (let z = Z_START; z >= Z_END; z -= 0.8, i++) {
      const a = trackAngle(z);
      const nx = Math.cos(a) * 1.75;
      const nz = -Math.sin(a) * 1.75;
      points.push(trackX(z) - nx, 0.01, z - nz, trackX(z) + nx, 0.01, z + nz);
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const road = new THREE.BufferGeometry();
    road.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    road.setIndex(index);
    scene.add(
      new THREE.Mesh(
        road,
        new THREE.MeshBasicMaterial({
          color: "#5a4632",
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  /* ---- Pylonen: blau links, gelb rechts, orange am Ziel, wie in der Formula Student ---- */

  const coneGeo = tube(0.06, 0.3, 0.95, 20);
  const bandGeo = tube(0.142, 0.206, 0.25, 20);
  const baseGeo = box(0.78, 0.08, 0.78);
  const coneMats = { blue: mat(BLUE), yellow: mat(YELLOW), orange: mat("#d96f2a") };
  const white = mat(CREAM);
  const black = mat(INK);
  const cones = [];

  function cone(kind, x, z, size = 1) {
    const g = new THREE.Group();
    add(g, baseGeo, coneMats[kind], 0, 0.04, 0);
    add(g, coneGeo, coneMats[kind], 0, 0.54, 0);
    add(g, bandGeo, kind === "yellow" ? black : white, 0, 0.56, 0);
    g.position.set(x, 0, z);
    g.scale.setScalar(size);
    g.userData = {
      cone: true,
      home: g.position.clone(),
      v: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      down: 0,
    };
    scene.add(g);
    cones.push(g);
  }

  for (let z = 22; z > Z_END + 12; z -= 4.2) {
    if (Math.abs(z - Z_FINISH) < 3.4) continue;
    const a = trackAngle(z);
    const nx = Math.cos(a) * 2.05;
    const nz = -Math.sin(a) * 2.05;
    if (z < -5) cone("blue", trackX(z) - nx, z - nz); // davor steht am Start der Text
    cone("yellow", trackX(z) + nx, z + nz);
  }

  function knock(g) {
    const u = g.userData;
    u.down = 3.5;
    u.v.set((Math.random() - 0.5) * 5, 6 + Math.random() * 2, -2 - Math.random() * 3);
    u.spin.set(-4 - Math.random() * 5, Math.random() * 4, (Math.random() - 0.5) * 8);
  }

  /* ---- Landschaft ---- */

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => a + rnd() * (b - a);
  const wind = { value: 0 };
  const gale = { value: 0 }; // 1 = Böe, klingt von selbst ab

  // Halme und Blüten biegen sich im Wind, je höher desto mehr
  function windy(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind;
      shader.uniforms.gale = gale;
      shader.vertexShader = "uniform float wind;\nuniform float gale;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec2 at = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float gust = sin(wind * 1.1 + at.x * 0.22 + at.y * 0.31) * 0.6 + sin(wind * 2.7 + at.x * 0.9 + at.y * 0.5) * 0.25;
        transformed.x += (gust + 0.35 + gale * 1.6) * position.y * position.y * 0.8;
        transformed.z += gust * position.y * position.y * 0.25;`,
      );
    };
    return material;
  }

  // Frei bleiben Strecke und Stationen
  function free(x, z, margin = 0) {
    if (Math.abs(x - trackX(z)) * Math.cos(trackAngle(z)) < 2.7 + margin) return false;
    if (Math.abs(x) < 5 + margin && Math.abs(z) < 5 + margin) return false;
    if (Math.hypot(x, z + GAP) < 3.5 + margin) return false;
    if (Math.abs(x) < 3.2 + margin && Math.abs(z + 2 * GAP) < 1.1 + margin) return false;
    if (Math.abs(x) < 3 + margin && Math.abs(z + 5 * GAP) < 1.5 + margin) return false;
    return Math.hypot(x, z + 3 * GAP) > 0.7 + margin;
  }

  function scatter(geometry, material, count, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0);
      o.rotation.set(0, between(0, 6.3), 0);
      o.scale.setScalar(1);
      c.set("#ffffff");
      place(o, c, i);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, c);
    }
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }

  function spot(o, width, margin) {
    do o.position.set(between(-width, width), 0, between(24, -240));
    while (!free(o.position.x, o.position.z, margin));
  }

  const grassMat = windy(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  {
    // Ein Büschel: sieben Halme, unten in Bodenfarbe, an der Spitze heller
    const points = [];
    const colors = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const d = 0.05 + (i % 3) * 0.06;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const h = 0.3 + ((i * 5) % 7) * 0.045;
      const w = 0.028;
      points.push(x - w, 0, z, x + w, 0, z, x + Math.cos(a) * 0.13, h, z + Math.sin(a) * 0.13);
      const tip = 1.12 + (i % 3) * 0.09;
      colors.push(0.94, 0.94, 0.94, 0.94, 0.94, 0.94, tip, tip, tip * 0.96);
    }
    const tuft = new THREE.BufferGeometry();
    tuft.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    tuft.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    scatter(tuft, grassMat, 15500, (o, c) => {
      // Dichte in weichen Flecken statt gleichmäßig verstreut
      do spot(o, 30, 0);
      while (Math.sin(o.position.x * 0.4) * Math.cos(o.position.z * 0.31) + rnd() * 1.6 < 0.35);
      o.scale.setScalar(between(0.7, 1.45));
      c.setScalar(between(0.9, 1.06));
    });
  }

  {
    let patch = null;
    const bloom = new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.6, 1).translate(0, 0.42, 0);
    scatter(bloom, windy(new THREE.MeshLambertMaterial()), 520, (o, c, i) => {
      if (i % 13 === 0) {
        spot(o, 17, 0.6);
        patch = { x: o.position.x, z: o.position.z, color: ["#f4efe2", "#d9a93a", "#b9492f", "#8f86b5"][(i / 13) % 4] };
      }
      let tries = 0;
      do o.position.set(patch.x + between(-1.6, 1.6), 0, patch.z + between(-1.6, 1.6));
      while (!free(o.position.x, o.position.z, 0.1) && ++tries < 30);
      o.scale.setScalar(between(0.7, 1.3));
      c.set(patch.color);
    });
  }

  // Unregelmäßige Klumpen für Steine, Kronen und Büsche
  function lump(detail, rough) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) + Math.sin(v.z * 3.7 + v.x * 2) * 0.6;
      v.multiplyScalar(1 + n * rough);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    if (detail > 2) g.setAttribute("normal", new THREE.BufferAttribute(p.array.slice(), 3)).normalizeNormals();
    else g.computeVertexNormals(); // Steine dürfen kantig sein
    return g;
  }

  const stones = scatter(lump(1, 0.14), mat("#ffffff", { roughness: 0.95 }), 70, (o, c) => {
    spot(o, 20, 0.5);
    const size = between(0.12, 0.5);
    o.scale.set(size * between(1, 1.6), size * 0.7, size);
    c.set("#a39a8b").multiplyScalar(between(0.8, 1.1));
  });
  stones.castShadow = stones.receiveShadow = true;

  {
    const TREES = 52;
    const crown = lump(4, 0.1);
    const spots = [];
    for (let i = 0; i < TREES; i++) {
      const side = i % 2 ? 1 : -1;
      spots.push({ x: side * between(17, 28), z: 12 - i * 5 + between(-2, 2), size: between(1.3, 2.4) });
    }
    const trunks = scatter(tube(0.14, 0.24, 1), mat("#6d5240", { roughness: 0.9 }), TREES, (o, c, i) => {
      const t = spots[i];
      o.position.set(t.x, t.size * 0.75, t.z);
      o.scale.set(t.size * 0.8, t.size * 1.5, t.size * 0.8);
    });
    const crowns = scatter(crown, mat("#ffffff", { roughness: 0.95 }), TREES * 3, (o, c, i) => {
      const t = spots[Math.floor(i / 3)];
      const k = i % 3;
      o.position.set(t.x + [0, 0.7, -0.6][k] * t.size, t.size * [2.3, 1.75, 1.85][k], t.z + [0, 0.3, 0.35][k] * t.size);
      o.scale.setScalar(t.size * [1.05, 0.75, 0.7][k]);
      c.set(["#6f8a4e", "#7f9556", "#5f7d4b", "#a58f47"][Math.floor(i / 3) % 4]).multiplyScalar(between(0.92, 1.06));
    });
    for (const m of [trunks, crowns]) m.castShadow = true;
  }

  const hillMat = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 23; i++) {
    const hill = new THREE.Mesh(ball(1), hillMat);
    const side = i % 2 ? 1 : -1;
    hill.position.set(side * between(50, 72), -1, 10 - i * 14);
    hill.scale.set(between(22, 32), between(6, 13), between(20, 30));
    scene.add(hill);
  }
  for (const [x, h] of [[-30, 10], [12, 14], [48, 9]]) {
    const hill = new THREE.Mesh(ball(1), hillMat);
    hill.position.set(x, -1, -325);
    hill.scale.set(42, h, 24);
    scene.add(hill);
  }

  /* ---- Rennwagen, Nase zeigt nach -z ---- */

  const car = new THREE.Group();
  const body = new THREE.Group();
  const wheels = [];
  const steering = [];
  scene.add(car);
  car.add(body);
  {
    const paint = mat(CREAM, { roughness: 0.3 });
    const accent = mat("#6a9a4c", { roughness: 0.35 });
    const carbon = mat("#1b2422", { roughness: 0.5 });

    // Seitenprofil (x = Länge), extrudiert und vorn schmaler gedrückt
    const profile = new THREE.Shape();
    profile.moveTo(-2.25, 0.26);
    profile.lineTo(1.5, 0.22);
    profile.lineTo(1.62, 0.7);
    profile.quadraticCurveTo(1.1, 1.06, 0.62, 1.04);
    profile.lineTo(0.42, 0.76);
    profile.lineTo(-0.32, 0.74);
    profile.quadraticCurveTo(-1.4, 0.68, -2.25, 0.4);
    const hull = new THREE.ExtrudeGeometry(profile, {
      depth: 0.7,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 4,
      curveSegments: 14,
    });
    hull.translate(0, 0, -0.35);
    hull.rotateY(-Math.PI / 2);
    const p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) * lerp(0.42, 1, smoothstep(p.getZ(i), -2.3, -0.3)));
    }
    hull.computeVertexNormals();
    add(body, hull, paint);

    add(body, box(0.5, 0.06, 0.74), carbon, 0, 0.8, 0.05); // Cockpit
    for (const s of [-1, 1]) add(body, box(0.44, 0.34, 1.5), accent, 0.6 * s, 0.45, 0.65);

    // Überrollbügel, darauf der Lidar statt eines Fahrers
    add(body, new THREE.TorusGeometry(0.31, 0.045, 10, 28, Math.PI), carbon, 0, 0.98, 0.55);
    add(body, tube(0.15, 0.15, 0.2), carbon, 0, 1.39, 0.55);
    add(body, tube(0.155, 0.155, 0.06), accent, 0, 1.39, 0.55);

    // Front- und Heckflügel
    add(body, box(1.95, 0.05, 0.5), carbon, 0, 0.2, -2.35);
    add(body, box(1.95, 0.05, 0.22), accent, 0, 0.32, -2.2);
    for (const s of [-1, 1]) {
      add(body, box(0.05, 0.3, 0.62), paint, 0.98 * s, 0.3, -2.32);
      add(body, box(0.05, 0.62, 0.72), paint, 0.72 * s, 1.18, 1.72);
      add(body, box(0.06, 0.72, 0.16), carbon, 0.22 * s, 0.82, 1.62);
    }
    add(body, box(1.44, 0.05, 0.34), accent, 0, 1.4, 1.86).rotation.x = -0.4;
    add(body, box(1.44, 0.05, 0.46), carbon, 0, 1.14, 1.68);

    const tyre = tube(0.42, 0.42, 0.34).rotateZ(Math.PI / 2);
    const rim = tube(0.23, 0.23, 0.36, 6).rotateZ(Math.PI / 2);
    for (const [x, z] of [[-0.95, -1.45], [0.95, -1.45], [-0.95, 1.3], [0.95, 1.3]]) {
      const hub = new THREE.Group();
      hub.position.set(x, 0.42, z);
      const wheel = new THREE.Group();
      add(wheel, tyre, carbon);
      add(wheel, rim, accent);
      hub.add(wheel);
      car.add(hub);
      wheels.push(wheel);
      if (z < 0) steering.push(hub);
      for (const dz of [-0.14, 0.14]) {
        add(body, tube(0.025, 0.025, 0.75, 8), carbon, x * 0.62, 0.45, z + dz).rotation.z = Math.PI / 2;
      }
    }
  }

  // Scheinwerfer: heller Fleck auf dem Boden plus echtes Licht für die Objekte
  const glow = picture(256, 256);
  {
    const fill = glow.g.createRadialGradient(128, 250, 4, 128, 190, 180);
    fill.addColorStop(0, "rgba(255,240,190,.95)");
    fill.addColorStop(0.45, "rgba(255,236,180,.35)");
    fill.addColorStop(1, "rgba(255,236,180,0)");
    glow.g.fillStyle = fill;
    glow.g.filter = "blur(10px)";
    glow.g.beginPath();
    glow.g.moveTo(112, 246);
    glow.g.lineTo(30, 20);
    glow.g.lineTo(226, 20);
    glow.g.lineTo(144, 246);
    glow.g.fill();
  }
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 14),
    new THREE.MeshBasicMaterial({
      map: glow.texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.03, -9);
  const lamp = new THREE.SpotLight("#ffe9b8", 0, 32, 0.5, 0.6, 1.2);
  lamp.position.set(0, 0.9, -2.2);
  lamp.target.position.set(0, 0.5, -14);
  car.add(beam, lamp, lamp.target);

  // Was der Wagen "sieht": Linien vom Lidar zu den Pylonen vor ihm
  const MAX_SIGHT = 8;
  const sightGeo = new THREE.BufferGeometry();
  sightGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MAX_SIGHT * 6), 3));
  const sight = new THREE.LineSegments(
    sightGeo,
    new THREE.LineBasicMaterial({ color: CREAM, transparent: true }),
  );
  sight.frustumCulled = false;
  scene.add(sight);

  /* ---- Schachbrett ---- */

  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const BOARD_Y = 0.62;

  function wood(base, vein) {
    const { g, texture } = picture(256, 256);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = vein;
    for (let i = 0; i < 46; i++) {
      const y = i * 5.7;
      g.globalAlpha = between(0.08, 0.4);
      g.lineWidth = between(0.6, 2.6);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + between(-7, 7), 170, y + between(-7, 7), 256, y + between(-4, 4));
      g.stroke();
    }
    return mat("#ffffff", { map: texture, roughness: 0.6 });
  }
  add(boardGroup, box(8.9, 0.5, 8.9), wood("#5b3a26", "#2f1c11"), 0, 0.25, 0);
  const lightSquare = wood("#e2c496", "#b48a55");
  const darkSquare = wood("#8f5f3d", "#573420");
  const marks = {};
  const FILES = window.chess.files;
  const squareAt = (name) => [FILES.indexOf(name[0]) - 3.5, Number(name[1]) - 4.5];
  const markSelect = new THREE.MeshBasicMaterial({ color: YELLOW });
  const markLast = new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.5 });
  const markWrong = new THREE.MeshBasicMaterial({ color: RED });
  const markFocus = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.75 });
  const dotGeo = tube(0.15, 0.15, 0.03, 24);
  const tileGeo = box(1, 0.12, 1);
  const markGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const file of FILES) {
    for (let rank = 1; rank <= 8; rank++) {
      const name = file + rank;
      const [x, z] = squareAt(name);
      const dark = (FILES.indexOf(file) + rank - 1) % 2 === 1;
      const tile = add(boardGroup, tileGeo, dark ? darkSquare : lightSquare, x, 0.56, z);
      tile.castShadow = false;
      tile.userData.square = name;
      const mark = new THREE.Mesh(markGeo, markSelect);
      mark.position.set(x, BOARD_Y + 0.006, z);
      const dot = new THREE.Mesh(dotGeo, markSelect);
      dot.position.set(x, BOARD_Y + 0.03, z);
      mark.userData.square = dot.userData.square = name;
      mark.visible = dot.visible = false;
      boardGroup.add(mark, dot);
      marks[name] = { mark, dot };
    }
  }

  // Figuren: gedrechselte Profile [Radius, Höhe]
  const turned = {
    P: lathe([[0, 0], [0.32, 0], [0.32, 0.1], [0.25, 0.17], [0.15, 0.3], [0.11, 0.55], [0.2, 0.6], [0.2, 0.65], [0.1, 0.68]]),
    R: lathe([[0, 0], [0.36, 0], [0.36, 0.12], [0.28, 0.2], [0.21, 0.34], [0.19, 0.78], [0.29, 0.88], [0.29, 1.08], [0.19, 1.08], [0.19, 0.98], [0, 0.98]]),
    B: lathe([[0, 0], [0.35, 0], [0.35, 0.12], [0.27, 0.19], [0.15, 0.36], [0.11, 0.78], [0.23, 0.84], [0.23, 0.9], [0.13, 0.94], [0.21, 1.1], [0.2, 1.24], [0.1, 1.42], [0, 1.48]]),
    K: lathe([[0, 0], [0.38, 0], [0.38, 0.13], [0.3, 0.21], [0.18, 0.4], [0.14, 0.92], [0.28, 0.99], [0.28, 1.06], [0.16, 1.1], [0.27, 1.46], [0.22, 1.54], [0, 1.6]]),
  };
  const ivory = mat("#f0dfbe", { roughness: 0.5, side: THREE.DoubleSide });
  const ebony = mat("#33241c", { roughness: 0.42, side: THREE.DoubleSide });

  const figures = new Map(); // Figur aus script.js -> 3D-Gruppe

  function makeFigure(code) {
    const g = new THREE.Group();
    const m = code[0] === "w" ? ivory : ebony;
    const kind = code[1];
    add(g, turned[kind], m);
    if (kind === "P") add(g, ball(0.19), m, 0, 0.82, 0);
    if (kind === "B") add(g, ball(0.06), m, 0, 1.51, 0);
    if (kind === "K") {
      add(g, box(0.09, 0.32, 0.09), m, 0, 1.74, 0);
      add(g, box(0.25, 0.09, 0.09), m, 0, 1.77, 0);
    }
    if (kind === "R") {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(g, box(0.15, 0.13, 0.11), m, Math.sin(a) * 0.24, 1.13, Math.cos(a) * 0.24).rotation.y = a;
      }
    }
    return g;
  }

  let celebrated = false;

  function syncBoard() {
    const { pieces, selected, lastMove, tried, solved } = window.chess;
    const open = window.chess.targets();
    const alive = new Set(Object.values(pieces));
    for (const [piece, g] of figures) {
      if (alive.has(piece)) continue;
      boardGroup.remove(g);
      figures.delete(piece);
    }
    let drops = 0;
    for (const [square, piece] of Object.entries(pieces)) {
      const [x, z] = squareAt(tried?.out && tried.from === square ? tried.to : square);
      let g = figures.get(piece);
      if (!g) {
        g = makeFigure(piece.code);
        g.position.set(x, calm ? BOARD_Y : 14, z);
        g.userData = { vy: 0, wait: 0.3 + drops++ * 0.09, fall: 0, landed: calm };
        g.visible = calm;
        boardGroup.add(g);
        figures.set(piece, g);
      }
      Object.assign(g.userData, { square, x, z, code: piece.code, lifted: square === selected });
    }
    const focused = document.activeElement?.matches(".square:focus-visible")
      ? document.activeElement.dataset.square
      : null;
    for (const [name, { mark, dot }] of Object.entries(marks)) {
      mark.visible = name === selected || lastMove.includes(name) || name === tried?.to || name === focused;
      mark.material = name === tried?.to ? markWrong : name === focused ? markFocus : name === selected ? markSelect : markLast;
      dot.visible = open.includes(name);
    }
    if (solved && !celebrated) gale.value = 1;
    celebrated = solved;
  }

  /* ---- Kaffeetasse ---- */

  const cup = new THREE.Group();
  cup.position.set(0, 0, -GAP);
  scene.add(cup);
  const speckled = picture(512, 512);
  speckled.g.fillStyle = "#ece2d0";
  speckled.g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) {
    speckled.g.fillStyle = `rgba(96,72,52,${between(0.15, 0.6)})`;
    speckled.g.beginPath();
    speckled.g.arc(between(0, 512), between(0, 512), between(0.5, 2), 0, 7);
    speckled.g.fill();
  }
  const china = mat("#ffffff", { map: speckled.texture, roughness: 0.6, side: THREE.DoubleSide });
  add(
    cup,
    lathe([[0, 0.12], [2.2, 0.12], [3.1, 0.42], [3.15, 0.55], [2.3, 0.32], [0, 0.3]], 64),
    mat("#8a9a7b", { roughness: 0.65, side: THREE.DoubleSide }),
  );
  add(
    cup,
    lathe([[0, 0.35], [1.2, 0.35], [1.5, 0.6], [1.95, 2], [2.1, 3.6], [1.95, 3.6], [1.8, 2], [1.36, 0.72], [0, 0.6]], 64),
    china,
  );
  add(cup, new THREE.TorusGeometry(0.82, 0.19, 16, 40, Math.PI * 1.1), china, -1.85, 2.15, 0).rotation.z = Math.PI * 0.45;
  const liquid = add(cup, tube(1, 1, 0.04, 48), mat("#4a2412", { roughness: 0.2 }));
  const steam = [0, 1, 2, 3, 4, 5].map((i) => {
    const puff = new THREE.Mesh(
      ball(0.3),
      new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, depthWrite: false }),
    );
    puff.userData.phase = i / 6;
    cup.add(puff);
    return puff;
  });
  const stream = add(cup, tube(0.11, 0.07, 1, 14), mat("#4a2412", { roughness: 0.2 }));
  let level = 1;
  let pouring = 0;

  /* ---- Punktetafel ---- */

  const score = new THREE.Group();
  score.position.set(0, 0, -2 * GAP);
  scene.add(score);
  const dial = picture(1024, 576);
  for (const x of [-2.5, 2.5]) {
    add(score, tube(0.16, 0.16, 3, 16), black, x, 1.5, 0);
    add(score, box(0.9, 0.16, 2), black, x, 0.08, 0);
  }
  const plank = wood("#6f4a31", "#3c2415");
  add(score, box(7.2, 4.3, 0.5), plank, 0, 4.2, 0);
  add(score, new THREE.PlaneGeometry(6.8, 3.83), new THREE.MeshBasicMaterial({ map: dial.texture }), 0, 4.2, 0.26).castShadow = false;
  const bulbs = Array.from({ length: 9 }, (_, i) =>
    add(score, ball(0.17), new THREE.MeshBasicMaterial({ color: YELLOW }), -3.2 + i * 0.8, 6.5, 0),
  );
  const wins = { done: 3, goal: 5, flash: 0 };

  function drawScore() {
    const { g, texture } = dial;
    g.fillStyle = "#33291f";
    g.fillRect(0, 0, 1024, 576);
    g.textAlign = "center";
    for (let i = 0; i < 2; i++) {
      const x = 80 + i * 462;
      g.fillStyle = wins.done === wins.goal ? YELLOW : CREAM;
      g.fillRect(x, 50, 402, 390);
      g.fillStyle = INK;
      g.font = '800 430px "Archivo"';
      g.fillText(i ? wins.goal : wins.done, x + 201, 396);
      g.fillStyle = "rgba(16,32,26,.22)";
      g.fillRect(x, 242, 402, 6);
    }
    for (let i = 0; i < wins.goal; i++) {
      g.beginPath();
      g.arc(332 + i * 90, 508, 26, 0, 7);
      g.fillStyle = i < wins.done ? YELLOW : "#5a4a3a";
      g.fill();
    }
    texture.needsUpdate = true;
  }
  drawScore();
  document.fonts.load('800 40px "Archivo"', "0123456789").then(drawScore);

  /* ---- Stammbaum: jede Kugel ein Mensch ---- */

  const tree = new THREE.Group();
  tree.position.set(0, 0, -3 * GAP);
  scene.add(tree);
  const people = [];
  {
    const bark = mat("#6d5240", { roughness: 0.9 });
    const round = lump(4, 0.06);
    const fruit = [RED, YELLOW, "#8b9a4f", GREEN, ORANGE].map((c) => mat(c, { roughness: 0.85 }));
    const up = new THREE.Vector3(0, 1, 0);
    seed = 7; // feste Form
    const grow = (from, dir, length, radius, depth) => {
      const to = from.clone().addScaledVector(dir, length);
      const branch = add(tree, tube(radius * 0.7, radius, length, 12), bark);
      branch.position.copy(from).lerp(to, 0.5);
      branch.quaternion.setFromUnitVectors(up, dir);
      if (depth < 4) {
        const size = depth ? 0.42 - depth * 0.03 : 0.44 + rnd() * 0.16;
        const person = add(tree, round, fruit[Math.floor(rnd() * 5)], to.x, to.y, to.z);
        person.scale.setScalar(size * 1.15);
        person.rotation.set(rnd() * 6, rnd() * 6, 0);
        people.push(person);
      }
      if (!depth) return;
      const turn = rnd() * 3;
      for (let i = 0; i < 2; i++) {
        const a = turn + i * Math.PI;
        const next = dir
          .clone()
          .multiplyScalar(1.15)
          .add(new THREE.Vector3(Math.cos(a) * 0.95, 0.3, Math.sin(a) * 0.6))
          .normalize();
        grow(to, next, length * 0.74, radius * 0.66, depth - 1);
      }
    };
    grow(new THREE.Vector3(), up, 2.5, 0.42, 4);
    for (const s of people) s.userData = { y: s.position.y, v: 0, off: 0 };
  }
  let sway = 0;

  /* ---- Bremen: die Stadtmusikanten, dazu ein Wegweiser mit drei Sprachen ---- */

  const town = new THREE.Group();
  town.position.set(0, 0, -5 * GAP);
  scene.add(town);
  const band = []; // Esel, Hund, Katze, Hahn
  {
    const bronze = mat("#7d6544", { roughness: 0.42, metalness: 0.35 });
    const blob = ball(1);
    add(town, box(4.7, 0.5, 2), mat("#a79d8d", { roughness: 0.95 }), 0, 0.25, 0);

    function animal() {
      const g = new THREE.Group();
      g.position.y = 0.5;
      town.add(g);
      band.push(g);
      return {
        body: (x, y, z, w, h, d, tilt = 0) => {
          const m = add(g, blob, bronze, x, y, z);
          m.scale.set(w, h, d);
          m.rotation.z = tilt;
        },
        limb: (x1, y1, x2, y2, z, r1, r2) => {
          const m = add(g, tube(r2, r1, Math.hypot(x2 - x1, y2 - y1), 14), bronze, (x1 + x2) / 2, (y1 + y2) / 2, z);
          m.rotation.z = -Math.atan2(x2 - x1, y2 - y1);
        },
      };
    }

    const donkey = animal();
    donkey.body(0, 2.45, 0, 1.5, 0.72, 0.62);
    for (const x of [-1, 0.95]) for (const z of [-0.32, 0.32]) donkey.limb(x, 0, x * 0.97, 2.2, z, 0.13, 0.24);
    donkey.limb(1, 2.6, 1.95, 3.75, 0, 0.42, 0.27);
    donkey.body(2.3, 3.72, 0, 0.66, 0.28, 0.26, -0.5);
    for (const z of [-0.15, 0.15]) donkey.body(1.8, 4.25, z, 0.1, 0.44, 0.09, 0.2);
    donkey.limb(-1.45, 2.6, -1.75, 1.4, 0, 0.07, 0.04);

    const dog = animal();
    dog.body(-0.15, 3.85, 0, 0.92, 0.38, 0.34);
    for (const x of [-0.75, 0.45]) for (const z of [-0.18, 0.18]) dog.limb(x, 3, x, 3.75, z, 0.08, 0.13);
    dog.limb(0.5, 3.95, 0.85, 4.35, 0, 0.24, 0.19);
    dog.body(0.98, 4.42, 0, 0.33, 0.25, 0.23);
    dog.body(1.27, 4.35, 0, 0.23, 0.12, 0.13);
    for (const z of [-0.22, 0.22]) dog.body(0.86, 4.38, z, 0.1, 0.22, 0.05);
    dog.limb(-0.98, 3.95, -1.4, 4.5, 0, 0.07, 0.03);

    const cat = animal();
    cat.body(-0.25, 4.72, 0, 0.56, 0.25, 0.22);
    for (const x of [-0.6, 0.1]) for (const z of [-0.11, 0.11]) cat.limb(x, 4.18, x, 4.65, z, 0.05, 0.08);
    cat.body(0.34, 5, 0, 0.23, 0.21, 0.21);
    for (const z of [-0.12, 0.12]) cat.limb(0.31, 5.12, 0.31, 5.34, z, 0.08, 0.005);
    cat.limb(-0.75, 4.75, -1.05, 5.2, 0, 0.05, 0.045);
    cat.limb(-1.05, 5.2, -0.95, 5.5, 0, 0.045, 0.03);

    const rooster = animal();
    rooster.body(-0.25, 5.4, 0, 0.33, 0.25, 0.2, 0.25);
    for (const z of [-0.07, 0.07]) rooster.limb(-0.22, 4.92, -0.22, 5.25, z, 0.025, 0.035);
    rooster.limb(-0.05, 5.45, 0.1, 5.85, 0, 0.17, 0.09);
    rooster.body(0.13, 5.92, 0, 0.13, 0.12, 0.1);
    rooster.limb(0.22, 5.92, 0.42, 5.96, 0, 0.05, 0.005);
    for (const x of [0.02, 0.12, 0.21]) rooster.body(x, 6.06 - Math.abs(x - 0.12) * 0.3, 0, 0.055, 0.09, 0.03);
    for (const [x, y, a] of [[-0.62, 5.72, 0.5], [-0.7, 5.58, 0.85], [-0.52, 5.8, 0.2]]) rooster.body(x, y, 0, 0.09, 0.36, 0.06, a);

    const post = new THREE.Group();
    post.position.set(3.75, 0, 1.4);
    town.add(post);
    const timber = wood("#9a7350", "#5c3f28");
    add(post, tube(0.1, 0.12, 4.1, 12), timber, 0, 2.05, 0);
    [["Moin", 0.12], ["Hello", -0.18], ["Ciao", 0.22]].forEach(([word, angle], i) => {
      const sign = picture(384, 112);
      const paint = () => {
        sign.g.fillStyle = "#d9bd92";
        sign.g.fillRect(0, 0, 384, 112);
        sign.g.fillStyle = INK;
        sign.g.font = '750 84px "Archivo"';
        sign.g.textAlign = "center";
        sign.g.fillText(word, 192, 85);
        sign.texture.needsUpdate = true;
      };
      paint();
      document.fonts.load('750 40px "Archivo"', word).then(paint);
      const front = mat("#ffffff", { map: sign.texture, roughness: 0.8 });
      const arm = add(post, box(1.75, 0.51, 0.09), [timber, timber, timber, timber, front, front], i % 2 ? -0.35 : 0.35, 3.7 - i * 0.68, 0.14);
      arm.rotation.y = angle;
    });
  }
  let concert = 0;

  /* ---- Ziel ---- */

  const gate = new THREE.Group();
  gate.position.set(trackX(Z_FINISH), 0, Z_FINISH);
  gate.rotation.y = trackAngle(Z_FINISH);
  scene.add(gate);
  {
    for (const x of [-3.4, 3.4]) {
      add(gate, box(0.5, 5.4, 0.5), black, x, 2.7, 0);
      add(gate, box(1.3, 0.2, 1.3), black, x, 0.1, 0);
    }
    const { g, texture } = picture(1040, 160);
    for (let x = 0; x < 26; x++) {
      for (let y = 0; y < 4; y++) {
        g.fillStyle = (x + y) % 2 ? INK : CREAM;
        g.fillRect(x * 40, y * 40, 40, 40);
      }
    }
    const flag = mat("#ffffff", { map: texture });
    add(gate, box(7.3, 1.14, 0.4), [black, black, black, black, flag, black], 0, 5, 0);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.8), new THREE.MeshBasicMaterial({ map: texture }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.02;
    gate.add(line);
    for (const s of [-1, 1]) {
      for (const z of [-1.6, 1.6]) {
        const v = new THREE.Vector3(2.7 * s, 0, z).applyEuler(gate.rotation).add(gate.position);
        cone("orange", v.x, v.z, 1.35);
      }
    }
  }

  /* ---- Blätter: ein paar treiben immer im Wind, beim Rütteln fallen mehr ---- */

  const DRIFTING = 26;
  const LEAVES = 110;
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.17);
  leafShape.quadraticCurveTo(0.13, -0.02, 0, 0.19);
  leafShape.quadraticCurveTo(-0.13, -0.02, 0, -0.17);
  const leafMesh = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(leafShape, 5),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    LEAVES,
  );
  leafMesh.frustumCulled = false;
  leafMesh.castShadow = true;
  scene.add(leafMesh);
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    leafMesh.setColorAt(i, new THREE.Color([RED, YELLOW, GREEN, ORANGE, "#8b9a4f"][i % 5]));
    return { p: new THREE.Vector3(0, -900, 0), phase: i * 1.7, life: 0 };
  });
  let nextLeaf = 0;

  function shed({ position }) {
    if (calm) return;
    const leaf = leaves[DRIFTING + (nextLeaf++ % (LEAVES - DRIFTING))];
    leaf.p.copy(position).add(tree.position);
    leaf.p.x += Math.random() - 0.5;
    leaf.p.y += Math.random() - 0.5;
    leaf.p.z += Math.random() - 0.2;
    leaf.life = 9 + Math.random() * 3;
  }

  /* ---- Vögel: ein Schwarm, der immer unterwegs ist ----
     Jeder Vogel hält sich nur an seine Nachbarn (zusammenbleiben, ausrichten, ausweichen),
     alle zusammen ziehen locker einem wandernden Punkt über der Landschaft nach. */

  const BIRDS = 19;
  const birdGeo = new THREE.BufferGeometry();
  {
    const p = [];
    const tri = (...v) => p.push(...v);
    // Rumpf mit Schwanz, Schnabel nach -z
    tri(0, 0, -0.34, 0.06, 0, -0.05, 0, 0.06, -0.05, 0, 0, -0.34, 0, 0.06, -0.05, -0.06, 0, -0.05);
    tri(0.06, 0, -0.05, 0, 0.01, 0.3, 0, 0.06, -0.05, -0.06, 0, -0.05, 0, 0.06, -0.05, 0, 0.01, 0.3);
    tri(0, 0.01, 0.2, 0.08, 0.01, 0.42, -0.08, 0.01, 0.42);
    for (const m of [-1, 1]) {
      // Flügel: innen breit, außen schmal und nach hinten gezogen
      tri(0.04 * m, 0.03, -0.14, 0.36 * m, 0.03, -0.17, 0.04 * m, 0.03, 0.12);
      tri(0.36 * m, 0.03, -0.17, 0.36 * m, 0.03, 0.06, 0.04 * m, 0.03, 0.12);
      tri(0.36 * m, 0.03, -0.17, 0.78 * m, 0.03, 0.08, 0.36 * m, 0.03, 0.06);
    }
    birdGeo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    birdGeo.setAttribute("flap", new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 2), 2));
  }
  const birdMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  birdMat.onBeforeCompile = (shader) => {
    shader.vertexShader = "attribute vec2 flap;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float span = abs(position.x);
      float inner = min(span, 0.36);
      float outer = span - inner;
      transformed.y += inner * (sin(flap.x) * flap.y + 0.12) + outer * (sin(flap.x - 0.9) * flap.y * 1.3 - 0.05);`,
    );
  };
  const birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, BIRDS);
  birdMesh.frustumCulled = false;
  birdMesh.visible = !calm;
  scene.add(birdMesh);
  const birds = Array.from({ length: BIRDS }, (_, i) => ({
    p: new THREE.Vector3(26 + between(-5, 5), 10 + between(-2, 2), -40 + between(-5, 5)),
    v: new THREE.Vector3(-6, 0, between(-1, 1)),
    beat: between(0, 6),
    pace: between(0.88, 1.12),
    power: 0.5,
    bank: 0,
    size: between(0.75, 0.95),
    shy: i % 5 === 0 ? 1.5 : 1, // ein paar Einzelgänger halten mehr Abstand
  }));

  /* ---- Spielereien, per Klick in der Welt oder Knopf im Text ---- */

  const play = {
    cup() {
      pouring = 1;
    },
    score() {
      wins.done = wins.done >= wins.goal ? 1 : wins.done + 1;
      wins.flash = 1;
      drawScore();
      if (wins.done === wins.goal) gale.value = 1;
    },
    town() {
      concert = 2.4;
    },
    tree() {
      sway = 1;
      for (const s of people) {
        s.userData.v = 1.5 + Math.random() * 2;
        shed(s);
        shed(s);
      }
    },
  };
  document.querySelectorAll("[data-play]").forEach((button) => {
    button.addEventListener("click", () => play[button.dataset.play]());
  });

  /* ---- Halte, in derselben Reihenfolge wie die Abschnitte im HTML ----
     eye/look: Kamera. side: wohin das Objekt rückt (1 rechts, -1 links).
     car: Stelle des Wagens auf der Strecke. day/night: Farbe von Wiese und Himmel.
     Die Fahrt geht vom Morgen bis in den Abend. */

  const zf = Z_FINISH;
  const stops = [
    { eye: [0, 15.5, 14], look: [0, 0.2, 0.2], side: 1, car: 3.5, day: ["#9dbd86", "#dfe8d8"], night: ["#1b2c20", "#24343a"] },
    { eye: [5.5, 3.6, 10.5], look: [0.2, 1, -0.6], side: -1, car: -7, day: ["#a7bd83", "#f1e6d2"], night: ["#1f2c1f", "#2a3440"] },
    { eye: [1, 14, -GAP + 17], look: [0, 1.6, -GAP], side: -1, car: -GAP + 4.5, day: ["#c6b57f", "#f3e6cc"], night: ["#2b2a1c", "#33353d"] },
    { eye: [-1, 5.5, -2 * GAP + 22], look: [0, 3.5, -2 * GAP], side: 1, car: -2 * GAP + 8, day: ["#cda173", "#f3ddc6"], night: ["#2f241b", "#382f3a"] },
    { eye: [1, 7, -3 * GAP + 25], look: [0, 4, -3 * GAP], side: -1, car: -3 * GAP + 6, day: ["#a3b787", "#d3e2e3"], night: ["#1d2a21", "#22323f"] },
    { eye: [0.5, 4.2, -4 * GAP + 13], look: [-6.6, 0.4, -4 * GAP + 2.5], side: 1, car: -4 * GAP + 4, day: ["#b5ba98", "#e4e5da"], night: ["#23281f", "#2a3238"] },
    { eye: [1.5, 6.5, -5 * GAP + 21], look: [0.4, 3.3, -5 * GAP], side: -1, car: -5 * GAP + 6, day: ["#c3bb80", "#f2e2be"], night: ["#28281a", "#333039"] },
    { eye: [-5, 5, zf + 18], look: [-0.5, 2.3, zf], side: 1, car: zf - 3.5, day: ["#d8b96e", "#f8dfb0"], night: ["#2d2817", "#3c3138"] },
  ];
  for (const s of stops) {
    s.eye = new THREE.Vector3(...s.eye);
    s.look = new THREE.Vector3(...s.look);
    s.day = s.day.map((c) => new THREE.Color(c));
    s.night = s.night.map((c) => new THREE.Color(c));
  }

  const sections = [...document.querySelectorAll(".stop")];

  // 0 = erster Halt, 1 = zweiter ... dazwischen fährt der Wagen
  function scrollTarget() {
    const y = window.scrollY + 1;
    const vh = window.innerHeight;
    const i = Math.max(0, sections.findLastIndex((s) => y >= s.offsetTop));
    if (i === sections.length - 1) return i;
    const pinned = sections[i].offsetHeight - vh;
    return i + clamp((y - sections[i].offsetTop - pinned * 0.55) / (vh + pinned * 0.45), 0, 1);
  }

  let progress = scrollTarget();
  let carZ = !calm && progress < 0.1 ? Z_START - 4 : null; // beim ersten Laden fährt er ins Bild
  let carSpeed = 0;
  let carHop = 0;
  let night = window.isNight() ? 1 : 0;
  let finished = false;
  let width = 0;
  let height = 0;
  let portrait = false;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  let short = false; // Handy quer
  const gaps = []; // hochkant je Halt: freier Streifen zwischen Text oben und Text unten, in Pixeln
  const room = { middle: 0, size: 1 };

  function measure() {
    sections.forEach((section, i) => {
      const intro = section.querySelector(".intro");
      const below = section.querySelector(".panel, .puzzle");
      const top = intro ? intro.offsetTop + intro.offsetHeight : 64;
      gaps[i] = { middle: (top + below.offsetTop) / 2, size: Math.max(90, below.offsetTop - top) };
    });
  }

  function resize() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    portrait = width <= height || (width <= 820 && height > 500);
    short = !portrait && height <= 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
  }
  window.addEventListener("resize", resize);
  resize();
  measure();
  Object.assign(room, gaps[Math.round(progress)]);
  // Textlänge ändert sich mit Sprache, Schrift und Rückmeldung
  const sizes = new ResizeObserver(measure);
  document.querySelectorAll(".pin, .intro, .panel, .puzzle").forEach((el) => sizes.observe(el));

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tint = new THREE.Color();

  function placeCamera(dt) {
    const i = Math.min(Math.floor(progress), stops.length - 2);
    const f = progress - i;
    const t = f * f * (3 - 2 * f);
    const a = stops[i];
    const b = stops[i + 1];
    eye.lerpVectors(a.eye, b.eye, t);
    look.lerpVectors(a.look, b.look, t);
    if (i > 0) {
      // Unterwegs dem Wagen hinterher statt durch die Objekte hindurch
      const arc = Math.sin(Math.PI * t);
      const swing = trackX(Math.round(a.look.z / GAP) * GAP);
      eye.x += arc * swing * 1.1;
      eye.y += arc * 2.5;
      look.x += arc * swing * 0.4;
    }
    let back = 1;
    if (portrait) {
      // So weit zurück, dass das Objekt in den freien Streifen passt
      const ease = calm ? 1 : 1 - Math.exp(-6 * dt);
      room.middle = lerp(room.middle, lerp(gaps[i].middle, gaps[i + 1].middle, t), ease);
      room.size = lerp(room.size, lerp(gaps[i].size, gaps[i + 1].size, t), ease);
      const need = lerp(i ? 0.72 : 0.64, 0.72, t) * (height / room.size);
      back = clamp(Math.max(0.98 / camera.aspect, need), 1, 3.4);
      eye.sub(look).multiplyScalar(back).add(look);
    }
    // Bis zum 2,1-Fachen war der Dunst gut, weiter weg muss er mitwandern
    const haze = Math.max(1, back / 2.1);
    scene.fog.near = 34 * haze;
    scene.fog.far = 125 * haze;
    mouse.sx = damp(mouse.sx, mouse.x, 4, dt);
    mouse.sy = damp(mouse.sy, mouse.y, 4, dt);
    camera.position.set(eye.x + mouse.sx * 0.9, Math.max(1, eye.y - mouse.sy * 0.5), eye.z);
    camera.lookAt(look);
    const dx = portrait ? 0 : -lerp(a.side, b.side, t) * width * 0.2;
    const dy = portrait ? height / 2 - room.middle : short ? -height * 0.06 : 0;
    camera.setViewOffset(width, height, dx, dy, width, height);

    const dark = window.isNight() ? 1 : 0;
    night = calm ? dark : damp(night, dark, 4, dt);
    [ground, air].forEach((color, k) => {
      color.lerpColors(a.day[k], b.day[k], t).lerp(tint.lerpColors(a.night[k], b.night[k], t), night);
    });
    scene.fog.color.copy(air);
    groundMat.color.copy(ground);
    grassMat.color.copy(ground);
    hillMat.color.copy(ground).lerp(air, 0.25);
    birdMat.color.set("#4a4038").lerp(tint.set("#8f9299"), night);
    root.style.setProperty("--ground", `#${ground.getHexString()}`);
    sky.intensity = lerp(1.9, 0.5, night);
    sun.intensity = lerp(2.6, 0.75, night);
    sun.color.set("#fff0d6").lerp(tint.set("#ffcf94"), progress / (stops.length - 1)).lerp(tint.set("#a9c4ff"), night);
    shadowFloor.material.opacity = lerp(0.26, 0.42, night);
    beam.material.opacity = night * 0.5;
    lamp.intensity = night * 160;
    sun.position.set(look.x - 14, lerp(24, 15, progress / (stops.length - 1)), look.z + 10);
    sun.target.position.copy(look);
    return lerp(a.car, b.car, t);
  }

  const lidar = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function moveCar(wanted, dt, time) {
    carZ ??= wanted;
    const before = carZ;
    carZ = calm ? wanted : damp(carZ, wanted, 3.2, dt);
    const speed = dt ? (carZ - before) / dt : 0;
    body.rotation.x = clamp((carSpeed - speed) * 0.006, -0.05, 0.05);
    carSpeed = damp(carSpeed, speed, 8, dt);
    const angle = trackAngle(carZ);
    car.position.set(trackX(carZ), 0, carZ);
    car.rotation.y = angle;
    const bend = trackAngle(carZ - 1.5) - angle;
    for (const hub of steering) hub.rotation.y = damp(hub.rotation.y, bend * 2.6, 10, dt);
    for (const wheel of wheels) wheel.rotation.x += (carZ - before) / 0.42;
    body.rotation.z = clamp(bend * carSpeed * 0.03, -0.06, 0.06);
    carHop = Math.max(0, carHop - dt * 1.8); // Klick: federt kurz ein
    body.position.y = calm ? 0 : Math.sin(time * 31) * 0.006 - Math.sin(carHop * 15) * 0.1 * carHop;

    const p = sightGeo.attributes.position;
    lidar.set(0, 1.4, 0.55).applyAxisAngle(UP, angle).add(car.position);
    let n = 0;
    for (const { position, userData } of cones) {
      const ahead = carZ - position.z;
      if (n === MAX_SIGHT || ahead < 1.5 || ahead > 13 || userData.down) continue;
      p.setXYZ(n * 2, lidar.x, lidar.y, lidar.z);
      p.setXYZ(n * 2 + 1, position.x, 1, position.z);
      n++;
    }
    p.needsUpdate = true;
    sightGeo.setDrawRange(0, n * 2);
    sight.material.opacity = calm ? 0.6 : 0.55 + Math.sin(time * 9) * 0.25;

    if (carZ < zf - 1 && !finished) {
      finished = true;
      gale.value = 0.8;
    } else if (carZ > zf + 6) finished = false;
  }

  function moveFigures(dt) {
    for (const g of figures.values()) {
      const u = g.userData;
      if (u.wait > 0 && !u.landed) {
        u.wait -= dt;
        continue;
      }
      g.visible = true;
      if (!u.landed) {
        // Beim Aufstellen fallen die Figuren aufs Brett und federn einmal nach
        u.vy -= 45 * dt;
        g.position.y += u.vy * dt;
        if (g.position.y < BOARD_Y) {
          g.position.y = BOARD_Y;
          if (u.vy > -6) u.landed = true;
          u.vy *= -0.25;
        }
        continue;
      }
      const mated = u.code === "wK" && window.chess.solved;
      const way = Math.hypot(u.x - g.position.x, u.z - g.position.z);
      const y = BOARD_Y + (mated ? 0.3 : 0) + (u.lifted ? 0.45 : 0) + Math.min(way * 0.35, 0.8);
      g.position.x = damp(g.position.x, u.x, 9, dt);
      g.position.y = damp(g.position.y, y, 12, dt);
      g.position.z = damp(g.position.z, u.z, 9, dt);
      g.rotation.z = damp(g.rotation.z, mated ? 1.45 : clamp((g.position.x - u.x) * 0.12, -0.2, 0.2), mated ? 4 : 9, dt);
      g.rotation.x = damp(g.rotation.x, clamp((u.z - g.position.z) * 0.12, -0.2, 0.2), 9, dt);
    }
  }

  function moveCones(dt) {
    for (const g of cones) {
      const u = g.userData;
      if (!u.down) continue;
      u.down = Math.max(0, u.down - dt);
      if (!u.down) {
        g.position.copy(u.home);
        g.rotation.set(0, 0, 0);
        continue;
      }
      u.v.y -= 20 * dt;
      g.position.addScaledVector(u.v, dt);
      g.rotation.x += u.spin.x * dt;
      g.rotation.y += u.spin.y * dt;
      g.rotation.z += u.spin.z * dt;
      if (g.position.y < 0.28 && u.v.y < 0) {
        g.position.y = 0.28;
        u.v.multiply(tmp.set(0.6, -0.35, 0.6));
        u.spin.multiplyScalar(0.45);
      }
    }
  }
  const tmp = new THREE.Vector3();

  function moveToys(dt, time) {
    if (pouring) {
      level = Math.min(1, level + dt * 0.45);
      if (level === 1) pouring = 0;
    } else if (!calm) level = Math.max(0.12, level - dt / 40);
    const h = lerp(0.8, 3.25, level);
    const r = h < 2 ? lerp(1.36, 1.8, (h - 0.72) / 1.28) : lerp(1.8, 1.95, (h - 2) / 1.6);
    liquid.position.y = h;
    liquid.scale.set(r, 1, r);
    stream.visible = pouring > 0;
    stream.scale.set(1 + Math.sin(time * 21) * 0.1, 12, 1);
    stream.position.y = h + 6;
    for (const puff of steam) {
      const { phase } = puff.userData;
      const p = calm ? phase : (phase + time * 0.14) % 1;
      puff.position.set(Math.sin(p * 7 + phase * 9) * 0.5, 3.5 + p * 3.4, Math.cos(p * 5) * 0.25);
      puff.scale.setScalar(0.5 + p * 1.5);
      puff.material.opacity = Math.sin(p * Math.PI) * 0.4 * level;
    }

    wins.flash = Math.max(0, wins.flash - dt * 1.5);
    score.rotation.z = Math.sin(wins.flash * 18) * 0.035 * wins.flash;
    bulbs.forEach((bulb, i) => {
      const on = calm || (Math.floor(time * (wins.done === wins.goal ? 9 : 2.5)) + i) % 3 === 0;
      bulb.material.color.set(on ? "#fff3b0" : "#b5641b");
    });

    // Vom Esel bis zum Hahn recken sich alle nacheinander, der obere jeweils mit
    concert = Math.max(0, concert - dt);
    let raised = 0;
    band.forEach((g, i) => {
      const t = clamp((2.4 - concert - i * 0.28) / 0.75, 0, 1);
      const up = concert ? Math.sin(t * Math.PI) : 0;
      raised += up * (0.05 + i * 0.09);
      g.position.y = 0.5 + raised;
      g.rotation.z = up * 0.05;
    });

    sway = Math.max(0, sway - dt * 0.7);
    tree.rotation.z = (calm ? 0 : Math.sin(time * 1.1) * 0.008) + Math.sin(sway * 22) * 0.07 * sway;
    for (const s of people) {
      const u = s.userData;
      if (!u.off && !u.v) continue;
      u.v += (-60 * u.off - 2.2 * u.v) * dt;
      u.off += u.v * dt;
      if (Math.abs(u.off) + Math.abs(u.v) < 0.01) u.off = u.v = 0;
      s.position.y = u.y + u.off;
    }
  }

  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const turn = new THREE.Euler();
  const size = new THREE.Vector3();

  function moveLeaves(dt, time) {
    leaves.forEach((leaf, i) => {
      const { p, phase } = leaf;
      let scale = 1;
      if (i < DRIFTING) {
        if (calm) scale = 0;
        else if (p.y < 0.1 || Math.abs(p.x - look.x) > 17 || Math.abs(p.z - look.z) > 17) {
          p.set(look.x + (Math.random() - 0.6) * 30, 2 + Math.random() * 8, look.z + (Math.random() - 0.5) * 24);
        }
        p.x += (1.3 + Math.sin(time * 0.7 + phase) + gale.value * 9) * dt;
        p.y -= (0.45 + Math.sin(time * 1.9 + phase) * 0.5 - gale.value * 1.2) * dt;
        // Direkt vor der Kamera wäre ein Blatt riesig
        scale = calm ? 0 : 0.7 * clamp((p.distanceTo(camera.position) - 5) / 4, 0, 1);
      } else {
        leaf.life = Math.max(0, leaf.life - dt);
        scale = Math.min(1, leaf.life);
        if (p.y > 0.06) {
          p.x += (0.5 + Math.sin(time * 2.6 + phase) * 1.5) * dt;
          p.z += Math.cos(time * 2.1 + phase) * 0.7 * dt;
          p.y = Math.max(0.05, p.y - (1.5 + Math.sin(time * 5.2 + phase * 2) * 0.8) * dt);
        }
      }
      if (p.y > 0.06) turn.set(Math.sin(time * 2.6 + phase) * 1.1 + 1.2, phase + time * 0.5, Math.cos(time * 2.1 + phase) * 0.8);
      else turn.set(-Math.PI / 2, 0, phase);
      leafMesh.setMatrixAt(i, matrix.compose(p, quat.setFromEuler(turn), size.setScalar(scale)));
    });
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  const goal = new THREE.Vector3();
  const force = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const apart = new THREE.Vector3();

  function moveBirds(dt, time) {
    if (calm) return;
    goal.set(
      look.x + Math.sin(time * 0.11) * 30 + Math.sin(time * 0.27) * 7,
      9.5 + Math.sin(time * 0.19) * 2.5,
      look.z - 36 + Math.cos(time * 0.143) * 15,
    );
    const { flap } = birdGeo.attributes;
    birds.forEach((b, i) => {
      // Nach einem großen Sprung auf der Seite kommt der Schwarm aus dem Dunst nach
      if (b.p.distanceToSquared(look) > 120 * 120) {
        b.p.set(look.x - 45 + between(-6, 6), 12 + between(-2, 2), look.z - 85 + between(-6, 6));
        b.v.set(5, 0, 3);
      }
      centre.set(0, 0, 0);
      heading.set(0, 0, 0);
      force.set(0, 0, 0);
      let near = 0;
      for (const o of birds) {
        if (o === b) continue;
        apart.subVectors(b.p, o.p);
        const d = apart.length();
        if (d > 9) continue;
        near++;
        centre.add(o.p);
        heading.add(o.v);
        const room = 1.9 * b.shy;
        if (d < room) force.addScaledVector(apart, ((room - d) / (d + 0.01)) * 6);
      }
      if (near) {
        force.addScaledVector(centre.divideScalar(near).sub(b.p), 0.55);
        force.addScaledVector(heading.divideScalar(near).sub(b.v), 0.9);
      }
      force.addScaledVector(apart.subVectors(goal, b.p).clampLength(0, 12), 0.3);
      force.x += Math.sin(time * 0.9 + i * 2.3) * 1.3 + gale.value * 5;
      force.y += Math.sin(time * 1.3 + i * 1.7) * 0.9;
      force.clampLength(0, 11);

      // Schräglage folgt der Kurve
      const speed = Math.hypot(b.v.x, b.v.z) || 1;
      const side = (force.x * -b.v.z + force.z * b.v.x) / speed;
      b.bank = damp(b.bank, clamp(-side * 0.13, -0.9, 0.9), 3, dt);

      b.v.addScaledVector(force, dt);
      b.v.y = clamp(b.v.y, -2, 2.4);
      const v = b.v.length();
      b.v.multiplyScalar(damp(v, clamp(v, 5.5, 8.5), 3, dt) / (v || 1));
      b.p.addScaledVector(b.v, dt);
      b.p.y = Math.max(5, b.p.y);

      // Im Steigflug schlagen sie kräftig, im Sinkflug gleiten sie
      const effort = clamp(0.4 + b.v.y * 0.3 + Math.sin(time * 0.55 + i * 1.9) * 0.45, 0.04, 0.95);
      b.power = damp(b.power, effort, 2.5, dt);
      b.beat += dt * b.pace * (6 + b.power * 8);
      flap.setXY(i, b.beat, b.power * 0.95);

      turn.set(Math.asin(clamp(b.v.y / 8.5, -0.5, 0.5)), Math.atan2(-b.v.x, -b.v.z), b.bank, "YXZ");
      birdMesh.setMatrixAt(i, matrix.compose(b.p, quat.setFromEuler(turn), size.setScalar(b.size)));
    });
    turn.order = "XYZ";
    flap.needsUpdate = true;
    birdMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---- Maus und Finger ---- */

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const touchable = [boardGroup, cup, score, tree, town, car, ...cones];

  function hit(event) {
    pointer.set((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2);
    ray.setFromCamera(pointer, camera);
    const first = ray.intersectObjects(touchable, true).find(({ object }) => object.visible && object !== beam);
    for (let o = first?.object; o; o = o.parent) {
      if (o.userData.square) return { square: o.userData.square };
      if (o.userData.cone) return { cone: o };
      if (o === cup) return { toy: "cup" };
      if (o === score) return { toy: "score" };
      if (o === tree) return { toy: "tree" };
      if (o === town) return { toy: "town" };
      if (o === car) return { car };
    }
    return {};
  }

  // Maus: Figur drücken wählt sie, loslassen auf einem Zielfeld zieht. Tippen geht genauso.
  let pressed = null;
  canvas.addEventListener("pointerdown", (event) => {
    const { square } = hit(event);
    pressed = null;
    if (event.pointerType !== "mouse" || !square || square === window.chess.selected) return;
    if (window.chess.pieces[square]?.code[0] === "b") {
      window.chess.pick(square);
      pressed = square;
    }
  });
  canvas.addEventListener("click", (event) => {
    const found = hit(event);
    if (found.square) {
      const target = window.chess.targets().includes(found.square);
      if (target || !pressed) window.chess.pick(found.square);
    } else if (found.cone) knock(found.cone);
    else if (found.toy) play[found.toy]();
    else if (found.car) carHop = 1;
    pressed = null;
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    if (!calm) {
      mouse.x = (event.clientX / width) * 2 - 1;
      mouse.y = (event.clientY / height) * 2 - 1;
    }
    if (event.target === canvas) canvas.style.cursor = Object.keys(hit(event)).length ? "pointer" : "";
  });

  const htmlBoard = document.getElementById("board");
  htmlBoard.addEventListener("focusin", syncBoard);
  htmlBoard.addEventListener("focusout", () => setTimeout(syncBoard));
  document.addEventListener("board", syncBoard);
  syncBoard();

  // Die Rückmeldung zur Schachaufgabe sitzt an der vorderen Brettkante (hochkant unter dem Brett, siehe style.css)
  const feedback = document.getElementById("feedback");
  const edge = new THREE.Vector3();
  function placeFeedback() {
    feedback.classList.toggle("away", !portrait && !short && progress > 0.12);
    if (portrait || short || !feedback.classList.contains("show")) return;
    edge.set(0, 0.2, 4.45).project(camera);
    const y = ((1 - edge.y) / 2) * height + 14;
    feedback.style.setProperty("--x", `${((edge.x + 1) / 2) * width}px`);
    feedback.style.setProperty("--y", `${Math.min(y, height - feedback.offsetHeight - 20)}px`);
  }

  /* ---- Los ---- */

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const time = now / 1000;
    const target = scrollTarget();
    progress = calm ? Math.round(target) : damp(progress, target, 4.5, dt);
    moveCar(placeCamera(dt), dt, time);
    moveFigures(dt);
    moveCones(dt);
    moveToys(dt, time);
    moveLeaves(dt, time);
    moveBirds(dt, time);
    if (!calm) wind.value += dt * (1 + gale.value * 1.5);
    gale.value = calm ? 0 : damp(gale.value, 0, 0.45, dt);
    placeFeedback();
    renderer.render(scene, camera);
  });
}
