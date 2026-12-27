/**
 * The 3D challenge coin. Loaded on demand, so three.js never weighs down the
 * first paint. If WebGL isn't available this throws and the still image stays.
 */
import {
  ACESFilmicToneMapping, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, LatheGeometry,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene,
  SRGBColorSpace, Vector2, WebGLRenderer, type Texture,
} from "three";
import type { Side } from "./landingContent";

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(`Could not load ${src}`));
    i.src = src;
  });

/** The VETS side, struck in the same style as the HERO side. relief = true draws the height map. */
function strike(relief: boolean): HTMLCanvasElement {
  const S = 1024;
  const C = S / 2;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("No 2D canvas");
  const pick = (color: string, height: number) => (relief ? `rgb(${height},${height},${height})` : color);
  const disc = (r: number, fill: string | CanvasGradient) => {
    g.beginPath();
    g.arc(C, C, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
  };
  const metal = g.createLinearGradient(0, 0, S, S);
  metal.addColorStop(0, "#4a4f4a");
  metal.addColorStop(0.45, "#1c211e");
  metal.addColorStop(1, "#090b0a");
  disc(C, relief ? "#5a5a5a" : metal);
  g.lineWidth = 10;
  g.strokeStyle = pick("#0a0c0b", 120);
  g.beginPath();
  g.arc(C, C, 498, 0, 7);
  g.stroke();
  disc(368, pick("#0b0d0c", 130));
  disc(352, pick("#2f56c6", 70));
  g.save();
  g.beginPath();
  g.arc(C, C, 352, 0, 7);
  g.clip();
  for (const [k, a, b] of [["#4fa03a", 160, 290], ["#2447b0", 290, 560], ["#d2341f", 560, 690], ["#ee8a2a", 690, 900]] as const) {
    g.fillStyle = pick(k, 70);
    g.fillRect(0, a, S, b - a);
  }
  g.restore();
  const star = (x: number, y: number, R: number, r: number) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r : R;
      g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a));
    }
    g.closePath();
  };
  star(C, C + 14, 352, 148);
  g.fillStyle = pick("#121513", 150);
  g.fill();
  g.lineWidth = 9;
  g.strokeStyle = pick("#363c37", 185);
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = '900 236px "Big Shoulders",Impact,sans-serif';
  g.lineJoin = "round";
  g.lineWidth = 34;
  g.strokeStyle = pick("#0a0c0a", 175);
  g.strokeText("VETS", C, C + 34);
  const bone = g.createLinearGradient(0, C - 90, 0, C + 130);
  bone.addColorStop(0, "#fbf7ea");
  bone.addColorStop(0.55, "#cfc7ab");
  bone.addColorStop(1, "#8d8669");
  g.fillStyle = relief ? "#fff" : bone;
  g.fillText("VETS", C, C + 34);
  const gold = pick("#d8b04a", 235);
  const arc = (text: string, mid: number, r: number, size: number, down: boolean) => {
    g.font = `800 ${size}px "Big Shoulders",Impact,sans-serif`;
    g.fillStyle = gold;
    const w = Array.from(text).map((ch) => g.measureText(ch).width + size * 0.1);
    let at = -w.reduce((a, b) => a + b, 0) / 2;
    Array.from(text).forEach((ch, i) => {
      const a = mid + ((down ? -1 : 1) * (at + w[i] / 2)) / r;
      at += w[i];
      g.save();
      g.translate(C + r * Math.cos(a), C + r * Math.sin(a));
      g.rotate(a + (down ? -Math.PI / 2 : Math.PI / 2));
      g.fillText(ch, 0, 0);
      g.restore();
    });
  };
  arc("VETERANS", -Math.PI / 2, 430, 104, false);
  arc("PULSECHAIN", Math.PI / 2, 430, 66, true);
  for (const x of [C - 430, C + 430]) {
    star(x, C, 34, 12);
    g.fillStyle = gold;
    g.fill();
  }
  return c;
}

export interface CoinHandle {
  flip: () => void;
  dispose: () => void;
}

/** `face` is the photo on the HERO side. The WordPress theme passes its own copy. */
export async function mountCoin(box: HTMLElement, onSide: (side: Side) => void, face = "/mission/hero-face.webp"): Promise<CoinHandle> {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [img] = await Promise.all([loadImage(face), document.fonts.load('900 40px "Big Shoulders"', "VETS")]);
  const gl = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.12;
  const scene = new Scene();
  const cam = new PerspectiveCamera(26, 1, 0.1, 50);
  cam.position.set(0, 0, 6.35);

  // Studio light: big warm softbox up left, cool strip right, low orange kick.
  const room = new Scene();
  room.background = new Color(0x120e08);
  const lamp = (w: number, h: number, x: number, y: number, z: number, color: number, k: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp(5, 3, -4, 5, 4, 0xfff2d8, 9);
  lamp(1.2, 7, 6, 1, 2, 0xcfe0ff, 7);
  lamp(6, 1.6, 0, -5, 3, 0xf0a030, 6);
  lamp(3, 5, -6, 0, -4, 0xffffff, 3);
  lamp(8, 0.5, 0, 2.6, 6, 0xffffff, 5);
  const pm = new PMREMGenerator(gl);
  scene.environment = pm.fromScene(room, 0.03).texture;
  const key = new DirectionalLight(0xfff0d6, 1.7);
  key.position.set(-3, 4, 5);
  scene.add(key);

  const tex = (src: HTMLCanvasElement | HTMLImageElement, color?: boolean): Texture => {
    const t = new CanvasTexture(src as HTMLCanvasElement);
    if (color) t.colorSpace = SRGBColorSpace;
    t.anisotropy = gl.capabilities.getMaxAnisotropy();
    return t;
  };
  const coin = new Group();
  const strikeFace = (map: Texture, bump: Texture, k: number, back: boolean) => {
    const m = new Mesh(
      new CircleGeometry(0.925, 128),
      new MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: k, metalness: 0.32, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.85 }),
    );
    m.position.z = back ? -0.062 : 0.062;
    if (back) m.rotation.y = Math.PI;
    coin.add(m);
  };
  strikeFace(tex(img, true), tex(img), 1.1, false);
  strikeFace(tex(strike(false), true), tex(strike(true)), 5, true);

  const metal = new MeshStandardMaterial({ color: 0xd9a531, metalness: 1, roughness: 0.24, side: DoubleSide });
  const lip = [[0.915, 0.058], [0.925, 0.084], [0.945, 0.098], [0.972, 0.098], [0.992, 0.086], [1, 0.066]].map(([x, y]) => new Vector2(x, y));
  const front = new Mesh(new LatheGeometry(lip, 160), metal);
  front.rotation.x = Math.PI / 2;
  const rear = front.clone();
  rear.rotation.x = -Math.PI / 2;
  coin.add(front, rear);
  const edge = new CylinderGeometry(1, 1, 0.132, 360, 1, true);
  const P = edge.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const n = Math.round(((Math.atan2(P.getX(i), P.getZ(i)) + Math.PI * 2) / (Math.PI * 2)) * 360) % 2;
    const r = n ? 0.982 : 1.002;
    P.setX(i, P.getX(i) * r);
    P.setZ(i, P.getZ(i) * r);
  }
  edge.computeVertexNormals();
  const reeds = new Mesh(edge, metal);
  reeds.rotation.x = Math.PI / 2;
  coin.add(reeds);
  scene.add(coin);

  let turn = still ? 0 : -5.4;
  let vel = 0;
  let aim = 0;
  let held = false;
  let lastX = 0;
  let hop = 0;
  let live = false;
  let seen = true;
  let t0 = performance.now();
  // The opening spin passes the VETS side. Stay quiet until it lands or someone takes over.
  let quiet = !still;

  const paint = (t: number) => {
    const idle = still || held ? 0 : Math.sin(t / 1700) * 0.2;
    coin.rotation.set(0.05 + (still ? 0 : Math.sin(t / 2300) * 0.045) - hop * 0.5, turn + idle, still ? 0 : Math.sin(t / 2900) * 0.02);
    coin.position.y = hop * 0.3;
    coin.scale.setScalar(1 + hop * 0.05);
    gl.render(scene, cam);
  };
  const report = () => {
    if (quiet && Math.abs(aim - turn) > 0.6) return;
    quiet = false;
    onSide(Math.round(turn / Math.PI) % 2 ? "VETS" : "HERO");
  };
  const settle = () => {
    turn = aim;
    report();
    paint(0);
  };
  const tick = (now: number) => {
    if (!live) return;
    const dt = Math.min((now - t0) / 1000, 0.04);
    t0 = now;
    if (!held) {
      vel += (aim - turn) * 40 * dt;
      vel *= Math.exp(-7 * dt);
      turn += vel * dt;
      const left = Math.min(1, Math.abs(aim - turn) / Math.PI);
      hop = left * Math.sin(left * Math.PI);
    }
    report();
    paint(now);
    requestAnimationFrame(tick);
  };
  const wake = () => {
    const go = seen && !document.hidden && !still;
    if (go && !live) {
      live = true;
      t0 = performance.now();
      requestAnimationFrame(tick);
    } else if (!go) live = false;
  };
  const size = () => {
    const w = Math.round(box.clientWidth * 1.28);
    if (!w) return;
    gl.setSize(w, w, false);
    if (!live) paint(0);
  };

  const down = (e: PointerEvent) => {
    held = true;
    quiet = false;
    lastX = e.clientX;
    vel = 0;
    hop = 0;
    box.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!held) return;
    const d = ((e.clientX - lastX) / box.clientWidth) * 4.2;
    lastX = e.clientX;
    turn += d;
    vel = vel * 0.6 + d * 24;
    if (still) {
      report();
      paint(0);
    }
  };
  const drop = () => {
    if (!held) return;
    held = false;
    aim = Math.round((turn + Math.max(-4, Math.min(4, vel * 0.09))) / Math.PI) * Math.PI;
    if (still) settle();
  };
  const lost = (e: Event) => {
    e.preventDefault();
    live = false;
    box.classList.remove("ready");
  };
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", move);
  box.addEventListener("pointerup", drop);
  box.addEventListener("pointercancel", drop);
  gl.domElement.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", wake);
  box.append(gl.domElement);
  const ro = new ResizeObserver(size);
  ro.observe(box);
  const eye = new IntersectionObserver((e) => {
    seen = e[0].isIntersecting;
    wake();
  });
  eye.observe(box);
  size();
  box.classList.add("ready");
  wake();

  return {
    flip: () => {
      quiet = false;
      aim = (Math.round(aim / Math.PI) + 1) * Math.PI;
      if (still) settle();
    },
    dispose: () => {
      live = false;
      seen = false;
      ro.disconnect();
      eye.disconnect();
      document.removeEventListener("visibilitychange", wake);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", drop);
      box.removeEventListener("pointercancel", drop);
      gl.domElement.removeEventListener("webglcontextlost", lost);
      gl.domElement.remove();
      box.classList.remove("ready");
      pm.dispose();
      gl.dispose();
    },
  };
}
