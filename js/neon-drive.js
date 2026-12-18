import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const mount = document.getElementById("scene");
const overlay = document.getElementById("overlay");

const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const bestEl = document.getElementById("best");
const statusEl = document.getElementById("status");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090817);
scene.fog = new THREE.FogExp2(0x090817, 0.012);

const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 240);
let cameraMode = "chase";

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;

mount.appendChild(renderer.domElement);

// Lighting
scene.add(new THREE.HemisphereLight(0x9ebcff, 0x160d25, 1.65));

const moon = new THREE.DirectionalLight(0x9dbbff, 2.2);
moon.position.set(-10, 18, 8);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -18;
moon.shadow.camera.right = 18;
moon.shadow.camera.top = 20;
moon.shadow.camera.bottom = -20;
scene.add(moon);

const fill = new THREE.PointLight(0x743cff, 22, 65, 2);
fill.position.set(0, 9, -22);
scene.add(fill);

// Road
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(15, 260),
  new THREE.MeshStandardMaterial({
    color: 0x151522,
    roughness: 0.92,
    metalness: 0.08,
  }),
);

road.rotation.x = -Math.PI / 2;
road.position.set(0, -0.08, -105);
road.receiveShadow = true;
scene.add(road);

const sidewalkMat = new THREE.MeshStandardMaterial({
  color: 0x252238,
  roughness: 0.85,
});

for (const x of [-8.1, 8.1]) {
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.25, 260),
    sidewalkMat,
  );

  sidewalk.position.set(x, 0.02, -105);
  scene.add(sidewalk);
}

// Neon road edges
const edgeMat = new THREE.MeshStandardMaterial({
  color: 0x7b42ff,
  emissive: 0x4214b5,
  emissiveIntensity: 1.8,
});

for (const x of [-7.35, 7.35]) {
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 260), edgeMat);

  edge.position.set(x, 0.04, -105);
  scene.add(edge);
}

// Road markings
const dashMat = new THREE.MeshStandardMaterial({
  color: 0xe4d9ff,
  emissive: 0x7354bb,
  emissiveIntensity: 0.45,
});

const dashes = [];

for (let z = 8; z > -250; z -= 9) {
  for (const x of [-2.45, 2.45]) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.035, 3.5),
      dashMat,
    );

    dash.position.set(x, 0.01, z);
    scene.add(dash);
    dashes.push(dash);
  }
}

// City buildings
const buildings = [];

const winMats = [0x4b2b87, 0x174e68, 0x7b285f, 0x9b7130].map(
  (color) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.2,
    }),
);

for (const side of [-1, 1]) {
  for (let i = 0; i < 22; i++) {
    const w = 3 + Math.random() * 4;
    const h = 7 + Math.random() * 25;
    const depth = 5 + Math.random() * 7;

    const group = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, depth),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
          0.68 + Math.random() * 0.12,
          0.22,
          0.09 + Math.random() * 0.08,
        ),
        metalness: 0.35,
        roughness: 0.65,
      }),
    );

    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    for (let y = 1.8; y < h - 1; y += 2.5) {
      for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.25) {
        const win = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.85, 0.035),
          winMats[Math.floor(Math.random() * winMats.length)],
        );

        win.position.set(
          x,
          y,
          side < 0 ? depth / 2 + 0.025 : -depth / 2 - 0.025,
        );

        group.add(win);
      }
    }

    group.position.set(side * (11 + w / 2), 0, -i * 12 - 5);
    scene.add(group);
    buildings.push({ group });
  }
}

// Street lamps
const lamps = [];

for (const side of [-1, 1]) {
  for (let i = 0; i < 14; i++) {
    const group = new THREE.Group();

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x333248,
      metalness: 0.8,
      roughness: 0.3,
    });

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.11, 5, 8),
      poleMat,
    );

    pole.position.y = 2.5;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.1), poleMat);

    arm.position.set(-side * 0.65, 4.9, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.12, 0.3),
      new THREE.MeshStandardMaterial({
        color: 0xe6c8ff,
        emissive: 0x9c48ff,
        emissiveIntensity: 4,
      }),
    );

    bulb.position.set(-side * 1.2, 4.82, 0);
    group.add(bulb);

    group.position.set(side * 8.7, 0, -i * 20);
    scene.add(group);
    lamps.push(group);
  }
}

// Sports car
const car = new THREE.Group();

const paint = new THREE.MeshPhysicalMaterial({
  color: 0x762cff,
  metalness: 0.72,
  roughness: 0.19,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
});

const dark = new THREE.MeshStandardMaterial({
  color: 0x080a12,
  metalness: 0.55,
  roughness: 0.32,
});

const glass = new THREE.MeshPhysicalMaterial({
  color: 0x102b4c,
  metalness: 0.25,
  roughness: 0.08,
  transmission: 0.18,
  transparent: true,
  opacity: 0.94,
  clearcoat: 1,
});

function part(geometry, material, position, cast = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  car.add(mesh);
  return mesh;
}

part(new THREE.BoxGeometry(1.85, 0.48, 3.25), paint, [0, 0.72, 0]);
part(new THREE.BoxGeometry(1.65, 0.28, 1.05), paint, [0, 0.78, 1.15]);
part(new THREE.BoxGeometry(1.18, 0.62, 1.42), glass, [0, 1.2, -0.25]);
part(new THREE.BoxGeometry(1.1, 0.09, 0.8), dark, [0, 1.54, -0.3]);
part(new THREE.BoxGeometry(1.98, 0.12, 0.35), dark, [0, 0.43, 1.65]);
part(new THREE.BoxGeometry(1.8, 0.12, 0.3), dark, [0, 0.42, -1.65]);
part(new THREE.BoxGeometry(1.8, 0.08, 0.35), paint, [0, 1.32, -1.42]);

// Wheels
const wheels = [];

const tireMat = new THREE.MeshStandardMaterial({
  color: 0x05060a,
  roughness: 0.6,
});

const rimMat = new THREE.MeshStandardMaterial({
  color: 0xb9c8e8,
  metalness: 0.95,
  roughness: 0.18,
});

for (const x of [-0.98, 0.98]) {
  for (const z of [-1.05, 1.05]) {
    const wheel = new THREE.Group();

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 0.25, 28),
      tireMat,
    );

    tire.rotation.z = Math.PI / 2;
    wheel.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.27, 12),
      rimMat,
    );

    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);

    wheel.position.set(x, 0.42, z);
    car.add(wheel);
    wheels.push(wheel);
  }
}

// Lights
const headMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x9feaff,
  emissiveIntensity: 5,
});

const tailMat = new THREE.MeshStandardMaterial({
  color: 0xff335d,
  emissive: 0xff174c,
  emissiveIntensity: 4,
});

for (const x of [-0.62, 0.62]) {
  part(
    new THREE.BoxGeometry(0.42, 0.12, 0.06),
    headMat,
    [x, 0.72, 1.65],
    false,
  );
  part(
    new THREE.BoxGeometry(0.48, 0.13, 0.06),
    tailMat,
    [x, 0.72, -1.65],
    false,
  );
}

const glow = new THREE.Mesh(
  new THREE.CircleGeometry(1.5, 32),
  new THREE.MeshBasicMaterial({
    color: 0x9d43ff,
    transparent: true,
    opacity: 0.23,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
);

glow.rotation.x = -Math.PI / 2;
glow.position.y = 0.1;
car.add(glow);

car.position.set(0, 0, 5);
scene.add(car);

// Headlights
const headlight = new THREE.SpotLight(0xb5e8ff, 38, 42, Math.PI / 7, 0.5, 1.5);

headlight.position.set(0, 1, 6.3);
headlight.target.position.set(0, 0, -20);
scene.add(headlight, headlight.target);

// Traffic cars
const traffic = [];
const trafficColors = [0xff376e, 0x21b7d8, 0xffb52e, 0x8d68ff];

function makeTraffic(z) {
  const group = new THREE.Group();

  const color = trafficColors[Math.floor(Math.random() * trafficColors.length)];

  const material = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.65,
    roughness: 0.23,
    clearcoat: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 3.1), material);

  body.position.y = 0.68;
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.58, 1.4), glass);

  cabin.position.set(0, 1.2, -0.25);
  group.add(cabin);

  for (const x of [-0.88, 0.88]) {
    for (const zz of [-1, 1]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16),
        tireMat,
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.38, zz);
      group.add(wheel);
    }
  }

  for (const x of [-0.58, 0.58]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.12, 0.05),
      tailMat,
    );

    light.position.set(x, 0.7, -1.57);
    group.add(light);
  }

  group.position.set(
    [-4.7, -2.35, 2.35, 4.7][Math.floor(Math.random() * 4)],
    0,
    z,
  );

  scene.add(group);
  traffic.push(group);
}

for (let i = 0; i < 7; i++) {
  makeTraffic(-35 - i * 27);
}

// Game state
let running = false;
let score = 0;
let speed = 0;
let best = Number(localStorage.getItem("fa-neon-drive-best") || 0);
let last = 0;
let steer = 0;
let gas = false;
let brake = false;

bestEl.textContent = "BEST " + best + " M";

const keys = {};

addEventListener("keydown", (event) => {
  keys[event.key.toLowerCase()] = true;

  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)
  ) {
    event.preventDefault();
  }
});

addEventListener("keyup", (event) => {
  keys[event.key.toLowerCase()] = false;
});

// Mobile controls
function bindHold(id, callback) {
  const element = document.getElementById(id);

  element.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    callback(true);
    element.setPointerCapture(event.pointerId);
  });

  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
    element.addEventListener(type, () => callback(false));
  });
}

bindHold("left", (value) => {
  if (value) steer = -1;
  else if (steer === -1) steer = 0;
});

bindHold("right", (value) => {
  if (value) steer = 1;
  else if (steer === 1) steer = 0;
});

bindHold("gas", (value) => (gas = value));
bindHold("brake", (value) => (brake = value));

// Resize
function resize() {
  const width = mount.clientWidth;
  const height = Math.max(320, Math.min(innerHeight * 0.66, 620));

  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

addEventListener("resize", resize);
resize();

// Flash Arcade integration
const arcade = window.ArcadeCore?.initGame({
  id: "neon-drive",
  title: "Neon Drive",
  restart: start,
});

function start() {
  score = 0;
  speed = 0;
  running = true;

  overlay.style.display = "none";
  statusEl.textContent = "DRIVE SAFE • AVOID TRAFFIC";

  car.position.x = 0;

  traffic.forEach((vehicle, index) => {
    vehicle.position.z = -35 - index * 27;
    vehicle.position.x = [-4.7, -2.35, 2.35, 4.7][
      Math.floor(Math.random() * 4)
    ];
  });

  scoreEl.textContent = "DISTANCE: 0 M";

  if (arcade) {
    arcade.setScore(0, { sound: false });
  }
}

document.getElementById("start").addEventListener("click", start);

document.getElementById("cameraToggle").addEventListener("click", () => {
  cameraMode = cameraMode === "chase" ? "cockpit" : "chase";

  document.getElementById("cameraToggle").textContent =
    cameraMode === "chase" ? "COCKPIT VIEW" : "CHASE VIEW";
});

// Game over
function finish() {
  if (!running) return;

  running = false;

  const finalScore = Math.floor(score);

  if (finalScore > best) {
    best = finalScore;

    localStorage.setItem("fa-neon-drive-best", String(best));
    bestEl.textContent = "BEST " + best + " M";
  }

  if (arcade) {
    arcade.setScore(finalScore, { sound: false });
    arcade.finish("gameover");
  }

  overlay.style.display = "grid";

  overlay.querySelector(".eyebrow").textContent = "RACE OVER";
  overlay.querySelector("h2").textContent = "NICE RUN.";

  overlay.querySelector(
    ".overlay-card>p:not(.eyebrow):not(.fine-print)",
  ).textContent =
    "You covered " +
    finalScore +
    " metres. Your best is " +
    best +
    " m. Ready for another run?";

  overlay.querySelector("#start").innerHTML = "RACE AGAIN <span>↗</span>";

  statusEl.textContent = "VEHICLE STOPPED";
}

// Camera
function updateCamera(dt) {
  const target = new THREE.Vector3();
  const look = new THREE.Vector3();

  if (cameraMode === "chase") {
    target.set(car.position.x * 0.55, 5.3, car.position.z + 10.5);

    look.set(car.position.x * 0.25, 1, -13);
  } else {
    target.set(car.position.x, 1.55, car.position.z + 0.1);

    look.set(car.position.x + car.rotation.z * 3, 1.25, -22);
  }

  camera.position.lerp(target, 1 - Math.pow(0.001, dt));

  camera.lookAt(look);
}

// Main game loop
function animate(time) {
  requestAnimationFrame(animate);

  const dt = Math.min((time - last) / 1000 || 0, 0.04);
  last = time;

  if (running) {
    const steerDir =
      (keys.arrowleft || keys.a ? -1 : 0) +
        (keys.arrowright || keys.d ? 1 : 0) || steer;

    const accelerating = gas || keys.arrowup || keys.w;
    const braking = brake || keys.arrowdown || keys.s;

    let targetSpeed = accelerating ? 190 : 105;

    if (braking) targetSpeed = 38;

    speed = THREE.MathUtils.damp(
      speed,
      targetSpeed,
      accelerating ? 1.4 : braking ? 5 : 0.45,
      dt,
    );

    car.position.x = THREE.MathUtils.clamp(
      car.position.x + steerDir * (5.2 + speed * 0.018) * dt,
      -5.4,
      5.4,
    );

    car.rotation.z = THREE.MathUtils.damp(
      car.rotation.z,
      -steerDir * 0.1,
      0.8,
      dt,
    );

    car.rotation.y = THREE.MathUtils.damp(
      car.rotation.y,
      -steerDir * 0.06,
      0.8,
      dt,
    );

    wheels.forEach((wheel) => {
      wheel.rotation.x -= speed * 0.012 * dt;
    });

    const travel = speed * 0.12 * dt;

    dashes.forEach((dash) => {
      dash.position.z += travel;

      if (dash.position.z > 12) {
        dash.position.z -= 270;
      }
    });

    buildings.forEach((building) => {
      building.group.position.z += travel;

      if (building.group.position.z > 22) {
        building.group.position.z -= 264;
      }
    });

    lamps.forEach((lamp) => {
      lamp.position.z += travel;

      if (lamp.position.z > 15) {
        lamp.position.z -= 280;
      }
    });

    traffic.forEach((vehicle) => {
      vehicle.position.z += travel * 0.78 + dt * 2.2;

      if (vehicle.position.z > 12) {
        vehicle.position.z = -160 - Math.random() * 65;

        vehicle.position.x = [-4.7, -2.35, 2.35, 4.7][
          Math.floor(Math.random() * 4)
        ];
      }

      if (
        Math.abs(vehicle.position.z - car.position.z) < 2.25 &&
        Math.abs(vehicle.position.x - car.position.x) < 1.55
      ) {
        finish();
      }
    });

    score += travel * 0.8;

    scoreEl.textContent = "DISTANCE: " + Math.floor(score) + " M";
    speedEl.innerHTML = Math.round(speed) + " <small>KM/H</small>";

    if (arcade && Math.floor(score) % 10 === 0) {
      arcade.setScore(Math.floor(score), { sound: false });
    }
  }

  updateCamera(dt);
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
