/* The challenge coin. If 3D isn't available the still image stays and the flip button still works. */
import * as T from "./vendor/three-coin.js";

const box = document.getElementById("coin"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const api = window.heroCoin;
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* The VETS side, struck in the same style as the HERO side. relief=true draws the height map. */
function strike(relief) {
  const S = 1024, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), C = S / 2, disc = (r, f) => { g.beginPath(); g.arc(C, C, r, 0, 7); g.fillStyle = f; g.fill(); };
  const pick = (color, height) => relief ? `rgb(${height},${height},${height})` : color;
  const lin = g.createLinearGradient(0, 0, S, S); lin.addColorStop(0, "#4a4f4a"); lin.addColorStop(.45, "#1c211e"); lin.addColorStop(1, "#090b0a");
  disc(C, relief ? "#5a5a5a" : lin);
  g.lineWidth = 10; g.strokeStyle = pick("#0a0c0b", 120); g.beginPath(); g.arc(C, C, 498, 0, 7); g.stroke();
  disc(368, pick("#0b0d0c", 130)); disc(352, pick("#2f56c6", 70));
  g.save(); g.beginPath(); g.arc(C, C, 352, 0, 7); g.clip();
  [["#4fa03a", 160, 290], ["#2447b0", 290, 560], ["#d2341f", 560, 690], ["#ee8a2a", 690, 900]].forEach(([k, a, b]) => { g.fillStyle = pick(k, 70); g.fillRect(0, a, S, b - a); });
  g.restore();
  const star = (x, y, R, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); };
  star(C, C + 14, 352, 148); g.fillStyle = pick("#121513", 150); g.fill(); g.lineWidth = 9; g.strokeStyle = pick("#363c37", 185); g.stroke();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = '900 236px "Big Shoulders",Impact,sans-serif'; g.lineJoin = "round";
  g.lineWidth = 34; g.strokeStyle = pick("#0a0c0a", 175); g.strokeText("VETS", C, C + 34);
  const bone = g.createLinearGradient(0, C - 90, 0, C + 130); bone.addColorStop(0, "#fbf7ea"); bone.addColorStop(.55, "#cfc7ab"); bone.addColorStop(1, "#8d8669");
  g.fillStyle = relief ? "#fff" : bone; g.fillText("VETS", C, C + 34);
  const steel = pick("#d8b04a", 235);
  const arc = (text, mid, r, size, down) => {
    g.font = `800 ${size}px "Big Shoulders",Impact,sans-serif`; g.fillStyle = steel;
    const w = [...text].map(ch => g.measureText(ch).width + size * .1), sum = w.reduce((a, b) => a + b, 0); let at = -sum / 2;
    [...text].forEach((ch, i) => { const a = mid + (down ? -1 : 1) * (at + w[i] / 2) / r; at += w[i]; g.save(); g.translate(C + r * Math.cos(a), C + r * Math.sin(a)); g.rotate(a + (down ? -Math.PI / 2 : Math.PI / 2)); g.fillText(ch, 0, 0); g.restore(); });
  };
  arc("VETERANS", -Math.PI / 2, 430, 104, false); arc("PULSECHAIN", Math.PI / 2, 430, 66, true);
  [C - 430, C + 430].forEach(x => { star(x, C, 34, 12); g.fillStyle = steel; g.fill(); });
  return c;
}

async function start() {
  const [img] = await Promise.all([loadImg("art/hero-face.webp"), document.fonts.load('900 40px "Big Shoulders"', "VETS")]);
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 50); cam.position.set(0, 0, 6.35);

  /* studio: big warm softbox up left, cool strip right, low orange kick */
  const room = new T.Scene(); room.background = new T.Color(0x120e08);
  const lamp = (w, h, x, y, z, color, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(5, 3, -4, 5, 4, 0xfff2d8, 9); lamp(1.2, 7, 6, 1, 2, 0xcfe0ff, 7); lamp(6, 1.6, 0, -5, 3, 0xf0a030, 6); lamp(3, 5, -6, 0, -4, 0xffffff, 3); lamp(8, .5, 0, 2.6, 6, 0xffffff, 5);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture;
  const key = new T.DirectionalLight(0xfff0d6, 1.7); key.position.set(-3, 4, 5); scene.add(key);

  const tex = (src, color) => { const t = new T.CanvasTexture(src); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); return t; };
  const coin = new T.Group();
  const face = (map, bump, k, back) => {
    const m = new T.Mesh(new T.CircleGeometry(.925, 128), new T.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: k, metalness: .32, roughness: .42, clearcoat: .55, clearcoatRoughness: .22, envMapIntensity: .85 }));
    m.position.z = back ? -.062 : .062; if (back) m.rotation.y = Math.PI; coin.add(m);
  };
  face(tex(img, true), tex(img), 1.1, false); face(tex(strike(false), true), tex(strike(true)), 5, true);

  const steel = new T.MeshStandardMaterial({ color: 0xd9a531, metalness: 1, roughness: .24 });
  const lip = [[.915, .058], [.925, .084], [.945, .098], [.972, .098], [.992, .086], [1, .066]].map(p => new T.Vector2(...p));
  const front = new T.Mesh(new T.LatheGeometry(lip, 160), steel); front.material.side = T.DoubleSide; front.rotation.x = Math.PI / 2;
  const rear = front.clone(); rear.rotation.x = -Math.PI / 2; coin.add(front, rear);
  const edge = new T.CylinderGeometry(1, 1, .132, 360, 1, true), P = edge.attributes.position;
  for (let i = 0; i < P.count; i++) { const a = Math.round((Math.atan2(P.getX(i), P.getZ(i)) + Math.PI * 2) / (Math.PI * 2) * 360) % 2, r = a ? .982 : 1.002; P.setX(i, P.getX(i) * r); P.setZ(i, P.getZ(i) * r); }
  edge.computeVertexNormals(); const reeds = new T.Mesh(edge, steel); reeds.rotation.x = Math.PI / 2; coin.add(reeds);
  scene.add(coin);

  let turn = still ? 0 : -5.4, vel = 0, aim = 0, held = false, lastX = 0, hop = 0, live = false, t0 = performance.now();
  const size = () => { const w = Math.round(box.clientWidth * 1.28); if (w) { gl.setSize(w, w, false); if (!live) paint(0); } };
  const paint = t => {
    const idle = still || held ? 0 : Math.sin(t / 1700) * .2;
    coin.rotation.set(.05 + (still ? 0 : Math.sin(t / 2300) * .045) - hop * .5, turn + idle, (still ? 0 : Math.sin(t / 2900) * .02));
    coin.position.y = hop * .3; coin.scale.setScalar(1 + hop * .05);
    gl.render(scene, cam);
  };
  const report = () => { const n = Math.round(turn / Math.PI); api.onSide(n % 2 ? "VETS" : "HERO"); };
  const tick = now => {
    if (!live) return;
    const dt = Math.min((now - t0) / 1000, .04); t0 = now;
    if (!held) {
      vel += (aim - turn) * 40 * dt; vel *= Math.exp(-7 * dt); turn += vel * dt;
      hop = Math.min(1, Math.abs(aim - turn) / Math.PI) * Math.sin(Math.min(1, Math.abs(aim - turn) / Math.PI) * Math.PI);
    }
    report(); paint(now); requestAnimationFrame(tick);
  };
  const wake = on => { const go = on && !document.hidden && !still; if (go && !live) { live = true; t0 = performance.now(); requestAnimationFrame(tick); } else if (!go) live = false; };
  let seen = true; const eye = new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(seen); }); 

  api.flip = () => { aim = (Math.round(aim / Math.PI) + 1) * Math.PI; if (still) { turn = aim; report(); paint(0); } };
  box.onpointerdown = e => { held = true; lastX = e.clientX; vel = 0; hop = 0; box.setPointerCapture(e.pointerId); };
  box.onpointermove = e => { if (!held) return; const d = (e.clientX - lastX) / box.clientWidth * 4.2; lastX = e.clientX; turn += d; vel = vel * .6 + d * 24; if (still) { report(); paint(0); } };
  const drop = () => { if (!held) return; held = false; aim = Math.round((turn + Math.max(-4, Math.min(4, vel * .09))) / Math.PI) * Math.PI; if (still) { turn = aim; report(); paint(0); } };
  box.onpointerup = drop; box.onpointercancel = drop;
  gl.domElement.addEventListener("webglcontextlost", e => { e.preventDefault(); live = false; box.classList.remove("ready"); });

  box.append(gl.domElement); const coinRO = new ResizeObserver(size); coinRO.observe(box); size();
  box.classList.add("ready"); eye.observe(box); document.addEventListener("visibilitychange", () => wake(seen)); wake(true);
}
start().catch(() => {});
