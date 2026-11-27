// The river delta: a winding main channel, two lagoons, mangrove belts, 16 stilt villages,
// a lit home dock, sandbars and buoy gates. All positions come from one seeded RNG, so the
// same seed builds the same delta. The fireline graph lives on the same nodes.

import { MAP } from '../config.js';
import { randomInt } from '../random.js';

const VILLAGE_NAMES = [
  'Kuala Api', 'Tanjung Asap', 'Muara Hangus', 'Sungai Bara', 'Teluk Arang', 'Pulau Jelaga',
  'Kampung Rawa', 'Tanjung Ember', 'Muara Sinar', 'Teluk Paya', 'Kuala Terap', 'Sungai Nipah',
  'Tanjung Bakau', 'Muara Lestari', 'Kampung Api', 'Teluk Senja',
];

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/** Build the delta terrain from the seeded RNG. */
export function buildDeltaTerrain(random) {
  const phase = random() * Math.PI * 2;
  const channel = [];
  for (let x = 0; x <= MAP.width; x += 160) {
    channel.push({ x, y: 1080 + 300 * Math.sin(x / 700 + phase) + (random() - 0.5) * 120 });
  }
  const lagoons = [
    { x: 700 + random() * 200, y: 420 + random() * 160, r: 230 },
    { x: 2300 + random() * 200, y: 1650 + random() * 200, r: 260 },
    { x: 1500 + random() * 200, y: 500 + random() * 120, r: 170 },
    { x: 900 + random() * 200, y: 1750 + random() * 150, r: 180 },
  ];
  // Two braided side channels so water, not flat land, fills most frames.
  const branches = [];
  for (let b = 0; b < 2; b += 1) {
    const pts = [];
    const y0 = 500 + b * 900 + random() * 200;
    for (let x = 0; x <= MAP.width; x += 200) {
      pts.push({ x, y: y0 + 180 * Math.sin(x / 900 + b * 2.1 + phase) + (random() - 0.5) * 80 });
    }
    branches.push(pts);
  }
  const mangroves = [];
  for (let i = 0; i < 16; i += 1) {
    mangroves.push({
      x: 150 + random() * (MAP.width - 300),
      y: 150 + random() * (MAP.height - 300),
      r: 55 + random() * 55,
    });
  }
  const villages = [];
  for (let i = 0; i < 16; i += 1) {
    const t = (i + 0.5) / 16;
    const cx = t * MAP.width;
    const base = channel[Math.min(channel.length - 1, Math.floor(t * (channel.length - 1)))];
    const side = i % 2 === 0 ? 1 : -1;
    villages.push({
      x: Math.max(120, Math.min(MAP.width - 120, cx + (random() - 0.5) * 220)),
      y: Math.max(120, Math.min(MAP.height - 120, base.y + side * (170 + random() * 90))),
      name: VILLAGE_NAMES[i],
    });
  }
  const dock = { x: 640, y: channel[4].y };
  const sandbars = [
    { x: 1150, y: channel[7].y + 40, r: 110 },
    { x: 2050, y: channel[12].y - 30, r: 130 },
    { x: 2750, y: channel[16].y + 50, r: 100 },
  ];
  const gates = [];
  for (let i = 0; i < 4; i += 1) {
    const p = channel[3 + i * 4];
    gates.push({ x: p.x, y: p.y, passed: false });
  }
  const nodes = [];
  villages.forEach((v, i) => nodes.push({ id: i, kind: 'home', x: v.x, y: v.y, name: v.name, state: 'OK', wetT: 0, smolderT: 0, neighbors: [] }));
  mangroves.slice(0, 6).forEach((m, i) => nodes.push({ id: 16 + i, kind: 'mangrove', x: m.x, y: m.y, name: `Mangrove ${i + 1}`, state: 'OK', wetT: 0, smolderT: 0, neighbors: [] }));
  nodes.push({ id: 22, kind: 'dock', x: dock.x, y: dock.y, name: 'Dermaga', state: 'OK', wetT: 0, smolderT: 0, neighbors: [] });
  for (const node of nodes) {
    const others = nodes.filter((n) => n.id !== node.id)
      .map((n) => ({ id: n.id, d: Math.hypot(n.x - node.x, n.y - node.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((o) => o.id);
    node.neighbors = others;
  }
  return { width: MAP.width, height: MAP.height, channel, branches, lagoons, mangroves, villages, dock, sandbars, gates, nodes };
}

/** True when the point is open water (channel, branch or lagoon); sandbars are land at LOW tide. */
export function isWaterAt(terrain, x, y, tidePhase) {
  for (const lagoon of terrain.lagoons) {
    if (Math.hypot(x - lagoon.x, y - lagoon.y) < lagoon.r) {
      if (tidePhase === 'LOW') return false;
      return true;
    }
  }
  for (const line of [terrain.channel, ...terrain.branches]) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const a = line[i];
      const b = line[i + 1];
      if (distanceToSegment(x, y, a.x, a.y, b.x, b.y) < 130) return true;
    }
  }
  return false;
}

/** The river current at a point, flowing along the channel; stronger on HIGH tide. */
export function currentAt(terrain, x, y, tidePhase) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < terrain.channel.length - 1; i += 1) {
    const a = terrain.channel[i];
    const b = terrain.channel[i + 1];
    const d = distanceToSegment(x, y, a.x, a.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = { a, b }; }
  }
  if (!best || bestD > 260) return { x: 0, y: 0 };
  const len = Math.hypot(best.b.x - best.a.x, best.b.y - best.a.y) || 1;
  const strength = (tidePhase === 'HIGH' ? 26 : 14) * Math.max(0, 1 - bestD / 260);
  return { x: ((best.b.x - best.a.x) / len) * strength, y: ((best.b.y - best.a.y) / len) * strength };
}

/** Draw the terrain in world space through the camera transform. */
export function drawTerrain(ctx, cam, terrain, tide) {
  const { x: camX, y: camY, zoom } = cam;
  const sx = (wx) => (wx - camX) * zoom + 640;
  const sy = (wy) => (wy - camY) * zoom + 360;
  ctx.fillStyle = '#0d4a55';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#10231a';
  ctx.fillRect(0, 0, 1280, 720);
  // Braided side channels first, then the main channel with sandy banks.
  for (const branch of terrain.branches) {
    ctx.strokeStyle = '#166b74';
    ctx.lineWidth = 130 * zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    branch.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
    ctx.stroke();
  }
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 290 * zoom;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  terrain.channel.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
  ctx.stroke();
  ctx.strokeStyle = '#1b7a86';
  ctx.lineWidth = 260 * zoom;
  ctx.beginPath();
  terrain.channel.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
  ctx.stroke();
  ctx.strokeStyle = '#1f8a96';
  ctx.lineWidth = 200 * zoom;
  ctx.beginPath();
  terrain.channel.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
  ctx.stroke();
  // Lagoons.
  for (const lagoon of terrain.lagoons) {
    ctx.fillStyle = tide.phase === 'HIGH' ? '#1f8a96' : '#0e4a52';
    ctx.beginPath();
    ctx.arc(sx(lagoon.x), sy(lagoon.y), lagoon.r * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Sandbars (exposed at LOW tide).
  for (const bar of terrain.sandbars) {
    ctx.fillStyle = tide.phase === 'LOW' ? '#c9a86a' : '#8a7a52';
    ctx.beginPath();
    ctx.ellipse(sx(bar.x), sy(bar.y), bar.r * zoom, bar.r * 0.45 * zoom, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mangrove blobs with a lighter rim and inner canopy dots.
  for (const m of terrain.mangroves) {
    ctx.fillStyle = '#1d4d2b';
    ctx.beginPath();
    ctx.arc(sx(m.x), sy(m.y), m.r * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a6b3a';
    ctx.beginPath();
    ctx.arc(sx(m.x - m.r * 0.25), sy(m.y - m.r * 0.25), m.r * 0.4 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#143a20';
    ctx.beginPath();
    ctx.arc(sx(m.x + m.r * 0.3), sy(m.y + m.r * 0.2), m.r * 0.45 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stilt villages: houses on poles with lit windows and a waterline that shows the tide.
  for (const v of terrain.villages) {
    const waterline = tide.phase === 'HIGH' ? 0 : 10 * zoom;
    ctx.strokeStyle = '#5a4026';
    ctx.lineWidth = 3;
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(sx(v.x) + k * 12 * zoom, sy(v.y) + 8 * zoom);
      ctx.lineTo(sx(v.x) + k * 12 * zoom, sy(v.y) + (20 + waterline) * zoom);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(sx(v.x) - 16 * zoom, sy(v.y) - 10 * zoom, 32 * zoom, 18 * zoom);
    ctx.fillStyle = '#a8442c';
    ctx.beginPath();
    ctx.moveTo(sx(v.x) - 19 * zoom, sy(v.y) - 10 * zoom);
    ctx.lineTo(sx(v.x), sy(v.y) - 22 * zoom);
    ctx.lineTo(sx(v.x) + 19 * zoom, sy(v.y) - 10 * zoom);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(sx(v.x) - 6 * zoom, sy(v.y) - 4 * zoom, 12 * zoom, 8 * zoom);
  }
  // Home dock: lit strip with lamps.
  const d = terrain.dock;
  ctx.fillStyle = '#8a6f3f';
  ctx.fillRect(sx(d.x) - 70 * zoom, sy(d.y) - 12 * zoom, 140 * zoom, 24 * zoom);
  ctx.fillStyle = '#ffe9a8';
  for (let k = -3; k <= 3; k += 1) {
    ctx.beginPath();
    ctx.arc(sx(d.x) + k * 20 * zoom, sy(d.y) - 12 * zoom, 3.5 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  // Buoy gates.
  for (const g of terrain.gates) {
    ctx.fillStyle = g.passed ? '#7ddc8a' : '#ff6b35';
    ctx.beginPath();
    ctx.arc(sx(g.x), sy(g.y), 9 * zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** Pick a random node of a kind that is still OK. */
export function randomOkNode(random, nodes, kind) {
  const ok = nodes.filter((n) => n.kind === kind && n.state === 'OK');
  if (ok.length === 0) return null;
  return ok[randomInt(random, ok.length)];
}
