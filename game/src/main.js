// HOLLOW REACH — Star Cartographer
// You captain the survey ship Cartographer. Chart all fourteen systems of the
// Hollow Reach before Sol 40, husbanding fuel, hull and oxygen, selling
// samples and data at stations, and answering whatever the dark sends you.
//
// Controls: click a system to select it, W / Enter warps, S surveys (then
// Space or click to lock the scanner needle), R refuels at a station,
// T opens trade, P / Esc pauses, H shows help, M mutes.

import { SYSTEMS, LANES, EVENTS, CONTRACTS, UPGRADES } from "./data.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const W = 1280, H = 720;
const LEFT = { x: 12, y: 12, w: 196, h: 696 };
const MAP = { x: 220, y: 12, w: 676, h: 696 };
const RIGHT = { x: 908, y: 12, w: 360, h: 696 };
const CHART = { x: 240, y: 90, w: 636, h: 520 };
const SOL_LIMIT = 40;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

// Deterministic dice so a given seed always tells the same voyage.
let seed = (parseInt(params.get("seed") || "7", 10) || 7) >>> 0;
function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const byId = (id) => SYSTEMS.find((s) => s.id === id);
const pos = (s) => ({ x: CHART.x + s.x * CHART.w, y: CHART.y + s.y * CHART.h });

// Ambient starfield + nebula blobs, fixed so the chart feels like a place.
const STARS = Array.from({ length: 340 }, () => ({
  x: rnd(), y: rnd(), r: 0.5 + rnd() * 1.7, tw: rnd() * Math.PI * 2,
  c: pick(["#ffffff", "#cfe6ff", "#ffe9c4", "#ffc9dd"]),
}));
const NEBULAE = [
  { x: 0.22, y: 0.30, r: 240, c: "rgba(88,60,180,0.30)" },
  { x: 0.72, y: 0.22, r: 210, c: "rgba(20,110,160,0.28)" },
  { x: 0.55, y: 0.78, r: 260, c: "rgba(170,50,110,0.20)" },
  { x: 0.88, y: 0.66, r: 180, c: "rgba(30,160,140,0.20)" },
  { x: 0.08, y: 0.88, r: 170, c: "rgba(200,110,40,0.16)" },
];

let G;
function freshState() {
  return {
    mode: "title", // title | play | pause | help | event | shop | survey | over
    prevMode: "play",
    here: "haven",
    selected: "vesper",
    mapped: new Set(["haven"]),
    visited: new Set(["haven"]),
    fuel: 82, fuelMax: 100,
    hull: 100, hullMax: 100,
    oxygen: 88,
    samples: 2, data: 6, credits: 160,
    samplesTotal: 2, dataTotal: 6,
    sol: 1,
    contractIdx: 0,
    upgrades: new Set(),
    log: [
      { sol: 1, text: "Departed Haven Anchorage. The Reach is uncharted and waiting." },
      { sol: 1, text: "Contract signed: complete the Grand Survey by Sol 40." },
    ],
    warp: null,       // {from,to,t,dur}
    survey: null,     // {locks:[], angle, speed, zone}
    event: null,
    over: null,       // {win, title, body}
    toast: "",
    toastUntil: 0,
    particles: [],
    time: 0,
  };
}
G = freshState();

function score() {
  return G.mapped.size * 1000 + G.dataTotal * 12 + G.samplesTotal * 30
    + G.credits + Math.round(G.hull) * 2 - G.sol * 15;
}
function surveyPct() { return Math.round((G.mapped.size / SYSTEMS.length) * 100); }

function log(text) {
  G.log.push({ sol: G.sol, text });
  if (G.log.length > 40) G.log.shift();
  statusEl.textContent = text;
}
function toast(text) { G.toast = text; G.toastUntil = G.time + 2.6; }

function warpCost(fromId, toId) {
  const a = byId(fromId), b = byId(toId);
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  let cost = Math.max(4, Math.round(d * 62));
  if (G.upgrades.has("engine")) cost = Math.round(cost * 0.75);
  return { cost, ly: (d * 38).toFixed(1) };
}

// A rich mid-voyage state so screenshots show the real game in full swing.
function shotState(mode) {
  G = freshState();
  G.mode = "play";
  G.here = "thalassa";
  G.selected = "echo";
  G.mapped = new Set(["haven", "vesper", "kestrel", "mire", "orison", "thalassa"]);
  G.visited = new Set([...G.mapped, "cinder"]);
  G.fuel = 57; G.hull = 76; G.oxygen = 64;
  G.samples = 14; G.data = 38; G.credits = 342;
  G.samplesTotal = 21; G.dataTotal = 52;
  G.sol = 17; G.contractIdx = 3;
  G.upgrades = new Set(["scanner"]);
  G.log = [
    { sol: 9, text: "Vesper Prime charted: a single warm ocean, glowing at dusk. +4 samples, +9 data." },
    { sol: 11, text: "Kestrel's Rest surveyed through a dust storm. Glass dunes recorded singing." },
    { sol: 12, text: "The Mire: fungal towers breathing in slow waves. Spore filters held." },
    { sol: 14, text: "Orison's rings sampled — powdered moon, older than the colonies." },
    { sol: 15, text: "Ion squall on the Cinderfall lane. Hull scarred, chart enriched. +6 data." },
    { sol: 16, text: "Thalassa Minor charted: forests, shallow seas, perfect weather." },
    { sol: 17, text: "Contract paid: 180 credits. Next: survey 8 systems." },
    { sol: 17, text: "Echo Vault selected. The vault hums in prime numbers. Approach with care." },
  ];
  if (mode === "title") G.mode = "title";
  if (mode === "survey") {
    G.selected = "thalassa";
    G.mapped.delete("thalassa");
    G.survey = { locks: ["PERFECT", "GOOD"], angle: 2.35, speed: 1.9, zone: 2.9 };
    G.mode = "survey";
  }
  if (mode === "event") {
    G.event = EVENTS[0];
    G.mode = "event";
  }
}
if (SHOT) shotState(SHOT);

// ---------------------------------------------------------------- gameplay

function metricValue(metric) {
  if (metric === "mapped") return G.mapped.size;
  if (metric === "samplesTotal") return G.samplesTotal;
  if (metric === "dataTotal") return G.dataTotal;
  if (metric === "special") {
    let n = 0;
    if ([...G.mapped].some((id) => byId(id).kind === "station")) n++;
    if (G.mapped.has("thalassa")) n++;
    return n;
  }
  return 0;
}

function checkContracts() {
  while (G.contractIdx < CONTRACTS.length) {
    const c = CONTRACTS[G.contractIdx];
    if (metricValue(c.metric) < c.goal) break;
    G.credits += c.reward;
    log(`Contract complete: ${c.text}. +${c.reward} credits.`);
    toast(`Contract paid +${c.reward} cr`);
    sfx.coin();
    G.contractIdx++;
  }
}

function endGame(win, title, body) {
  G.mode = "over";
  G.over = { win, title, body };
  if (win) sfx.perfect(); else sfx.alarm();
}

function checkEnd() {
  if (G.mode === "over") return true;
  if (G.mapped.size >= SYSTEMS.length) {
    endGame(true, "GRAND SURVEY COMPLETE",
      "Every system of the Hollow Reach now has a name, a chart and a story. The Cartographer's atlas will guide a generation of ships.");
    return true;
  }
  if (G.hull <= 0) {
    endGame(false, "THE SHIP BREAKS UP",
      "The hull gives way in the dark between stars. Your charts drift on, waiting for whoever finds them.");
    return true;
  }
  if (G.oxygen <= 0) {
    endGame(false, "THE AIR RUNS OUT",
      "The scrubbers sigh and stop. The Reach keeps its remaining secrets a little longer.");
    return true;
  }
  if (G.sol > SOL_LIMIT) {
    endGame(false, "THE CONTRACT EXPIRES",
      `Sol ${SOL_LIMIT} passes with ${SYSTEMS.length - G.mapped.size} systems still uncharted. The guild recalls the Cartographer.`);
    return true;
  }
  // Stranded: not docked, and no system is within fuel reach.
  const here = byId(G.here);
  if (here.kind !== "station") {
    const reachable = SYSTEMS.some((s) => s.id !== G.here && warpCost(G.here, s.id).cost <= G.fuel);
    if (!reachable) {
      endGame(false, "STRANDED IN THE REACH",
        "The tanks read empty and no lane is short enough. You light the beacon and hope the dark is kind.");
      return true;
    }
  }
  return false;
}

function advanceSol(n, why) {
  G.sol += n;
  G.oxygen = clamp(G.oxygen - 3 * n, 0, 100);
  if (why) log(why);
}

function startWarp() {
  if (G.mode !== "play" || G.warp) return;
  const target = G.selected;
  if (target === G.here) { toast("Already in this system — survey it (S)"); return; }
  const { cost, ly } = warpCost(G.here, target);
  if (G.fuel < cost) {
    toast(`Not enough fuel: need ${cost}, have ${Math.floor(G.fuel)}`);
    sfx.alarm();
    return;
  }
  G.fuel -= cost;
  G.warp = { from: G.here, to: target, t: 0, dur: 1.15 + cost / 60 };
  log(`Warp burn to ${byId(target).name} (${ly} ly, -${cost} fuel).`);
  sfx.warp();
}

function finishWarp() {
  const dest = byId(G.warp.to);
  G.here = dest.id;
  G.warp = null;
  G.visited.add(dest.id);
  advanceSol(1);
  sfx.arrive();
  log(`Arrived at ${dest.name} — ${dest.type.toLowerCase()}. Sol ${G.sol}.`);
  // Lane hazards bite on arrival.
  if (dest.hazard !== "Low" && rnd() < 0.34) {
    const dmg = 4 + Math.floor(rnd() * 8);
    G.hull = clamp(G.hull - dmg, 0, G.hullMax);
    log(`${dest.hazard} around ${dest.name} scarred the hull (-${dmg}).`);
    toast(`${dest.hazard}! Hull -${dmg}`);
    sfx.alarm();
  }
  if (checkEnd()) return;
  if (rnd() < 0.38) openEvent();
}

function startSurvey() {
  if (G.mode !== "play" || G.warp) return;
  if (G.selected !== G.here) { toast("Warp to the selected system first (W)"); return; }
  if (G.mapped.has(G.here)) { toast("Already charted — pick a new system"); return; }
  G.survey = { locks: [], angle: rnd() * Math.PI * 2, speed: 1.7, zone: rnd() * Math.PI * 2 };
  G.mode = "survey";
  sfx.survey();
}

function lockSurvey() {
  const sv = G.survey;
  if (!sv) return;
  let diff = Math.abs(((sv.angle - sv.zone) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  const grade = diff < 0.22 ? "PERFECT" : diff < 0.55 ? "GOOD" : "ROUGH";
  sv.locks.push(grade);
  if (grade === "PERFECT") sfx.perfect(); else sfx.select();
  if (sv.locks.length < 3) {
    sv.zone = rnd() * Math.PI * 2;
    sv.speed += 0.45;
    return;
  }
  finishSurvey();
}

function finishSurvey() {
  const sys = byId(G.here);
  const grades = G.survey.locks;
  G.survey = null;
  G.mode = "play";
  const mult = grades.reduce((m, g) => m + (g === "PERFECT" ? 0.6 : g === "GOOD" ? 0.35 : 0.12), 0.4);
  let gotSamples = Math.max(1, Math.round(sys.samples * mult));
  let gotData = Math.max(2, Math.round(sys.data * mult * (G.upgrades.has("scanner") ? 1.5 : 1)));
  G.samples += gotSamples; G.samplesTotal += gotSamples;
  G.data += gotData; G.dataTotal += gotData;
  if (sys.id === "pale") { G.oxygen = clamp(G.oxygen + 20, 0, 100); }
  G.mapped.add(sys.id);
  advanceSol(1);
  log(`${sys.name} charted (${grades.join(", ")}). +${gotSamples} samples, +${gotData} data. Survey ${surveyPct()}%.`);
  toast(`${sys.name} charted! +${gotSamples} samples, +${gotData} data`);
  checkContracts();
  if (checkEnd()) return;
  if (rnd() < 0.42) openEvent();
}

function openEvent() {
  G.event = pick(EVENTS);
  G.mode = "event";
  sfx.event();
}

function applyEvent(choice) {
  const a = choice.apply || {};
  if (a.fuel) G.fuel = clamp(G.fuel + a.fuel, 0, G.fuelMax);
  if (a.hull) G.hull = clamp(G.hull + a.hull, 0, G.hullMax);
  if (a.oxygen) G.oxygen = clamp(G.oxygen + a.oxygen, 0, 100);
  if (a.samples) { G.samples = Math.max(0, G.samples + a.samples); if (a.samples > 0) G.samplesTotal += a.samples; }
  if (a.data) { G.data = Math.max(0, G.data + a.data); if (a.data > 0) G.dataTotal += a.data; }
  if (a.credits) G.credits = Math.max(0, G.credits + a.credits);
  log(`${G.event.title}: ${choice.label.toLowerCase()} (${choice.hint}).`);
  G.event = null;
  G.mode = "play";
  checkContracts();
  checkEnd();
}

function atStation() { return byId(G.here).kind === "station" && !G.warp; }

function refuel() {
  if (!atStation()) { toast("Refuelling needs a station"); return; }
  const need = Math.ceil(G.fuelMax - G.fuel);
  if (need <= 0) { toast("Tanks already full"); return; }
  const price = Math.min(need, Math.floor(G.credits / 2));
  if (price <= 0) { toast("No credits for fuel (2 cr per unit)"); sfx.alarm(); return; }
  G.fuel += price; G.credits -= price * 2;
  log(`Refuelled +${price} fuel at ${byId(G.here).name} (-${price * 2} credits).`);
  sfx.coin();
}

function repair() {
  if (!atStation()) { toast("Repairs need a station"); return; }
  const need = Math.ceil(G.hullMax - G.hull);
  if (need <= 0) { toast("Hull already sound"); return; }
  const amount = Math.min(need, Math.floor(G.credits / 3));
  if (amount <= 0) { toast("No credits for repairs (3 cr per point)"); sfx.alarm(); return; }
  G.hull += amount; G.credits -= amount * 3;
  log(`Hull repaired +${amount} at ${byId(G.here).name} (-${amount * 3} credits).`);
  sfx.coin();
}

function sellAll() {
  const gain = G.samples * 14 + G.data * 5;
  if (gain <= 0) { toast("Nothing to sell yet"); return; }
  log(`Sold ${G.samples} samples and ${G.data} data for ${gain} credits.`);
  G.samples = 0; G.data = 0; G.credits += gain;
  sfx.coin();
}

function buyUpgrade(u) {
  if (G.upgrades.has(u.id)) { toast("Already fitted"); return; }
  if (G.credits < u.cost) { toast(`Need ${u.cost} credits`); sfx.alarm(); return; }
  G.credits -= u.cost;
  G.upgrades.add(u.id);
  if (u.id === "tank") { G.fuelMax += 30; G.fuel += 30; }
  if (u.id === "plating") { G.hullMax += 30; G.hull = clamp(G.hull + 30, 0, G.hullMax); }
  log(`Fitted ${u.name} (-${u.cost} credits). ${u.desc}.`);
  sfx.coin();
}

function restart() {
  seed = (Math.floor(Math.random() * 1e9) + 1) >>> 0;
  G = freshState();
  G.mode = "play";
  log("A new contract, a fresh chart. Sol 1 at Haven Anchorage.");
}

// ---------------------------------------------------------------- drawing

const FONT = "'Segoe UI', system-ui, sans-serif";
let buttons = [];
let mouse = { x: -99, y: -99 };

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, title) {
  ctx.fillStyle = "rgba(10,16,34,0.92)";
  rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(110,180,255,0.35)"; ctx.lineWidth = 1.2; ctx.stroke();
  if (title) {
    ctx.fillStyle = "#8fd8ff";
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(title, x + 14, y + 17);
    ctx.strokeStyle = "rgba(110,180,255,0.22)";
    ctx.beginPath(); ctx.moveTo(x + 14, y + 28); ctx.lineTo(x + w - 14, y + 28); ctx.stroke();
  }
}
function text(str, x, y, size, color, align = "left", weight = 400) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}
function wrap(str, maxW, size, weight = 400) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxW && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}
function bar(x, y, w, frac, color) {
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rr(x, y, w, 9, 4); ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    const g = ctx.createLinearGradient(x, y, x + fw, y);
    g.addColorStop(0, color); g.addColorStop(1, "#ffffff");
    ctx.fillStyle = g;
    rr(x, y, fw, 9, 4); ctx.fill();
  }
}
function button(x, y, w, h, label, sub, action, opts = {}) {
  const disabled = !!opts.disabled;
  const hover = !disabled && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = disabled ? "rgba(40,50,80,0.55)" : hover ? "rgba(38,110,190,0.95)" : (opts.primary ? "rgba(18,120,170,0.92)" : "rgba(22,44,84,0.92)");
  rr(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = disabled ? "rgba(120,140,180,0.25)" : "rgba(140,220,255,0.65)";
  ctx.lineWidth = hover ? 2 : 1.2; ctx.stroke();
  text(label, x + w / 2, y + (sub ? h / 2 - 8 : h / 2), opts.size || 14, disabled ? "#7d8cab" : "#ffffff", "center", 800);
  if (sub) text(sub, x + w / 2, y + h / 2 + 11, 10.5, disabled ? "#66769a" : "#bfe6ff", "center", 600);
  if (!disabled) buttons.push({ x, y, w, h, action });
}

function drawPlanet(sys, cx, cy, r, t) {
  // Atmosphere glow
  const glow = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 1.9);
  glow.addColorStop(0, sys.c1 + "55");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2); ctx.fill();
  if (sys.ring) {
    ctx.strokeStyle = sys.c1 + "aa"; ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.75, r * 0.48, -0.32, Math.PI * 0.95, Math.PI * 1.95); ctx.stroke();
  }
  const body = ctx.createRadialGradient(cx - r * 0.45, cy - r * 0.5, r * 0.15, cx, cy, r * 1.15);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.28, sys.c1);
  body.addColorStop(1, sys.c2);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  // Surface bands / patches clipped to the disc
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.20)";
  for (let i = 0; i < 3; i++) {
    const yy = cy - r * 0.55 + i * r * 0.5 + Math.sin(t * 0.4 + i * 2.1 + cx) * 1.5;
    ctx.beginPath(); ctx.ellipse(cx, yy, r * 1.05, r * 0.14, 0.08, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,20,0.18)";
  ctx.beginPath(); ctx.ellipse(cx + r * 0.35, cy + r * 0.3, r * 0.42, r * 0.3, 0.4, 0, Math.PI * 2); ctx.fill();
  const shade = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  shade.addColorStop(0.55, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,10,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  if (sys.ring) {
    ctx.strokeStyle = sys.c1 + "dd"; ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.75, r * 0.48, -0.32, Math.PI * -0.05, Math.PI * 0.95); ctx.stroke();
  }
  if (sys.kind === "station") {
    // Docking ring + spokes over the planetoid
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = t * 0.25 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
      ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.stroke();
      ctx.fillStyle = "#fff3c4";
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sys.kind === "anomaly") {
    ctx.strokeStyle = "rgba(200,160,255,0.8)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.25 + i * 0.28), t * (0.5 + i * 0.22) + i * 2, t * (0.5 + i * 0.22) + i * 2 + 3.6);
      ctx.stroke();
    }
  }
}

function drawShip(x, y, angle, t, thrust) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (thrust) {
    const fl = 16 + Math.sin(t * 26) * 5;
    const g = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
    g.addColorStop(0, "rgba(160,240,255,0.95)");
    g.addColorStop(0.5, "rgba(60,160,255,0.55)");
    g.addColorStop(1, "rgba(60,160,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-9, -4); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-9, 4);
    ctx.closePath(); ctx.fill();
  }
  // Wings
  ctx.fillStyle = "#2e6fb8";
  ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(-13, -13); ctx.lineTo(-7, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-2, 3); ctx.lineTo(-13, 13); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath(); ctx.arc(-11, -11, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, 11, 2.2, 0, Math.PI * 2); ctx.fill();
  // Hull
  const hull = ctx.createLinearGradient(0, -7, 0, 7);
  hull.addColorStop(0, "#ffffff"); hull.addColorStop(0.5, "#bcd9f5"); hull.addColorStop(1, "#5d84b5");
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(4, -6); ctx.lineTo(-10, -5); ctx.lineTo(-13, 0);
  ctx.lineTo(-10, 5); ctx.lineTo(4, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(20,50,90,0.7)"; ctx.lineWidth = 1; ctx.stroke();
  // Canopy + stripe
  ctx.fillStyle = "#123a6e";
  ctx.beginPath(); ctx.ellipse(6, 0, 5.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff9d5c";
  ctx.fillRect(-8, -1.6, 9, 3.2);
  ctx.restore();
  // Name tag
  text("SS CARTOGRAPHER", x, y - 24, 9.5, "#cfeaff", "center", 800);
}

function shipPos(t) {
  if (G.warp) {
    const a = pos(byId(G.warp.from)), b = pos(byId(G.warp.to));
    const k = clamp(G.warp.t / G.warp.dur, 0, 1);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    return {
      x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(e * Math.PI) * 26,
      angle: Math.atan2(b.y - a.y, b.x - a.x), thrust: true,
    };
  }
  const p = pos(byId(G.here));
  const sel = pos(byId(G.selected));
  return {
    x: p.x + 68, y: p.y + 34 + Math.sin(t * 1.6) * 3,
    angle: G.selected === G.here ? -0.5 : Math.atan2(sel.y - p.y, sel.x - p.x),
    thrust: false,
  };
}

function drawMap(t) {
  panel(MAP.x, MAP.y, MAP.w, MAP.h);
  ctx.save();
  rr(MAP.x + 2, MAP.y + 2, MAP.w - 4, MAP.h - 4, 11); ctx.clip();
  // Deep space
  const bg = ctx.createRadialGradient(560, 330, 80, 560, 360, 640);
  bg.addColorStop(0, "#101c42"); bg.addColorStop(0.55, "#0a1230"); bg.addColorStop(1, "#04060f");
  ctx.fillStyle = bg;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
  for (const n of NEBULAE) {
    const nx = CHART.x + n.x * CHART.w, ny = CHART.y + n.y * CHART.h;
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
    g.addColorStop(0, n.c); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
  }
  for (const s of STARS) {
    const sx = MAP.x + s.x * MAP.w, sy = MAP.y + s.y * MAP.h;
    ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + s.tw));
    ctx.fillStyle = s.c;
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Chart grid + coordinates
  ctx.strokeStyle = "rgba(110,170,255,0.13)"; ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const gx = CHART.x + (i / 8) * CHART.w;
    ctx.beginPath(); ctx.moveTo(gx, CHART.y - 8); ctx.lineTo(gx, CHART.y + CHART.h + 8); ctx.stroke();
    text(String.fromCharCode(65 + i), gx, CHART.y - 18, 10, "#5f83b5", "center", 700);
  }
  for (let i = 0; i <= 6; i++) {
    const gy = CHART.y + (i / 6) * CHART.h;
    ctx.beginPath(); ctx.moveTo(CHART.x - 8, gy); ctx.lineTo(CHART.x + CHART.w + 8, gy); ctx.stroke();
    text(String(i + 1), CHART.x - 16, gy, 10, "#5f83b5", "center", 700);
  }
  // Ion-storm hazard zone
  const hz = pos(byId("sable"));
  const hg = ctx.createRadialGradient(hz.x, hz.y, 10, hz.x, hz.y, 96);
  hg.addColorStop(0, "rgba(150,90,255,0.20)"); hg.addColorStop(1, "rgba(150,90,255,0)");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(hz.x, hz.y, 96, 0, Math.PI * 2); ctx.fill();
  ctx.setLineDash([5, 7]);
  ctx.strokeStyle = "rgba(190,150,255,0.45)";
  ctx.beginPath(); ctx.arc(hz.x, hz.y, 92, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  text("ION STORM BELT", hz.x + 6, hz.y + 104, 9.5, "#c9aaff", "center", 800);
  // Warp lanes
  for (const [a, b] of LANES) {
    const pa = pos(byId(a)), pb = pos(byId(b));
    const lit = G.mapped.has(a) && G.mapped.has(b);
    ctx.strokeStyle = lit ? "rgba(120,230,255,0.5)" : "rgba(120,170,255,0.20)";
    ctx.lineWidth = lit ? 1.8 : 1.1;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -t * 14;
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Planned route to the selected system
  if (G.selected !== G.here && !G.warp) {
    const a = pos(byId(G.here)), b = pos(byId(G.selected));
    const { cost, ly } = warpCost(G.here, G.selected);
    ctx.strokeStyle = G.fuel >= cost ? "rgba(255,217,138,0.95)" : "rgba(255,110,110,0.95)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 7]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 14;
    ctx.fillStyle = "rgba(6,12,28,0.88)";
    rr(mx - 74, my - 13, 148, 26, 8); ctx.fill();
    ctx.strokeStyle = "rgba(255,217,138,0.6)"; ctx.lineWidth = 1; ctx.stroke();
    text(`ROUTE ${ly} ly · ${cost} FUEL`, mx, my, 11, "#ffd98a", "center", 800);
  }
  // Systems
  for (const sys of SYSTEMS) {
    const p = pos(sys);
    const isSel = sys.id === G.selected;
    const isHere = sys.id === G.here;
    if (isSel) {
      const pulse = 1 + Math.sin(t * 4) * 0.07;
      ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 22;
      ctx.beginPath(); ctx.arc(p.x, p.y, (sys.r + 13) * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const bx = p.x + Math.cos(a) * (sys.r + 19), by = p.y + Math.sin(a) * (sys.r + 19);
        ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx - Math.cos(a) * 7, by);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx, by - Math.sin(a) * 7);
        ctx.stroke();
      }
    }
    drawPlanet(sys, p.x, p.y, sys.r, t);
    // Orbit ring + moon
    ctx.strokeStyle = "rgba(160,210,255,0.25)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, sys.r + 9, (sys.r + 9) * 0.42, -0.25, 0, Math.PI * 2); ctx.stroke();
    const ma = t * 0.7 + p.x;
    ctx.fillStyle = "#dfeaf5";
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(ma) * (sys.r + 9), p.y + Math.sin(ma) * (sys.r + 9) * 0.42, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Mapped badge / kind icon
    if (G.mapped.has(sys.id)) {
      ctx.fillStyle = "#1fae6e";
      ctx.beginPath(); ctx.arc(p.x + sys.r * 0.78, p.y - sys.r * 0.78, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#d8ffe9"; ctx.lineWidth = 1.6; ctx.stroke();
      text("✓", p.x + sys.r * 0.78, p.y - sys.r * 0.78 + 0.5, 10, "#ffffff", "center", 900);
    } else if (sys.kind !== "planet") {
      text(sys.kind === "station" ? "⚓" : "✦", p.x + sys.r * 0.85, p.y - sys.r * 0.85, 13, "#ffd98a", "center", 900);
    }
    // Label
    const ly2 = p.y + sys.r + 17;
    ctx.font = `800 11.5px ${FONT}`;
    const tw = ctx.measureText(sys.name).width;
    ctx.fillStyle = isSel ? "rgba(70,50,8,0.85)" : "rgba(4,10,24,0.72)";
    rr(p.x - tw / 2 - 6, ly2 - 9, tw + 12, 18, 6); ctx.fill();
    text(sys.name, p.x, ly2, 11.5, isHere ? "#ffe9b0" : isSel ? "#ffd98a" : "#dceeff", "center", 800);
    if (isHere && !G.warp) text("▼ YOU ARE HERE", p.x, p.y - sys.r - 20, 9.5, "#ffe9b0", "center", 900);
  }
  // Warp trail particles
  for (const pt of G.particles) {
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.c;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sp = shipPos(t);
  drawShip(sp.x, sp.y, sp.angle, t, sp.thrust);
  ctx.restore();
  // Header strip
  text("HOLLOW REACH SECTOR — STAR CHART", MAP.x + 18, MAP.y + 24, 15, "#ffffff", "left", 900);
  text(`SOL ${G.sol} / ${SOL_LIMIT}`, MAP.x + MAP.w - 18, MAP.y + 24, 15, G.sol > 32 ? "#ff9d9d" : "#8fd8ff", "right", 900);
  text(`Grand Survey ${surveyPct()}% · ${G.mapped.size}/${SYSTEMS.length} systems charted`, MAP.x + 18, MAP.y + 44, 11.5, "#9fc6ee", "left", 600);
  text(G.warp ? `WARPING TO ${byId(G.warp.to).name.toUpperCase()}…` : `DOCKED ORBIT: ${byId(G.here).name.toUpperCase()}`,
    MAP.x + MAP.w - 18, MAP.y + 44, 11.5, "#ffd98a", "right", 700);
  if (G.toast && t < G.toastUntil) {
    ctx.font = `800 13px ${FONT}`;
    const tw = ctx.measureText(G.toast).width;
    ctx.fillStyle = "rgba(8,20,44,0.94)";
    rr(558 - tw / 2 - 16, 96, tw + 32, 34, 10); ctx.fill();
    ctx.strokeStyle = "rgba(140,220,255,0.7)"; ctx.lineWidth = 1.4; ctx.stroke();
    text(G.toast, 558, 113, 13, "#ffffff", "center", 800);
  }
}

function resourceRow(x, y, w, label, value, max, color, suffix) {
  text(label, x, y, 11, "#9fc6ee", "left", 800);
  text(`${Math.floor(value)}${suffix || ""}`, x + w, y, 13, value / max < 0.25 ? "#ff9d9d" : "#ffffff", "right", 900);
  bar(x, y + 9, w, value / max, color);
}

function drawLeft(t) {
  panel(LEFT.x, LEFT.y, LEFT.w, LEFT.h);
  const x = LEFT.x + 14, w = LEFT.w - 28;
  text("HOLLOW REACH", x, LEFT.y + 26, 17, "#ffffff", "left", 900);
  text("STAR CARTOGRAPHER", x, LEFT.y + 46, 10.5, "#8fd8ff", "left", 800);
  text("SS Cartographer · survey ship", x, LEFT.y + 64, 10.5, "#7d97bd", "left", 600);
  ctx.strokeStyle = "rgba(110,180,255,0.22)";
  ctx.beginPath(); ctx.moveTo(x, LEFT.y + 78); ctx.lineTo(x + w, LEFT.y + 78); ctx.stroke();

  let y = LEFT.y + 100;
  resourceRow(x, y, w, "▰ FUEL", G.fuel, G.fuelMax, "#ffb35c", ` / ${G.fuelMax}`); y += 40;
  resourceRow(x, y, w, "◆ HULL", G.hull, G.hullMax, "#5ce08a", ` / ${G.hullMax}`); y += 40;
  resourceRow(x, y, w, "◍ OXYGEN", G.oxygen, 100, "#6fd8ff", " / 100"); y += 44;

  const rows = [
    ["✦ Samples", G.samples, "#b8f28a"],
    ["▦ Survey data", G.data, "#8fd8ff"],
    ["◉ Credits", G.credits, "#ffd98a"],
    ["☀ Sol", `${G.sol} / ${SOL_LIMIT}`, "#ffffff"],
    ["★ Score", score().toLocaleString("en-US"), "#ffb3d9"],
  ];
  for (const [label, val, color] of rows) {
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    rr(x, y - 13, w, 27, 7); ctx.fill();
    text(label, x + 9, y, 12, "#c6dcf5", "left", 700);
    text(String(val), x + w - 9, y, 14, color, "right", 900);
    y += 31;
  }
  y += 6;
  text("GRAND SURVEY", x, y, 11, "#9fc6ee", "left", 800);
  text(`${surveyPct()}%`, x + w, y, 16, "#ffffff", "right", 900);
  bar(x, y + 12, w, G.mapped.size / SYSTEMS.length, "#2ee6a8");
  text(`${G.mapped.size} of ${SYSTEMS.length} systems charted`, x, y + 34, 10.5, "#7d97bd", "left", 600);
  y += 50;

  text("SHIP FITTINGS", x, y, 11, "#9fc6ee", "left", 800); y += 18;
  for (const u of UPGRADES) {
    const owned = G.upgrades.has(u.id);
    text(owned ? "◆" : "◇", x + 2, y, 11, owned ? "#ffd98a" : "#4d6488", "left", 900);
    text(u.name, x + 18, y, 11.5, owned ? "#ffffff" : "#63799c", "left", 700);
    y += 16;
  }
  y += 6;
  // Minimap
  text("SECTOR MINIMAP", x, y, 11, "#9fc6ee", "left", 800); y += 12;
  const mm = { x, y, w, h: 88 };
  ctx.fillStyle = "#070d22";
  rr(mm.x, mm.y, mm.w, mm.h, 8); ctx.fill();
  ctx.strokeStyle = "rgba(110,180,255,0.35)"; ctx.stroke();
  for (const [a, b] of LANES) {
    const sa = byId(a), sb = byId(b);
    ctx.strokeStyle = "rgba(120,170,255,0.28)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mm.x + 8 + sa.x * (mm.w - 16), mm.y + 8 + sa.y * (mm.h - 16));
    ctx.lineTo(mm.x + 8 + sb.x * (mm.w - 16), mm.y + 8 + sb.y * (mm.h - 16));
    ctx.stroke();
  }
  for (const s of SYSTEMS) {
    const mx = mm.x + 8 + s.x * (mm.w - 16), my = mm.y + 8 + s.y * (mm.h - 16);
    ctx.fillStyle = G.mapped.has(s.id) ? "#2ee6a8" : s.c1;
    ctx.beginPath(); ctx.arc(mx, my, s.id === G.selected ? 4.4 : 3, 0, Math.PI * 2); ctx.fill();
    if (s.id === G.here) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mx, my, 6.5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.stroke();
    }
  }
  y = mm.y + mm.h + 20;
  text("Click system · W warp · S survey", x, y, 10, "#63799c", "left", 600);
  text("T trade · H help · P pause · M mute", x, y + 16, 10, "#63799c", "left", 600);
}

function drawRight(t) {
  panel(RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, "SELECTED SYSTEM");
  const sys = byId(G.selected);
  const x = RIGHT.x + 16, w = RIGHT.w - 32;
  let y = RIGHT.y + 44;
  drawPlanet(sys, x + 40, y + 40, 29, t);
  text(sys.name, x + 106, y + 14, 21, "#ffffff", "left", 900);
  text(sys.type.toUpperCase(), x + 106, y + 38, 11, "#8fd8ff", "left", 800);
  const status = G.mapped.has(sys.id) ? "✓ CHARTED" : sys.id === G.here ? "● IN ORBIT — READY TO SURVEY" : "○ UNCHARTED";
  text(status, x + 106, y + 58, 11, G.mapped.has(sys.id) ? "#2ee6a8" : "#ffd98a", "left", 800);
  y += 92;
  for (const line of wrap(sys.blurb, w, 12.5)) {
    text(line, x, y, 12.5, "#c6dcf5", "left", 500);
    y += 17;
  }
  y += 4;
  const { cost, ly } = sys.id === G.here ? { cost: 0, ly: "0.0" } : warpCost(G.here, sys.id);
  const stats = [
    ["Temperature", sys.temp], ["Gravity", sys.grav],
    ["Hazard", sys.hazard], ["Survey yield", `${sys.samples} samples · ${sys.data} data`],
    ["Distance", sys.id === G.here ? "Here" : `${ly} light-years`],
    ["Warp cost", sys.id === G.here ? "—" : `${cost} fuel`],
  ];
  const colW = (w - 10) / 2;
  stats.forEach(([label, val], i) => {
    const sx = x + (i % 2) * (colW + 10);
    const sy = y + Math.floor(i / 2) * 37;
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    rr(sx, sy, colW, 34, 7); ctx.fill();
    text(label.toUpperCase(), sx + 9, sy + 10, 9, "#7d97bd", "left", 800);
    text(val, sx + 9, sy + 24, 12, label === "Hazard" && val !== "Low" ? "#ffb35c" : "#ffffff", "left", 800);
  });
  y += 3 * 37 + 10;

  text("CONTRACTS", x, y, 11, "#8fd8ff", "left", 800);
  text(G.contractIdx >= CONTRACTS.length ? "all paid" : `next pays ${CONTRACTS[G.contractIdx].reward} cr`, x + w, y, 10.5, "#ffd98a", "right", 700);
  y += 10;
  for (let i = 0; i < 3; i++) {
    const idx = G.contractIdx + i;
    const c = CONTRACTS[idx];
    ctx.fillStyle = i === 0 ? "rgba(46,230,168,0.10)" : "rgba(255,255,255,0.035)";
    rr(x, y, w, 28, 7); ctx.fill();
    if (i === 0) { ctx.strokeStyle = "rgba(46,230,168,0.45)"; ctx.lineWidth = 1; ctx.stroke(); }
    if (!c) {
      text("✓ Contract ladder complete", x + 10, y + 15, 12, "#2ee6a8", "left", 700);
    } else {
      const cur = Math.min(metricValue(c.metric), c.goal);
      text(i === 0 ? "▸" : "·", x + 10, y + 15, 13, "#2ee6a8", "left", 900);
      text(c.text, x + 26, y + 15, 12, i === 0 ? "#ffffff" : "#93aacd", "left", 700);
      text(`${cur}/${c.goal} · ${c.reward}cr`, x + w - 10, y + 15, 11.5, "#ffd98a", "right", 800);
    }
    y += 33;
  }
  y += 4;
  text("DISCOVERY LOG", x, y, 11, "#8fd8ff", "left", 800);
  text("ship's journal", x + w, y, 10.5, "#63799c", "right", 600);
  y += 12;
  ctx.fillStyle = "rgba(4,8,20,0.65)";
  rr(x, y, w, RIGHT.y + RIGHT.h - 14 - y, 9); ctx.fill();
  ctx.strokeStyle = "rgba(110,180,255,0.20)"; ctx.stroke();
  const entries = G.log.slice(-9);
  let ly3 = y + 16;
  const bottom = RIGHT.y + RIGHT.h - 22;
  for (const e of entries) {
    const lines = wrap(e.text, w - 58, 11);
    if (ly3 + lines.length * 14 > bottom) break;
    text(`S${e.sol}`, x + 10, ly3, 10.5, "#ffd98a", "left", 900);
    lines.forEach((line, i) => text(line, x + 42, ly3 + i * 14, 11, "#d7e7fa", "left", 500));
    ly3 += lines.length * 14 + 5;
  }
}

function drawActions() {
  const y = MAP.y + MAP.h - 62;
  const bw = 124, gap = 10;
  let x = MAP.x + 18;
  const sel = byId(G.selected);
  const { cost } = warpCost(G.here, G.selected);
  const canWarp = G.mode === "play" && !G.warp && G.selected !== G.here && G.fuel >= cost;
  const canSurvey = G.mode === "play" && !G.warp && G.selected === G.here && !G.mapped.has(G.here);
  button(x, y, bw, 46, "➤ WARP [W]", G.selected === G.here ? "already here" : `${cost} fuel to ${sel.name.split(" ")[0]}`, startWarp, { primary: true, disabled: !canWarp });
  x += bw + gap;
  button(x, y, bw, 46, "◎ SURVEY [S]", G.selected !== G.here ? "warp there first" : G.mapped.has(G.here) ? "already charted" : "scan this system", startSurvey, { primary: true, disabled: !canSurvey });
  x += bw + gap;
  button(x, y, bw, 46, "▰ REFUEL", atStation() ? "2 cr / fuel" : "needs a station", refuel, { disabled: !(G.mode === "play" && atStation()) });
  x += bw + gap;
  button(x, y, bw, 46, "✚ REPAIR", atStation() ? "3 cr / hull" : "needs a station", repair, { disabled: !(G.mode === "play" && atStation()) });
  x += bw + gap;
  button(x, y, bw, 46, "◉ TRADE [T]", atStation() ? "sell + upgrades" : "needs a station", () => { G.mode = "shop"; sfx.click(); },
    { disabled: !(G.mode === "play" && atStation()) });
}

function dim(alpha) {
  ctx.fillStyle = `rgba(3,6,16,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}
function modalBox(w, h) {
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.fillStyle = "rgba(9,16,38,0.97)";
  rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(140,220,255,0.55)"; ctx.lineWidth = 1.6; ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(t) {
  dim(0.52);
  const cx = W / 2;
  // Decorative ringed planet behind the title
  drawPlanet(byId("orison"), cx + 175, 138, 46, t);
  drawPlanet(byId("vesper"), cx - 302, 588, 38, t);
  drawShip(cx - 300, 150 + Math.sin(t * 1.8) * 5, 0.25, t, true);
  text("THE GUILD OF CARTOGRAPHERS PRESENTS", cx, 108, 13, "#8fd8ff", "center", 800);
  ctx.save();
  ctx.shadowColor = "rgba(80,180,255,0.85)"; ctx.shadowBlur = 26;
  text("HOLLOW REACH", cx, 168, 76, "#ffffff", "center", 900);
  ctx.restore();
  text("—  S T A R   C A R T O G R A P H E R  —", cx, 218, 20, "#ffd98a", "center", 800);
  const story = "Fourteen systems. One survey ship. Forty sols. Chart every world of the Hollow Reach — "
    + "burn fuel wisely, sell what you find, and answer whatever the dark sends you.";
  wrap(story, 720, 16).forEach((line, i) => text(line, cx, 262 + i * 23, 16, "#d7e7fa", "center", 500));
  const cards = [
    ["➤  WARP", "Click a system, press W.\nFuel burns by distance."],
    ["◎  SURVEY", "Press S, lock the scanner\nneedle in the green, 3 times."],
    ["◉  TRADE", "Sell samples & data at\nstations. Buy ship fittings."],
    ["☀  SURVIVE", "Hull, oxygen and Sol 40\nare all counting down."],
  ];
  cards.forEach(([head, body], i) => {
    const x = cx - 380 + i * 196;
    ctx.fillStyle = "rgba(12,24,54,0.92)";
    rr(x, 348, 180, 104, 12); ctx.fill();
    ctx.strokeStyle = "rgba(110,180,255,0.4)"; ctx.lineWidth = 1.2; ctx.stroke();
    text(head, x + 90, 374, 15, "#ffd98a", "center", 900);
    body.split("\n").forEach((line, j) => text(line, x + 90, 402 + j * 19, 12.5, "#c6dcf5", "center", 500));
  });
  button(cx - 150, 486, 300, 58, "▶  BEGIN THE SURVEY", "Sol 1 · Haven Anchorage", () => {
    G.mode = "play"; sfx.arrive();
    toast("Select Vesper Prime and press W to warp");
  }, { primary: true, size: 18 });
  text("Mouse + keyboard · H help · P pause · M mute · best at 1280×720", cx, 580, 12.5, "#7d97bd", "center", 600);
  text("Win: chart all 14 systems before Sol 40.  Lose: hull, oxygen, fuel — or the contract runs out.", cx, 606, 12.5, "#93aacd", "center", 600);
}

function drawSurvey(t) {
  dim(0.45);
  const sys = byId(G.here);
  const b = modalBox(560, 470);
  const cx = b.x + b.w / 2, cy = b.y + 205;
  text(`SURVEYING ${sys.name.toUpperCase()}`, cx, b.y + 36, 22, "#ffffff", "center", 900);
  text(`${sys.type} · lock the needle in the green zone, 3 times`, cx, b.y + 64, 13, "#9fc6ee", "center", 600);
  drawPlanet(sys, cx, cy, 78, t);
  // Scanner rings
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(110,220,255,${0.5 - i * 0.13})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]); ctx.lineDashOffset = t * (18 + i * 9) * (i % 2 ? -1 : 1);
    ctx.beginPath(); ctx.arc(cx, cy, 104 + i * 22, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  const sv = G.survey;
  if (sv) {
    const R = 126;
    // Green target zone
    ctx.strokeStyle = "#2ee6a8"; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(cx, cy, R, sv.zone - 0.55, sv.zone + 0.55); ctx.stroke();
    ctx.strokeStyle = "#d8ffe9"; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(cx, cy, R, sv.zone - 0.22, sv.zone + 0.22); ctx.stroke();
    // Needle
    const nx = cx + Math.cos(sv.angle) * R, ny = cy + Math.sin(sv.angle) * R;
    ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath(); ctx.arc(nx, ny, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
    // Lock pips
    for (let i = 0; i < 3; i++) {
      const px = cx - 90 + i * 90, py = b.y + 392;
      const grade = sv.locks[i];
      ctx.fillStyle = grade === "PERFECT" ? "rgba(46,230,168,0.25)" : grade === "GOOD" ? "rgba(140,220,255,0.22)" : grade ? "rgba(255,157,157,0.22)" : "rgba(255,255,255,0.05)";
      rr(px - 40, py - 15, 80, 30, 8); ctx.fill();
      text(grade || `LOCK ${i + 1}`, px, py, 12, grade ? "#ffffff" : "#63799c", "center", 900);
    }
  }
  button(cx - 130, b.y + 416, 260, 40, "◎ LOCK SCANNER  [SPACE]", null, lockSurvey, { primary: true, size: 15 });
}

function drawEvent() {
  dim(0.55);
  const ev = G.event;
  const b = modalBox(600, 440);
  const cx = b.x + b.w / 2;
  text("✦  DEEP-SPACE EVENT  ✦", cx, b.y + 38, 12, "#c9aaff", "center", 900);
  text(ev.title, cx, b.y + 76, 30, "#ffffff", "center", 900);
  let y = b.y + 112;
  for (const line of wrap(ev.body, 500, 15)) {
    text(line, cx, y, 15, "#d7e7fa", "center", 500);
    y += 22;
  }
  y += 14;
  ev.choices.forEach((choice, i) => {
    button(b.x + 60, y, b.w - 120, 52, `${i + 1}. ${choice.label}`, choice.hint,
      () => applyEvent(choice), { size: 16 });
    y += 64;
  });
  text("Press 1–3 or click. The Reach remembers.", cx, b.y + b.h - 22, 11.5, "#63799c", "center", 600);
}

function drawShop() {
  dim(0.55);
  const b = modalBox(640, 520);
  const cx = b.x + b.w / 2;
  text(`${byId(G.here).name.toUpperCase()} — DOCKING BAY`, cx, b.y + 36, 21, "#ffffff", "center", 900);
  text(`Credits ${G.credits} · Samples ${G.samples} (14cr) · Data ${G.data} (5cr) · Fuel ${Math.floor(G.fuel)}/${G.fuelMax} · Hull ${Math.floor(G.hull)}/${G.hullMax}`,
    cx, b.y + 64, 13, "#ffd98a", "center", 700);
  let y = b.y + 92;
  button(b.x + 40, y, 176, 48, "◉ SELL ALL", `+${G.samples * 14 + G.data * 5} credits`, sellAll, { primary: true });
  button(b.x + 232, y, 176, 48, "▰ REFUEL", "2 cr per fuel", refuel);
  button(b.x + 424, y, 176, 48, "✚ REPAIR", "3 cr per hull", repair);
  y += 68;
  text("SHIP FITTINGS", b.x + 40, y, 12, "#8fd8ff", "left", 900);
  y += 14;
  for (const u of UPGRADES) {
    const owned = G.upgrades.has(u.id);
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    rr(b.x + 40, y, b.w - 80, 52, 10); ctx.fill();
    text(owned ? "◆" : "◇", b.x + 62, y + 26, 16, owned ? "#ffd98a" : "#4d6488", "center", 900);
    text(u.name, b.x + 88, y + 17, 15, "#ffffff", "left", 800);
    text(u.desc, b.x + 88, y + 36, 12, "#93aacd", "left", 500);
    button(b.x + b.w - 190, y + 8, 130, 36, owned ? "FITTED" : `BUY ${u.cost}cr`, null,
      () => buyUpgrade(u), { disabled: owned || G.credits < u.cost, size: 13 });
    y += 62;
  }
  button(cx - 110, b.y + b.h - 58, 220, 42, "UNDOCK  [T / ESC]", null,
    () => { G.mode = "play"; sfx.click(); }, { primary: true, size: 14 });
}

function drawPauseHelp() {
  dim(0.6);
  const b = modalBox(620, G.mode === "help" ? 500 : 300);
  const cx = b.x + b.w / 2;
  text(G.mode === "help" ? "CAPTAIN'S HANDBOOK" : "PAUSED", cx, b.y + 44, 30, "#ffffff", "center", 900);
  if (G.mode === "help") {
    const lines = [
      ["Goal", "Chart all 14 systems before Sol 40. Every warp and survey costs a sol and oxygen."],
      ["Select", "Click any system on the chart (or press Tab / arrow keys to cycle)."],
      ["Warp [W]", "Fly to the selected system. Fuel cost grows with distance; hazards may scar the hull."],
      ["Survey [S]", "In orbit, lock the scanner needle in the green 3 times. Better locks, richer yield."],
      ["Stations", "Haven Anchorage and Gloam Market refuel, repair, buy samples/data and fit upgrades."],
      ["Contracts", "The guild pays credits as you hit milestones — watch the right panel."],
      ["Events", "The Reach interrupts. Every choice trades one resource against another."],
      ["Lose", "Hull 0, oxygen 0, stranded without fuel, or Sol 40 with systems uncharted."],
    ];
    let y = b.y + 92;
    for (const [head, body] of lines) {
      text(head, b.x + 44, y, 13.5, "#ffd98a", "left", 900);
      wrap(body, 430, 13).forEach((line, i) => text(line, b.x + 150, y + i * 17, 13, "#d7e7fa", "left", 500));
      y += 46;
    }
    button(cx - 110, b.y + b.h - 58, 220, 42, "BACK  [H / ESC]", null,
      () => { G.mode = G.prevMode === "help" ? "play" : G.prevMode; }, { primary: true });
  } else {
    text(`Sol ${G.sol} · ${G.mapped.size}/${SYSTEMS.length} charted · score ${score().toLocaleString("en-US")}`, cx, b.y + 96, 15, "#d7e7fa", "center", 600);
    button(cx - 130, b.y + 130, 260, 48, "▶ RESUME  [P]", null, () => { G.mode = "play"; }, { primary: true, size: 16 });
    button(cx - 130, b.y + 192, 260, 48, "↻ NEW VOYAGE", "fresh chart, Sol 1", restart, { size: 15 });
  }
}

function drawOver(t) {
  dim(0.62);
  const b = modalBox(640, 420);
  const cx = b.x + b.w / 2;
  drawPlanet(byId(G.over.win ? "aurelia" : "widow"), cx, b.y + 92, 44, t);
  text(G.over.win ? "★ ★ ★" : "✦ ✦ ✦", cx, b.y + 162, 18, "#ffd98a", "center", 900);
  text(G.over.title, cx, b.y + 196, 32, G.over.win ? "#2ee6a8" : "#ff9d9d", "center", 900);
  let y = b.y + 232;
  for (const line of wrap(G.over.body, 520, 14.5)) {
    text(line, cx, y, 14.5, "#d7e7fa", "center", 500);
    y += 21;
  }
  y += 8;
  text(`Systems charted ${G.mapped.size}/${SYSTEMS.length} · Sol ${G.sol} · Samples ${G.samplesTotal} · Data ${G.dataTotal} · Credits ${G.credits}`,
    cx, y, 13.5, "#9fc6ee", "center", 700);
  text(`FINAL SCORE  ${score().toLocaleString("en-US")}`, cx, y + 32, 22, "#ffd98a", "center", 900);
  button(cx - 150, b.y + b.h - 64, 300, 48, "↻ CHART A NEW REACH", null, restart, { primary: true, size: 16 });
}

// ---------------------------------------------------------------- input/loop

function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (ev.clientX - rect.left - ox) / scale, y: (ev.clientY - rect.top - oy) / scale };
}

canvas.addEventListener("pointermove", (ev) => { mouse = toGame(ev); });
canvas.addEventListener("pointerdown", (ev) => {
  mouse = toGame(ev);
  sfx.click();
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) {
      b.action();
      return;
    }
  }
  if (G.mode === "survey") { lockSurvey(); return; }
  if (G.mode !== "play") return;
  // Select the nearest system within reach of the click.
  let best = null, bestD = 46;
  for (const sys of SYSTEMS) {
    const p = pos(sys);
    const d = Math.hypot(mouse.x - p.x, mouse.y - p.y);
    if (d < bestD) { bestD = d; best = sys; }
  }
  if (best) {
    G.selected = best.id;
    sfx.select();
    toast(`${best.name} — ${best.type}${G.mapped.has(best.id) ? " · charted" : ""}`);
  }
});

function cycleSelection(dir) {
  const idx = SYSTEMS.findIndex((s) => s.id === G.selected);
  G.selected = SYSTEMS[(idx + dir + SYSTEMS.length) % SYSTEMS.length].id;
  sfx.select();
}

window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (k === "tab" || k.startsWith("arrow")) ev.preventDefault();
  if (k === "m") { setMuted(!isMuted()); toast(isMuted() ? "Sound muted" : "Sound on"); return; }
  if (G.mode === "title") {
    if (k === "enter" || k === " ") { G.mode = "play"; sfx.arrive(); }
    return;
  }
  if (G.mode === "over") {
    if (k === "enter" || k === "r") restart();
    return;
  }
  if (k === "h") {
    if (G.mode === "help") G.mode = G.prevMode;
    else { G.prevMode = G.mode === "pause" ? "play" : G.mode; G.mode = "help"; }
    return;
  }
  if (k === "p" || (k === "escape" && (G.mode === "play" || G.mode === "pause"))) {
    G.mode = G.mode === "pause" ? "play" : "pause";
    return;
  }
  if (G.mode === "event") {
    const n = parseInt(k, 10);
    if (n >= 1 && n <= G.event.choices.length) applyEvent(G.event.choices[n - 1]);
    return;
  }
  if (G.mode === "shop") {
    if (k === "t" || k === "escape") G.mode = "play";
    return;
  }
  if (G.mode === "survey") {
    if (k === " " || k === "enter") lockSurvey();
    return;
  }
  if (G.mode !== "play") return;
  if (k === "w" || k === "enter") startWarp();
  else if (k === "s") startSurvey();
  else if (k === "r") refuel();
  else if (k === "t") { if (atStation()) G.mode = "shop"; else toast("Trade needs a station"); }
  else if (k === "tab" || k === "arrowright" || k === "arrowdown") cycleSelection(1);
  else if (k === "arrowleft" || k === "arrowup") cycleSelection(-1);
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const frozen = G.mode === "pause" || G.mode === "help";
  if (!frozen) {
    G.time += dt;
    if (G.warp && G.mode === "play") {
      G.warp.t += dt;
      const sp = shipPos(G.time);
      G.particles.push({
        x: sp.x - Math.cos(sp.angle) * 14, y: sp.y - Math.sin(sp.angle) * 14,
        r: 2 + rnd() * 3, life: 0.9, c: pick(["#8fe3ff", "#ffd98a", "#ffffff"]),
      });
      if (G.warp.t >= G.warp.dur) finishWarp();
    }
    if (G.mode === "survey" && G.survey) G.survey.angle += G.survey.speed * dt;
    for (const pt of G.particles) pt.life -= dt * 1.4;
    G.particles = G.particles.filter((pt) => pt.life > 0);
  }

  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#04060f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);

  buttons = [];
  drawLeft(G.time);
  drawMap(G.time);
  drawRight(G.time);
  drawActions();
  if (G.mode === "title") drawTitle(G.time);
  else if (G.mode === "survey") drawSurvey(G.time);
  else if (G.mode === "event") drawEvent();
  else if (G.mode === "shop") drawShop();
  else if (G.mode === "pause" || G.mode === "help") drawPauseHelp();
  else if (G.mode === "over") drawOver(G.time);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
