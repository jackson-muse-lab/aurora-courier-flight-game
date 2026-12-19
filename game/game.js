'use strict';
/* Aurora Courier — Ring Run. A dawn flight over the Lumenford valley:
   thread eight sky-rings, then land back on runway 36 before the clock runs out.
   Everything (terrain, town, aircraft, sound) is procedural; no assets, no network. */
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
let W = 1280, H = 720;
function resize() { W = cv.width = innerWidth; H = cv.height = innerHeight; }
addEventListener('resize', resize); resize();

const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const V = (x, y, z) => ({ x, y, z });
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return V(a.x / l, a.y / l, a.z / l); };
const mixc = (c, d, t) => [lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const SUN = norm(V(-0.55, 0.42, -0.72));            // dawn sun, low in the north-east sky
const FOG = [196, 205, 226], HORIZON = '#cfd6e8';

/* ---------------- world: one valley, generated once ---------------- */
const CELL = 140, N = 52, HALF = CELL * N / 2;     // 7.3 km square of terrain
const riverX = z => -950 + 360 * Math.sin(z * 0.00075) + 120 * Math.sin(z * 0.0021);
const TOWN = { x: 880, z: -720 };
function groundH(x, z) {
  let h = 16 * Math.sin(x * 0.0011 + 1.7) * Math.cos(z * 0.0009)
        + 11 * Math.sin((x + z) * 0.00055 + 0.4) + 6 * Math.sin(x * 0.0031) * Math.sin(z * 0.0027);
  const r = Math.max(Math.abs(x), Math.abs(z));
  h += sstep(2350, 3600, r) * (175 + 75 * Math.sin(Math.atan2(z, x) * 5 + 1.2));   // rim of hills
  const rd = Math.abs(x - riverX(z));
  h = lerp(-3, h, sstep(55, 190, rd));                                            // river bed
  const td = Math.hypot(x - TOWN.x, z - TOWN.z);
  h = lerp(3, h, sstep(330, 620, td));                                            // town shelf
  const ax = sstep(90, 320, Math.abs(x)), az = sstep(880, 1250, Math.abs(z));
  h = lerp(0, h, Math.max(ax, az));                                               // airfield flat
  return h;
}
const FIELDS = [[92, 164, 62], [116, 186, 72], [74, 146, 58], [168, 190, 88], [206, 182, 98], [130, 178, 80], [84, 158, 86]];
const grid = [];                                     // precomputed heights + colours
for (let j = 0; j <= N; j++) { grid.push([]);
  for (let i = 0; i <= N; i++) {
    const x = -HALF + i * CELL, z = -HALF + j * CELL, h = groundH(x, z);
    const cx = x + CELL / 2, cz = z + CELL / 2;
    let c = FIELDS[(hash(Math.floor(cx / 340), Math.floor(cz / 340)) * FIELDS.length) | 0].slice();
    const rd = Math.abs(cx - riverX(cz));
    if (rd < 88) c = [46, 112, 180]; else if (rd < 145) c = [198, 184, 140];        // water, sandbank
    if (Math.hypot(cx - TOWN.x, cz - TOWN.z) < 430) c = [124, 146, 102];           // town green
    if (Math.abs(cx) < 150 && Math.abs(cz) < 980) c = [104, 166, 76];               // airfield grass
    if (h > 80) c = mixc(c, [122, 114, 108], sstep(80, 190, h));                   // rocky heights
    if (h > 205) c = mixc(c, [240, 242, 248], sstep(205, 285, h) * 0.75);          // snowy tops
    const v = 0.94 + hash(i, j) * 0.12;
    grid[j].push({ x, z, h, c: [c[0] * v, c[1] * v, c[2] * v] });
  }
}
const heightAt = (x, z) => groundH(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF));

const buildings = [], trees = [], clouds = [];
for (let bx = -3; bx <= 3; bx++) for (let bz = -3; bz <= 3; bz++) {
  if (hash(bx * 3, bz * 7) < 0.22) continue;
  const x = TOWN.x + bx * 118 + (hash(bx, bz) - 0.5) * 40, z = TOWN.z + bz * 118 + (hash(bz, bx) - 0.5) * 40;
  const tall = Math.max(0, 1 - Math.hypot(bx, bz) / 3.4);
  buildings.push({ x, z, w: 34 + hash(bx + 9, bz) * 30, d: 34 + hash(bx, bz + 9) * 30,
    h: 16 + tall * 58 * (0.5 + hash(bx * 5, bz * 5)), seed: hash(bx * 13, bz * 17),
    c: [[216, 200, 172], [198, 178, 156], [172, 182, 196], [206, 168, 148], [188, 196, 188]][(hash(bx * 7, bz * 3) * 5) | 0] });
}
for (let i = 0; i < 900 && trees.length < 300; i++) {
  const x = (hash(i, 1) - 0.5) * 5600, z = (hash(i, 2) - 0.5) * 5600;
  if (Math.abs(x - riverX(z)) < 110 || Math.hypot(x - TOWN.x, z - TOWN.z) < 480) continue;
  if (Math.abs(x) < 190 && Math.abs(z) < 1050) continue;
  trees.push({ x, z, h: heightAt(x, z), s: 0.8 + hash(i, 3) * 0.9 });
}
for (let i = 0; i < 16; i++)
  clouds.push({ x: (hash(i, 21) - 0.5) * 9000, y: 580 + hash(i, 22) * 280, z: (hash(i, 23) - 0.5) * 9000, s: 200 + hash(i, 24) * 300 });

/* ---------------- course ---------------- */
const RINGS = [
  [0, 135, -1520, 0, -1], [920, 215, -2220, 0.65, -0.76], [1920, 305, -1320, 0.74, 0.67],
  [2140, 265, 120, 0.15, 0.99], [1320, 225, 1240, -0.66, 0.75], [180, 205, 1960, -0.85, 0.5],
  [-1120, 195, 1920, -0.92, -0.18], [0, 150, 1720, 0.55, -0.84],
].map(([x, y, z, nx, nz], i) => ({ x, y, z, n: norm(V(nx, 0, nz)), r: 46, i, done: false, side: 0 }));
const RUNWAY = { halfW: 23, halfL: 800 };            // runway 36, heading north (-z)

/* ---------------- state ---------------- */
const S = { mode: 'menu', t: 0, timeLeft: 240, score: 0, ring: 0, msg: '', msgT: 0,
  pos: V(0, 220, -600), heading: 0, pitch: 0, roll: 0, speed: 52, throttle: 0.65,
  gear: true, vy: 0, result: '', detail: '', shake: 0, muted: false, started: false };
function resetFlight() {
  Object.assign(S, { mode: 'fly', timeLeft: 240, score: 0, ring: 0, pos: V(0, 3.1, 720),
    heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0, gear: true, vy: 0, result: '', detail: '',
    landed: false, grounded: true, airborne: false, landBonus: 0, msg: '', msgT: 0 });
  RINGS.forEach(r => { r.done = false; r.side = 0; });
  say('Throttle up — rotate at 55 kt, then chase ring 1');
}
function say(m) { S.msg = m; S.msgT = 4.2; }

/* ---------------- camera + projection ---------------- */
let cam = { pos: V(0, 240, 0), r: V(1, 0, 0), u: V(0, 1, 0), f: V(0, 0, -1) };
function setCamera(pos, target) {
  const f = norm(sub(target, pos)), r = norm(cross(f, V(0, 1, 0))), u = cross(r, f);
  cam = { pos, r, u, f };
}
const focal = () => H * 0.92;
function proj(p) {
  const d = sub(p, cam.pos), cz = dot(d, cam.f);
  if (cz < 1.5) return null;
  return { x: W / 2 + dot(d, cam.r) / cz * focal(), y: H / 2 - dot(d, cam.u) / cz * focal(), z: cz };
}
function projPoly(world) {   // near-plane clip in camera space, then project
  let pts = world.map(p => { const d = sub(p, cam.pos);
    return { x: dot(d, cam.r), y: dot(d, cam.u), z: dot(d, cam.f) }; });
  const clipped = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (a.z >= 4) clipped.push(a);
    if ((a.z >= 4) !== (b.z >= 4)) { const t = (4 - a.z) / (b.z - a.z);
      clipped.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: 4 }); }
  }
  if (clipped.length < 3) return null;
  return clipped.map(p => ({ x: W / 2 + p.x / p.z * focal(), y: H / 2 - p.y / p.z * focal(), z: p.z }));
}
function poly(pts, fill, alpha = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.fill(); ctx.globalAlpha = 1;
}
const fogged = (c, dist) => css(mixc(c, FOG, clamp(dist / 5200, 0, 0.8)));

/* ---------------- rendering ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, '#22355f'); g.addColorStop(0.45, '#4a6aa8'); g.addColorStop(0.8, '#c9a37e'); g.addColorStop(1, HORIZON);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sp = proj(V(cam.pos.x + SUN.x * 6000, cam.pos.y + SUN.y * 6000, cam.pos.z + SUN.z * 6000));
  if (sp) { const rg = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 135);
    rg.addColorStop(0, 'rgba(255,240,200,0.95)'); rg.addColorStop(0.16, 'rgba(255,210,150,0.5)'); rg.addColorStop(1, 'rgba(255,205,140,0)');
    ctx.fillStyle = rg; ctx.fillRect(sp.x - 135, sp.y - 135, 270, 270); }
  ctx.fillStyle = 'rgba(255,240,226,0.38)';
  for (const c of clouds) { const p = proj(V(c.x, c.y, c.z)); if (!p || p.z > 8000) continue;
    const w = c.s / p.z * focal();
    for (let k = 0; k < 4; k++) { ctx.beginPath();
      ctx.ellipse(p.x + (k - 1.5) * w * 0.32, p.y + Math.sin(k * 2.1 + c.x) * w * 0.05, w * (0.34 - k * 0.04), w * 0.11, 0, 0, TAU); ctx.fill(); } }
}
function drawTerrain() {
  const cells = [], R = 3450;
  const ci = clamp(Math.round((cam.pos.x + HALF) / CELL), 0, N), cj = clamp(Math.round((cam.pos.z + HALF) / CELL), 0, N);
  const span = Math.ceil(R / CELL);
  for (let j = Math.max(0, cj - span); j < Math.min(N, cj + span); j++)
    for (let i = Math.max(0, ci - span); i < Math.min(N, ci + span); i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      const mx = a.x + CELL / 2 - cam.pos.x, mz = a.z + CELL / 2 - cam.pos.z;
      if (mx * mx + mz * mz > R * R) continue;
      const shade = clamp(0.82 + (a.h - c.h) * 0.006 + (b.h - d.h) * 0.004, 0.55, 1.18);
      cells.push({ z: Math.hypot(mx, mz),
        world: [V(a.x, a.h, a.z), V(b.x, b.h, b.z), V(c.x, c.h, c.z), V(d.x, d.h, d.z)],
        c: [a.c[0] * shade, a.c[1] * shade, a.c[2] * shade] });
    }
  cells.sort((p, q) => q.z - p.z);
  for (const cell of cells) { const pts = projPoly(cell.world);
    if (pts) poly(pts, fogged(cell.c, cell.z)); }
}
function flatQuad(x0, z0, x1, z1, y, color) {
  const pts = projPoly([V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1)]);
  if (pts) poly(pts, color);
}
function roadQuad(x0, z0, x1, z1, w, y = 3.6) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), px = -dz / l * w / 2, pz = dx / l * w / 2;
  const pts = projPoly([V(x0 + px, y, z0 + pz), V(x1 + px, y, z1 + pz), V(x1 - px, y, z1 - pz), V(x0 - px, y, z0 - pz)]);
  if (pts) poly(pts, '#565d66');
}
function drawRunway() {
  roadQuad(TOWN.x, TOWN.z - 440, TOWN.x, TOWN.z + 440, 15);                 // town streets
  roadQuad(TOWN.x - 440, TOWN.z, TOWN.x + 440, TOWN.z, 15);
  roadQuad(TOWN.x - 300, TOWN.z + 300, 60, 240, 12);                        // lane to the airfield
  roadQuad(-760, 1560, -60, 900, 11, 2.2);                                  // river road
  const { halfW: w, halfL: l } = RUNWAY;
  flatQuad(-w - 7, -l - 26, w + 7, l + 26, 0.4, '#7d838c');                 // apron shoulder
  flatQuad(-w, -l, w, l, 0.7, '#33373e');                                  // asphalt
  for (let z = -l + 60; z < l - 40; z += 90) flatQuad(-1.4, z, 1.4, z + 42, 0.9, '#e8ecf2');  // centreline
  for (const e of [-1, 1]) for (let k = -3; k <= 3; k++) if (k)
    flatQuad(k * 5.6 - 1.6, e * l - (e > 0 ? 58 : 6), k * 5.6 + 1.6, e * l - (e > 0 ? 6 : 58), 0.9, '#f2f5fa'); // threshold piano keys
  ctx.fillStyle = '#ffd76a';                                               // edge lights
  for (let z = -l; z <= l; z += 100) for (const sx of [-w - 4, w + 4]) {
    const p = proj(V(sx, 2, z)); if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(90 / p.z, 1, 3.4), 0, TAU); ctx.fill(); } }
  const papi = S.ring >= RINGS.length ? '#7dff8a' : '#ff9a5c';              // approach lights turn green when clear to land
  for (let k = 0; k < 5; k++) { const p = proj(V(0, 1.5, l + 60 + k * 55));
    if (p) { ctx.fillStyle = papi; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(150 / p.z, 1.2, 4.5), 0, TAU); ctx.fill(); } }
}
function boxFaces(b) {
  const y0 = 2, y1 = 2 + b.h, x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]
    .map(([x, y, z]) => V(x, y, z));
  return { top: [c[4], c[5], c[6], c[7]],
    sides: [[c[0], c[1], c[5], c[4], V(0, 0, -1)], [c[1], c[2], c[6], c[5], V(1, 0, 0)],
            [c[2], c[3], c[7], c[6], V(0, 0, 1)], [c[3], c[0], c[4], c[7], V(-1, 0, 0)]] };
}
function drawBuilding(b, dist) {
  const { top, sides } = boxFaces(b);
  for (const [p0, p1, p2, p3, n] of sides) {
    if (dot(n, sub(cam.pos, p0)) <= 0) continue;
    const pts = projPoly([p0, p1, p2, p3]); if (!pts) continue;
    const lit = 0.55 + 0.55 * Math.max(0, dot(n, SUN));
    poly(pts, fogged([b.c[0] * lit, b.c[1] * lit, b.c[2] * lit], dist));
    if (dist < 1500 && pts.length === 4) {                                 // dawn-lit windows
      const cols = 4, rows = Math.max(2, Math.round(b.h / 13));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        if (hash(b.seed * 91 + i * 7, j * 13) < 0.45) continue;
        const u = (i + 0.5) / cols, v = (j + 0.5) / rows;
        const x = lerp(lerp(pts[3].x, pts[2].x, u), lerp(pts[0].x, pts[1].x, u), v);
        const y = lerp(lerp(pts[3].y, pts[2].y, u), lerp(pts[0].y, pts[1].y, u), v);
        ctx.fillStyle = 'rgba(255,205,110,0.9)';
        const s = clamp(260 / dist, 1, 4); ctx.fillRect(x - s / 2, y - s / 2, s, s * 1.3);
      }
    }
  }
  const tp = projPoly(top);
  if (tp) poly(tp, fogged([86, 78, 84], dist));
}
function drawTree(t, dist) {
  const base = proj(V(t.x, t.h, t.z)), top = proj(V(t.x, t.h + 17 * t.s, t.z));
  if (!base || !top) return;
  const w = 7.5 * t.s / dist * focal(), col = fogged([38, 92, 52], dist);
  ctx.strokeStyle = fogged([92, 66, 44], dist); ctx.lineWidth = Math.max(1, w * 0.14);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(lerp(base.x, top.x, 0.35), lerp(base.y, top.y, 0.35)); ctx.stroke();
  poly([{ x: base.x - w, y: lerp(base.y, top.y, 0.3) }, { x: base.x + w, y: lerp(base.y, top.y, 0.3) }, top], col);
  poly([{ x: base.x - w * 0.68, y: lerp(base.y, top.y, 0.62) }, { x: base.x + w * 0.68, y: lerp(base.y, top.y, 0.62) },
        { x: top.x, y: top.y - (base.y - top.y) * 0.16 }], fogged([48, 112, 62], dist));
}
function drawObjects() {
  const items = [];
  for (const b of buildings) { const d = Math.hypot(b.x - cam.pos.x, b.z - cam.pos.z); if (d < 3400) items.push({ d, b }); }
  for (const t of trees) { const d = Math.hypot(t.x - cam.pos.x, t.z - cam.pos.z); if (d < 2600) items.push({ d, t }); }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.b ? drawBuilding(it.b, it.d) : drawTree(it.t, it.d);
}
function ringPoint(r, a) {
  const u = norm(cross(V(0, 1, 0), r.n)), v = cross(r.n, u);
  return V(r.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r.r,
           r.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r.r,
           r.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r.r);
}
function drawRings() {
  for (const r of RINGS) {
    const dist = Math.hypot(r.x - cam.pos.x, r.y - cam.pos.y, r.z - cam.pos.z);
    if (dist > 4200) continue;
    const next = r.i === S.ring, pulse = next ? 1 + Math.sin(S.t * 5) * 0.16 : 1;
    const col = r.done ? '110,255,150' : next ? '255,190,60' : '110,210,255';
    for (const [wdt, alpha] of [[9, 0.16], [4.5, 0.5], [2.2, 0.95]]) {
      ctx.beginPath(); let pen = false;
      for (let k = 0; k <= 36; k++) { const p = proj(ringPoint(r, k / 36 * TAU));
        if (!p) { pen = false; continue; } pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; }
      ctx.strokeStyle = `rgba(${col},${alpha * (r.done ? 0.55 : 1)})`;
      ctx.lineWidth = clamp(wdt * pulse * 340 / dist, 1, 13); ctx.stroke();
    }
    const c = proj(V(r.x, r.y + r.r + 14, r.z));
    if (c && dist < 2600) { ctx.font = `700 ${clamp(9000 / dist, 11, 26)}px system-ui`;
      ctx.textAlign = 'center'; ctx.fillStyle = `rgba(${col},0.95)`;
      ctx.fillText(r.done ? '✓' : String(r.i + 1), c.x, c.y); }
  }
}

/* ---------------- the courier plane ---------------- */
function planeBasis() {
  const f = V(Math.sin(S.heading) * Math.cos(S.pitch), Math.sin(S.pitch), -Math.cos(S.heading) * Math.cos(S.pitch));
  const r0 = norm(V(-f.z, 0, f.x)), u0 = cross(r0, f), cr = Math.cos(S.roll), sr = Math.sin(S.roll);
  return { f, r: V(r0.x * cr - u0.x * sr, r0.y * cr - u0.y * sr, r0.z * cr - u0.z * sr),
              u: V(r0.x * sr + u0.x * cr, r0.y * sr + u0.y * cr, r0.z * sr + u0.z * cr) };
}
function drawPlane() {
  const B = planeBasis(), faces = [];
  const P = (x, y, z) => V(S.pos.x + B.r.x * x + B.u.x * y + B.f.x * z,
                           S.pos.y + B.r.y * x + B.u.y * y + B.f.y * z,
                           S.pos.z + B.r.z * x + B.u.z * y + B.f.z * z);
  const face = (pts, c) => { const w = pts.map(([x, y, z]) => P(x, y, z));
    const n = norm(cross(sub(w[1], w[0]), sub(w[2], w[0])));
    const lit = 0.66 + 0.5 * Math.abs(dot(n, SUN));
    faces.push({ w, c: [c[0] * lit, c[1] * lit, c[2] * lit] }); };
  const BODY = [238, 241, 246], ORANGE = [245, 124, 32], DARK = [52, 62, 78], GLASS = [70, 130, 170];
  const secs = [[7.4, 0.12, 0], [6.2, 0.8, 0], [3.6, 1.18, 0.05], [0.4, 1.24, 0.08], [-3.4, 0.98, 0.16], [-6.4, 0.56, 0.34], [-8.1, 0.26, 0.5]];
  const ringPt = (s, k) => { const a = k / 8 * TAU; return [Math.cos(a) * secs[s][1], secs[s][2] + Math.sin(a) * secs[s][1] * 0.92, secs[s][0]]; };
  for (let s = 0; s < secs.length - 1; s++) for (let k = 0; k < 8; k++)
    face([ringPt(s, k), ringPt(s, k + 1), ringPt(s + 1, k + 1), ringPt(s + 1, k)], s === 3 ? ORANGE : BODY);
  for (let k = 0; k < 4; k++) { const a0 = k / 4 * Math.PI, a1 = (k + 1) / 4 * Math.PI;   // canopy bubble
    const cp = (a, z, r) => [Math.cos(a) * r, 0.55 + Math.sin(a) * r * 0.8, z];
    face([cp(a0, 4.3, 0.72), cp(a1, 4.3, 0.72), cp(a1, 1.2, 0.95), cp(a0, 1.2, 0.95)], GLASS); }
  const wing = (sx) => { const seg = [[0.8, 0.12, 1.7, -1.5], [7.0, 0.55, 1.15, -1.15], [9.7, 0.82, 0.85, -0.85]];
    for (let i = 0; i < 2; i++) { const [x0, y0, f0, b0] = seg[i], [x1, y1, f1, b1] = seg[i + 1], c = i ? ORANGE : BODY;
      face([[sx * x0, y0 + 0.13, f0], [sx * x1, y1 + 0.13, f1], [sx * x1, y1 + 0.13, b1], [sx * x0, y0 + 0.13, b0]], c);
      face([[sx * x0, y0 - 0.13, b0], [sx * x1, y1 - 0.13, b1], [sx * x1, y1 - 0.13, f1], [sx * x0, y0 - 0.13, f0]], c);
      face([[sx * x0, y0 - 0.13, f0], [sx * x1, y1 - 0.13, f1], [sx * x1, y1 + 0.13, f1], [sx * x0, y0 + 0.13, f0]], DARK); } };
  wing(1); wing(-1);
  face([[-3.5, 0.72, -7.1], [3.5, 0.72, -7.1], [3.5, 0.72, -8.3], [-3.5, 0.72, -8.3]], BODY);        // tailplane
  face([[0, 0.6, -6.2], [0, 2.55, -7.6], [0, 2.55, -8.4], [0, 0.6, -8.4]], ORANGE);                  // fin
  face([[0.16, 0.6, -6.2], [0.16, 2.55, -7.6], [0.16, 2.55, -8.4], [0.16, 0.6, -8.4]], ORANGE);
  const drawn = faces.map(fc => ({ pts: projPoly(fc.w), c: fc.c })).filter(fc => fc.pts);
  drawn.sort((a, b) => Math.max(...b.pts.map(p => p.z)) - Math.max(...a.pts.map(p => p.z)));
  for (const fc of drawn) poly(fc.pts, css(fc.c));
  const nose = proj(P(0, 0, 7.6));                                                                   // prop disc + spinner
  if (nose) { const pr = 2.7 / nose.z * focal();
    ctx.fillStyle = 'rgba(40,46,58,0.20)'; ctx.beginPath(); ctx.ellipse(nose.x, nose.y, pr, pr, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(30,34,44,0.75)'; ctx.lineWidth = Math.max(1.5, pr * 0.09);
    for (let k = 0; k < 3; k++) { const a = S.t * 46 + k * TAU / 3;
      ctx.beginPath(); ctx.moveTo(nose.x, nose.y); ctx.lineTo(nose.x + Math.cos(a) * pr, nose.y + Math.sin(a) * pr); ctx.stroke(); }
    ctx.fillStyle = '#f57c20'; ctx.beginPath(); ctx.arc(nose.x, nose.y, Math.max(2, pr * 0.16), 0, TAU); ctx.fill(); }
  if (S.gear) { ctx.strokeStyle = '#2c333f'; ctx.lineWidth = 3;                                      // gear legs + wheels
    for (const [x, z] of [[0, 4.6], [-2.1, -0.4], [2.1, -0.4]]) {
      const a = proj(P(x, -0.8, z)), b = proj(P(x, -2.5, z)); if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#14181f'; ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(2.5, 0.55 / b.z * focal()), 0, TAU); ctx.fill(); } }
  for (const [x, col] of [[-9.7, '#ff4444'], [9.7, '#39ff6a']]) { const p = proj(P(x, 0.82, 0));     // nav lights
    if (p) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, TAU); ctx.fill(); } }
  if (S.t % 1.1 < 0.12) { const p = proj(P(0, 2.65, -8));                                            // tail beacon
    if (p) { ctx.fillStyle = '#ff5544'; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, TAU); ctx.fill(); } }
}

/* ---------------- HUD ---------------- */
function panel(x, y, w, h, r = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(13,22,40,0.62)'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,235,0.35)'; ctx.lineWidth = 1; ctx.stroke();
}
const txt = (s, x, y, size, col = '#eaf1ff', align = 'left', weight = 600) => {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.fillStyle = col; ctx.fillText(String(s), x, y); };
function tape(x, y, w, h, val, step, label, fmt) {
  panel(x, y, w, h); txt(label, x + w / 2, y + 22, 12, '#9fb6d8', 'center');
  const cy = y + h / 2 + 8, px = (h - 70) / 2 / (step * 3);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 30, w - 8, h - 40); ctx.clip();
  for (let v = Math.floor((val - step * 3.4) / step) * step; v < val + step * 3.4; v += step) {
    if (v < 0) continue; const yy = cy - (v - val) * px;
    ctx.strokeStyle = 'rgba(220,232,255,0.55)'; ctx.beginPath(); ctx.moveTo(x + 12, yy); ctx.lineTo(x + 30, yy); ctx.stroke();
    txt(fmt(v), x + w - 12, yy + 4, 12, '#cfe0f7', 'right', 500); }
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x + 8, cy - 21, w - 16, 42, 9);
  ctx.fillStyle = 'rgba(8,14,28,0.9)'; ctx.fill(); ctx.strokeStyle = '#ffd76a'; ctx.stroke();
  txt(fmt(Math.round(val)), x + w / 2, cy + 8, 24, '#ffffff', 'center', 800);
}
function drawHUD() {
  const kt = S.speed * 1.944, ft = Math.max(0, S.pos.y - heightAt(S.pos.x, S.pos.z)) * 3.281;
  const mm = Math.floor(Math.max(0, S.timeLeft) / 60), ss = String(Math.floor(Math.max(0, S.timeLeft) % 60)).padStart(2, '0');
  panel(18, 16, 252, 104);
  txt('SCORE', 36, 42, 12, '#9fb6d8'); txt(S.score.toLocaleString('en-US'), 36, 82, 36, '#ffd76a', 'left', 800);
  txt(`${mm}:${ss}`, 252, 46, 24, S.timeLeft < 45 ? '#ff8a7a' : '#ffffff', 'right', 800);
  txt(`RINGS ${Math.min(S.ring, 8)} / 8`, 252, 72, 14, '#cfe0f7', 'right');
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i < S.ring ? '#5ee88a' : i === S.ring ? '#ffd76a' : 'rgba(200,215,240,0.35)';
    ctx.beginPath(); ctx.arc(150 + i * 15, 100, 5, 0, TAU); ctx.fill(); }
  const cx = W / 2; panel(cx - 215, 16, 430, 46);                                                     // compass tape
  const hdg = ((S.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 205, 20, 330, 38); ctx.clip();
  for (let d = -70; d <= 70; d += 5) { const v = Math.round((hdg + d) / 5) * 5, x = cx - 40 + (v - hdg) * 2.3;
    if (x < cx - 205 || x > cx + 125) continue;
    ctx.strokeStyle = 'rgba(220,232,255,0.6)'; ctx.beginPath();
    ctx.moveTo(x, 52); ctx.lineTo(x, v % 30 === 0 ? 40 : 46); ctx.stroke();
    if (v % 30 === 0) { const vv = ((v % 360) + 360) % 360;
      txt(vv === 0 ? 'N' : vv === 90 ? 'E' : vv === 180 ? 'S' : vv === 270 ? 'W' : String(vv / 10).padStart(2, '0'),
        x, 38, 13, vv === 0 ? '#ffd76a' : '#cfe0f7', 'center', 700); } }
  ctx.restore();
  ctx.fillStyle = '#ffd76a'; ctx.beginPath();
  ctx.moveTo(cx - 40, 58); ctx.lineTo(cx - 47, 68); ctx.lineTo(cx - 33, 68); ctx.fill();
  panel(cx + 138, 24, 66, 30, 8); txt(`${String(Math.round(hdg)).padStart(3, '0')}°`, cx + 171, 45, 17, '#fff', 'center', 800);
  const target = S.ring < 8 ? RINGS[S.ring] : { x: 0, y: 60, z: 300 };
  const dist = Math.hypot(target.x - S.pos.x, target.z - S.pos.z);
  panel(cx - 215, 72, 430, 38, 19);
  txt(S.ring < 8 ? `NEXT  Ring ${S.ring + 1} · ${(dist / 1000).toFixed(1)} km`
                 : `NEXT  Land on runway 36 · ${(dist / 1000).toFixed(1)} km`, cx, 97, 17, '#ffd76a', 'center', 700);
  tape(18, H * 0.3, 104, 250, kt, 20, 'SPEED kt', v => v);
  tape(W - 122, H * 0.3, 104, 250, ft, 100, 'ALT ft', v => v);
  txt(`${S.vy >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(S.vy * 197))} fpm`, W - 70, H * 0.3 + 278, 14, '#cfe0f7', 'center');
  panel(18, H - 168, 196, 150);                                                                       // attitude + throttle
  const ax = 78, ay = H - 104;
  ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, 44, 0, TAU); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-S.roll); ctx.translate(0, S.pitch * 90);
  ctx.fillStyle = '#4a7fc4'; ctx.fillRect(-70, -90, 140, 90);
  ctx.fillStyle = '#8a6844'; ctx.fillRect(-70, 0, 140, 90);
  ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(70, 0); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(ax - 26, ay); ctx.lineTo(ax - 8, ay); ctx.lineTo(ax, ay + 6); ctx.lineTo(ax + 8, ay); ctx.lineTo(ax + 26, ay); ctx.stroke();
  txt('THROTTLE', 166, H - 138, 11, '#9fb6d8', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.roundRect(128, H - 128, 76, 12, 6); ctx.fill();
  ctx.fillStyle = '#5ee88a'; ctx.beginPath(); ctx.roundRect(128, H - 128, 76 * S.throttle, 12, 6); ctx.fill();
  txt(`${Math.round(S.throttle * 100)}%`, 166, H - 92, 22, '#fff', 'center', 800);
  txt(S.gear ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP', 166, H - 62, 13, S.gear ? '#5ee88a' : '#ffb35c', 'center', 700);
  const mx = W - 214, my = H - 232, mw = 196, mh = 214;                                               // minimap
  panel(mx, my, mw, mh); txt('VALLEY', mx + 14, my + 24, 11, '#9fb6d8'); txt('N ↑', mx + mw - 14, my + 24, 11, '#ffd76a', 'right');
  const mp = (x, z) => [mx + mw / 2 + x / 5600 * mw, my + mh / 2 + 8 + z / 5600 * mh];
  ctx.strokeStyle = 'rgba(90,160,230,0.9)'; ctx.lineWidth = 3; ctx.beginPath();
  for (let z = -2800; z <= 2800; z += 200) { const [px, py] = mp(riverX(z), z); z === -2800 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
  ctx.stroke();
  const [rx0, ry0] = mp(0, -800), [rx1, ry1] = mp(0, 800);
  ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1); ctx.stroke();
  for (const r of RINGS) { const [px, py] = mp(r.x, r.z);
    ctx.fillStyle = r.done ? '#5ee88a' : r.i === S.ring ? '#ffd76a' : 'rgba(140,210,255,0.8)';
    ctx.beginPath(); ctx.arc(px, py, r.i === S.ring ? 5 : 3.5, 0, TAU); ctx.fill(); }
  const [px, py] = mp(S.pos.x, S.pos.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(S.heading); ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.fill(); ctx.restore();
  const tp = proj(V(target.x, target.y, target.z));                                                   // target marker
  if (tp && tp.x > 30 && tp.x < W - 30 && tp.y > 30 && tp.y < H - 30) {
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.5; ctx.save(); ctx.translate(tp.x, tp.y); ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-11, -11, 22, 22); ctx.restore();
    txt(`${Math.round(dist)} m`, tp.x, tp.y + 34, 13, '#ffd76a', 'center', 700);
  } else {
    const d = sub(V(target.x, target.y, target.z), cam.pos);
    const ang = Math.atan2(-dot(d, cam.u), dot(d, cam.r)) + (dot(d, cam.f) < 0 ? Math.PI : 0);
    const ex = clamp(cx + Math.cos(ang) * (W / 2 - 70), 56, W - 56), ey = clamp(H / 2 + Math.sin(ang) * (H / 2 - 90), 130, H - 70);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang); ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.fill(); ctx.restore();
  }
  if (S.msgT > 0) { ctx.globalAlpha = clamp(S.msgT, 0, 1);
    panel(cx - 330, H * 0.6, 660, 54, 16); txt(S.msg, cx, H * 0.6 + 36, 21, '#ffd76a', 'center', 700); ctx.globalAlpha = 1; }
  if (!S.gear && S.ring >= 8) txt('⚠ GEAR UP — press G', cx, 140, 18, '#ff8a7a', 'center', 800);
  if (S.mode === 'fly' && !S.grounded && kt < 58) txt('⚠ STALL', cx, 140, 20, '#ff8a7a', 'center', 800);
}

function drawMenu() {
  const cx = W / 2;
  ctx.fillStyle = 'rgba(10,18,36,0.28)'; ctx.fillRect(0, 0, W, H);
  txt('AURORA COURIER', cx, 118, 76, '#ffffff', 'center', 900);
  txt('—  R I N G   R U N  —', cx, 162, 26, '#ffd76a', 'center', 800);
  txt('Thread eight sky-rings over the Lumenford valley at dawn, then bring her home to runway 36.',
    cx, 202, 19, '#eaf1ff', 'center', 500);
  const chips = ['◎  8 sky-rings', '◷  4:00 on the clock', '✈  land on runway 36'];
  chips.forEach((c, i) => { const x = cx - 360 + i * 245; panel(x, 226, 230, 46, 23);
    txt(c, x + 115, 256, 17, '#eaf1ff', 'center', 700); });
  panel(cx - 400, 292, 800, 148, 18);
  const rows = [['↑ ↓  or  W S', 'pitch', '← →  or  A D', 'roll / turn', 'Shift / Ctrl', 'throttle'],
                ['Hold mouse', 'steer', 'G', 'landing gear', 'P', 'pause']];
  rows.forEach((row, r) => { for (let c = 0; c < 3; c++) {
    txt(row[c * 2], cx - 360 + c * 268, 338 + r * 62, 19, '#ffd76a', 'left', 800);
    txt(row[c * 2 + 1], cx - 360 + c * 268, 362 + r * 62, 15, '#b9cdea'); } });
  const pulse = 0.82 + Math.sin(S.t * 3.4) * 0.18;
  ctx.globalAlpha = pulse; panel(cx - 260, 470, 520, 62, 31);
  txt('PRESS ENTER OR CLICK TO FLY', cx, 510, 24, '#ffffff', 'center', 900); ctx.globalAlpha = 1;
}
function drawEnd() {
  const cx = W / 2;
  ctx.fillStyle = 'rgba(10,18,36,0.45)'; ctx.fillRect(0, 0, W, H);
  panel(cx - 330, H / 2 - 190, 660, 380, 22);
  txt(S.result, cx, H / 2 - 108, 52, S.result.includes('DELIVERED') ? '#5ee88a' : '#ffb35c', 'center', 900);
  txt(S.detail, cx, H / 2 - 62, 19, '#eaf1ff', 'center', 500);
  txt(`Rings  ${Math.min(S.ring, 8)} / 8`, cx, H / 2 - 6, 21, '#cfe0f7', 'center');
  txt('FINAL SCORE', cx, H / 2 + 52, 14, '#9fb6d8', 'center');
  txt(S.score.toLocaleString('en-US'), cx, H / 2 + 102, 54, '#ffd76a', 'center', 900);
  txt('Press ENTER or click to fly again', cx, H / 2 + 152, 18, '#ffffff', 'center', 700);
}

/* ---------------- procedural sound ---------------- */
let AC = null, engOsc, engGain, windGain;
function initAudio() {
  if (AC) { AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const filter = AC.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
  engGain = AC.createGain(); engGain.gain.value = 0;
  engOsc = AC.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 62;
  const sub2 = AC.createOscillator(); sub2.type = 'square'; sub2.frequency.value = 31;
  engOsc.connect(filter); sub2.connect(filter); filter.connect(engGain); engGain.connect(AC.destination);
  engOsc.start(); sub2.start();
  const buf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const noise = AC.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const nf = AC.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900;
  windGain = AC.createGain(); windGain.gain.value = 0;
  noise.connect(nf); nf.connect(windGain); windGain.connect(AC.destination); noise.start();
}
function tone(freq, t0, dur, vol = 0.16) {
  if (!AC || S.muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, AC.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + t0 + dur);
  o.connect(g); g.connect(AC.destination); o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + dur);
}
const chime = () => { tone(880, 0, 0.35); tone(1318, 0.11, 0.5); };
const thud = () => { tone(58, 0, 0.7, 0.4); tone(41, 0.05, 0.9, 0.35); };
function updateAudio() {
  if (!AC) return;
  const on = !S.muted && (S.mode === 'fly' || S.mode === 'menu');
  engGain.gain.value = on ? 0.028 + S.throttle * 0.075 : 0;
  engOsc.frequency.value = 52 + S.throttle * 88 + S.speed * 0.25;
  windGain.gain.value = on ? clamp(S.speed / 900, 0, 0.09) : 0;
}

/* ---------------- input ---------------- */
const keys = new Set(); let mouse = null;
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code); initAudio();
  if (e.code === 'Enter' || e.code === 'Space') {
    if (S.mode === 'menu' || S.mode === 'done') resetFlight();
    else if (S.mode === 'pause') S.mode = 'fly';
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (S.mode === 'fly') S.mode = 'pause'; else if (S.mode === 'pause') S.mode = 'fly';
  }
  if (e.code === 'KeyR' && S.mode !== 'menu') resetFlight();
  if (e.code === 'KeyG' && S.mode === 'fly' && !S.grounded) { S.gear = !S.gear; say(S.gear ? 'Gear down' : 'Gear up'); }
  if (e.code === 'KeyM') { S.muted = !S.muted; say(S.muted ? 'Sound off' : 'Sound on'); }
});
addEventListener('keyup', e => keys.delete(e.code));
cv.addEventListener('mousedown', e => { initAudio(); mouse = { x: e.clientX, y: e.clientY };
  if (S.mode === 'menu' || S.mode === 'done') resetFlight(); });
addEventListener('mousemove', e => { if (mouse) { mouse.x = e.clientX; mouse.y = e.clientY; } });
addEventListener('mouseup', () => mouse = null);
addEventListener('wheel', e => { if (S.mode === 'fly') S.throttle = clamp(S.throttle - Math.sign(e.deltaY) * 0.06, 0, 1); }, { passive: true });
const key = (...codes) => codes.some(c => keys.has(c));

/* ---------------- flight model ---------------- */
function touchdown() {   // returns false when the flight ended on the ground
  const onRunway = Math.abs(S.pos.x) < RUNWAY.halfW && Math.abs(S.pos.z) < RUNWAY.halfL;
  const hdg = ((S.heading % TAU) + TAU) % TAU;
  const hdgErr = Math.min(hdg, Math.abs(hdg - Math.PI), TAU - hdg);
  if (onRunway && S.gear && S.speed < 6) return true;                      // parked, not a crash
  if (onRunway && S.gear && S.vy > -6.5 && S.speed < 50 && hdgErr < 0.4 && S.ring >= 8) {
    S.landed = true; S.throttle = 0;
    S.landBonus = 700 + Math.round(500 * clamp(1 + S.vy / 6.5, 0, 1))
                + Math.round(300 * (1 - Math.abs(S.pos.x) / RUNWAY.halfW));
    say('Touchdown! Roll out and stop'); tone(523, 0, 0.4);
  } else if (onRunway && S.ring < 8 && S.gear && S.vy > -6.5 && S.speed < 50 && hdgErr < 0.4) {
    S.throttle = Math.min(S.throttle, 0.25);
    say('Too soon — the rings come first, take off again');
  } else {
    S.shake = 1; thud();
    endFlight('ROUGH ARRIVAL', !S.gear ? 'Belly landing — the parcel survived, the paint did not.'
      : onRunway ? 'Too fast or too steep for runway 36.' : 'The valley floor is not a runway.');
    return false;
  }
  return true;
}
function endFlight(result, detail) {
  S.mode = 'done'; S.result = result; S.detail = detail;
  if (result.includes('DELIVERED')) { tone(659, 0, 0.4); tone(880, 0.16, 0.4); tone(1175, 0.32, 0.8); }
}
function step(dt) {
  S.t += dt; if (S.msgT > 0) S.msgT -= dt;
  if (S.mode === 'menu') {                                                   // attract: banked circle over the valley
    const a = S.t * 0.045 + 2.4;
    S.pos = V(Math.sin(a) * 1180, 238 + Math.sin(S.t * 0.3) * 14, -520 + Math.cos(a) * 1180);
    S.heading = a + Math.PI; S.roll = 0.46; S.pitch = 0.015; S.speed = 54; S.throttle = 0.68; S.gear = false;
    return;
  }
  if (S.mode !== 'fly') return;
  S.timeLeft -= dt;
  if (S.timeLeft <= 0) { S.timeLeft = 0; endFlight('OUT OF TIME', 'The dawn window closed with the parcel still aboard.'); return; }
  if (key('ShiftLeft', 'ShiftRight', 'Equal')) S.throttle = clamp(S.throttle + dt * 0.55, 0, 1);
  if (key('ControlLeft', 'ControlRight', 'Minus')) S.throttle = clamp(S.throttle - dt * 0.55, 0, 1);
  let pitchIn = (key('ArrowUp', 'KeyW') ? 1 : 0) - (key('ArrowDown', 'KeyS') ? 1 : 0);
  let rollIn = (key('ArrowRight', 'KeyD') ? 1 : 0) - (key('ArrowLeft', 'KeyA') ? 1 : 0);
  if (mouse) { rollIn = clamp((mouse.x - W / 2) / (W * 0.28), -1, 1);
               pitchIn = clamp((H / 2 - mouse.y) / (H * 0.28), -1, 1); }
  const ground = heightAt(S.pos.x, S.pos.z), gearH = S.gear ? 3.1 : 1.6;
  S.grounded = S.pos.y <= ground + gearH + 0.05 && S.vy <= 0.5;
  if (S.grounded && S.airborne) { S.airborne = false; if (!touchdown()) return; }
  if (S.grounded) {
    S.pos.y = ground + gearH; S.roll = lerp(S.roll, 0, dt * 6);
    S.pitch = lerp(S.pitch, S.speed > 29 && pitchIn > 0 ? 0.16 : 0.01, dt * 3);
    if (S.speed > 4) S.heading += rollIn * dt * clamp(14 / S.speed, 0.12, 0.6);
    S.speed = Math.max(0, S.speed + (S.throttle * 13 - S.speed * 0.16 - (S.throttle < 0.05 ? 3.2 : 0)) * dt);
    S.pos.x += Math.sin(S.heading) * S.speed * dt;
    S.pos.z -= Math.cos(S.heading) * S.speed * dt;
    S.vy = 0;
    if (S.landed && S.speed < 3) {
      const bonus = Math.round(S.landBonus + Math.max(0, S.timeLeft) * 10);
      S.score += bonus;
      endFlight('PARCEL DELIVERED', `Smooth arrival — landing + time bonus ${bonus.toLocaleString('en-US')} pts.`);
      return;
    }
    if (S.speed > 31 && pitchIn > 0) { S.pos.y += 1.2; S.grounded = false; S.airborne = true;
      say(S.ring ? 'Airborne again' : 'Airborne — ring 1 is straight ahead'); }
  } else {
    S.airborne = true;
    const targetRoll = rollIn * 0.95;
    S.roll += clamp(targetRoll - S.roll, -dt * 2.6, dt * 2.6) + (rollIn ? 0 : -S.roll * dt * 0.55);
    S.pitch += pitchIn * dt * 0.55 + (pitchIn ? 0 : -S.pitch * dt * 0.04);  // attitude holds, gentle stability
    if (S.speed < 27) S.pitch -= dt * 0.5;                                   // stall: nose drops
    S.pitch = clamp(S.pitch, -0.62, 0.55);
    S.heading += Math.sin(S.roll) * 21.5 / Math.max(S.speed, 26) * dt;
    const accel = S.throttle * 15.5 - 0.0026 * S.speed * S.speed - Math.sin(S.pitch) * 8.6
                - (S.gear ? 0.7 : 0) - Math.abs(Math.sin(S.roll)) * 1.6;
    S.speed = clamp(S.speed + accel * dt, 0, 86);
    const sink = clamp(29 - S.speed, 0, 16) * 0.42 + (1 - Math.cos(S.roll)) * 5;
    S.vy = Math.sin(S.pitch) * S.speed - sink;
    S.pos.x += Math.sin(S.heading) * Math.cos(S.pitch) * S.speed * dt;
    S.pos.z -= Math.cos(S.heading) * Math.cos(S.pitch) * S.speed * dt;
    S.pos.y += S.vy * dt;
    if (Math.max(Math.abs(S.pos.x), Math.abs(S.pos.z)) > 3350 && S.msgT <= 0)
      say('Turn back — the valley rim is no place for a courier');
    S.pos.x = clamp(S.pos.x, -3550, 3550); S.pos.z = clamp(S.pos.z, -3550, 3550);
    S.pos.y = Math.min(S.pos.y, 980);
    const r = RINGS[S.ring];
    if (r) {                                                                 // ring threading
      const d = V(S.pos.x - r.x, S.pos.y - r.y, S.pos.z - r.z), side = Math.sign(dot(d, r.n));
      if (r.side && side && side !== r.side) {
        const radial = Math.hypot(d.x - r.n.x * dot(d, r.n), d.y, d.z - r.n.z * dot(d, r.n));
        if (radial < r.r) {
          const pts = 500 + Math.round(300 * (1 - radial / r.r));
          r.done = true; S.ring++; S.score += pts; chime();
          say(S.ring >= 8 ? 'All rings clear — bring her home to runway 36'
                          : `Ring ${r.i + 1} clear  +${pts} — next ring ahead`);
        } else say('Missed the ring — loop back through it');
      }
      if (side) r.side = side;
    }
    const g2 = heightAt(S.pos.x, S.pos.z);
    if (S.pos.y <= g2 + gearH) {                                             // touchdown or worse
      S.pos.y = g2 + gearH; S.airborne = false;
      if (!touchdown()) return;
    }
  }
  updateAudio();
}

/* ---------------- frame ---------------- */
function frame() {
  const B = planeBasis();
  const back = S.mode === 'menu' ? 34 : 27, up = S.mode === 'menu' ? 9 : 7.5;
  const shake = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 2.4 : 0;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - 0.03);
  setCamera(V(S.pos.x - B.f.x * back, S.pos.y - B.f.y * back + up + shake, S.pos.z - B.f.z * back),
            V(S.pos.x + B.f.x * 70, S.pos.y + B.f.y * 70 + (S.mode === 'menu' ? 24 : 2), S.pos.z + B.f.z * 70));
  drawSky(); drawTerrain(); drawRunway(); drawObjects(); drawRings(); drawPlane();
  if (S.mode === 'menu') drawMenu();
  else { drawHUD();
    if (S.mode === 'pause') { ctx.fillStyle = 'rgba(10,18,36,0.45)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, H / 2, 54, '#ffffff', 'center', 900);
      txt('Press P to keep flying', W / 2, H / 2 + 44, 19, '#cfe0f7', 'center'); }
    if (S.mode === 'done') drawEnd();
  }
}
/* Deterministic scenes for screenshots: ?shot=menu|rings|river|landing */
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  S.t = 2.35;
  const place = (ringIdx, back, dy, speed, throttle, gear, score, timeLeft) => {
    const r = RINGS[ringIdx];
    S.mode = 'fly'; S.ring = ringIdx; S.score = score; S.timeLeft = timeLeft;
    RINGS.forEach((q, i) => q.done = i < ringIdx);
    S.pos = V(r.x - r.n.x * back, r.y + dy, r.z - r.n.z * back);
    S.heading = Math.atan2(r.n.x, -r.n.z); S.pitch = 0.01; S.roll = 0.14;
    S.speed = speed; S.throttle = throttle; S.gear = gear; S.vy = 1.2;
  };
  if (shot === 'rings') { place(1, 430, 16, 58, 0.72, false, 780, 176);
    S.pos = V(180, 242, -2070); S.heading = 1.32; S.roll = 0.18; }   // town right, ring 2 ahead
  if (shot === 'river') place(6, 780, 14, 56, 0.68, false, 4680, 96);
  if (shot === 'landing') { S.mode = 'fly'; S.ring = 8; RINGS.forEach(q => q.done = true);
    S.pos = V(7, 96, 1260); S.heading = 0.012; S.pitch = -0.055; S.roll = 0.03;
    S.speed = 39; S.throttle = 0.34; S.gear = true; S.vy = -3; S.score = 6410; S.timeLeft = 74;
    S.msg = 'All rings clear — bring her home'; S.msgT = 3; }
  document.title = 'shot-' + shot;
}
let last = performance.now();
function loop(now) {
  const dt = shot ? 0 : clamp((now - last) / 1000, 0, 0.05);
  last = now; step(dt); frame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
