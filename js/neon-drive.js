import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// --- Asset URLs ---
const BMW_GLB_URL = "./assets/car.glb";
const TRAFFIC_GLB_URLS = []; // e.g. ["./assets/red-coupe.glb", "./assets/white-gt.glb"]

// --- Flash Arcade Integration ---
const arcade = window.ArcadeCore?.initGame({
  id: "neon-drive",
  title: "Dr. Flash Driving 3D",
  restart: () => startSelectedMode(),
});

// --- Saved Progress (localStorage) ---
const STORAGE_KEY = "drFlashDriving3D_bmw_v1";
let save = {
  coins: 0,
  bestDist: 0,
  parkStage: 0,
  paint: "#1d4ed8",
  hood: "#2563eb",
  sportExhaust: true,
  skyTheme: "day",
};
try {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) save = { ...save, ...JSON.parse(raw) };
} catch {}
function persistSave() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {}
}

// --- DOM Refs (safe optional lookups where helpful) ---
const root = document.getElementById("game");
const fxCanvas = document.getElementById("fxCanvas");
const fxCtx = fxCanvas.getContext("2d");
const radarWrap = document.getElementById("radarWrap");
const radarCanvas = document.getElementById("radarCanvas");
const radarCtx = radarCanvas.getContext("2d");
const pdcStatus =
  document.getElementById("pdcStatus") || document.createElement("small");
const cockpitOverlay = document.getElementById("cockpitOverlay");
const hoodEdge =
  document.getElementById("hoodEdge") || document.createElement("div");
const modelNotice =
  document.getElementById("modelNotice") ||
  document.getElementById("loaderBadge") ||
  document.createElement("div");
const toastLayer = document.getElementById("toastLayer");
const speedEl = document.getElementById("speed");
const gearHudEl =
  document.getElementById("gearHud") || document.createElement("span");
const coinsHudEl = document.getElementById("coinsHud");
const modeHudEl = document.getElementById("modeHud");
const fuelFillEl = document.getElementById("fuelFill");
const hpFillEl = document.getElementById("hpFill");
const rpmText =
  document.getElementById("rpmText") || document.createElement("span");
const rpmNeedle = document.getElementById("rpmNeedle") || { setAttribute() {} };
const ledL = document.getElementById("ledL");
const ledR = document.getElementById("ledR");
const wheelWrap = document.getElementById("wheelWrap");
const wheelSvg = document.getElementById("wheelSvg");
const overlayEl = document.getElementById("overlay");
const resultOverlayEl = document.getElementById("resultOverlay");
const btnBrakeEl = document.getElementById("btnBrake");
const btnGasEl = document.getElementById("btnGas");
const btnSigL = document.getElementById("btnSigL");
const btnSigR = document.getElementById("btnSigR");
const btnHorn = document.getElementById("btnHorn");
const btnExhaust =
  document.getElementById("btnExhaust") || document.createElement("button");
const btnTime =
  document.getElementById("btnTime") || document.createElement("button");

// --- Three.js Scene ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 640);
const isMobile =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  window.innerWidth < 768;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.domElement.className = "webgl";
renderer.setPixelRatio(isMobile ? 1 : Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
root.insertBefore(renderer.domElement, fxCanvas);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(renderer), 0.04);
scene.environment = envRT.texture;
pmrem.dispose();

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4252, 1.05);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xfff4e0, 2.9);
sun.castShadow = true;
sun.shadow.bias = -0.0005;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 165;
sun.shadow.camera.left = -36;
sun.shadow.camera.right = 36;
sun.shadow.camera.top = 36;
sun.shadow.camera.bottom = -36;
scene.add(sun);
scene.add(sun.target);

// --- Procedural Textures ---
function makeSkyTexture(theme = "day") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  if (theme === "sunset") {
    g.addColorStop(0.0, "#436fa6");
    g.addColorStop(0.32, "#6c96c6");
    g.addColorStop(0.41, "#cbb9be");
    g.addColorStop(0.48, "#f7c797");
    g.addColorStop(0.53, "#ffe8bf");
    g.addColorStop(1.0, "#d6a481");
  } else {
    g.addColorStop(0.0, "#2563eb");
    g.addColorStop(0.32, "#60a5fa");
    g.addColorStop(0.46, "#bae6fd");
    g.addColorStop(0.54, "#e0f2fe");
    g.addColorStop(1.0, "#cbd5e1");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 24; i++) {
    ctx.fillStyle =
      theme === "sunset"
        ? `rgba(255, 240, 224, ${0.14 + Math.random() * 0.2})`
        : `rgba(255, 255, 255, ${0.22 + Math.random() * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 512,
      78 + Math.random() * 40,
      22 + Math.random() * 48,
      4 + Math.random() * 8,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const sg = ctx.createRadialGradient(364, 112, 4, 364, 112, 92);
  sg.addColorStop(0, "rgba(255, 252, 232, 0.98)");
  sg.addColorStop(
    0.24,
    theme === "sunset"
      ? "rgba(255, 212, 140, 0.58)"
      : "rgba(254, 249, 195, 0.5)",
  );
  sg.addColorStop(1, "rgba(255, 230, 180, 0)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skySphere = new THREE.Mesh(
  new THREE.SphereGeometry(340, 24, 16),
  new THREE.MeshBasicMaterial({
    map: makeSkyTexture(save.skyTheme),
    side: THREE.BackSide,
    fog: false,
  }),
);
scene.add(skySphere);

function applySkyTheme(theme) {
  save.skyTheme = theme;
  if (skySphere.material.map) skySphere.material.map.dispose();
  skySphere.material.map = makeSkyTexture(theme);
  skySphere.material.needsUpdate = true;
  if (theme === "sunset") {
    scene.background = new THREE.Color(0xeec7a3);
    scene.fog = new THREE.Fog(0xebc6a6, 120, 360);
    hemiLight.color.setHex(0xffe1bc);
    hemiLight.groundColor.setHex(0x2c2838);
    sun.color.setHex(0xffcb8e);
    sun.intensity = 3.2;
    btnTime.textContent = "Sky: Sunset";
  } else {
    scene.background = new THREE.Color(0xcce4f6);
    scene.fog = new THREE.Fog(0xd8e8f5, 130, 380);
    hemiLight.color.setHex(0xe0f2fe);
    hemiLight.groundColor.setHex(0x3b4252);
    sun.color.setHex(0xfff4e0);
    sun.intensity = 2.95;
    btnTime.textContent = "Sky: Day";
  }
  persistSave();
}
applySkyTheme(save.skyTheme || "day");

function makeAsphaltTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2d2f36";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const v = 32 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v + 4},0.22)`;
    ctx.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      2,
      20 + Math.random() * 64,
    );
  }
  for (let i = 0; i < 5500; i++) {
    const v = 30 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 2);
  }
  ctx.fillStyle = "rgba(10,10,14,0.28)";
  [104, 212, 304, 412].forEach((x) => ctx.fillRect(x, 0, 36, 512));
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 46);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingTexture(baseHex, litHex, awningHex = "#b91c1c") {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 214; y += 22) {
    for (let x = 8; x < 120; x += 20) {
      ctx.fillStyle = Math.random() > 0.72 ? litHex : "#283242";
      ctx.fillRect(x, y, 12, 14);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, y, 12, 3);
    }
  }
  // Ground-floor storefront awning
  ctx.fillStyle = awningHex;
  ctx.fillRect(0, 218, 128, 12);
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(10, 230, 44, 26);
  ctx.fillRect(68, 230, 48, 26);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoundelTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(32, 32, 31, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 3;
  ctx.stroke();
  const r = 20;
  [
    ["#2563eb", 0, Math.PI / 2],
    ["#ffffff", Math.PI / 2, Math.PI],
    ["#2563eb", Math.PI, (Math.PI * 3) / 2],
    ["#ffffff", (Math.PI * 3) / 2, Math.PI * 2],
  ].forEach(([col, a0, a1]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.arc(32, 32, r, a0, a1);
    ctx.closePath();
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTexture(text) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 40;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, 128, 40);
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(0, 0, 16, 40);
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 1, 126, 38);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 70, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture(cols = 16, rows = 4) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      ctx.fillStyle = (r + q) % 2 === 0 ? "#ffffff" : "#111318";
      ctx.fillRect(q * cw, r * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStripeBarrierTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#111318";
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 4, 64);
    ctx.lineTo(x - 20, 64);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBannerTexture(label, accentHex = "#facc15", isChecker = true) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#120c20";
  ctx.fillRect(0, 0, 512, 96);
  if (isChecker) {
    for (let r = 0; r < 4; r++) {
      for (let q = 0; q < 3; q++) {
        ctx.fillStyle = (r + q) % 2 === 0 ? "#fff" : "#111";
        ctx.fillRect(q * 24, r * 24, 24, 24);
        ctx.fillRect(512 - 72 + q * 24, r * 24, 24, 24);
      }
    }
  }
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 90, 512, 6);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCoinTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(54, 48, 8, 64, 64, 62);
  g.addColorStop(0, "#fff5a8");
  g.addColorStop(0.7, "#f59e0b");
  g.addColorStop(1, "#b45309");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fef08a";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#78350f";
  ctx.font = "bold 52px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("₹", 64, 67);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSmokeTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(240,242,248,0.88)");
  g.addColorStop(0.5, "rgba(220,225,235,0.4)");
  g.addColorStop(1, "rgba(220,225,235,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeGlowTexture(innerRgba, outerRgba) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeArrowFloorTex() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(250,204,21,0.92)";
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(114, 68);
  ctx.lineTo(84, 68);
  ctx.lineTo(84, 114);
  ctx.lineTo(44, 114);
  ctx.lineTo(44, 68);
  ctx.lineTo(14, 68);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

const mat = (color, roughness = 0.75, metalness = 0.05) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function box(w, h, d, m, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    typeof m === "number" ? mat(m) : m,
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// --- Road Group ---
const roadGroup = new THREE.Group();
scene.add(roadGroup);
const dashStep = 14;
const roadLen = dashStep * 46; // 644

const asphaltMat = new THREE.MeshStandardMaterial({
  map: makeAsphaltTexture(),
  roughness: 0.72,
  metalness: 0.08,
});
box(22, 0.2, roadLen, asphaltMat, 0, -0.1, 0, roadGroup).castShadow = false;
box(7, 0.28, roadLen, 0xcbd2d9, -14.8, -0.02, 0, roadGroup).castShadow = false;
box(7, 0.28, roadLen, 0xcbd2d9, 14.8, -0.02, 0, roadGroup).castShadow = false;
box(44, 0.1, roadLen, 0x9aa4af, -38, -0.12, 0, roadGroup).castShadow = false;
box(44, 0.1, roadLen, 0x9aa4af, 38, -0.12, 0, roadGroup).castShadow = false;

const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf4b434 });
for (const offset of [-0.26, 0.26]) {
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.02, roadLen),
    yellowMat,
  );
  line.position.set(offset, 0.015, 0);
  roadGroup.add(line);
}

const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
for (let z = -322; z <= 322; z += dashStep) {
  for (const lx of [-5.6, 5.6]) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.02, 5.2),
      whiteMat,
    );
    dash.position.set(lx, 0.015, z);
    roadGroup.add(dash);
  }
}

// --- City Blocks with Cross-Streets, Leafy Trees & Storefronts ---
const trunkMat = mat(0x6b4d36, 0.9, 0.02);
const foliageMat1 = mat(0x2f7a3e, 0.85);
const foliageMat2 = mat(0x3f9148, 0.82);
const lampPoleMat = mat(0x2b303a, 0.45, 0.72);
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4 });

function createCityTree(x, z) {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 3.2, 8),
    trunkMat,
  );
  tr.position.y = 1.6;
  tr.castShadow = true;
  g.add(tr);
  const c1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.75, 1),
    foliageMat1,
  );
  c1.position.set(0, 4.1, 0);
  c1.castShadow = true;
  const c2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.25, 1),
    foliageMat2,
  );
  c2.position.set(0.6, 5.0, 0.3);
  const c3 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.15, 1),
    foliageMat2,
  );
  c3.position.set(-0.6, 4.8, -0.35);
  g.add(c1, c2, c3);
  g.position.set(x, 0, z);
  scene.add(g);
  return { obj: g, initZ: z };
}

function createStreetLamp(x, z, side) {
  const g = new THREE.Group();
  box(0.16, 7.6, 0.16, lampPoleMat, 0, 3.8, 0, g).castShadow = false;
  box(1.9, 0.12, 0.14, lampPoleMat, -side * 0.9, 7.55, 0, g).castShadow = false;
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.08, 0.24),
    lampBulbMat,
  );
  bulb.position.set(-side * 1.6, 7.45, 0);
  g.add(bulb);
  g.position.set(x, 0, z);
  scene.add(g);
  return { obj: g, initZ: z };
}

function createCrossStreet(z) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const sRoad = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.22, 12.5),
      mat(0x3a3f4a, 0.8),
    );
    sRoad.position.set(side * 28.2, 0.04, 0);
    sRoad.receiveShadow = true;
    g.add(sRoad);
    const sLine = new THREE.Mesh(
      new THREE.BoxGeometry(34, 0.02, 0.2),
      yellowMat,
    );
    sLine.position.set(side * 28.2, 0.16, 0);
    g.add(sLine);
  }
  g.position.set(0, 0, z);
  scene.add(g);
  return { obj: g, initZ: z };
}

const scenery = [];
const buildingMats = [
  new THREE.MeshStandardMaterial({
    map: makeBuildingTexture("#d6cfc7", "#fef3c7", "#b91c1c"),
    roughness: 0.72,
  }),
  new THREE.MeshStandardMaterial({
    map: makeBuildingTexture("#bfc9d4", "#e0f2fe", "#1d4ed8"),
    roughness: 0.65,
  }),
  new THREE.MeshStandardMaterial({
    map: makeBuildingTexture("#c49a80", "#fde68a", "#15803d"),
    roughness: 0.76,
  }),
  new THREE.MeshStandardMaterial({
    map: makeBuildingTexture("#9aa5b1", "#dbeafe", "#d97706"),
    roughness: 0.58,
    metalness: 0.12,
  }),
];

const slotCount = 30;
const scenerySpan = slotCount * 16; // 480
for (let i = 0; i < slotCount; i++) {
  const z = 40 - i * 16;
  if (i % 6 === 0) {
    scenery.push(createCrossStreet(z));
  } else {
    for (const side of [-1, 1]) {
      const w = 9 + (i % 2) * 2.2;
      const h = 13 + ((i * 7) % 24);
      const d = 12 + (i % 3) * 1.4;
      const bMat = buildingMats[(i + (side > 0 ? 2 : 0)) % buildingMats.length];
      const b = box(w, h, d, bMat, side * 23.2, h / 2, z);
      scenery.push({ obj: b, initZ: z });
      scenery.push(createCityTree(side * 12.6, z + 3));
      if (i % 2 === 1) scenery.push(createStreetLamp(side * 11.4, z - 4, side));
    }
  }
}

// --- Cycling Traffic Lights + Zebra Crosswalks ---
function createTrafficLight(z, phaseOffset) {
  const g = new THREE.Group();
  box(0.35, 9.6, 0.35, 0x22252a, 11.4, 4.8, 0, g);
  box(10.5, 0.28, 0.28, 0x22252a, 6.2, 8.9, 0, g);
  box(0.62, 1.85, 0.5, 0x161618, 2.6, 8.45, 0, g);

  const redMat = new THREE.MeshBasicMaterial({ color: 0x3b1212 });
  const yelMat = new THREE.MeshBasicMaterial({ color: 0x3b2c10 });
  const grnMat = new THREE.MeshBasicMaterial({ color: 0x22ff99 });
  const bulbs = [
    { m: redMat, y: 9.0, on: 0xff2222, off: 0x3a1111 },
    { m: yelMat, y: 8.48, on: 0xffc400, off: 0x3a2e10 },
    { m: grnMat, y: 7.96, on: 0x22ff99, off: 0x0e3824 },
  ];
  bulbs.forEach((b) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), b.m);
    s.position.set(2.6, b.y, 0.26);
    g.add(s);
  });
  for (let sx = -9.2; sx <= 9.2; sx += 2.3) {
    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.8),
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.85,
      }),
    );
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(sx, 0.022, 1.8);
    g.add(stripe);
  }
  const stopLine = new THREE.Mesh(
    new THREE.PlaneGeometry(21.4, 0.36),
    whiteMat,
  );
  stopLine.rotation.x = -Math.PI / 2;
  stopLine.position.set(0, 0.023, 4.0);
  g.add(stopLine);

  g.position.set(0, 0, z);
  scene.add(g);
  return {
    obj: g,
    initZ: z,
    phase: phaseOffset,
    state: "green",
    checked: false,
    setState(st) {
      this.state = st;
      bulbs[0].m.color.setHex(st === "red" ? bulbs[0].on : bulbs[0].off);
      bulbs[1].m.color.setHex(st === "yellow" ? bulbs[1].on : bulbs[1].off);
      bulbs[2].m.color.setHex(st === "green" ? bulbs[2].on : bulbs[2].off);
    },
  };
}
const lights = [createTrafficLight(-52, 0), createTrafficLight(-196, 6.5)];

// --- Finish & Checkpoint Gates ---
const checkerTex = makeCheckerTexture(16, 4);
function createGate(label, accentHex, isFinish) {
  const g = new THREE.Group();
  const pillarMat = mat(0x1f232c, 0.35, 0.78);
  const neonMat = new THREE.MeshBasicMaterial({
    color: isFinish ? 0xfacc15 : 0x38bdf8,
  });
  for (const sx of [-11.3, 11.3]) {
    box(0.65, 9.4, 0.65, pillarMat, sx, 4.7, 0, g);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 9.0, 0.72),
      neonMat,
    );
    strip.position.set(sx - Math.sign(sx) * 0.32, 4.7, 0);
    g.add(strip);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(23.4, 2.2, 0.65),
    new THREE.MeshBasicMaterial({
      map: makeBannerTexture(label, accentHex, isFinish),
    }),
  );
  banner.position.set(0, 8.9, 0);
  g.add(banner);
  const floorLine = new THREE.Mesh(
    new THREE.PlaneGeometry(22, isFinish ? 3.8 : 1.8),
    isFinish
      ? new THREE.MeshBasicMaterial({ map: checkerTex })
      : new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.78,
        }),
  );
  floorLine.rotation.x = -Math.PI / 2;
  floorLine.position.y = 0.025;
  g.add(floorLine);
  g.visible = false;
  scene.add(g);
  return {
    group: g,
    banner,
    setLabel(text) {
      banner.material.map.dispose();
      banner.material.map = makeBannerTexture(text, accentHex, isFinish);
      banner.material.needsUpdate = true;
    },
  };
}
const finishGate = createGate("FINISH LINE", "#facc15", true);
const checkpointGate = createGate("CHECKPOINT", "#38bdf8", false);

// --- Shared Contact Shadow & Materials ---
const shCanvas = document.createElement("canvas");
shCanvas.width = 128;
shCanvas.height = 256;
const shCtx = shCanvas.getContext("2d");
const shGrad = shCtx.createRadialGradient(64, 128, 12, 64, 128, 108);
shGrad.addColorStop(0, "rgba(0, 0, 0, 0.8)");
shGrad.addColorStop(0.55, "rgba(0, 0, 0, 0.36)");
shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
shCtx.fillStyle = shGrad;
shCtx.fillRect(0, 0, 128, 256);
const contactShadowTex = new THREE.CanvasTexture(shCanvas);

function makeContactShadow(w, d) {
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.029;
  return s;
}

const tireMat = mat(0x15171c, 0.88, 0.04);
const trimMat = mat(0x181a20, 0.48, 0.35);
const carbonMat = mat(0x1a1e26, 0.32, 0.48);
const chromeMat = mat(0xe2e8f0, 0.14, 0.94);
const discMat = mat(0x9ca3af, 0.28, 0.85);
const roundelMat = new THREE.MeshBasicMaterial({ map: makeRoundelTexture() });
const headLightMat = new THREE.MeshBasicMaterial({ color: 0xf8fbff });
const amberGlowOff = new THREE.MeshBasicMaterial({ color: 0x3b2806 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0f1c2e,
  metalness: 0.9,
  roughness: 0.06,
  clearcoat: 1.0,
  envMapIntensity: 1.6,
});
const redHaloTex = makeGlowTexture("rgba(255,35,55,0.88)", "rgba(255,0,25,0)");
const smokeTex = makeSmokeTexture();

function extrudeSmooth(buildShape, width, bevel, material) {
  const shape = new THREE.Shape();
  buildShape(shape);
  const depth = Math.max(0.1, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createMAlloyWheel(radius, width, caliperColor, sideSign) {
  const steerPivot = new THREE.Group();
  const spin = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    tireMat,
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spin.add(tire);
  const rimLip = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, width + 0.012, 22),
    chromeMat,
  );
  rimLip.rotation.z = Math.PI / 2;
  spin.add(rimLip);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.018, 22),
    trimMat,
  );
  barrel.rotation.z = Math.PI / 2;
  spin.add(barrel);
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width * 0.62, 18),
    discMat,
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = sideSign * (width * 0.14);
  spin.add(rotor);
  for (let i = 0; i < 5; i++) {
    const baseA = (i / 5) * Math.PI * 2;
    for (const d of [-0.11, 0.11]) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, radius * 0.66, 0.032),
        chromeMat,
      );
      const a = baseA + d;
      spoke.position.set(
        sideSign * (width * 0.5 + 0.01),
        Math.cos(a) * radius * 0.33,
        Math.sin(a) * radius * 0.33,
      );
      spoke.rotation.x = -a;
      spin.add(spoke);
    }
  }
  const cap = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.15, 16),
    roundelMat,
  );
  cap.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  cap.position.x = sideSign * (width * 0.5 + 0.02);
  spin.add(cap);
  steerPivot.add(spin);
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, radius * 0.44, radius * 0.25),
    new THREE.MeshBasicMaterial({ color: caliperColor }),
  );
  caliper.position.set(
    sideSign * (width * 0.36),
    radius * 0.08,
    -radius * 0.28,
  );
  steerPivot.add(caliper);
  return { mount: steerPivot, spin };
}

// --- BMW M4 Competition (G82) Coupe Builder ---
const playerPaintMat = new THREE.MeshPhysicalMaterial({
  color: save.paint,
  metalness: 0.78,
  roughness: 0.14,
  clearcoat: 1.0,
  clearcoatRoughness: 0.06,
  envMapIntensity: 1.55,
});
const playerAmberL = amberGlowOff.clone();
const playerAmberR = amberGlowOff.clone();
const playerBrakeMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
const playerRevMat = new THREE.MeshBasicMaterial({ color: 0x303642 });
const playerHalos = [];
let playerWheels = [];
let playerFrontSteerPivots = [];
const playerBodyGroup = new THREE.Group();

function buildBMWM4(targetGroup) {
  const wheelR = 0.355;
  const wheelZ = 1.44;
  const wheelX = 0.9;
  const wheelW = 0.27;

  targetGroup.add(
    extrudeSmooth(
      (s) => {
        s.moveTo(-2.22, 0.24);
        s.lineTo(2.14, 0.27);
        s.quadraticCurveTo(2.28, 0.34, 2.24, 0.78);
        s.quadraticCurveTo(2.2, 0.98, 1.98, 1.0);
        s.lineTo(1.24, 0.96);
        s.lineTo(-0.88, 0.9);
        s.quadraticCurveTo(-1.82, 0.82, -2.28, 0.56);
        s.quadraticCurveTo(-2.34, 0.38, -2.22, 0.24);
      },
      1.56,
      0.055,
      playerPaintMat,
    ),
  );
  targetGroup.add(
    extrudeSmooth(
      (s) => {
        s.moveTo(-0.88, 0.86);
        s.lineTo(1.5, 0.9);
        s.quadraticCurveTo(1.18, 1.28, 0.5, 1.32);
        s.lineTo(-0.18, 1.31);
        s.quadraticCurveTo(-0.52, 1.18, -0.88, 0.86);
      },
      1.42,
      0.04,
      glassMat,
    ),
  );

  // Carbon roof & shark fin
  box(1.24, 0.06, 0.84, carbonMat, 0, 1.33, 0.14, targetGroup);
  box(0.05, 0.12, 0.24, carbonMat, 0, 1.39, 0.45, targetGroup);
  for (const cx of [-0.26, 0.26]) {
    box(0.14, 0.035, 1.05, playerPaintMat, cx, 0.86, -1.48, targetGroup);
  }
  box(2.04, 0.62, 0.44, playerPaintMat, 0, 0.57, 2.04, targetGroup);
  box(2.04, 0.21, 0.86, playerPaintMat, 0, 0.85, wheelZ, targetGroup);
  box(2.02, 0.38, 2.02, playerPaintMat, 0, 0.44, 0, targetGroup);
  box(2.04, 0.12, 1.98, carbonMat, 0, 0.24, 0, targetGroup);
  box(1.98, 0.44, 0.44, playerPaintMat, 0, 0.46, -2.02, targetGroup);
  box(1.98, 0.18, 0.86, playerPaintMat, 0, 0.8, -wheelZ, targetGroup);
  box(1.98, 0.06, 0.28, carbonMat, 0, 0.22, -2.2, targetGroup);

  // Tall Dual Kidney Grille + Hex Angel Eyes
  const fZ = -2.3;
  for (const gx of [-0.22, 0.22]) {
    box(0.36, 0.46, 0.05, trimMat, gx, 0.47, fZ, targetGroup);
    box(
      0.28,
      0.38,
      0.04,
      mat(0x060709, 0.5),
      gx,
      0.47,
      fZ - 0.015,
      targetGroup,
    );
    for (const sy of [0.36, 0.43, 0.5, 0.57]) {
      box(0.27, 0.025, 0.02, chromeMat, gx, sy, fZ - 0.035, targetGroup);
    }
  }
  for (const sx of [-0.72, 0.72])
    box(0.38, 0.24, 0.06, trimMat, sx, 0.38, fZ + 0.04, targetGroup);
  for (const sx of [-1, 1]) {
    box(0.46, 0.12, 0.08, trimMat, sx * 0.68, 0.62, fZ + 0.04, targetGroup);
    for (const rx of [-0.11, 0.11]) {
      const drl = new THREE.Mesh(
        new THREE.TorusGeometry(0.045, 0.011, 6, 6),
        headLightMat,
      );
      drl.position.set(sx * 0.68 + rx, 0.62, fZ - 0.01);
      targetGroup.add(drl);
    }
  }
  const frontBadge = new THREE.Mesh(
    new THREE.CircleGeometry(0.08, 18),
    roundelMat,
  );
  frontBadge.rotation.x = -Math.PI / 2 + 0.22;
  frontBadge.position.set(0, 0.76, -2.1);
  targetGroup.add(frontBadge);
  const fPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.13),
    new THREE.MeshBasicMaterial({ map: makePlateTexture("M4 G82") }),
  );
  fPlate.rotation.y = Math.PI;
  fPlate.position.set(0, 0.36, fZ - 0.04);
  targetGroup.add(fPlate);

  // M Wing Mirrors
  for (const sx of [-1, 1]) {
    box(0.24, 0.1, 0.24, carbonMat, sx * 0.99, 0.92, -0.56, targetGroup);
    box(0.16, 0.075, 0.02, chromeMat, sx * 1.0, 0.92, -0.43, targetGroup);
    box(0.04, 0.18, 0.08, carbonMat, sx * 0.88, 0.88, -0.56, targetGroup);
  }

  // Rear: Diffuser, Quad Exhausts, Lip Spoiler, Roundel & L-Shape OLED Taillights
  const rZ = 2.28;
  box(1.8, 0.2, 0.14, carbonMat, 0, 0.31, rZ - 0.02, targetGroup);
  for (const fx of [-0.34, -0.12, 0.12, 0.34])
    box(0.036, 0.18, 0.17, carbonMat, fx, 0.3, rZ + 0.015, targetGroup);
  [-0.58, -0.44, 0.44, 0.58].forEach((ex) => {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.2, 14),
      chromeMat,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.3, rZ + 0.055);
    targetGroup.add(pipe);
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.21, 12),
      mat(0x050507),
    );
    hole.rotation.x = Math.PI / 2;
    hole.position.set(ex, 0.3, rZ + 0.056);
    targetGroup.add(hole);
  });
  box(1.8, 0.055, 0.2, carbonMat, 0, 1.01, 2.13, targetGroup);
  const rearBadge = new THREE.Mesh(
    new THREE.CircleGeometry(0.075, 18),
    roundelMat,
  );
  rearBadge.position.set(0, 0.88, rZ + 0.025);
  targetGroup.add(rearBadge);
  const rPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.14),
    new THREE.MeshBasicMaterial({ map: makePlateTexture("M4 IND") }),
  );
  rPlate.position.set(0, 0.56, rZ + 0.025);
  targetGroup.add(rPlate);

  for (const sx of [-1, 1]) {
    box(0.56, 0.17, 0.06, trimMat, sx * 0.64, 0.77, rZ - 0.01, targetGroup);
    const hBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.045, 0.04),
      playerBrakeMat,
    );
    hBar.position.set(sx * 0.64, 0.73, rZ + 0.025);
    targetGroup.add(hBar);
    const vBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.13, 0.04),
      playerBrakeMat,
    );
    vBar.position.set(sx * 0.88, 0.78, rZ + 0.025);
    targetGroup.add(vBar);
    const rev = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.036, 0.035),
      playerRevMat,
    );
    rev.position.set(sx * 0.48, 0.81, rZ + 0.024);
    targetGroup.add(rev);
    const sig = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.036, 0.035),
      sx < 0 ? playerAmberL : playerAmberR,
    );
    sig.position.set(sx * 0.72, 0.81, rZ + 0.024);
    targetGroup.add(sig);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: redHaloTex,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    halo.scale.set(0.66, 0.42, 1);
    halo.position.set(sx * 0.64, 0.76, rZ + 0.08);
    targetGroup.add(halo);
    playerHalos.push(halo);
  }
  for (const sx of [-0.72, 0.72])
    box(0.05, 0.42, 0.12, trimMat, sx, 1.08, 0.2, targetGroup);

  playerWheels = [];
  playerFrontSteerPivots = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-wheelZ, wheelZ]) {
      const well = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, wheelR * 2.02, wheelR * 2.12),
        trimMat,
      );
      well.position.set(sx * 0.72, wheelR + 0.04, sz);
      targetGroup.add(well);
      const w = createMAlloyWheel(wheelR, wheelW, 0x2563eb, sx);
      w.mount.position.set(sx * wheelX, wheelR, sz);
      targetGroup.add(w.mount);
      playerWheels.push(w.spin);
      if (sz < 0) playerFrontSteerPivots.push(w.mount);
    }
  }
}

const START_Z = 8;
const car = new THREE.Group();
scene.add(car);
car.position.set(-2.6, 0, START_Z);
car.add(makeContactShadow(3.25, 5.85));
buildBMWM4(playerBodyGroup);
car.add(playerBodyGroup);

// Auto-load games/assets/car.glb if present
const gltfLoader = new GLTFLoader();
gltfLoader.load(
  BMW_GLB_URL,
  (gltf) => {
    const model = gltf.scene;
    const b0 = new THREE.Box3().setFromObject(model);
    const sz0 = b0.getSize(new THREE.Vector3());
    model.scale.setScalar(4.8 / (Math.max(sz0.x, sz0.y, sz0.z) || 1));
    const b1 = new THREE.Box3().setFromObject(model);
    const c1 = b1.getCenter(new THREE.Vector3());
    model.position.set(-c1.x, -b1.min.y, -c1.z);
    model.traverse((ch) => {
      if (ch.isMesh) {
        ch.castShadow = true;
        ch.receiveShadow = true;
        if (ch.material && "envMapIntensity" in ch.material)
          ch.material.envMapIntensity = 1.5;
      }
    });
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.rotation.y = Math.PI;
    playerBodyGroup.visible = false;
    car.add(pivot);
    const sL = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.08),
      playerAmberL,
    );
    sL.position.set(-0.82, 0.72, 2.28);
    const sR = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.08),
      playerAmberR,
    );
    sR.position.set(0.82, 0.72, 2.28);
    car.add(sL, sR);
    modelNotice.style.display = "block";
    modelNotice.textContent = "Custom car model loaded!";
    setTimeout(() => (modelNotice.style.display = "none"), 2800);
  },
  undefined,
  () => {},
);

// --- Sculpted Realistic Traffic & Parked Cars ---
function makeTrafficCar(cfg) {
  const g = new THREE.Group();
  const isSUV = cfg.type === "suv";
  const isSuper = cfg.type === "supercar";
  const isCoupe = cfg.type === "coupe" || isSuper;
  const wheelR = isSUV ? 0.4 : 0.35;
  const wheelZ = 1.42;
  const wheelX = 0.88;
  const wheelW = 0.26;
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: cfg.color,
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });
  const brakeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });
  const plateMat = new THREE.MeshBasicMaterial({
    map: makePlateTexture(cfg.plate || "IND 01"),
  });
  g.add(makeContactShadow(isSUV ? 2.9 : 2.8, 5.5));

  if (isSUV) {
    g.add(
      extrudeSmooth(
        (s) => {
          s.moveTo(-2.14, 0.36);
          s.lineTo(2.14, 0.38);
          s.quadraticCurveTo(2.24, 0.44, 2.22, 0.78);
          s.quadraticCurveTo(2.2, 1.04, 1.85, 1.06);
          s.lineTo(-0.78, 1.04);
          s.quadraticCurveTo(-1.82, 1.0, -2.18, 0.76);
          s.quadraticCurveTo(-2.24, 0.56, -2.14, 0.36);
        },
        1.54,
        0.05,
        bodyMat,
      ),
    );
    g.add(
      extrudeSmooth(
        (s) => {
          s.moveTo(-0.84, 1.0);
          s.lineTo(1.9, 1.0);
          s.quadraticCurveTo(1.86, 1.48, 1.62, 1.64);
          s.lineTo(-0.18, 1.64);
          s.quadraticCurveTo(-0.46, 1.45, -0.84, 1.0);
        },
        1.44,
        0.04,
        glassMat,
      ),
    );
    box(1.36, 0.06, 1.72, bodyMat, 0, 1.67, 0.62, g);
    box(1.98, 0.62, 0.38, bodyMat, 0, 0.66, 2.03, g);
    box(1.98, 0.22, 0.88, bodyMat, 0, 0.94, wheelZ, g);
    box(1.98, 0.44, 1.96, bodyMat, 0, 0.54, 0, g);
    box(1.96, 0.54, 0.36, bodyMat, 0, 0.62, -2.02, g);
    box(1.96, 0.18, 0.88, bodyMat, 0, 0.9, -wheelZ, g);
  } else {
    g.add(
      extrudeSmooth(
        (s) => {
          s.moveTo(-2.14, 0.25);
          s.lineTo(2.12, 0.28);
          s.quadraticCurveTo(2.24, 0.34, 2.2, 0.72);
          s.quadraticCurveTo(2.16, 0.92, 1.88, 0.94);
          s.lineTo(1.22, 0.95);
          s.lineTo(-0.82, 0.89);
          s.quadraticCurveTo(-1.75, 0.8, -2.18, 0.56);
          s.quadraticCurveTo(-2.24, 0.38, -2.14, 0.25);
        },
        1.54,
        0.05,
        bodyMat,
      ),
    );
    g.add(
      extrudeSmooth(
        (s) => {
          s.moveTo(-0.86, 0.85);
          s.lineTo(isCoupe ? 1.48 : 1.56, 0.88);
          s.quadraticCurveTo(
            isCoupe ? 1.1 : 1.25,
            isCoupe ? 1.24 : 1.36,
            0.48,
            isCoupe ? 1.29 : 1.39,
          );
          s.lineTo(isCoupe ? -0.18 : -0.34, isCoupe ? 1.28 : 1.38);
          s.quadraticCurveTo(-0.55, 1.18, -0.86, 0.85);
        },
        1.4,
        0.04,
        glassMat,
      ),
    );
    box(
      1.26,
      0.06,
      isCoupe ? 0.78 : 0.96,
      bodyMat,
      0,
      isCoupe ? 1.3 : 1.4,
      0.12,
      g,
    );
    box(1.98, 0.6, 0.42, bodyMat, 0, 0.56, 2.01, g);
    box(1.98, 0.2, 0.84, bodyMat, 0, 0.84, wheelZ, g);
    box(1.98, 0.36, 1.98, bodyMat, 0, 0.42, 0, g);
    box(1.96, 0.44, 0.42, bodyMat, 0, 0.46, -1.99, g);
    box(1.96, 0.18, 0.84, bodyMat, 0, 0.8, -wheelZ, g);
  }

  const wheels = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-wheelZ, wheelZ]) {
      const well = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, wheelR * 2.02, wheelR * 2.1),
        trimMat,
      );
      well.position.set(sx * 0.72, wheelR + 0.04, sz);
      g.add(well);
      const w = createMAlloyWheel(wheelR, wheelW, cfg.caliper || 0xfacc15, sx);
      w.mount.position.set(sx * wheelX, wheelR, sz);
      g.add(w.mount);
      wheels.push(w.spin);
    }
    box(0.2, 0.1, 0.24, bodyMat, sx * 0.96, isSUV ? 1.08 : 0.92, -0.58, g);
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.09, 0.04),
      headLightMat,
    );
    hl.position.set(sx * 0.66, isSUV ? 0.74 : 0.58, -2.21);
    g.add(hl);
  }
  const rearZ = 2.24;
  const halos = [];
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), plateMat);
  plate.position.set(0, isSUV ? 0.64 : 0.52, rearZ + 0.03);
  g.add(plate);
  if (isSuper) {
    box(1.66, 0.17, 0.06, trimMat, 0, 0.72, rearZ - 0.01, g);
    for (const tx of [-0.64, 0.64]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.024, 8, 18),
        brakeGlowMat,
      );
      ring.position.set(tx, 0.73, rearZ + 0.03);
      g.add(ring);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: redHaloTex,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        }),
      );
      halo.scale.set(0.58, 0.58, 1);
      halo.position.set(tx, 0.73, rearZ + 0.06);
      g.add(halo);
      halos.push(halo);
    }
    box(1.98, 0.045, 0.25, trimMat, 0, 1.09, 2.04, g);
  } else {
    for (const tx of [-0.64, 0.64]) {
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.085, 0.05),
        brakeGlowMat,
      );
      tail.position.set(tx, isSUV ? 0.88 : 0.74, rearZ + 0.02);
      g.add(tail);
    }
  }
  return { mesh: g, wheels, wheelR, brakeGlowMat, halos };
}

const laneXs = [-7.9, -2.8, 2.8, 7.9];
const trafficSpecs = [
  {
    type: "supercar",
    color: 0xd92121,
    caliper: 0xfacc15,
    plate: "FA 488",
    x: 2.8,
    z: -28,
    speed: 19,
  },
  {
    type: "supercar",
    color: 0xe2e8f0,
    caliper: 0xef4444,
    plate: "GT 911",
    x: 7.9,
    z: -19,
    speed: 17,
  },
  {
    type: "coupe",
    color: 0x334155,
    caliper: 0xfacc15,
    plate: "RS 26",
    x: -7.9,
    z: -56,
    speed: 18,
  },
  {
    type: "suv",
    color: 0xe5e7eb,
    caliper: 0xdc2626,
    plate: "IND 77",
    x: 2.8,
    z: -90,
    speed: 16,
  },
  {
    type: "supercar",
    color: 0x1e293b,
    caliper: 0xf59e0b,
    plate: "VR 01",
    x: -2.8,
    z: -102,
    speed: 20,
  },
  {
    type: "coupe",
    color: 0xea580c,
    caliper: 0x38bdf8,
    plate: "SP 88",
    x: 7.9,
    z: -136,
    speed: 22,
  },
  {
    type: "sedan",
    color: 0x991b1b,
    caliper: 0xfacc15,
    plate: "DL 34",
    x: -7.9,
    z: -172,
    speed: 18,
  },
  {
    type: "suv",
    color: 0x475569,
    caliper: 0xef4444,
    plate: "BR 01",
    x: 2.8,
    z: -206,
    speed: 16,
  },
];
const traffic = trafficSpecs.map((spec) => {
  const built = makeTrafficCar(spec);
  built.mesh.position.set(spec.x, 0, spec.z);
  scene.add(built.mesh);
  return {
    ...built,
    baseSpeed: spec.speed,
    curSpeed: spec.speed,
    initX: spec.x,
    initZ: spec.z,
    flashTimer: 0,
    nearMissCooldown: 0,
  };
});

if (TRAFFIC_GLB_URLS.length > 0) {
  const tLoader = new GLTFLoader();
  TRAFFIC_GLB_URLS.forEach((url, idx) => {
    tLoader.load(url, (gltf) => {
      traffic
        .filter((_, i) => i % TRAFFIC_GLB_URLS.length === idx)
        .forEach((tr) => {
          const clone = gltf.scene.clone(true);
          const b0 = new THREE.Box3().setFromObject(clone);
          const sz = b0.getSize(new THREE.Vector3());
          clone.scale.setScalar(4.6 / (Math.max(sz.x, sz.y, sz.z) || 1));
          const b1 = new THREE.Box3().setFromObject(clone);
          const c1 = b1.getCenter(new THREE.Vector3());
          clone.position.set(-c1.x, -b1.min.y, -c1.z);
          clone.rotation.y = Math.PI;
          tr.mesh.clear();
          tr.mesh.add(makeContactShadow(2.8, 5.4));
          tr.mesh.add(clone);
          tr.wheels = [];
        });
    });
  });
}

// --- Parking Lot Group (3 Stages) ---
const parkingGroup = new THREE.Group();
parkingGroup.visible = false;
scene.add(parkingGroup);
const barrierMat = mat(0xffffff, 0.55);
barrierMat.map = makeStripeBarrierTex();
box(22.4, 1.1, 0.8, barrierMat, 0, 0.55, -66, parkingGroup);
box(22.4, 1.1, 0.8, barrierMat, 0, 0.55, 18, parkingGroup);

const bayFillMat = new THREE.MeshBasicMaterial({
  color: 0xfacc15,
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
});
const bayBorderMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
const bayGroup = new THREE.Group();
parkingGroup.add(bayGroup);
const arrowMat = new THREE.MeshBasicMaterial({
  map: makeArrowFloorTex(),
  transparent: true,
  depthWrite: false,
});
const bayArrow = new THREE.Mesh(
  new THREE.ConeGeometry(0.65, 1.35, 4),
  new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
);
bayArrow.rotation.x = Math.PI;
parkingGroup.add(bayArrow);

function makeCone(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.08, 0.55),
    mat(0x16171c),
  );
  base.position.y = 0.04;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.68, 12),
    mat(0xf97316, 0.5),
  );
  cone.position.y = 0.4;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  band.position.y = 0.44;
  g.add(base, cone, band);
  g.position.set(x, 0, z);
  return g;
}

const PARKING_STAGES = [
  {
    name: "STAGE 1: CURB BAY",
    hint: "Drive into bay → Shift P",
    spawn: { x: -2.6, z: 6, h: 0 },
    bay: { x: 7.9, z: -42, w: 3.4, d: 7.8, type: "parallel" },
    cars: [
      {
        x: 7.9,
        z: -34.2,
        h: 0,
        hx: 1.05,
        hz: 2.25,
        color: 0xd92121,
        type: "coupe",
        plate: "PK 01",
      },
      {
        x: 7.9,
        z: -49.8,
        h: 0,
        hx: 1.05,
        hz: 2.25,
        color: 0xe2e8f0,
        type: "sedan",
        plate: "PK 02",
      },
    ],
    cones: [
      { x: 10.4, z: -39.2 },
      { x: 10.4, z: -44.8 },
    ],
    arrows: [
      { x: -2.6, z: -6, r: 0 },
      { x: -2.6, z: -18, r: 0 },
      { x: 2.2, z: -27, r: -0.65 },
      { x: 7.2, z: -35, r: 0 },
    ],
  },
  {
    name: "STAGE 2: 90° REVERSE BAY",
    hint: "Pass bay → Shift R → Reverse in → P",
    spawn: { x: -2.6, z: 6, h: 0 },
    bay: { x: 7.4, z: -40, w: 6.0, d: 3.4, type: "perp" },
    cars: [
      {
        x: 7.4,
        z: -43.3,
        h: Math.PI / 2,
        hx: 2.25,
        hz: 1.05,
        color: 0x2563eb,
        type: "sedan",
        plate: "REV 1",
      },
      {
        x: 7.4,
        z: -36.7,
        h: Math.PI / 2,
        hx: 2.25,
        hz: 1.05,
        color: 0xea580c,
        type: "suv",
        plate: "REV 2",
      },
    ],
    cones: [
      { x: 10.55, z: -41.4 },
      { x: 10.55, z: -38.6 },
    ],
    arrows: [
      { x: -2.6, z: -8, r: 0 },
      { x: -2.6, z: -26, r: 0 },
      { x: -0.2, z: -40, r: -Math.PI / 2 },
    ],
  },
  {
    name: "STAGE 3: TIGHT PARALLEL",
    hint: "Squeeze straight between cars → Shift P",
    spawn: { x: 2.4, z: 4, h: 0 },
    bay: { x: 7.9, z: -42.5, w: 3.15, d: 7.0, type: "parallel" },
    cars: [
      {
        x: 7.9,
        z: -35.8,
        h: 0,
        hx: 1.02,
        hz: 2.22,
        color: 0x334155,
        type: "suv",
        plate: "PAR 1",
      },
      {
        x: 7.9,
        z: -49.2,
        h: 0,
        hx: 1.02,
        hz: 2.22,
        color: 0x991b1b,
        type: "supercar",
        plate: "PAR 2",
      },
    ],
    cones: [
      { x: 10.45, z: -40.2 },
      { x: 10.45, z: -44.8 },
    ],
    arrows: [
      { x: 2.4, z: -12, r: 0 },
      { x: 2.4, z: -28, r: 0 },
      { x: 4.8, z: -38, r: -0.75 },
    ],
  },
];

let activeParkingObs = [];
let dynamicParkingMeshes = [];
let currentParkStage = Math.min(2, save.parkStage || 0);

function buildParkingStage(stageIdx) {
  dynamicParkingMeshes.forEach((m) => parkingGroup.remove(m));
  dynamicParkingMeshes = [];
  activeParkingObs = [];
  bayGroup.clear();

  const st = PARKING_STAGES[stageIdx];
  const bay = st.bay;
  bayGroup.position.set(bay.x, 0.032, bay.z);
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(bay.w, bay.d),
    bayFillMat,
  );
  fill.rotation.x = -Math.PI / 2;
  bayGroup.add(fill);
  const bT = 0.22;
  [
    { w: bay.w, d: bT, x: 0, z: -bay.d / 2 },
    { w: bay.w, d: bT, x: 0, z: bay.d / 2 },
    { w: bT, d: bay.d, x: -bay.w / 2, z: 0 },
    { w: bT, d: bay.d + bT, x: bay.w / 2, z: 0 },
  ].forEach((b) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, 0.04, b.d),
      bayBorderMat,
    );
    bar.position.set(b.x, 0.02, b.z);
    bayGroup.add(bar);
  });
  bayArrow.position.set(bay.x, 2.8, bay.z);

  st.arrows.forEach((a) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), arrowMat);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = a.r;
    p.position.set(a.x, 0.026, a.z);
    parkingGroup.add(p);
    dynamicParkingMeshes.push(p);
  });
  st.cars.forEach((c) => {
    const built = makeTrafficCar({
      type: c.type,
      color: c.color,
      plate: c.plate,
    });
    built.mesh.position.set(c.x, 0, c.z);
    built.mesh.rotation.y = c.h;
    parkingGroup.add(built.mesh);
    dynamicParkingMeshes.push(built.mesh);
    activeParkingObs.push({ x: c.x, z: c.z, hx: c.hx, hz: c.hz, kind: "car" });
  });
  st.cones.forEach((cn) => {
    const mesh = makeCone(cn.x, cn.z);
    parkingGroup.add(mesh);
    dynamicParkingMeshes.push(mesh);
    activeParkingObs.push({
      x: cn.x,
      z: cn.z,
      hx: 0.34,
      hz: 0.34,
      kind: "cone",
    });
  });
}

// --- Coins, Fuel Cans & Smoke ---
const coinFaceTex = makeCoinTexture();
const coinEdgeMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  metalness: 0.9,
  roughness: 0.2,
});
const coinFaceMat = new THREE.MeshStandardMaterial({
  map: coinFaceTex,
  metalness: 0.85,
  roughness: 0.2,
  emissive: 0x452200,
});
const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 18);
coinGeo.rotateX(Math.PI / 2);

const coinPool = [];
for (let i = 0; i < 48; i++) {
  const mesh = new THREE.Mesh(coinGeo, [coinEdgeMat, coinFaceMat, coinFaceMat]);
  mesh.visible = false;
  scene.add(mesh);
  coinPool.push({ mesh, active: false, x: 0, z: 0, phase: i * 0.4 });
}
let nextCoinZ = -26;
function spawnCoin(x, z) {
  const slot = coinPool.find((c) => !c.active);
  if (!slot) return;
  slot.active = true;
  slot.x = x;
  slot.z = z;
  slot.mesh.visible = true;
  slot.mesh.position.set(x, 0.85, z);
}
function spawnCoinLine() {
  const lx = laneXs[Math.floor(Math.random() * laneXs.length)];
  for (let i = 0; i < 5; i++) spawnCoin(lx, nextCoinZ - i * 6.5);
  nextCoinZ -= 5 * 6.5 + 34;
}

const fuelHaloTex = makeGlowTexture(
  "rgba(34,197,94,0.85)",
  "rgba(34,197,94,0)",
);
const fuelPool = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  box(0.75, 0.92, 0.42, mat(0x16a34a, 0.35, 0.3), 0, 0.46, 0, g);
  box(
    0.78,
    0.18,
    0.44,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    0,
    0.5,
    0,
    g,
  );
  box(0.32, 0.18, 0.12, mat(0x111827), 0, 0.98, 0, g);
  box(0.16, 0.22, 0.16, mat(0xfacc15), 0.22, 0.98, 0, g);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: fuelHaloTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  halo.scale.set(2.2, 2.2, 1);
  halo.position.y = 0.55;
  g.add(halo);
  g.visible = false;
  scene.add(g);
  fuelPool.push({ mesh: g, active: false, x: 0, z: 0 });
}
let nextFuelZ = -75;
function spawnFuelCan() {
  const slot = fuelPool.find((f) => !f.active);
  if (!slot) return;
  slot.active = true;
  slot.x = laneXs[Math.floor(Math.random() * laneXs.length)];
  slot.z = nextFuelZ;
  slot.mesh.visible = true;
  slot.mesh.position.set(slot.x, 0.3, slot.z);
  nextFuelZ -= currentMode === "fuel" ? 95 : 175;
}

const smokePool = [];
for (let i = 0; i < 28; i++) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xeef2f6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  scene.add(sp);
  smokePool.push({ mesh: sp, life: 0 });
}
let smokeIdx = 0;

// --- 2D FX Canvas (Speed Lines & Confetti) ---
const confetti = [];
function triggerConfetti() {
  const colors = ["#38bdf8", "#1d4ed8", "#ef4444", "#facc15", "#22c55e"];
  for (let i = 0; i < 95; i++) {
    confetti.push({
      x: fxCanvas.width * 0.5 + (Math.random() - 0.5) * 160,
      y: fxCanvas.height * 0.3,
      vx: (Math.random() - 0.5) * 11,
      vy: -4 - Math.random() * 8,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.25,
      life: 1,
    });
  }
}

function renderFX(dt, kmh) {
  const w = fxCanvas.width,
    h = fxCanvas.height;
  fxCtx.clearRect(0, 0, w, h);
  const alpha = THREE.MathUtils.clamp((kmh - 140) / 145, 0, 1);
  if (alpha > 0.02) {
    fxCtx.save();
    fxCtx.strokeStyle = `rgba(255, 250, 235, ${alpha * 0.22})`;
    fxCtx.lineWidth = 1.6;
    const cx = w * 0.5,
      cy = h * 0.45,
      maxR = Math.hypot(cx, cy);
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
      const r0 = maxR * (0.5 + Math.random() * 0.14);
      const r1 = r0 + maxR * (0.18 + alpha * 0.2);
      fxCtx.beginPath();
      fxCtx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      fxCtx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      fxCtx.stroke();
    }
    fxCtx.restore();
  }
  for (let i = confetti.length - 1; i >= 0; i--) {
    const p = confetti[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
    p.rot += p.vr;
    p.life -= dt * 0.5;
    if (p.life <= 0 || p.y > h + 20) {
      confetti.splice(i, 1);
      continue;
    }
    fxCtx.save();
    fxCtx.globalAlpha = p.life;
    fxCtx.translate(p.x, p.y);
    fxCtx.rotate(p.rot);
    fxCtx.fillStyle = p.color;
    fxCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    fxCtx.restore();
  }
}

// ================================================================
// STUDIO WEB AUDIO ENGINE (BMW Inline-6 + Reverb + PDC!)
// ================================================================
let audioCtx = null,
  masterGain = null,
  reverbNode = null,
  noiseBuffer = null;
let engSub = null,
  engO1 = null,
  engO2 = null,
  engO3 = null,
  engFilter = null,
  raspFilter = null,
  engGain = null,
  turboOsc = null,
  turboGain = null;
let roadGain = null,
  screechGain = null,
  hornGain = null;
let soundOn = true;
let lastGearNum = 1,
  shiftCutTimer = 0,
  prevGas = false,
  popCooldown = 0,
  pdcTimer = 0;

function createNoiseBuffer(ctx) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029;
    b1 = 0.985 * b1 + w * 0.032;
    b2 = 0.95 * b2 + w * 0.048;
    data[i] = (b0 + b1 + b2 + w * 0.14) * 0.7;
  }
  return buf;
}

function createCityReverb(ctx) {
  const len = Math.floor(ctx.sampleRate * 0.34);
  const imp = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = imp.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8) * 0.45;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = imp;
  return conv;
}

function createSoftClipCurve(amount = 1.75) {
  const n = 512;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) curve[i] = Math.tanh(((i * 2) / n - 1) * amount);
  return curve;
}

function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === "suspended") audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  noiseBuffer = createNoiseBuffer(audioCtx);

  const comp = audioCtx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3.5;
  masterGain = audioCtx.createGain();
  masterGain.gain.value = soundOn ? 0.85 : 0;

  reverbNode = createCityReverb(audioCtx);
  const revGain = audioCtx.createGain();
  revGain.gain.value = 0.16;

  comp.connect(masterGain);
  reverbNode.connect(revGain).connect(comp);
  masterGain.connect(audioCtx.destination);

  const shaper = audioCtx.createWaveShaper();
  shaper.curve = createSoftClipCurve(1.75);
  engFilter = audioCtx.createBiquadFilter();
  engFilter.type = "lowpass";
  engFilter.frequency.value = 260;
  engFilter.Q.value = 2.0;

  raspFilter = audioCtx.createBiquadFilter();
  raspFilter.type = "bandpass";
  raspFilter.frequency.value = 560;
  raspFilter.Q.value = 2.5;
  const raspGain = audioCtx.createGain();
  raspGain.gain.value = 0.34;

  engGain = audioCtx.createGain();
  engGain.gain.value = 0.0001;

  engSub = audioCtx.createOscillator();
  engO1 = audioCtx.createOscillator();
  engO2 = audioCtx.createOscillator();
  engO3 = audioCtx.createOscillator();
  engSub.type = "triangle";
  engO1.type = "sawtooth";
  engO2.type = "sawtooth";
  engO3.type = "triangle";

  const subG = audioCtx.createGain();
  subG.gain.value = 0.6;
  const o1G = audioCtx.createGain();
  o1G.gain.value = 0.36;
  const o2G = audioCtx.createGain();
  o2G.gain.value = 0.28;
  const o3G = audioCtx.createGain();
  o3G.gain.value = 0.26;

  engSub.connect(subG).connect(shaper);
  engO1.connect(o1G).connect(shaper);
  engO2.connect(o2G).connect(shaper);
  engO3.connect(o3G).connect(shaper);
  shaper.connect(engFilter).connect(engGain);
  shaper.connect(raspFilter).connect(raspGain).connect(engGain);
  engGain.connect(comp);
  engGain.connect(reverbNode);

  turboOsc = audioCtx.createOscillator();
  turboOsc.type = "sine";
  turboOsc.frequency.value = 1100;
  turboGain = audioCtx.createGain();
  turboGain.gain.value = 0.0001;
  turboOsc.connect(turboGain).connect(comp);

  const roadSrc = audioCtx.createBufferSource();
  roadSrc.buffer = noiseBuffer;
  roadSrc.loop = true;
  const roadLP = audioCtx.createBiquadFilter();
  roadLP.type = "lowpass";
  roadLP.frequency.value = 340;
  roadGain = audioCtx.createGain();
  roadGain.gain.value = 0.0001;
  roadSrc.connect(roadLP).connect(roadGain).connect(comp);

  const scrSrc = audioCtx.createBufferSource();
  scrSrc.buffer = noiseBuffer;
  scrSrc.loop = true;
  const scrBP1 = audioCtx.createBiquadFilter();
  scrBP1.type = "bandpass";
  scrBP1.frequency.value = 1180;
  scrBP1.Q.value = 10;
  const scrBP2 = audioCtx.createBiquadFilter();
  scrBP2.type = "bandpass";
  scrBP2.frequency.value = 1690;
  scrBP2.Q.value = 9;
  screechGain = audioCtx.createGain();
  screechGain.gain.value = 0.0001;
  scrSrc.connect(scrBP1).connect(screechGain);
  scrSrc.connect(scrBP2).connect(screechGain);
  screechGain.connect(comp);
  screechGain.connect(reverbNode);

  const h1 = audioCtx.createOscillator();
  const h2 = audioCtx.createOscillator();
  h1.type = "sawtooth";
  h2.type = "sawtooth";
  h1.frequency.value = 392;
  h2.frequency.value = 494;
  const hLP = audioCtx.createBiquadFilter();
  hLP.type = "lowpass";
  hLP.frequency.value = 1020;
  hornGain = audioCtx.createGain();
  hornGain.gain.value = 0.0001;
  h1.connect(hLP);
  h2.connect(hLP);
  hLP.connect(hornGain).connect(comp);
  hornGain.connect(reverbNode);

  engSub.start();
  engO1.start();
  engO2.start();
  engO3.start();
  turboOsc.start();
  roadSrc.start();
  scrSrc.start();
  h1.start();
  h2.start();
}

function playNoiseBurst(freq, dur, vol, q = 3) {
  if (!audioCtx || !soundOn || !noiseBuffer) return;
  const t = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = audioCtx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(Math.max(0.0005, vol), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(masterGain);
  if (reverbNode) g.connect(reverbNode);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function playTone(freq, dur = 0.12, type = "sine", vol = 0.08, endFreq = null) {
  if (!audioCtx || !soundOn) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(25, freq), t);
  if (endFreq)
    o.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
  g.gain.setValueAtTime(Math.max(0.0005, vol), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(masterGain);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function playIgnition() {
  if (!audioCtx || !soundOn) return;
  for (let i = 0; i < 3; i++)
    setTimeout(() => playNoiseBurst(260 + i * 50, 0.06, 0.09, 2), i * 85);
  setTimeout(() => {
    playTone(72, 0.36, "sawtooth", 0.09, 148);
    playTone(38, 0.45, "triangle", 0.14, 62);
    playNoiseBurst(380, 0.24, 0.1, 1.8);
  }, 250);
}
function playExhaustPop() {
  const f = 140 + Math.random() * 140;
  playNoiseBurst(f * 2.2, 0.065, save.sportExhaust ? 0.16 : 0.06, 2.2);
  playTone(f, 0.075, "triangle", save.sportExhaust ? 0.1 : 0.035, 52);
}
function playBlinkerClick(tick) {
  playNoiseBurst(tick ? 1550 : 1220, 0.018, 0.075, 4);
  playTone(tick ? 320 : 250, 0.02, "triangle", 0.03);
}
function playGearClunk() {
  playNoiseBurst(680, 0.045, 0.085, 3);
  playTone(170, 0.055, "square", 0.035, 88);
}
function playCrashCrunch() {
  playNoiseBurst(320, 0.28, 0.22, 1.2);
  playTone(92, 0.22, "sawtooth", 0.14, 28);
}
function playWinChime() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    setTimeout(() => playTone(f, 0.38, "triangle", 0.095), i * 95),
  );
}

const GEAR_TOPS = [0, 42, 82, 126, 174, 224, 300];
function getGearAndRpm(kmh) {
  if (gear === "P")
    return {
      gNum: 0,
      label: "P",
      rpm: 0.85 + (held.gas || keys.w || keys.arrowup ? 1.8 : 0),
    };
  if (gear === "R")
    return { gNum: 1, label: "R", rpm: 0.9 + Math.min(4.5, (kmh / 36) * 3.8) };
  if (kmh < 2) return { gNum: 1, label: "D1", rpm: 0.85 };
  let g = 1;
  while (g < 6 && kmh > GEAR_TOPS[g]) g++;
  const lo = g === 1 ? 0 : GEAR_TOPS[g - 1] * 0.72;
  const hi = GEAR_TOPS[g];
  const frac = THREE.MathUtils.clamp((kmh - lo) / (hi - lo), 0, 1);
  return { gNum: g, label: "D" + g, rpm: 1.8 + frac * 5.2 };
}

// --- Game State & UI Events ---
let currentMode = "parking";
let gear = "D";
let blinker = 0,
  blinkerTimer = 0,
  blinkerAutoOff = 0,
  blinkOnPhase = false;
let prevLaneIdx = 1,
  hornHeld = false;
let wheelAngle = 0,
  wheelDragging = false,
  lastPointerAng = 0;

const keys = {};
const held = { gas: false, brake: false };
let running = false,
  paused = false,
  finished = false,
  showcaseAngle = 0.55,
  view = "chase";
let speed = 0,
  heading = 0,
  distance = 0,
  runCoins = 0,
  fuel = 100,
  hp = 100,
  elapsedTime = 0;
let speedTimer = 35,
  nextCheckpoint = 250,
  nextMilestone = 500,
  bayHoldTimer = 0;
let crashCooldown = 0,
  shakePower = 0,
  last = 0,
  signalClock = 0;

function updateMenuStats() {
  document.getElementById("menuCoins").textContent = `🪙 ${save.coins}`;
  document.getElementById("menuBest").textContent = `${save.bestDist} M`;
  document.getElementById("menuStage").textContent =
    `Stage ${Math.min(3, (save.parkStage || 0) + 1)}/3`;
}
updateMenuStats();

function applyPaint(hex, hoodHex) {
  save.paint = hex;
  save.hood = hoodHex;
  playerPaintMat.color.set(hex);
  hoodEdge.style.background = `linear-gradient(180deg, ${hoodHex} 0%, ${hex} 100%)`;
  persistSave();
}
applyPaint(save.paint, save.hood);

document.querySelectorAll(".swatch").forEach((sw) => {
  sw.classList.toggle(
    "active",
    sw.dataset.hex.toLowerCase() === save.paint.toLowerCase(),
  );
  sw.addEventListener("click", () => {
    document
      .querySelectorAll(".swatch")
      .forEach((x) => x.classList.remove("active"));
    sw.classList.add("active");
    applyPaint(sw.dataset.hex, sw.dataset.hood);
  });
});

function syncExhaustBtn() {
  btnExhaust.textContent = save.sportExhaust
    ? "Exhaust: Sport+"
    : "Exhaust: Comfort";
  btnExhaust.classList.toggle("sport", save.sportExhaust);
}
syncExhaustBtn();
btnExhaust.addEventListener("click", () => {
  save.sportExhaust = !save.sportExhaust;
  syncExhaustBtn();
  persistSave();
});
btnTime.addEventListener("click", () =>
  applySkyTheme(save.skyTheme === "day" ? "sunset" : "day"),
);

function setGear(nextGear) {
  if (gear === nextGear) return;
  gear = nextGear;
  ["P", "R", "D"].forEach((g) =>
    document.getElementById("gear" + g).classList.toggle("active", g === gear),
  );
  playGearClunk();
}

function toggleBlinker(dir) {
  if (blinker === dir) {
    blinker = 0;
    blinkerAutoOff = 0;
  } else {
    blinker = dir;
    blinkerTimer = 0;
    blinkOnPhase = true;
    blinkerAutoOff = 5.5;
    playBlinkerClick(true);
  }
  btnSigL.classList.toggle("active-sig", blinker === -1);
  btnSigR.classList.toggle("active-sig", blinker === 1);
}

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".mode-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;
  });
});
["P", "R", "D"].forEach((g) => {
  document.getElementById("gear" + g).addEventListener("pointerdown", (e) => {
    e.preventDefault();
    initAudio();
    setGear(g);
  });
});
btnSigL.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  initAudio();
  toggleBlinker(-1);
});
btnSigR.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  initAudio();
  toggleBlinker(1);
});
btnHorn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  initAudio();
  hornHeld = true;
});
["pointerup", "pointercancel", "pointerleave"].forEach((ev) =>
  btnHorn.addEventListener(ev, () => (hornHeld = false)),
);

function bindPedal(el, prop) {
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    initAudio();
    held[prop] = true;
    el.classList.add("pressed");
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) =>
    el.addEventListener(ev, () => {
      held[prop] = false;
      el.classList.remove("pressed");
    }),
  );
}
bindPedal(btnGasEl, "gas");
bindPedal(btnBrakeEl, "brake");

function pointerAngleOnWheel(e) {
  const rect = wheelWrap.getBoundingClientRect();
  return Math.atan2(
    e.clientY - (rect.top + rect.height / 2),
    e.clientX - (rect.left + rect.width / 2),
  );
}
wheelWrap.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  initAudio();
  wheelDragging = true;
  wheelWrap.setPointerCapture(e.pointerId);
  lastPointerAng = pointerAngleOnWheel(e);
});
wheelWrap.addEventListener("pointermove", (e) => {
  if (!wheelDragging) return;
  const ang = pointerAngleOnWheel(e);
  let d = ang - lastPointerAng;
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  lastPointerAng = ang;
  wheelAngle = THREE.MathUtils.clamp(wheelAngle + d * 1.15, -3.1, 3.1);
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) =>
  wheelWrap.addEventListener(ev, () => (wheelDragging = false)),
);

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === "c") toggleCam();
  if (k === "escape") togglePause();
  if (k === "p") setGear("P");
  if (k === "r") setGear(gear === "R" ? "D" : "R");
  if (k === "f") setGear("D");
  if (k === "q" && !e.repeat) toggleBlinker(-1);
  if (k === "e" && !e.repeat) toggleBlinker(1);
  if (k === "h") {
    initAudio();
    hornHeld = true;
  }
});
addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === "h") hornHeld = false;
});

function laneIndexOf(x) {
  if (x < -5.6) return 0;
  if (x < 0) return 1;
  if (x < 5.6) return 2;
  return 3;
}

function showToast(text, color = "#facc15") {
  const el = document.createElement("div");
  el.className = "toast";
  el.style.color = color;
  el.textContent = text;
  toastLayer.appendChild(el);
  setTimeout(() => el.remove(), 1080);
}

function resetGame() {
  speed = 0;
  heading = 0;
  distance = 0;
  runCoins = 0;
  hp = 100;
  fuel = currentMode === "fuel" ? 40 : 100;
  elapsedTime = 0;
  speedTimer = 35;
  nextCheckpoint = 250;
  nextMilestone = 500;
  bayHoldTimer = 0;
  crashCooldown = 0;
  shakePower = 0;
  signalClock = 0;
  lastGearNum = 1;
  shiftCutTimer = 0;
  blinker = 0;
  blinkerAutoOff = 0;
  btnSigL.classList.remove("active-sig");
  btnSigR.classList.remove("active-sig");
  wheelAngle = 0;
  nextCoinZ = -26;
  nextFuelZ = currentMode === "fuel" ? -68 : -150;
  confetti.length = 0;
  setGear("D");

  const isPark = currentMode === "parking";
  parkingGroup.visible = isPark && running;
  radarWrap.style.display = isPark && running ? "flex" : "none";

  scenery.forEach((s) => (s.obj.position.z = s.initZ));
  lights.forEach((l) => {
    l.obj.visible = !isPark;
    l.obj.position.z = l.initZ;
    l.checked = false;
    l.setState("green");
  });
  coinPool.forEach((c) => {
    c.active = false;
    c.mesh.visible = false;
  });
  fuelPool.forEach((f) => {
    f.active = false;
    f.mesh.visible = false;
  });
  smokePool.forEach((p) => {
    p.life = 0;
    p.mesh.material.opacity = 0;
  });

  if (isPark && running) {
    buildParkingStage(currentParkStage);
    const st = PARKING_STAGES[currentParkStage];
    car.position.set(st.spawn.x, 0, st.spawn.z);
    heading = st.spawn.h;
    car.rotation.set(0, heading, 0);
    roadGroup.position.z = -140;
    traffic.forEach((tr) => (tr.mesh.visible = false));
    finishGate.group.visible = false;
    checkpointGate.group.visible = false;
    modeHudEl.textContent = `BMW M4 · ${st.name} · ${st.hint}`;
  } else {
    car.position.set(running ? -2.6 : 1.2, 0, START_Z);
    car.rotation.set(0, 0, 0);
    roadGroup.position.z =
      Math.floor(car.position.z / dashStep) * dashStep - 140;
    traffic.forEach((tr) => {
      tr.mesh.visible = running;
      tr.mesh.position.set(tr.initX, 0, tr.initZ);
      tr.curSpeed = tr.baseSpeed;
      tr.flashTimer = 0;
      tr.nearMissCooldown = 0;
    });
    if (running) {
      for (let i = 0; i < 6; i++) spawnCoinLine();
      for (let i = 0; i < 2; i++) spawnFuelCan();
    }
    if (currentMode === "fuel") {
      finishGate.setLabel("FUEL FINISH 1000 M");
      finishGate.group.position.set(0, 0, START_Z - 1000);
      finishGate.group.visible = running;
      checkpointGate.group.visible = false;
    } else if (currentMode === "speed") {
      finishGate.setLabel("SPEED FINISH 1000 M");
      finishGate.group.position.set(0, 0, START_Z - 1000);
      finishGate.group.visible = running;
      checkpointGate.setLabel("CP 250 M +8s");
      checkpointGate.group.position.set(0, 0, START_Z - 250);
      checkpointGate.group.visible = running;
    } else {
      finishGate.setLabel("500 M BONUS");
      finishGate.group.position.set(0, 0, START_Z - 500);
      finishGate.group.visible = running;
      checkpointGate.group.visible = false;
    }
  }
  prevLaneIdx = laneIndexOf(car.position.x);
  resultOverlayEl.classList.add("hidden");
  coinsHudEl.textContent = "🪙 0";
  speedEl.textContent = "000 KM/H";
  gearHudEl.textContent = "D1";
  fuelFillEl.style.width = `${fuel}%`;
  hpFillEl.style.width = `${hp}%`;
  if (arcade) arcade.setScore(0, { sound: false });
}

function respawnTrafficCar(tr) {
  const lx = laneXs[Math.floor(Math.random() * laneXs.length)];
  let spawnZ = car.position.z - 165 - Math.random() * 95;
  for (let attempt = 0; attempt < 8; attempt++) {
    const hit = traffic.some(
      (o) =>
        o !== tr &&
        Math.abs(o.mesh.position.x - lx) < 1.5 &&
        Math.abs(o.mesh.position.z - spawnZ) < 30,
    );
    if (!hit) break;
    spawnZ -= 32;
  }
  tr.mesh.position.set(lx, 0, spawnZ);
  tr.curSpeed = tr.baseSpeed;
  tr.flashTimer = 0;
  tr.nearMissCooldown = 0;
}

function endRun(title, subtitle, bonusCoins = 0, isWin = false) {
  if (finished) return;
  finished = true;
  running = false;
  hornHeld = false;
  if (bonusCoins > 0) runCoins += bonusCoins;
  save.coins += runCoins;
  const dFloor = Math.floor(distance);
  if (currentMode !== "parking" && dFloor > save.bestDist)
    save.bestDist = dFloor;
  if (currentMode === "parking" && isWin) {
    currentParkStage = (currentParkStage + 1) % PARKING_STAGES.length;
    save.parkStage = currentParkStage;
  }
  persistSave();
  updateMenuStats();

  if (arcade) {
    const arcadeScore =
      currentMode === "parking" ? runCoins : Math.max(dFloor, runCoins);
    arcade.setScore(arcadeScore, { sound: false });
    arcade.finish(isWin ? "win" : "gameover");
  }

  document.getElementById("resTitle").textContent = title;
  document.getElementById("resSub").textContent = subtitle;
  document.getElementById("resLabel1").textContent =
    currentMode === "parking" ? "CONDITION" : "DISTANCE";
  document.getElementById("resVal1").textContent =
    currentMode === "parking" ? `${Math.round(hp)}%` : `${dFloor} M`;
  document.getElementById("resTime").textContent = `${elapsedTime.toFixed(1)}s`;
  document.getElementById("resCoins").textContent = `+${runCoins}`;
  document.getElementById("resWallet").textContent = `🪙 ${save.coins}`;
  document.getElementById("btnPlayAgain").textContent =
    currentMode === "parking" && isWin ? "NEXT BAY" : "RETRY";
  resultOverlayEl.classList.remove("hidden");
  if (isWin) {
    triggerConfetti();
    playWinChime();
  } else {
    playTone(155, 0.36, "sawtooth", 0.08, 62);
  }
}

function startSelectedMode() {
  initAudio();
  playIgnition();
  running = true;
  paused = false;
  document.getElementById("btnPause").textContent = "❚❚";
  overlayEl.classList.add("hidden");
  resetGame();
}

function openMenu() {
  running = false;
  paused = false;
  hornHeld = false;
  car.visible = true;
  cockpitOverlay.style.display = "none";
  view = "chase";
  resultOverlayEl.classList.add("hidden");
  overlayEl.classList.remove("hidden");
  resetGame();
}

function toggleCam() {
  if (!running) return;
  view = view === "chase" ? "cockpit" : "chase";
  cockpitOverlay.style.display = view === "cockpit" ? "block" : "none";
  car.visible = view !== "cockpit";
}

function togglePause() {
  if (!running || finished) return;
  paused = !paused;
  document.getElementById("btnPause").textContent = paused ? "▶" : "❚❚";
}

document.getElementById("btnStart").onclick = startSelectedMode;
document.getElementById("btnPlayAgain").onclick = startSelectedMode;
document.getElementById("btnChangeMode").onclick = openMenu;
document.getElementById("btnModes").onclick = openMenu;
document.getElementById("btnPause").onclick = togglePause;
document.getElementById("btnRestart").onclick = () => {
  if (running || finished) startSelectedMode();
};
document.getElementById("btnCam").onclick = toggleCam;
document.getElementById("btnSound").onclick = () => {
  soundOn = !soundOn;
  document.getElementById("btnSound").textContent = soundOn ? "🔊" : "🔇";
  if (masterGain && audioCtx)
    masterGain.gain.setTargetAtTime(
      soundOn ? 0.85 : 0,
      audioCtx.currentTime,
      0.04,
    );
};
document.getElementById("btnInfo").onclick = () => {
  alert(
    "BMW Dr. Flash Driving Controls:\n• Drag Steering Wheel or A/D / ←/→\n• W/↑ : Gas · S/↓ : Brake\n• Shifter: P (Park) / R (Reverse) / F (Drive)\n• Q / E : Blinkers (lane bonus!)\n• H : BMW Dual-Tone Horn (moves traffic!)\n• C : Chase / Cockpit Cam\n• The default car model is loaded from games/assets/car.glb.",
  );
};

function resize() {
  const w = root.clientWidth,
    h = root.clientHeight;
  renderer.setSize(w, h);
  fxCanvas.width = w;
  fxCanvas.height = h;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(root);
resize();

function carHitsAABB(cx, cz, head, hx, hz, ox, oz) {
  const fx = -Math.sin(head) * 1.3;
  const fz = -Math.cos(head) * 1.3;
  for (const p of [
    { x: cx + fx, z: cz + fz },
    { x: cx - fx, z: cz - fz },
  ]) {
    const clX = THREE.MathUtils.clamp(p.x, ox - hx, ox + hx);
    const clZ = THREE.MathUtils.clamp(p.z, oz - hz, oz + hz);
    const dx = p.x - clX,
      dz = p.z - clZ;
    if (dx * dx + dz * dz < 0.96 * 0.96) return true;
  }
  return false;
}

function nearestObstacleDist() {
  let minD = 99;
  const fx = -Math.sin(heading) * 2.15;
  const fz = -Math.cos(heading) * 2.15;
  for (const b of [
    { x: car.position.x + fx, z: car.position.z + fz },
    { x: car.position.x - fx, z: car.position.z - fz },
  ]) {
    minD = Math.min(
      minD,
      Math.abs(b.x - -11.0),
      Math.abs(b.x - 11.0),
      Math.abs(b.z - -65.5),
      Math.abs(b.z - 17.5),
    );
    for (const obs of activeParkingObs) {
      const clX = THREE.MathUtils.clamp(b.x, obs.x - obs.hx, obs.x + obs.hx);
      const clZ = THREE.MathUtils.clamp(b.z, obs.z - obs.hz, obs.z + obs.hz);
      const d = Math.hypot(b.x - clX, b.z - clZ);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

function renderParkingRadar(bayStatus, minDist) {
  if (currentMode !== "parking" || !running) return;
  const w = radarCanvas.width,
    h = radarCanvas.height;
  radarCtx.clearRect(0, 0, w, h);
  radarCtx.fillStyle = "#181d26";
  radarCtx.fillRect(0, 0, w, h);
  const mx = (wx) => ((wx + 12) / 24) * w;
  const mz = (wz) => ((wz + 60) / 74) * h;

  radarCtx.fillStyle = "#64748b";
  radarCtx.fillRect(0, 0, mx(-11), h);
  radarCtx.fillRect(mx(11), 0, w - mx(11), h);
  radarCtx.strokeStyle = "rgba(244,180,52,0.6)";
  radarCtx.lineWidth = 1.5;
  radarCtx.beginPath();
  radarCtx.moveTo(mx(0), 0);
  radarCtx.lineTo(mx(0), h);
  radarCtx.stroke();

  const b = PARKING_STAGES[currentParkStage].bay;
  radarCtx.fillStyle =
    bayStatus === "green"
      ? "rgba(34,197,94,0.45)"
      : bayStatus === "yellow"
        ? "rgba(250,204,21,0.38)"
        : "rgba(239,68,68,0.28)";
  radarCtx.strokeStyle =
    bayStatus === "green"
      ? "#4ade80"
      : bayStatus === "yellow"
        ? "#facc15"
        : "#f87171";
  radarCtx.lineWidth = 2;
  radarCtx.fillRect(
    mx(b.x - b.w / 2),
    mz(b.z - b.d / 2),
    (b.w / 24) * w,
    (b.d / 74) * h,
  );
  radarCtx.strokeRect(
    mx(b.x - b.w / 2),
    mz(b.z - b.d / 2),
    (b.w / 24) * w,
    (b.d / 74) * h,
  );

  activeParkingObs.forEach((o) => {
    radarCtx.fillStyle = o.kind === "cone" ? "#f97316" : "#94a3b8";
    radarCtx.fillRect(
      mx(o.x - o.hx),
      mz(o.z - o.hz),
      Math.max(2.5, ((o.hx * 2) / 24) * w),
      Math.max(2.5, ((o.hz * 2) / 74) * h),
    );
  });

  radarCtx.save();
  radarCtx.translate(mx(car.position.x), mz(car.position.z));
  radarCtx.rotate(-heading);
  const cw = (2.1 / 24) * w,
    cl = (4.8 / 74) * h;
  radarCtx.fillStyle = save.paint;
  radarCtx.fillRect(-cw / 2, -cl / 2, cw, cl);
  radarCtx.fillStyle = "#fff";
  radarCtx.fillRect(-cw / 2 + 1, -cl / 2, cw - 2, 2);
  radarCtx.restore();

  if (minDist < 1.0) {
    pdcStatus.style.color = "#ef4444";
    pdcStatus.textContent = `PDC STOP ${minDist.toFixed(1)}m`;
  } else if (minDist < 3.6) {
    pdcStatus.style.color = "#facc15";
    pdcStatus.textContent = `PDC ${minDist.toFixed(1)}m`;
  } else {
    pdcStatus.style.color = "#4ade80";
    pdcStatus.textContent = "PDC CLEAR";
  }
}

// --- Main Loop ---
function animate(t) {
  requestAnimationFrame(animate);
  const dt = Math.min((t - last) / 1000 || 0, 0.04);
  last = t;

  let bayStatus = "red";
  let minPdcDist = 99;

  const kLeft = keys.a || keys.arrowleft;
  const kRight = keys.d || keys.arrowright;
  if (!wheelDragging) {
    if (kLeft)
      wheelAngle = THREE.MathUtils.lerp(
        wheelAngle,
        -2.6,
        Math.min(1, dt * 8.5),
      );
    else if (kRight)
      wheelAngle = THREE.MathUtils.lerp(wheelAngle, 2.6, Math.min(1, dt * 8.5));
    else
      wheelAngle = THREE.MathUtils.lerp(wheelAngle, 0, Math.min(1, dt * 6.8));
  }
  wheelSvg.style.transform = `rotate(${(wheelAngle * 180) / Math.PI}deg)`;
  const steerInput = wheelAngle / 3.1;
  playerFrontSteerPivots.forEach((p) => (p.rotation.y = -steerInput * 0.44));

  if (blinker !== 0) {
    blinkerTimer += dt;
    blinkerAutoOff -= dt;
    if (blinkerTimer >= 0.42) {
      blinkerTimer = 0;
      blinkOnPhase = !blinkOnPhase;
      if (running && !paused) playBlinkerClick(blinkOnPhase);
    }
    if (blinkerAutoOff <= 0) {
      blinker = 0;
      btnSigL.classList.remove("active-sig");
      btnSigR.classList.remove("active-sig");
    }
  } else blinkOnPhase = false;

  ledL.classList.toggle("on", blinker === -1 && blinkOnPhase);
  ledR.classList.toggle("on", blinker === 1 && blinkOnPhase);
  playerAmberL.color.setHex(
    blinker === -1 && blinkOnPhase ? 0xffa800 : 0x3b2806,
  );
  playerAmberR.color.setHex(
    blinker === 1 && blinkOnPhase ? 0xffa800 : 0x3b2806,
  );

  if (running && !paused && !finished) {
    elapsedTime += dt;
    if (crashCooldown > 0) crashCooldown -= dt;
    if (popCooldown > 0) popCooldown -= dt;
    if (shiftCutTimer > 0) shiftCutTimer -= dt;

    const go = held.gas || keys.w || keys.arrowup;
    const brake = held.brake || keys.s || keys.arrowdown;
    btnBrakeEl.classList.toggle("pressed", Boolean(brake));
    btnGasEl.classList.toggle("pressed", Boolean(go));

    playerRevMat.color.setHex(gear === "R" ? 0xffffff : 0x303642);
    playerBrakeMat.color.setHex(brake || gear === "P" ? 0xff1e2e : 0xb91c1c);
    playerHalos.forEach(
      (h) => (h.material.opacity = brake || gear === "P" ? 0.72 : 0.25),
    );

    if (currentMode === "fuel" || currentMode === "highway") {
      const baseDrain = currentMode === "fuel" ? 4.3 : 1.5;
      const load = go && gear !== "P" ? 1.0 + Math.abs(speed) / 92 : 0.14;
      fuel = Math.max(0, fuel - baseDrain * load * dt);
    }

    const maxFwd =
      currentMode === "parking" ? 13.0 : currentMode === "speed" ? 78 : 66;
    const hasFuel =
      currentMode === "parking" || currentMode === "speed" || fuel > 0.2;
    let targetSpeed = 0;
    if (gear === "P") targetSpeed = 0;
    else if (gear === "R")
      targetSpeed =
        go && hasFuel ? -10.5 : currentMode === "parking" && hasFuel ? -0.5 : 0;
    else targetSpeed = go && hasFuel ? maxFwd : 0;
    if (brake) targetSpeed = 0;

    const accelRate =
      gear === "P"
        ? 8.5
        : brake
          ? 5.6
          : go
            ? currentMode === "parking"
              ? 3.2
              : 1.85
            : 0.92;
    const prevSpeed = speed;
    speed += (targetSpeed - speed) * Math.min(1, dt * accelRate);
    if (Math.abs(speed) < 0.04 && !go) speed = 0;

    const accelG = (speed - prevSpeed) / Math.max(0.01, dt);
    playerBodyGroup.rotation.x = THREE.MathUtils.lerp(
      playerBodyGroup.rotation.x,
      THREE.MathUtils.clamp(accelG * 0.0012, -0.025, 0.028),
      0.14,
    );
    playerWheels.forEach((w) => (w.rotation.x -= (speed * dt) / 0.355));

    const kmh = Math.round(Math.abs(speed) * 3.6);
    const { gNum, label: gLabel, rpm } = getGearAndRpm(kmh);
    if (gNum > lastGearNum && go && gear === "D") {
      shiftCutTimer = 0.095;
      if (save.sportExhaust) playExhaustPop();
    }
    lastGearNum = gNum;
    if (prevGas && !go && kmh > 46 && popCooldown <= 0 && gear === "D") {
      popCooldown = 0.7;
      playExhaustPop();
      if (save.sportExhaust) setTimeout(playExhaustPop, 120);
    }
    prevGas = Boolean(go);

    if (currentMode === "parking") {
      if (Math.abs(speed) > 0.06) {
        heading -=
          steerInput *
          1.58 *
          THREE.MathUtils.clamp(speed / 6.6, -1.15, 1.15) *
          dt;
      }
      const nextX = car.position.x - Math.sin(heading) * speed * dt;
      const nextZ = car.position.z - Math.cos(heading) * speed * dt;

      let bumped = false;
      const fx = -Math.sin(heading) * 1.3;
      const fz = -Math.cos(heading) * 1.3;
      for (const pt of [
        { x: nextX + fx, z: nextZ + fz },
        { x: nextX - fx, z: nextZ - fz },
      ]) {
        if (pt.x < -10.2 || pt.x > 10.2 || pt.z < -64.8 || pt.z > 16.8)
          bumped = true;
      }
      for (const obs of activeParkingObs) {
        if (carHitsAABB(nextX, nextZ, heading, obs.hx, obs.hz, obs.x, obs.z)) {
          bumped = true;
          break;
        }
      }
      if (bumped) {
        speed = -speed * 0.42;
        if (crashCooldown <= 0) {
          crashCooldown = 0.7;
          hp = Math.max(0, hp - 18);
          shakePower = 0.28;
          playCrashCrunch();
          showToast("BUMP! -18%", "#f87171");
          if (hp <= 0)
            endRun(
              "CAR DAMAGED!",
              "Too many bumps! Use radar & brake.",
              0,
              false,
            );
        }
      } else {
        car.position.x = nextX;
        car.position.z = nextZ;
      }
      car.rotation.y = heading;

      minPdcDist = nearestObstacleDist();
      if (minPdcDist < 3.6 && Math.abs(speed) > 0.08) {
        pdcTimer -= dt;
        if (pdcTimer <= 0) {
          if (minPdcDist < 0.95) {
            playTone(940, 0.12, "sine", 0.065);
            pdcTimer = 0.11;
          } else {
            playTone(880, 0.06, "sine", 0.05);
            pdcTimer = THREE.MathUtils.clamp(
              (minPdcDist - 0.8) * 0.2,
              0.16,
              0.62,
            );
          }
        }
      } else pdcTimer = 0;

      const st = PARKING_STAGES[currentParkStage];
      const b = st.bay;
      const dx = Math.abs(car.position.x - b.x);
      const dz = Math.abs(car.position.z - b.z);
      const inZone =
        dx <= Math.max(0.75, b.w / 2 - 0.65) &&
        dz <= Math.max(0.75, b.d / 2 - 0.65);
      const aligned =
        b.type === "perp"
          ? Math.abs(Math.cos(heading)) < 0.28
          : Math.abs(Math.sin(heading)) < 0.24;

      bayStatus =
        inZone && aligned
          ? "green"
          : dx < b.w * 0.85 && dz < b.d * 0.85
            ? "yellow"
            : "red";
      const colorHex =
        bayStatus === "green"
          ? 0x22c55e
          : bayStatus === "yellow"
            ? 0xfacc15
            : 0xef4444;
      bayBorderMat.color.setHex(colorHex);
      bayFillMat.color.setHex(colorHex);
      bayArrow.position.y = 2.6 + Math.sin(t * 0.006) * 0.28;
      bayArrow.material.color.setHex(colorHex);

      if (bayStatus === "green") {
        if (gear === "P" && Math.abs(speed) < 1.2) {
          const bonus = Math.round(180 + hp * 1.2);
          endRun(
            hp >= 90 ? "PERFECT PARK!" : "GOOD PARK!",
            `${st.name} cleared · Bonus +${bonus}`,
            bonus,
            true,
          );
        } else if (Math.abs(speed) < 0.25 && (brake || !go)) {
          bayHoldTimer += dt;
          if (bayHoldTimer >= 1.2) {
            setGear("P");
            const bonus = Math.round(160 + hp);
            endRun(
              "PARKED!",
              `${st.name} cleared · Bonus +${bonus}`,
              bonus,
              true,
            );
          }
        } else bayHoldTimer = 0;
      } else bayHoldTimer = 0;
    } else {
      const move = speed * dt;
      car.position.x = THREE.MathUtils.clamp(
        car.position.x +
          steerInput * 11.4 * dt * Math.max(0.26, Math.abs(speed) / 26),
        -8.8,
        8.8,
      );
      heading = THREE.MathUtils.lerp(heading, -steerInput * 0.13, 0.15);
      car.rotation.y = heading;
      playerBodyGroup.rotation.z = THREE.MathUtils.lerp(
        playerBodyGroup.rotation.z,
        -steerInput * 0.038,
        0.14,
      );

      const prevZ = car.position.z;
      car.position.z -= move;
      distance = Math.max(0, START_Z - car.position.z);

      if (arcade && Math.floor(distance) % 15 === 0) {
        arcade.setScore(Math.floor(distance), { sound: false });
      }

      const newLane = laneIndexOf(car.position.x);
      if (newLane !== prevLaneIdx) {
        if (blinker === (newLane > prevLaneIdx ? 1 : -1)) {
          runCoins += 15;
          showToast("SIGNAL BONUS +15", "#4ade80");
          playTone(784, 0.12, "triangle", 0.06, 1175);
        }
        prevLaneIdx = newLane;
      }

      roadGroup.position.z =
        Math.floor(car.position.z / dashStep) * dashStep - 140;
      scenery.forEach((s) => {
        if (s.obj.position.z > car.position.z + 36)
          s.obj.position.z -= scenerySpan;
        if (s.obj.position.z < car.position.z - (scenerySpan - 36))
          s.obj.position.z += scenerySpan;
      });

      signalClock += dt;
      lights.forEach((l) => {
        if (l.obj.position.z > car.position.z + 35) {
          l.obj.position.z -= 280;
          l.checked = false;
        }
        if (l.obj.position.z < car.position.z - 245) l.obj.position.z += 280;
        if (currentMode === "speed") l.setState("green");
        else {
          const ph = (signalClock + l.phase) % 13;
          const st = ph < 7 ? "green" : ph < 9 ? "yellow" : "red";
          l.setState(st);
          const dzL = car.position.z - l.obj.position.z;
          if (!l.checked && dzL < 1.2 && dzL > -3.5) {
            l.checked = true;
            if (st === "red" && Math.abs(speed) > 8) {
              runCoins = Math.max(0, runCoins - 20);
              showToast("RED LIGHT! -20", "#f87171");
              playTone(210, 0.2, "sawtooth", 0.06, 130);
            }
          } else if (
            !l.checked &&
            st === "red" &&
            dzL > 3.5 &&
            dzL < 11 &&
            Math.abs(speed) < 0.8
          ) {
            l.checked = true;
            runCoins += 25;
            showToast("SAFE STOP +25", "#4ade80");
            playTone(880, 0.14, "triangle", 0.07, 1320);
          }
        }
      });

      if (nextCoinZ > car.position.z - 220) spawnCoinLine();
      const minZ = Math.min(prevZ, car.position.z) - 2.0;
      const maxZ = Math.max(prevZ, car.position.z) + 2.0;
      coinPool.forEach((c) => {
        if (!c.active) return;
        c.mesh.rotation.y += dt * 3.8;
        c.mesh.position.y = 0.85 + Math.sin(t * 0.005 + c.phase) * 0.14;
        if (
          c.z >= minZ &&
          c.z <= maxZ &&
          Math.abs(c.x - car.position.x) < 2.25
        ) {
          c.active = false;
          c.mesh.visible = false;
          runCoins += 10;
          playTone(1046, 0.1, "triangle", 0.055, 1568);
          showToast("+10", "#facc15");
        } else if (c.z > car.position.z + 20) {
          c.active = false;
          c.mesh.visible = false;
        }
      });

      if (nextFuelZ > car.position.z - 220) spawnFuelCan();
      fuelPool.forEach((f) => {
        if (!f.active) return;
        f.mesh.rotation.y += dt * 2.2;
        f.mesh.position.y = 0.35 + Math.sin(t * 0.006) * 0.12;
        if (
          f.z >= minZ &&
          f.z <= maxZ &&
          Math.abs(f.x - car.position.x) < 2.2
        ) {
          f.active = false;
          f.mesh.visible = false;
          fuel = Math.min(100, fuel + 30);
          playTone(620, 0.15, "triangle", 0.08, 1240);
          showToast("FUEL +30% ⛽", "#4ade80");
        } else if (f.z > car.position.z + 20) {
          f.active = false;
          f.mesh.visible = false;
        }
      });

      traffic.forEach((tr) => {
        let tgtSpd = tr.baseSpeed;
        let braking = false;
        if (currentMode !== "speed") {
          for (const l of lights) {
            if (l.state === "red" || l.state === "yellow") {
              const stopDist = tr.mesh.position.z - (l.obj.position.z + 6.5);
              if (stopDist > -1 && stopDist < 24) {
                tgtSpd = stopDist < 3 ? 0 : tr.baseSpeed * (stopDist / 24);
                braking = true;
              }
            }
          }
        }
        for (const other of traffic) {
          if (other === tr) continue;
          if (Math.abs(other.mesh.position.x - tr.mesh.position.x) < 1.6) {
            const dFront = tr.mesh.position.z - other.mesh.position.z;
            if (dFront > 4 && dFront < 14) {
              tgtSpd = Math.min(tgtSpd, other.curSpeed * 0.85);
              if (dFront < 7) tgtSpd = 0;
              braking = true;
            }
          }
        }
        tr.curSpeed +=
          (tgtSpd - tr.curSpeed) * Math.min(1, dt * (braking ? 3.8 : 1.6));
        const trMove = tr.curSpeed * dt;
        tr.mesh.position.z -= trMove;
        tr.wheels.forEach((w) => (w.rotation.x -= trMove / tr.wheelR));
        if (tr.flashTimer > 0) tr.flashTimer -= dt;
        const showBrakes = braking || tr.flashTimer > 0;
        tr.brakeGlowMat.color.setHex(showBrakes ? 0xff4455 : 0xc0152a);
        tr.halos.forEach(
          (h) => (h.material.opacity = showBrakes ? 0.78 : 0.25),
        );
        if (tr.nearMissCooldown > 0) tr.nearMissCooldown -= dt;

        const dzFront = car.position.z - tr.mesh.position.z;
        if (
          hornHeld &&
          dzFront > 4 &&
          dzFront < 32 &&
          Math.abs(tr.mesh.position.x - car.position.x) < 2.4
        ) {
          tr.mesh.position.x = THREE.MathUtils.clamp(
            tr.mesh.position.x + (tr.mesh.position.x >= 0 ? 1 : -1) * dt * 2.8,
            -8.2,
            8.2,
          );
        }
        if (
          tr.mesh.position.z > car.position.z + 34 ||
          tr.mesh.position.z < car.position.z - 260
        )
          respawnTrafficCar(tr);

        const dz = Math.abs(tr.mesh.position.z - car.position.z);
        const dx = Math.abs(tr.mesh.position.x - car.position.x);
        if (dz < 4.4 && dx < 1.95 && crashCooldown <= 0) {
          crashCooldown = 0.65;
          const dmg = Math.abs(speed) > 38 ? 35 : 22;
          hp = Math.max(0, hp - dmg);
          speed *= 0.6;
          shakePower = 0.36;
          tr.flashTimer = 0.6;
          playCrashCrunch();
          showToast(`HIT! -${dmg}%`, "#f87171");
          car.position.x = THREE.MathUtils.clamp(
            car.position.x +
              (car.position.x < tr.mesh.position.x ? -0.75 : 0.75),
            -8.8,
            8.8,
          );
          if (hp <= 0)
            endRun("CRASHED!", "Car condition reached 0%.", 0, false);
        } else if (
          dz < 3.6 &&
          dx >= 1.95 &&
          dx < 3.5 &&
          Math.abs(speed) > 26 &&
          tr.nearMissCooldown <= 0
        ) {
          tr.nearMissCooldown = 1.4;
          runCoins += 25;
          showToast("NEAR MISS +25", "#38bdf8");
          playTone(880, 0.11, "triangle", 0.06, 1320);
        }
      });

      if (currentMode === "fuel") {
        if (distance >= 1000)
          endRun(
            "MISSION CLEAR!",
            "1000 M reached before fuel ran out!",
            220,
            true,
          );
        else if (fuel <= 0.05 && Math.abs(speed) < 0.8)
          endRun("OUT OF FUEL!", "Pick green cans & ease throttle!", 0, false);
      } else if (currentMode === "speed") {
        speedTimer = Math.max(0, speedTimer - dt);
        if (distance >= nextCheckpoint && nextCheckpoint < 1000) {
          speedTimer += 8;
          runCoins += 50;
          showToast(`CP ${nextCheckpoint} M · +8s · +50`, "#38bdf8");
          playTone(880, 0.15, "triangle", 0.08, 1320);
          nextCheckpoint += 250;
          if (nextCheckpoint < 1000) {
            checkpointGate.setLabel(`CP ${nextCheckpoint} M +8s`);
            checkpointGate.group.position.z = START_Z - nextCheckpoint;
          } else checkpointGate.group.visible = false;
        }
        if (distance >= 1000)
          endRun(
            "SPEED WIN!",
            `1000 M cleared with ${speedTimer.toFixed(1)}s left!`,
            260,
            true,
          );
        else if (speedTimer <= 0)
          endRun("TIME UP!", "Hit checkpoints & stay fast!", 0, false);
      } else {
        if (distance >= nextMilestone) {
          runCoins += 100;
          showToast(`🏁 ${nextMilestone} M BONUS +100`, "#facc15");
          playWinChime();
          triggerConfetti();
          nextMilestone += 500;
          finishGate.setLabel(`${nextMilestone} M BONUS`);
          finishGate.group.position.z = START_Z - nextMilestone;
        }
        if (fuel <= 0.05 && Math.abs(speed) < 0.8)
          endRun("OUT OF FUEL!", `Reached ${Math.floor(distance)} M`, 0, false);
      }
    }

    const slip =
      (Math.abs(steerInput) > 0.58 && Math.abs(speed) > 15) ||
      (brake && Math.abs(speed) > 12);
    if (slip || (hp < 35 && Math.random() < 0.3)) {
      const p = smokePool[smokeIdx % smokePool.length];
      smokeIdx++;
      if (hp < 35 && !slip) {
        p.mesh.material.color.setHex(0x374151);
        p.mesh.position.set(
          car.position.x - Math.sin(heading) * 1.6,
          0.95,
          car.position.z - Math.cos(heading) * 1.6,
        );
      } else {
        p.mesh.material.color.setHex(0xeef2f6);
        p.mesh.position.set(
          car.position.x +
            Math.sin(heading) * 1.9 +
            (Math.random() - 0.5) * 0.9,
          0.25,
          car.position.z + Math.cos(heading) * 1.9,
        );
      }
      p.mesh.scale.setScalar(0.88);
      p.life = 1;
    }
    smokePool.forEach((p) => {
      if (p.life > 0) {
        p.life -= dt * 2.1;
        p.mesh.material.opacity = Math.max(0, p.life * 0.38);
        p.mesh.scale.addScalar(dt * 1.9);
        p.mesh.position.y += dt * 0.5;
      }
    });

    speedEl.textContent = String(kmh).padStart(3, "0") + " KM/H";
    gearHudEl.textContent = gLabel;
    coinsHudEl.textContent = `🪙 ${runCoins}`;
    fuelFillEl.style.width = `${fuel}%`;
    hpFillEl.style.width = `${hp}%`;
    rpmText.textContent = rpm.toFixed(1);
    rpmNeedle.setAttribute(
      "transform",
      `rotate(${-128 + (Math.min(7.5, rpm) / 7.5) * 256} 50 50)`,
    );
    document.getElementById("dashGear").textContent = gLabel;
    document.getElementById("dashSpeed").textContent = String(kmh);
    document.getElementById("dashRpm").textContent = rpm.toFixed(1);
    document.getElementById("dashFuel").textContent = `${Math.round(fuel)}%`;

    if (currentMode === "parking") {
      modeHudEl.textContent =
        bayStatus === "green"
          ? "IN BAY — SHIFT TO P !"
          : `BMW M4 · ${PARKING_STAGES[currentParkStage].name}`;
    } else if (currentMode === "fuel") {
      modeHudEl.textContent = `FUEL · ${Math.min(1000, Math.floor(distance))}/1000 M · ⛽ ${Math.round(fuel)}%`;
    } else if (currentMode === "speed") {
      modeHudEl.textContent = `SPEED · ${Math.min(1000, Math.floor(distance))}/1000 M · ${speedTimer.toFixed(1)}s`;
    } else {
      modeHudEl.textContent = `HIGHWAY · ${Math.floor(distance)} M · NEXT ${nextMilestone} M`;
    }

    if (audioCtx && engGain && soundOn) {
      const baseF = 44 + rpm * 28;
      const tNow = audioCtx.currentTime;
      engSub.frequency.setTargetAtTime(Math.max(22, baseF * 0.5), tNow, 0.04);
      engO1.frequency.setTargetAtTime(baseF, tNow, 0.04);
      engO2.frequency.setTargetAtTime(baseF * 1.007, tNow, 0.04);
      engO3.frequency.setTargetAtTime(baseF * 1.5, tNow, 0.04);
      const load = go && gear !== "P" ? 1 : 0.25;
      const cutMult = shiftCutTimer > 0 ? 0.18 : 1;
      const sportBoost = save.sportExhaust ? 1.25 : 0.92;
      engFilter.frequency.setTargetAtTime(
        (save.sportExhaust ? 280 : 210) +
          rpm * (save.sportExhaust ? 190 : 120) * (0.45 + 0.55 * load),
        tNow,
        0.05,
      );
      raspFilter.frequency.setTargetAtTime(420 + rpm * 105, tNow, 0.05);
      engGain.gain.setTargetAtTime(
        (gear === "P" ? 0.055 : 0.08 + load * 0.095) * sportBoost * cutMult,
        tNow,
        0.045,
      );
      turboOsc.frequency.setTargetAtTime(950 + rpm * 300, tNow, 0.06);
      turboGain.gain.setTargetAtTime(
        go && rpm > 3.2 ? 0.008 + (rpm - 3.2) * 0.003 : 0.0001,
        tNow,
        0.08,
      );
      roadGain.gain.setTargetAtTime(
        Math.min(0.085, (kmh / 240) * 0.085),
        tNow,
        0.08,
      );
      screechGain.gain.setTargetAtTime(slip ? 0.065 : 0.0001, tNow, 0.04);
      hornGain.gain.setTargetAtTime(hornHeld ? 0.11 : 0.0001, tNow, 0.02);
    }
  } else if (audioCtx && engGain) {
    const tNow = audioCtx.currentTime;
    engGain.gain.setTargetAtTime(0.0001, tNow, 0.1);
    turboGain.gain.setTargetAtTime(0.0001, tNow, 0.05);
    roadGain.gain.setTargetAtTime(0.0001, tNow, 0.08);
    screechGain.gain.setTargetAtTime(0.0001, tNow, 0.04);
    hornGain.gain.setTargetAtTime(0.0001, tNow, 0.02);
  }

  const kmhNow = Math.abs(speed) * 3.6;
  if (!running && !finished) {
    showcaseAngle += dt * 0.34;
    const r = 6.2;
    camera.fov = 46;
    camera.updateProjectionMatrix();
    camera.position.set(
      car.position.x + Math.sin(showcaseAngle) * r,
      1.78,
      car.position.z + Math.cos(showcaseAngle) * r,
    );
    camera.lookAt(car.position.x - 0.6, 0.85, car.position.z);
  } else {
    const targetFov = 58 + Math.min(1, kmhNow / 240) * 12;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.08);
      camera.updateProjectionMatrix();
    }
    shakePower = Math.max(0, shakePower - dt * 1.4);
    const sx = (Math.random() - 0.5) * shakePower;
    const sy = (Math.random() - 0.5) * shakePower * 0.7;
    const fwdX = -Math.sin(heading);
    const fwdZ = -Math.cos(heading);
    const camBack = currentMode === "parking" ? 7.6 : 6.7;
    const camUp = currentMode === "parking" ? 3.5 : 2.6;
    const desiredCam =
      view === "chase"
        ? new THREE.Vector3(
            car.position.x - fwdX * camBack + sx,
            camUp + sy,
            car.position.z - fwdZ * camBack,
          )
        : new THREE.Vector3(
            car.position.x + fwdX * 0.8 + sx * 0.2,
            1.22 + sy * 0.2,
            car.position.z + fwdZ * 0.8,
          );
    camera.position.lerp(desiredCam, 0.16);
    camera.lookAt(
      car.position.x + fwdX * 16,
      currentMode === "parking" && view === "chase" ? 0.65 : 1.05,
      car.position.z + fwdZ * 16,
    );
  }

  skySphere.position.set(car.position.x, 0, car.position.z);
  sun.position.set(car.position.x + 38, 42, car.position.z - 50);
  sun.target.position.copy(car.position);
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
  renderFX(dt, kmhNow);
  renderParkingRadar(bayStatus, minPdcDist);
}

resetGame();
animate(0);
