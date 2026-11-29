// Proof-of-look scene: a blocky character walks down a blocky town street.
// The scene is a pure function of time: window.renderAt(t) draws the frame at t seconds,
// so the renderer can step frame by frame with no real-time clock.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const W = 1080, H = 1920;

// Deterministic PRNG (mulberry32) so every render of the town is identical.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(7);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById("stage").prepend(renderer.domElement);

const scene = new THREE.Scene();

// Warm late-afternoon sky gradient.
function skyTexture() {
  const c = document.createElement("canvas"); c.width = 4; c.height = 512;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#5f9fe0"); grad.addColorStop(0.55, "#a9cdf0"); grad.addColorStop(1, "#ffd9a8");
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
scene.background = skyTexture();
scene.fog = new THREE.Fog(0xffe2bd, 45, 120);

scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6b5a40, 0.9));
const sun = new THREE.DirectionalLight(0xffe0b0, 3.2);
sun.position.set(-30, 22, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun);
scene.add(sun.target);

const plastic = (color, rough = 0.55) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });

function block(w, h, d, mat, x, y, z, radius = 0.06) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); return m;
}

// ---- Town -------------------------------------------------------------------------------
const STREET_LEN = 200;
block(200, 1, STREET_LEN, plastic(0x5fb84a, 0.8), 0, -0.5, 0, 0.01);       // grass
block(8, 0.1, STREET_LEN, plastic(0x3d3f45, 0.9), 0, 0.05, 0, 0.01);       // road
for (const side of [-1, 1]) block(3, 0.3, STREET_LEN, plastic(0xc9c3b6, 0.85), side * 5.5, 0.15, 0, 0.05); // sidewalks
for (let z = -95; z < 95; z += 6) block(0.3, 0.12, 2.6, plastic(0xf3f1e8, 0.7), 0, 0.12, z, 0.02); // lane dashes

const wallColors = [0xe85d4a, 0xf2c14e, 0x4f8fd6, 0xf4f1ea, 0x7cc36b, 0xb48ad8, 0xff9f5a];
const roofColors = [0x3b3b45, 0x8a3b2e, 0x2f4f6f, 0x5a4636];
function house(x, z, faceRight) {
  const w = 6 + rand() * 3, d = 6 + rand() * 2, h = 4 + rand() * 4;
  const wall = plastic(wallColors[Math.floor(rand() * wallColors.length)]);
  block(w, h, d, wall, x, h / 2, z);
  block(w + 0.8, 0.8, d + 0.8, plastic(roofColors[Math.floor(rand() * roofColors.length)]), x, h + 0.4, z);
  const front = faceRight ? x + w / 2 + 0.06 : x - w / 2 - 0.06;
  block(0.15, 2.4, 1.4, plastic(0x6b4226), front, 1.2, z);                     // door
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, roughness: 0.15, emissive: 0x223344 });
  for (const dz of [-d / 3, d / 3]) {
    block(0.15, 1.2, 1.2, glass, front, h > 6 ? h - 2 : 2.4, z + dz, 0.03);
  }
}
for (let z = -90; z < 90; z += 11) { house(-12 - rand() * 2, z, true); house(12 + rand() * 2, z + 5, false); }

function tree(x, z) {
  block(0.7, 2.4, 0.7, plastic(0x7a4b2a, 0.9), x, 1.2, z);
  const leaf = plastic(rand() > 0.5 ? 0x3f9e3a : 0x58b847, 0.75);
  block(2.8, 2.4, 2.8, leaf, x, 3.4, z, 0.25);
  block(1.8, 1.4, 1.8, leaf, x, 5.1, z, 0.2);
}
function lamp(x, z) {
  block(0.25, 5, 0.25, plastic(0x2c2c30, 0.4), x, 2.5, z);
  block(1.2, 0.2, 0.25, plastic(0x2c2c30, 0.4), x - Math.sign(x) * 0.5, 5, z);
  block(0.6, 0.35, 0.6, new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffd27a, emissiveIntensity: 0.6 }), x - Math.sign(x) * 1, 4.8, z);
}
for (let z = -88; z < 90; z += 14) { tree(-7.5, z + 3); tree(7.5, z - 4); lamp(-4.3, z); lamp(4.3, z + 7); }

// ---- Characters -----------------------------------------------------------------------
// Our own blocky avatar: head, torso, two arms, two legs; limbs pivot at shoulder/hip.
function faceTexture(kind) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#ffd36b"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#1b1b1f";
  const eye = (x) => { g.beginPath(); g.ellipse(x, 104, 15, kind === "scared" ? 24 : 20, 0, 0, Math.PI * 2); g.fill(); };
  eye(92); eye(164);
  g.fillStyle = "#fff";
  for (const x of [97, 169]) { g.beginPath(); g.arc(x, 96, 6, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = "#1b1b1f"; g.lineWidth = 9; g.lineCap = "round";
  g.beginPath();
  if (kind === "scared") g.ellipse(128, 178, 16, 20, 0, 0, Math.PI * 2);
  else g.arc(128, 150, 40, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function avatar({ shirt, pants, hair }) {
  const root = new THREE.Group();
  const skin = plastic(0xffd36b, 0.5);
  const part = (w, h, d, mat, parent, x, y, z, r = 0.08) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const limb = (x, y, w, h, mat, handMat) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); root.add(pivot);
    part(w, h, w, mat, pivot, 0, -h / 2, 0);
    if (handMat) part(w * 0.98, h * 0.28, w * 0.98, handMat, pivot, 0, -h + h * 0.14, 0);
    return pivot;
  };
  const torso = part(2, 2, 1, plastic(shirt), root, 0, 3, 0);
  const legL = limb(-0.5, 2, 0.98, 2, plastic(pants));
  const legR = limb(0.5, 2, 0.98, 2, plastic(pants));
  const armL = limb(-1.5, 3.9, 0.98, 2, plastic(shirt), skin);
  const armR = limb(1.5, 3.9, 0.98, 2, plastic(shirt), skin);
  const headPivot = new THREE.Group(); headPivot.position.set(0, 4, 0); root.add(headPivot);
  const faces = { happy: faceTexture("happy"), scared: faceTexture("scared") };
  const faceMat = new THREE.MeshStandardMaterial({ map: faces.happy, roughness: 0.5 });
  const head = new THREE.Mesh(new RoundedBoxGeometry(1.25, 1.25, 1.25, 4, 0.3),
    [skin, skin, skin, skin, faceMat, skin]); // +z face carries the face texture
  head.position.y = 0.65; head.castShadow = true; headPivot.add(head);
  if (hair) part(1.36, 0.45, 1.36, plastic(hair, 0.7), headPivot, 0, 1.25, -0.04, 0.15);
  if (hair) part(1.36, 0.95, 0.32, plastic(hair, 0.7), headPivot, 0, 0.95, -0.55, 0.12); // back of the hair
  return { root, torso, legL, legR, armL, armR, headPivot, setFace: (k) => { faceMat.map = faces[k]; } };
}

function walkPose(a, phase, amount) {
  const s = Math.sin(phase) * amount;
  a.legL.rotation.x = s; a.legR.rotation.x = -s;
  a.armL.rotation.x = -s * 0.9; a.armR.rotation.x = s * 0.9;
  a.root.position.y = Math.abs(Math.cos(phase)) * 0.12 * (amount / 0.7);
}

const hero = avatar({ shirt: 0x2f7de1, pants: 0x2a2d3a, hair: 0x3a2516 });
const npc = avatar({ shirt: 0xe8464a, pants: 0x3a3f5a, hair: 0x111111 });
scene.add(hero.root, npc.root);

// Floating "rule" number above the hero's head (the visible rule of the town).
function numberSprite(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const g = c.getContext("2d");
  g.font = "800 96px Rubik, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 14; g.strokeStyle = "#111"; g.strokeText(text, 128, 68);
  g.fillStyle = "#ffd23f"; g.fillText(text, 128, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2.4, 1.2, 1); return s;
}
const heroNumber = numberSprite("7"); scene.add(heroNumber);
const npcNumber = numberSprite("42"); scene.add(npcNumber);

// ---- Shots ------------------------------------------------------------------------------
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const captionEl = document.getElementById("caption");
const captions = [
  [0.0, 3.0, 'בעיר הזו, לכל אחד יש <span class="hl">מספר</span> מעל הראש'],
  [3.0, 5.6, "כולם יודעים מה המספר שלהם אומר…"],
  [5.6, 9.0, 'אבל אצל <span class="hl">נועם</span>, המספר התחיל לרדת'],
];

export const DURATION = 9;

window.renderAt = (t) => {
  // Hero walks toward +z along the right sidewalk-ish lane.
  const heroZ = -20 + t * 2.6;
  hero.root.position.x = 1.6; hero.root.position.z = heroZ;
  const slowing = t > 6.6 ? ease(Math.min(1, (t - 6.6) / 0.8)) : 0;
  walkPose(hero, t * 7.5, 0.7 * (1 - slowing));
  hero.root.position.z = heroZ - slowing * (t - 6.6) * 2.6 * 0.6;
  hero.setFace(t > 7.0 ? "scared" : "happy");
  hero.headPivot.rotation.y = t > 7.0 ? Math.sin((t - 7) * 2) * 0.25 : 0;
  hero.armR.rotation.z = t > 7.4 ? -ease(Math.min(1, (t - 7.4) / 0.4)) * 2.4 : 0; // points up at the number

  // NPC walks the other way on the left.
  npc.root.position.set(-1.8, 0, 14 - t * 2.4);
  npc.root.rotation.y = Math.PI;
  walkPose(npc, t * 7.2 + 1, 0.7);

  const hp = hero.root.position;
  // The number drops 7 → 6 → … once the twist starts.
  const shown = t < 6.4 ? 7 : Math.max(1, 7 - Math.floor((t - 6.4) * 2.5));
  if (heroNumber.userData.v !== shown) {
    const fresh = numberSprite(String(shown));
    heroNumber.material.map = fresh.material.map; heroNumber.userData.v = shown;
  }
  const pulse = t > 6.4 ? 1 + Math.sin(t * 14) * 0.06 : 1;
  heroNumber.position.set(hp.x, 6.4 + Math.sin(t * 2) * 0.12, hp.z);
  heroNumber.scale.set(2.4 * pulse, 1.2 * pulse, 1);
  const np = npc.root.position;
  npcNumber.position.set(np.x, 6.4 + Math.sin(t * 2 + 1) * 0.12, np.z);

  // Fast cuts: a new angle every ~1.5–3 s, and the camera never stands still.
  if (t < 3.0) {           // low front tracking shot, slow push-in
    const k = t / 3;
    camera.position.set(hp.x + lerp(1.4, 0.8, k), lerp(1.6, 2.2, k), hp.z + lerp(15, 10, k));
    camera.lookAt(hp.x - 0.3, 4.6, hp.z);
  } else if (t < 5.6) {    // side tracking, passing the NPC
    const k = (t - 3) / 2.6;
    camera.position.set(hp.x + lerp(1.6, 0.4, k), 5.2, hp.z - 13);
    camera.lookAt(hp.x - 1.0, 3.4, hp.z + 4);
  } else {                 // close-up on the face, pushing in as the number drops
    const k = ease(Math.min(1, (t - 5.6) / 3.4));
    camera.position.set(hp.x + lerp(1.4, 0.6, k), lerp(4.6, 5.0, k), hp.z + lerp(11, 7.5, k));
    camera.lookAt(hp.x, lerp(4.6, 5.0, k), hp.z);
  }
  sun.position.set(hp.x - 30, 22, hp.z + 18);
  sun.target.position.set(hp.x, 0, hp.z);

  const cap = captions.find(([a, b]) => t >= a && t < b);
  const html = cap ? cap[2] : "";
  if (captionEl.innerHTML !== html) captionEl.innerHTML = html;

  renderer.render(scene, camera);
};

Promise.all([
  document.fonts.load('800 96px Rubik', "0123456789"),
  document.fonts.load('800 92px Rubik', "אבג"),
]).then(() => { window.renderAt(0); window.sceneReady = true; });
