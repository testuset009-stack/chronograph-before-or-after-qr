// procedural steampunk html5 canvas2d backdrop and vfx engine
// renders interlocking clockwork gears, steam wisps, and burst sparks
import { useEffect, useRef } from 'react';

interface Particle {
active: boolean;
x: number;
y: number;
vx: number;
vy: number;
size: number;
life: number;
maxLife: number;
color: string;
}

interface Shockwave {
active: boolean;
x: number;
y: number;
r: number;
maxR: number;
life: number;
maxLife: number;
color: string;
}

interface ChronoCanvasProps {
burstSeq: number;
burstKind: 'none' | 'win' | 'jackpot' | 'loss' | 'timeup';
}

const POOL_SIZE = 150;
const WAVE_POOL_SIZE = 8;
const AMBIENT_COUNT = 38;

// draw mechanical cogwheel with beveled teeth and spokes
// pure canvas geometry for steampunk cabinet backdrop
function drawGear(
ctx: CanvasRenderingContext2D,
x: number,
y: number,
outerR: number,
teeth: number,
rot: number,
stroke: string,
fill: string
): void {
const innerR = outerR * 0.84;
const hubR = outerR * 0.32;
ctx.save();
ctx.translate(x, y);
ctx.rotate(rot);

ctx.beginPath();
for (let i = 0; i < teeth; i++) {
const a0 = (i / teeth) * Math.PI * 2;
const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
if (i === 0) {
ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
} else {
ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
}
ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
}
ctx.closePath();
ctx.fillStyle = fill;
ctx.fill();
ctx.strokeStyle = stroke;
ctx.lineWidth = 2;
ctx.stroke();

ctx.beginPath();
ctx.arc(0, 0, hubR, 0, Math.PI * 2);
ctx.stroke();

for (let s = 0; s < 6; s++) {
const sa = (s * Math.PI * 2) / 6;
ctx.beginPath();
ctx.moveTo(Math.cos(sa) * hubR, Math.sin(sa) * hubR);
ctx.lineTo(
Math.cos(sa) * (innerR * 0.86),
Math.sin(sa) * (innerR * 0.86)
);
ctx.stroke();
}

ctx.restore();
}

export function ChronoCanvas({
burstSeq,
burstKind
}: ChronoCanvasProps) {
const canvasRef = useRef<HTMLCanvasElement | null>(null);
const burstFnRef = useRef<
((kind: 'win' | 'jackpot' | 'loss' | 'timeup') => void) | null
>(null);

useEffect(() => {
if (
burstSeq > 0 &&
burstKind !== 'none' &&
burstFnRef.current
) {
burstFnRef.current(burstKind);
}
}, [burstSeq, burstKind]);

useEffect(() => {
const canvas = canvasRef.current;
if (!canvas) return;
const ctx = canvas.getContext('2d', { alpha: false });
if (!ctx) return;

// offscreen cache avoids rebuilding radial gradients each frame
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d', { alpha: false });

let width = 1920;
let height = 1080;

function rebuildBackdrop(): void {
if (!bgCtx) return;
bgCanvas.width = Math.max(1, Math.floor(width));
bgCanvas.height = Math.max(1, Math.floor(height));

const grad = bgCtx.createRadialGradient(
width * 0.5,
height * 0.42,
50,
width * 0.5,
height * 0.52,
Math.max(width, height) * 0.82
);
grad.addColorStop(0, '#271710');
grad.addColorStop(0.55, '#160D09');
grad.addColorStop(1, '#090504');
bgCtx.fillStyle = grad;
bgCtx.fillRect(0, 0, width, height);

// warm copper furnace wash and verdigris steam tint
const copperWash = bgCtx.createRadialGradient(
width * 0.16,
height * 0.74,
10,
width * 0.16,
height * 0.74,
width * 0.38
);
copperWash.addColorStop(0, 'rgba(200, 117, 68, 0.18)');
copperWash.addColorStop(1, 'rgba(200, 117, 68, 0)');
bgCtx.fillStyle = copperWash;
bgCtx.fillRect(0, 0, width, height);

const tealWash = bgCtx.createRadialGradient(
width * 0.84,
height * 0.26,
10,
width * 0.84,
height * 0.26,
width * 0.35
);
tealWash.addColorStop(0, 'rgba(45, 212, 191, 0.11)');
tealWash.addColorStop(1, 'rgba(45, 212, 191, 0)');
bgCtx.fillStyle = tealWash;
bgCtx.fillRect(0, 0, width, height);

// subtle horizontal blueprint drafting lines
bgCtx.strokeStyle = 'rgba(200, 117, 68, 0.055)';
bgCtx.lineWidth = 1;
for (let y = 90; y < height; y += 90) {
bgCtx.beginPath();
bgCtx.moveTo(0, y);
bgCtx.lineTo(width, y);
bgCtx.stroke();
}
}

function resize(): void {
if (!canvas || !ctx) return;
width = canvas.clientWidth || 1920;
height = canvas.clientHeight || 1080;
canvas.width = Math.max(1, Math.floor(width));
canvas.height = Math.max(1, Math.floor(height));
ctx.setTransform(1, 0, 0, 1, 0, 0);
rebuildBackdrop();
}

resize();
const ro = new ResizeObserver(resize);
ro.observe(canvas);

const ambients = Array.from(
{ length: AMBIENT_COUNT },
(_, i) => ({
x: ((i * 79) % 100) / 100,
y: ((i * 43) % 100) / 100,
vy: -(0.016 + (i % 4) * 0.005),
r: 1.3 + (i % 3) * 0.9,
steamR: 16 + (i % 5) * 10,
alpha: 0.16 + (i % 4) * 0.08
})
);

const pool: Particle[] = Array.from(
{ length: POOL_SIZE },
() => ({
active: false,
x: 0,
y: 0,
vx: 0,
vy: 0,
size: 3,
life: 0,
maxLife: 1,
color: '#C87544'
})
);
let poolCursor = 0;

const waves: Shockwave[] = Array.from(
{ length: WAVE_POOL_SIZE },
() => ({
active: false,
x: 0,
y: 0,
r: 10,
maxR: 500,
life: 0,
maxLife: 0.8,
color: '#C87544'
})
);
let waveCursor = 0;

function spawnWave(
x: number,
y: number,
maxR: number,
color: string,
maxLife: number
): void {
const w = waves[waveCursor];
waveCursor = (waveCursor + 1) % WAVE_POOL_SIZE;
w.active = true;
w.x = x;
w.y = y;
w.r = 24;
w.maxR = maxR;
w.life = 0;
w.maxLife = maxLife;
w.color = color;
}

function spawnBurst(
kind: 'win' | 'jackpot' | 'loss' | 'timeup'
): void {
const cx = width * 0.5;
const cy = height * 0.44;
const count =
kind === 'jackpot'
? 90
: kind === 'win'
? 56
: kind === 'timeup'
? 64
: 40;
const palette =
kind === 'timeup'
? ['#E2E8F0', '#CBD5E1', '#FB7185', '#C87544']
: kind === 'loss'
? ['#FB7185', '#C87544', '#E11D48']
: ['#C87544', '#2DD4BF', '#F3E8DC', '#A855F7'];

spawnWave(
cx,
cy,
Math.max(width, height) * 0.5,
kind === 'loss' || kind === 'timeup' ? '#FB7185' : '#C87544',
0.82
);
if (kind === 'timeup') {
spawnWave(cx, cy, Math.max(width, height) * 0.36, '#CBD5E1', 0.9);
} else if (kind !== 'loss') {
spawnWave(cx, cy, Math.max(width, height) * 0.34, '#2DD4BF', 0.6);
}

for (let i = 0; i < count; i++) {
const p = pool[poolCursor];
poolCursor = (poolCursor + 1) % POOL_SIZE;
const ang = (Math.PI * 2 * i) / count + (i % 7) * 0.08;
const speed =
(kind === 'jackpot'
? 280
: kind === 'timeup'
? 160
: 195) +
(i % 9) * 28;
p.active = true;
p.x = cx + Math.cos(ang) * 20;
p.y = cy + Math.sin(ang) * 20;
p.vx = Math.cos(ang) * speed;
p.vy =
kind === 'timeup'
? Math.sin(ang) * speed - 150
: Math.sin(ang) * speed - (kind === 'loss' ? 20 : 90);
p.size =
kind === 'timeup'
? 6.4
: kind === 'jackpot'
? 4.6
: 3.3;
p.life = 0;
p.maxLife =
kind === 'timeup' ? 1.2 : kind === 'loss' ? 0.74 : 1.15;
p.color = palette[i % palette.length];
}
}

burstFnRef.current = spawnBurst;

let rafId = 0;
let lastTime = performance.now();
let elapsed = 0;
let angle = 0;

function frame(now: number): void {
const rawDt = (now - lastTime) / 1000;
if (rawDt < 0.03) {
rafId = requestAnimationFrame(frame);
return;
}
lastTime = now;
const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
if (!ctx) return;

elapsed += dt;
angle += dt * 0.085;

ctx.drawImage(bgCanvas, 0, 0);

const cx = width * 0.5;
const baseR = Math.min(width, height) * 0.42;

// four interlocking brass and verdigris clockwork gears
drawGear(
ctx,
width * 0.07,
height * 0.86,
175,
18,
angle * 1.1,
'rgba(200, 117, 68, 0.28)',
'rgba(40, 22, 14, 0.45)'
);
drawGear(
ctx,
width * 0.18,
height * 0.95,
105,
12,
-angle * 1.65,
'rgba(45, 212, 191, 0.22)',
'rgba(24, 16, 12, 0.4)'
);
drawGear(
ctx,
width * 0.93,
height * 0.22,
165,
16,
-angle * 0.95,
'rgba(200, 117, 68, 0.25)',
'rgba(40, 22, 14, 0.42)'
);
drawGear(
ctx,
width * 0.84,
height * 0.12,
96,
12,
angle * 1.5,
'rgba(154, 91, 54, 0.24)',
'rgba(28, 16, 10, 0.38)'
);

// subtle central brass chronometer ring
ctx.save();
ctx.translate(cx, height * 0.48);
ctx.rotate(angle * 0.55);
ctx.strokeStyle = 'rgba(200, 117, 68, 0.14)';
ctx.lineWidth = 2;
ctx.beginPath();
ctx.arc(0, 0, baseR, 0, Math.PI * 2);
ctx.stroke();
ctx.setLineDash([8, 14]);
ctx.strokeStyle = 'rgba(45, 212, 191, 0.13)';
ctx.beginPath();
ctx.arc(0, 0, baseR * 0.82, 0, Math.PI * 2);
ctx.stroke();
ctx.setLineDash([]);
ctx.restore();

// rising steam puffs and copper/verdigris sparks
for (let i = 0; i < ambients.length; i++) {
const m = ambients[i];
m.y += m.vy * dt;
m.x += Math.sin(elapsed + i) * 0.002 * dt;
if (m.y < -0.08) {
m.y = 1.06;
m.x = ((i * 79) % 100) / 100;
}
if (i % 2 === 0) {
ctx.globalAlpha = 0.04;
ctx.fillStyle = '#F3E8DC';
ctx.beginPath();
ctx.arc(m.x * width, m.y * height, m.steamR, 0, Math.PI * 2);
ctx.fill();
} else {
ctx.globalAlpha = m.alpha;
ctx.fillStyle = i % 3 === 0 ? '#2DD4BF' : '#C87544';
ctx.beginPath();
ctx.arc(m.x * width, m.y * height, m.r * 1.1, 0, Math.PI * 2);
ctx.fill();
}
}
ctx.globalAlpha = 1;

// shockwaves on reveal
for (let i = 0; i < WAVE_POOL_SIZE; i++) {
const w = waves[i];
if (!w.active) continue;
w.life += dt;
if (w.life >= w.maxLife) {
w.active = false;
continue;
}
const prog = w.life / w.maxLife;
const eased = 1 - Math.pow(1 - prog, 3);
w.r = 24 + (w.maxR - 24) * eased;
ctx.globalAlpha = (1 - prog) * 0.72;
ctx.strokeStyle = w.color;
ctx.lineWidth = 4 * (1 - prog) + 1;
ctx.beginPath();
ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
ctx.stroke();
}
ctx.globalAlpha = 1;

// pooled burst particles
for (let i = 0; i < POOL_SIZE; i++) {
const p = pool[i];
if (!p.active) continue;
p.life += dt;
if (p.life >= p.maxLife) {
p.active = false;
continue;
}
p.vy += 260 * dt;
p.x += p.vx * dt;
p.y += p.vy * dt;
const t = 1 - p.life / p.maxLife;
ctx.globalAlpha = t;
ctx.fillStyle = p.color;
ctx.beginPath();
ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
ctx.fill();
}
ctx.globalAlpha = 1;

rafId = requestAnimationFrame(frame);
}

rafId = requestAnimationFrame(frame);

return () => {
cancelAnimationFrame(rafId);
ro.disconnect();
burstFnRef.current = null;
};
}, []);

return (
<canvas
ref={canvasRef}
data-testid="chrono-canvas"
className="absolute inset-0 h-full w-full pointer-events-none"
/>
);
}
