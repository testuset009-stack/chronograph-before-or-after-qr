// 1920x1080 16:9 steampunk qr arcade cabinet tv screen
// shows top-15 leaderboard, 2 live qr codes, solo/duel play, and afk modal
import { useEffect, useMemo, useRef, useState } from 'react';
import { getCopy } from '../game/i18n';
import {
calcDuelSpeedBonus,
SOLO_LADDER_TOTALS
} from '../game/engine';
import { ArcadeState } from '../game/types';
import { chronoSound } from '../utils/sound';
import { AfkOverlay } from './AfkOverlay';
import { ChronoCanvas } from './ChronoCanvas';
import { PurpleFoxMark } from './FoxLogo';
import { NoAnswerStamp } from './NoAnswerStamp';
import { Odometer } from './Odometer';
import { QrCodeSvg } from './QrCodeSvg';
import { SteampunkTimeline } from './SteampunkTimeline';

interface TvViewProps {
state: ArcadeState;
lanOrigin: string;
topOffsetPx?: number;
embedded?: boolean;
}

const STAGE_W = 1920;
const STAGE_H = 1080;

function computeStageBox(
availW: number,
availH: number
): { width: number; height: number; scale: number } {
const safeW = Math.max(240, availW - 8);
const safeH = Math.max(150, availH - 8);
const scale = Math.min(safeW / STAGE_W, safeH / STAGE_H);
return {
width: STAGE_W * scale,
height: STAGE_H * scale,
scale
};
}

function getInitialBox(topOffsetPx: number) {
if (typeof window === 'undefined') {
return { width: 1280, height: 720, scale: 1280 / STAGE_W };
}
const vw = window.visualViewport?.width || window.innerWidth;
const vh =
(window.visualViewport?.height || window.innerHeight) - topOffsetPx;
return computeStageBox(vw, vh);
}

export function TvView({
state,
lanOrigin,
topOffsetPx = 0,
embedded = false
}: TvViewProps) {
const t = getCopy(state.settings.lang);
const lang = state.settings.lang;
const frameRef = useRef<HTMLDivElement | null>(null);
const lastSoundSeqRef = useRef(state.soundSeq);
const [burst, setBurst] = useState<{
seq: number;
kind: 'none' | 'win' | 'jackpot' | 'loss' | 'timeup';
}>({ seq: 0, kind: 'none' });
const [stageBox, setStageBox] = useState(() =>
getInitialBox(topOffsetPx)
);
const roundPerfRef = useRef({
turnStartedAt: state.turnStartedAt,
perfStart: typeof performance !== 'undefined' ? performance.now() : 0
});
const firstLockPerfRef = useRef({
key: '',
perfAt: 0
});
const [nowPerf, setNowPerf] = useState(() =>
typeof performance !== 'undefined' ? performance.now() : 0
);

// tick live duel stopwatch and first-lock gap smoothly
// uses performance.now so browser/server clock drift never shows
const duelPlacing =
state.status === 'PLAYING' &&
state.mode === 'duel' &&
state.phase === 'PLACING';

const firstLockedPlayer = useMemo(() => {
if (!duelPlacing) return null;
const locked = state.players.filter(
(p) => p.lockedIn && p.answeredAt !== null
);
if (locked.length !== 1) return null;
return locked[0];
}, [duelPlacing, state.players]);

useEffect(() => {
if (!duelPlacing) {
firstLockPerfRef.current = { key: '', perfAt: 0 };
return;
}
const pNow = performance.now();
if (roundPerfRef.current.turnStartedAt !== state.turnStartedAt) {
roundPerfRef.current = {
turnStartedAt: state.turnStartedAt,
perfStart: pNow
};
}
if (firstLockedPlayer) {
const key = `${state.turnStartedAt}:${firstLockedPlayer.playerId}`;
if (firstLockPerfRef.current.key !== key) {
firstLockPerfRef.current = { key, perfAt: pNow };
}
} else {
firstLockPerfRef.current = { key: '', perfAt: 0 };
}
setNowPerf(pNow);
const id = window.setInterval(() => {
setNowPerf(performance.now());
}, 100);
return () => window.clearInterval(id);
}, [duelPlacing, state.turnStartedAt, firstLockedPlayer]);

// keep 16:9 cabinet stage fitted inside tv screen or debug pane
useEffect(() => {
function updateBox(): void {
const el = frameRef.current;
const w =
el?.clientWidth ||
window.visualViewport?.width ||
window.innerWidth;
const h =
el?.clientHeight ||
(window.visualViewport?.height || window.innerHeight) -
topOffsetPx;
setStageBox(computeStageBox(w, h));
}
updateBox();
const ro = new ResizeObserver(updateBox);
if (frameRef.current) ro.observe(frameRef.current);
window.addEventListener('resize', updateBox);
window.addEventListener('orientationchange', updateBox);
window.visualViewport?.addEventListener('resize', updateBox);
return () => {
ro.disconnect();
window.removeEventListener('resize', updateBox);
window.removeEventListener('orientationchange', updateBox);
window.visualViewport?.removeEventListener('resize', updateBox);
};
}, [topOffsetPx, embedded]);

// auto-unlock web audio on mount for capacitor apk webview
// falls back silently to first tap or key in desktop browsers
useEffect(() => {
chronoSound.unlock();
function wakeAudio(): void {
chronoSound.unlock();
}
function onKey(e: KeyboardEvent): void {
chronoSound.unlock();
if (!embedded && (e.key === 'f' || e.key === 'F')) {
if (!document.fullscreenElement) {
document.documentElement.requestFullscreen?.().catch(() => {});
} else {
document.exitFullscreen?.().catch(() => {});
}
}
}
window.addEventListener('pointerdown', wakeAudio, { passive: true });
window.addEventListener('keydown', onKey);
return () => {
window.removeEventListener('pointerdown', wakeAudio);
window.removeEventListener('keydown', onKey);
};
}, [embedded]);

// trigger procedural web audio and canvas particle bursts
useEffect(() => {
chronoSound.setMuted(state.settings.soundMuted);
if (state.soundSeq !== lastSoundSeqRef.current) {
lastSoundSeqRef.current = state.soundSeq;
if (!state.settings.soundMuted) {
chronoSound.playCue(state.soundCue);
}
if (
state.soundCue === 'win' ||
state.soundCue === 'jackpot' ||
state.soundCue === 'loss' ||
state.soundCue === 'timeup'
) {
setBurst({ seq: state.soundSeq, kind: state.soundCue });
}
}
}, [
state.soundSeq,
state.soundCue,
state.settings.soundMuted
]);

// build qr urls preferring admin override, then lan ip, then origin
const { soloQrUrl, duelQrUrl } = useMemo(() => {
const custom = state.settings.publicBaseUrl.trim().replace(/\/+$/, '');
let base = custom;
if (!base && typeof window !== 'undefined') {
const host = window.location.hostname;
const isLocal = host === 'localhost' || host === '127.0.0.1';
base = isLocal && lanOrigin ? lanOrigin : window.location.origin;
}
if (!base) base = 'http://localhost:3000';
return {
soloQrUrl: `${base}/play?mode=solo&t=${encodeURIComponent(
state.soloToken
)}`,
duelQrUrl: `${base}/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}`
};
}, [state.settings.publicBaseUrl, state.soloToken, state.duelToken, lanOrigin]);

const isRevealing = state.phase === 'REVEALING';
const isSoloResult =
state.phase === 'RESULT_SOLO_WIN' ||
state.phase === 'RESULT_SOLO_LOSS';
const isDuelResult = state.phase === 'RESULT_DUEL';
const isResult = isSoloResult || isDuelResult;

const odoStatus: 'idle' | 'win' | 'loss' =
state.phase === 'RESULT_SOLO_WIN'
? 'win'
: state.phase === 'RESULT_SOLO_LOSS'
? 'loss'
: state.phase === 'RESULT_DUEL' && state.duelReveal
? state.duelReveal.outcomes.some((o) => o.isCorrect)
? 'win'
: 'loss'
: 'idle';

const activeCardTitle = state.currentCard
? state.currentCard.title_uk
: '';
const activeCardFact = state.currentCard
? state.currentCard.fact_uk
: '';

return (
<div
ref={frameRef}
style={
embedded
? { contain: 'layout size style' }
: {
top: `${topOffsetPx}px`,
contain: 'layout size style'
}
}
className={
embedded
? 'relative flex h-full w-full items-center justify-center overflow-hidden bg-[#070403] select-none'
: 'fixed inset-x-0 bottom-0 flex items-center justify-center overflow-hidden bg-[#070403] select-none'
}
>
<div
style={{
width: `${stageBox.width}px`,
height: `${stageBox.height}px`
}}
className="relative shrink-0 overflow-hidden rounded-lg shadow-[0_0_60px_rgba(0,0,0,0.85)]"
>
<div
data-testid="tv-stage-16x9"
style={{
width: `${STAGE_W}px`,
height: `${STAGE_H}px`,
transform: `scale(${stageBox.scale})`,
transformOrigin: 'top left'
}}
className="relative flex flex-col overflow-hidden bg-[#120A07] text-[#F3E8DC]"
>
<ChronoCanvas
burstSeq={burst.seq}
burstKind={burst.kind}
/>

{/* subtle steampunk brass outer frame bevel */}
<div
aria-hidden="true"
className="pointer-events-none absolute inset-3 z-10 rounded-3xl border-2 border-[#C87544]/35"
/>

{/* top cabinet header: running fox, brand title, tv controls */}
<header className="relative z-20 flex items-center justify-between px-12 pt-7 pb-3">
<div className="flex items-center gap-5">
<PurpleFoxMark size={94} />
<div>
<div className="flex items-baseline gap-4">
<h1 className="font-display text-4xl font-black tracking-wider text-[#F3E8DC]">
{t.appTitle}
</h1>
<span className="font-display text-2xl font-bold tracking-wide text-[#E3A074]">
{t.appSubtitle}
</span>
</div>
<p className="text-sm font-medium tracking-wider text-[#B6947E]">
Purple Fox Studio · purplefox.space
</p>
</div>
</div>

{/* active progress badge & 25s chronometer during gameplay */}
{state.status === 'PLAYING' && (
<div className="flex items-center gap-4">
{state.phase === 'PLACING' && (
<div
data-testid="tv-turn-timer"
className={`flex items-center gap-3 rounded-xl border-2 px-5 py-2 font-mono tabular-nums ${
state.turnSecondsLeft <= 5
? 'border-[#FB7185] bg-[#3B141C] text-[#FDA4AF] animate-timer-urgent'
: 'border-[#C87544]/75 bg-[#22130D] text-[#E3A074]'
}`}
>
<span className="text-sm font-bold tracking-wider text-[#D6B8A3]">
{t.turnTimerLabel}
</span>
<span className="text-3xl font-black">
{String(state.turnSecondsLeft).padStart(2, '0')}
{t.afkSecondsUnit}
</span>
<div className="h-2.5 w-24 overflow-hidden rounded-full bg-[#120A07]">
<div
className={`h-full transition-all duration-700 ease-linear ${
state.turnSecondsLeft <= 5
? 'bg-[#FB7185]'
: 'bg-[#2DD4BF]'
}`}
style={{
width: `${Math.max(
0,
Math.min(
100,
(state.turnSecondsLeft /
Math.max(1, state.settings.turnTimerSec)) *
100
)
)}%`
}}
/>
</div>
</div>
)}
{state.mode === 'solo' &&
isSoloResult &&
state.cardsPlayed < state.targetCards && (
<div
data-testid="tv-decision-timer"
className={`flex items-center gap-3 rounded-xl border-2 px-5 py-2 font-mono tabular-nums ${
state.decisionSecondsLeft <= 5
? 'border-[#FB7185] bg-[#3B141C] text-[#FDA4AF] animate-timer-urgent'
: 'border-[#2DD4BF]/75 bg-[#14342F] text-[#5EEAD4]'
}`}
>
<span className="text-sm font-bold tracking-wider text-[#D6B8A3]">
{state.phase === 'RESULT_SOLO_WIN' &&
state.roundBank > 0
? t.autoBankTimerLabel
: t.autoNextTimerLabel}
</span>
<span className="text-3xl font-black">
{String(state.decisionSecondsLeft).padStart(2, '0')}
{t.afkSecondsUnit}
</span>
<div className="h-2.5 w-24 overflow-hidden rounded-full bg-[#120A07]">
<div
className={`h-full transition-all duration-700 ease-linear ${
state.decisionSecondsLeft <= 5
? 'bg-[#FB7185]'
: 'bg-[#5EEAD4]'
}`}
style={{
width: `${Math.max(
0,
Math.min(
100,
(state.decisionSecondsLeft /
Math.max(1, state.settings.turnTimerSec)) *
100
)
)}%`
}}
/>
</div>
</div>
)}
<div className="rounded-xl border-2 border-[#C87544]/65 bg-[#20130D] px-6 py-2.5 font-mono text-2xl font-black text-[#F3E8DC] tabular-nums">
{t.cardProgress}{' '}
{Math.min(
state.cardsPlayed + (isResult ? 0 : 1),
state.targetCards
)}{' '}
/ {state.targetCards}
</div>
{state.mode === 'duel' && state.overtimeStage === 'plus5' && (
<div className="rounded-xl border-2 border-[#2DD4BF] bg-[#12332E] px-5 py-2.5 text-xl font-black text-[#5EEAD4]">
{t.overtimePlus5}
</div>
)}
{state.mode === 'duel' &&
state.overtimeStage === 'sudden_death' && (
<div className="rounded-xl border-2 border-rose-400 bg-[#3B141C] px-5 py-2.5 text-xl font-black text-rose-200">
{t.suddenDeath}
</div>
)}
</div>
)}

{/* clean cabinet header with zero visible utility buttons */}
</header>

{/* SCREEN 1: ATTRACT (TOP-15 LEADERBOARD + TWO QR CODES) */}
{state.status === 'ATTRACT' && (
<main
data-testid="tv-attract-screen"
className="relative z-20 grid min-h-0 flex-1 grid-cols-12 gap-8 px-12 pt-3 pb-10"
>
{/* left 7 cols: riveted steampunk top-15 high scores */}
<section className="relative col-span-7 flex min-h-0 flex-col rounded-3xl border-2 border-[#C87544]/65 bg-[#1B100B]/92 px-8 py-6">
<div className="mb-3 flex items-center justify-between border-b border-[#C87544]/35 pb-3">
<h2 className="font-display text-3xl font-black tracking-wide text-[#E3A074]">
{t.top15Title}
</h2>
<span className="font-mono text-sm font-semibold text-[#B6947E]">
{t.top15Sub}
</span>
</div>

{state.leaderboard.length === 0 ? (
<div className="flex flex-1 items-center justify-center text-2xl font-semibold text-[#B6947E]">
{t.noRecordsYet}
</div>
) : (
<div className="flex min-h-0 flex-1 flex-col">
<div className="grid grid-cols-12 px-4 pb-2 font-mono text-xs font-bold tracking-wider text-[#B6947E]">
<span className="col-span-1">{t.rankCol}</span>
<span className="col-span-6">{t.playerCol}</span>
<span className="col-span-2 text-center">
{t.streakCol}
</span>
<span className="col-span-3 text-right">{t.scoreCol}</span>
</div>
<div
data-testid="leaderboard-rows"
className="flex flex-1 flex-col justify-between gap-1"
>
{Array.from({ length: 15 }, (_, idx) => {
const row = state.leaderboard[idx];
const rankColor =
idx === 0
? 'text-[#E3A074]'
: idx === 1
? 'text-[#5EEAD4]'
: idx === 2
? 'text-[#C084FC]'
: 'text-[#9E7C67]';
const rowBg =
idx === 0
? 'bg-[#341E14] border-[#C87544]/65'
: idx < 3
? 'bg-[#26160F] border-[#C87544]/30'
: 'bg-[#150C08]/75 border-transparent';

return (
<div
key={row ? row.id : `empty-${idx}`}
className={`grid grid-cols-12 items-center rounded-xl border px-4 py-1.5 font-mono tabular-nums ${rowBg}`}
>
<span
className={`col-span-1 text-lg font-black ${rankColor}`}
>
{idx + 1}
</span>
<span
className={`col-span-6 truncate font-sans text-lg font-bold ${
row ? 'text-[#F3E8DC]' : 'text-[#5C4335]'
}`}
>
{row ? row.name : '—'}
</span>
<span className="col-span-2 text-center text-base font-bold text-[#94B8B3]">
{row ? `×${row.bestStreak}` : ''}
</span>
<span
className={`col-span-3 text-right text-xl font-black ${
idx === 0
? 'text-[#E3A074]'
: row
? 'text-[#F3E8DC]'
: 'text-[#5C4335]'
}`}
>
{row ? row.score.toLocaleString('uk-UA') : '—'}
</span>
</div>
);
})}
</div>
</div>
)}
</section>

{/* right 5 cols: two scannable qr plinths + optional guest wi-fi */}
<section className="col-span-5 flex min-h-0 flex-col gap-5">
{/* qr card 1: solo beat the record (purple) */}
<div
data-testid="qr-card-solo"
className="relative flex min-h-0 flex-1 items-center justify-between gap-6 rounded-3xl border-2 border-[#A855F7]/75 bg-gradient-to-br from-[#28162E] via-[#1C101C] to-[#140B0E] px-7 py-4"
>
<div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-2">
<div>
<span className="font-mono text-sm font-bold tracking-wider text-[#C084FC]">
{t.scanToPlay} · 01
</span>
<h3 className="mt-2 font-display text-4xl font-black leading-tight text-[#F3E8DC]">
{t.soloCardTitle}
</h3>
<p className="mt-2 text-xl font-medium text-[#D6B8A3]">
{t.soloCardSub}
</p>
</div>
<p className="text-base font-semibold text-[#C084FC]">
{t.soloCardHint}
</p>
</div>

<div className="shrink-0 rounded-2xl border-4 border-[#A855F7]/80 bg-[#FAF6F0] p-2.5 shadow-[0_0_28px_rgba(168,85,247,0.28)]">
<QrCodeSvg
value={soloQrUrl}
size={225}
label={t.soloCardTitle}
/>
</div>
</div>

{/* qr card 2: synchronous 1v1 competition (blue) */}
<div
data-testid="qr-card-duel"
className="relative flex min-h-0 flex-1 items-center justify-between gap-6 rounded-3xl border-2 border-[#38BDF8]/75 bg-gradient-to-br from-[#102330] via-[#12171F] to-[#140B0E] px-7 py-4"
>
<div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-2">
<div>
<span className="font-mono text-sm font-bold tracking-wider text-[#7DD3FC]">
{t.scanToPlay} · 02
</span>
<h3 className="mt-2 font-display text-4xl font-black leading-tight text-[#F3E8DC]">
{t.duelCardTitle}
</h3>
<p className="mt-2 text-xl font-medium text-[#D6B8A3]">
{t.duelCardSub}
</p>
</div>
<p className="text-base font-semibold text-[#7DD3FC]">
{t.duelCardHint}
</p>
</div>

<div className="shrink-0 rounded-2xl border-4 border-[#38BDF8]/80 bg-[#FAF6F0] p-2.5 shadow-[0_0_28px_rgba(56,189,248,0.28)]">
<QrCodeSvg
value={duelQrUrl}
size={225}
label={t.duelCardTitle}
/>
</div>
</div>

{/* guest wi-fi plaque when configured, blank space when empty */}
{state.settings.wifiSsid.trim() ||
state.settings.wifiPassword.trim() ? (
<div
data-testid="tv-wifi-box"
className="flex h-[142px] shrink-0 items-center gap-5 rounded-3xl border-2 border-[#C87544]/70 bg-gradient-to-r from-[#24140D] via-[#1B100B] to-[#142220] px-7 py-4"
>
<div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#2DD4BF]/50 bg-[#102926]">
<svg
width="36"
height="36"
viewBox="0 0 24 24"
fill="none"
stroke="#5EEAD4"
strokeWidth="2.2"
strokeLinecap="round"
strokeLinejoin="round"
aria-hidden="true"
>
<path d="M5 12.55a11 11 0 0 1 14.08 0" />
<path d="M1.42 9a16 16 0 0 1 21.16 0" />
<path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
<line x1="12" y1="20" x2="12.01" y2="20" />
</svg>
</div>

<div className="flex min-w-0 flex-1 flex-col justify-center">
<span className="font-mono text-xs font-extrabold tracking-widest text-[#E3A074]">
{t.tvWifiHeading}
</span>
<div className="mt-2 flex flex-wrap items-baseline gap-x-7 gap-y-1">
{state.settings.wifiSsid.trim() && (
<div className="flex min-w-0 items-baseline gap-2.5">
<span className="font-mono text-sm font-bold text-[#B6947E]">
{t.tvWifiNameLabel}:
</span>
<span
data-testid="tv-wifi-ssid"
className="truncate font-mono text-2xl font-black text-[#F3E8DC]"
>
{state.settings.wifiSsid.trim()}
</span>
</div>
)}
{state.settings.wifiPassword.trim() && (
<div className="flex min-w-0 items-baseline gap-2.5">
<span className="font-mono text-sm font-bold text-[#B6947E]">
{t.tvWifiPassLabel}:
</span>
<span
data-testid="tv-wifi-pass"
className="truncate font-mono text-2xl font-black text-[#5EEAD4]"
>
{state.settings.wifiPassword.trim()}
</span>
</div>
)}
</div>
</div>
</div>
) : (
<div
aria-hidden="true"
data-testid="tv-wifi-empty"
className="h-[142px] shrink-0"
/>
)}
</section>
</main>
)}

{/* SCREEN 2: WAITING FOR DUEL OPPONENT */}
{state.status === 'WAITING_DUEL' && (
<main
data-testid="tv-waiting-duel"
className="relative z-20 flex flex-1 items-center justify-center gap-16 px-14 pb-10"
>
<div className="flex w-[640px] flex-col gap-6">
<h2 className="font-display text-5xl font-black text-[#F3E8DC]">
{t.waitingOpponentTitle}
</h2>
<p className="text-2xl text-[#D6B8A3]">
{t.waitingOpponentSub}
</p>

{/* player 1 purple ready plaque */}
<div className="flex items-center justify-between rounded-2xl border-2 border-[#A855F7] bg-[#26152B] px-7 py-6">
<div>
<div className="font-mono text-sm font-bold text-[#C084FC]">
PLAYER 1
</div>
<div className="mt-1 text-4xl font-black text-[#F3E8DC]">
{state.players[0]?.name}
</div>
</div>
<span className="font-mono text-2xl font-black text-[#5EEAD4]">
{t.playerJoined} ✓
</span>
</div>

{/* player 2 blue empty slot */}
<div className="flex items-center justify-between rounded-2xl border-2 border-dashed border-[#38BDF8]/70 bg-[#10202B]/80 px-7 py-6">
<div>
<div className="font-mono text-sm font-bold text-[#7DD3FC]">
PLAYER 2
</div>
<div className="mt-1 text-3xl font-bold text-[#7DD3FC]/85">
{t.choosing}
</div>
</div>
</div>
</div>

<div className="flex flex-col items-center rounded-3xl border-4 border-[#38BDF8] bg-[#16120F] p-8 shadow-[0_0_50px_rgba(56,189,248,0.28)]">
<div className="mb-4 font-mono text-lg font-black tracking-wider text-[#7DD3FC]">
{t.scanForDuelP2}
</div>
<div className="rounded-2xl bg-[#FAF6F0] p-3">
<QrCodeSvg
value={duelQrUrl}
size={340}
label={t.scanForDuelP2}
/>
</div>
</div>
</main>
)}

{/* SCREEN 3: ACTIVE GAMEPLAY (SOLO OR SYNC DUEL) */}
{state.status === 'PLAYING' && (
<main
data-testid="tv-playing-screen"
className="relative z-20 flex min-h-0 flex-1 flex-col justify-between px-12 pb-8"
>
{/* mode-specific scoreboard strip */}
{state.mode === 'solo' && state.players[0] ? (
<div className="flex items-center justify-between gap-6 rounded-2xl border-2 border-[#C87544]/55 bg-[#1D110C]/92 px-8 py-4">
<div className="flex items-center gap-6">
<div>
<div className="font-mono text-xs font-bold tracking-wider text-[#C084FC]">
{t.soloCardTitle}
</div>
<div className="text-3xl font-black text-[#F3E8DC]">
{state.players[0].name}
</div>
</div>

<div className="h-12 w-px bg-[#C87544]/35" />

<div>
<div className="font-mono text-xs font-bold tracking-wider text-[#B6947E]">
{t.safeScore}
</div>
<div
data-testid="tv-solo-score"
className="font-mono text-4xl font-black text-[#F3E8DC] tabular-nums"
>
{state.players[0].score.toLocaleString('uk-UA')}
</div>
</div>

<div className="h-12 w-px bg-[#C87544]/35" />

<div>
<div className="font-mono text-xs font-bold tracking-wider text-[#5EEAD4]">
{t.roundBank}
</div>
<div
data-testid="tv-solo-bank"
className="font-mono text-4xl font-black text-[#5EEAD4] tabular-nums"
>
+{state.roundBank}
</div>
</div>
</div>

{/* smooth 5-step bank ladder */}
<div className="flex items-center gap-2.5">
{SOLO_LADDER_TOTALS.map((stepVal, idx) => {
const reached = state.streak > idx;
const nextUp = state.streak === idx;
return (
<div
key={stepVal}
className={`rounded-xl border-2 px-4 py-2 font-mono text-xl font-black tabular-nums ${
reached
? 'border-[#2DD4BF] bg-[#14342F] text-[#5EEAD4]'
: nextUp
? 'border-[#C87544] bg-[#2D1A11] text-[#E3A074]'
: 'border-[#573422]/60 bg-[#150C08] text-[#7D5E4C]'
}`}
>
{stepVal}
</div>
);
})}
</div>
</div>
) : (
<div className="grid grid-cols-2 gap-6">
{state.players.map((p) => {
const serverAnsSec =
p.lockedIn && p.answeredAt !== null
? (
Math.max(0, p.answeredAt - state.turnStartedAt) /
1000
).toFixed(1)
: null;
const liveRoundSec = Math.min(
state.settings.turnTimerSec,
Math.max(
0,
(nowPerf - roundPerfRef.current.perfStart) / 1000
)
).toFixed(1);
const isLeading =
duelPlacing &&
firstLockedPlayer?.playerId === p.playerId &&
firstLockPerfRef.current.perfAt > 0;
const liveLead = isLeading
? calcDuelSpeedBonus(
Math.max(0, nowPerf - firstLockPerfRef.current.perfAt)
)
: { diffSec: 0, bonus: 0 };

return (
<div
key={p.playerId}
className="flex items-center justify-between rounded-2xl border-2 bg-[#1B110C]/92 px-8 py-4"
style={{ borderColor: p.color }}
>
<div>
<div
className="font-mono text-xs font-bold tracking-wider"
style={{ color: p.color }}
>
PLAYER {p.slot + 1}
</div>
<div className="text-3xl font-black text-[#F3E8DC]">
{p.name}
</div>
</div>

<div className="flex items-center gap-5">
{state.phase === 'PLACING' && (
<div className="flex flex-col items-end">
<span
className={`font-mono text-xl font-bold tabular-nums ${
p.lockedIn
? 'text-[#5EEAD4]'
: 'text-[#B6947E]'
}`}
>
{p.lockedIn
? `${t.lockedIn} ✓${
serverAnsSec !== null
? ` · ${serverAnsSec}${t.afkSecondsUnit}`
: ''
}`
: `${t.choosing} ${liveRoundSec}${t.afkSecondsUnit}`}
</span>
{isLeading && liveLead.diffSec >= 1 && (
<span
data-testid="tv-duel-live-lead"
className="mt-0.5 font-mono text-base font-black text-[#E3A074] tabular-nums"
>
⚡ {t.duelLeadLabel} {liveLead.diffSec}
{t.afkSecondsUnit} (+{liveLead.bonus})
</span>
)}
</div>
)}
<div
className="font-mono text-5xl font-black tabular-nums"
style={{ color: p.color }}
>
{p.score}
</div>
</div>
</div>
);
})}
</div>
)}

{/* center focal mystery card & steampunk odometer */}
<div className="my-3 flex flex-col items-center justify-center">
<div className="relative flex w-full max-w-[1380px] flex-col items-center rounded-3xl border-2 border-[#C87544]/80 bg-gradient-to-b from-[#2A1810]/96 to-[#170D09]/96 px-12 py-6 text-center shadow-[0_18px_50px_rgba(0,0,0,0.55)]">
<span
aria-hidden="true"
className="absolute left-4 top-4 h-2.5 w-2.5 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute right-4 top-4 h-2.5 w-2.5 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute bottom-4 left-4 h-2.5 w-2.5 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute bottom-4 right-4 h-2.5 w-2.5 rounded-full bg-[#C87544]"
/>

<h2 className="max-w-5xl font-display text-4xl font-black leading-tight text-[#F3E8DC]">
{activeCardTitle}
</h2>

<div className="mt-5 flex items-center justify-center gap-8">
{state.currentCard && (
<Odometer
targetYear={state.currentCard.year}
spinning={isRevealing}
revealed={isResult}
status={odoStatus}
/>
)}

{/* result callout right beside odometer */}
{state.phase === 'RESULT_SOLO_WIN' && state.soloReveal && (
<div className="text-left">
<div className="font-display text-4xl font-black text-[#5EEAD4]">
{t.correctBadge} +{state.soloReveal.baseStepPoints}
</div>
{state.soloReveal.precisionBonus > 0 && (
<div className="mt-1 font-mono text-2xl font-black text-[#E3A074]">
+{state.soloReveal.precisionBonus}{' '}
{t.precisionBonusTag} ({state.soloReveal.gapYears}р)
</div>
)}
{state.soloReveal.autoBanked && (
<div className="mt-1 text-xl font-bold text-[#C084FC]">
{t.autoBanked} (+{state.soloReveal.awardedPoints})
</div>
)}
</div>
)}

{state.phase === 'RESULT_SOLO_LOSS' && state.soloReveal && (
<div className="text-left">
{state.soloReveal.timedOut ? (
<NoAnswerStamp
lang={lang}
size="lg"
subText={
state.soloReveal.burnedPoints > 0
? `${t.bankBurned}: -${state.soloReveal.burnedPoints}`
: t.timeExpiredSub
}
/>
) : (
<>
<div className="font-display text-4xl font-black text-rose-400">
{t.missBadge}
</div>
{state.soloReveal.burnedPoints > 0 && (
<div className="mt-1 font-mono text-2xl font-bold text-rose-300">
{t.bankBurned}: -{state.soloReveal.burnedPoints}
</div>
)}
</>
)}
</div>
)}

{state.phase === 'RESULT_DUEL' && state.duelReveal && (
<div className="flex gap-5 text-left">
{state.duelReveal.outcomes.map((o) => (
<div
key={o.playerId}
data-testid={`duel-outcome-${o.playerId}`}
className="min-w-[170px] rounded-xl border-2 px-5 py-2.5"
style={{
borderColor: o.color,
backgroundColor: o.isCorrect
? 'rgba(20,52,47,0.85)'
: 'rgba(59,20,28,0.85)'
}}
>
<div className="flex items-baseline justify-between gap-3">
<span
className="text-base font-bold"
style={{ color: o.color }}
>
{o.name}
</span>
{o.answerTimeMs !== null && !o.timedOut && (
<span className="font-mono text-xs font-bold text-[#B6947E] tabular-nums">
{(o.answerTimeMs / 1000).toFixed(1)}
{t.afkSecondsUnit}
</span>
)}
</div>
{o.timedOut ? (
<div className="mt-1.5">
<NoAnswerStamp lang={lang} size="sm" />
</div>
) : (
<>
<div
className={`font-mono text-3xl font-black tabular-nums ${
o.isCorrect ? 'text-[#5EEAD4]' : 'text-rose-300'
}`}
>
{o.isCorrect ? `+${o.totalPoints}` : '+0'}
</div>
{o.isCorrect &&
(o.speedBonus > 0 ||
o.precisionBonus > 0 ||
o.streakBonus > 0) && (
<div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-xs font-bold tabular-nums">
{o.speedBonus > 0 && (
<span
data-testid="duel-speed-bonus"
className="text-[#E3A074]"
>
⚡ +{o.speedBonus} ({o.speedDiffSec}
{t.afkSecondsUnit})
</span>
)}
{o.precisionBonus > 0 && (
<span className="text-[#5EEAD4]">
+{o.precisionBonus} {t.narrowGapHint}
</span>
)}
{o.streakBonus > 0 && (
<span className="text-[#C084FC]">
+{o.streakBonus} {t.streakCol}
</span>
)}
</div>
)}
</>
)}
</div>
))}
</div>
)}
</div>

{isResult && activeCardFact && (
<p className="mt-4 max-w-4xl text-xl font-medium text-[#D6B8A3]">
{activeCardFact}
</p>
)}
</div>
</div>

{/* lower riveted copper timeline */}
<SteampunkTimeline
timeline={state.timeline}
mode={state.mode}
phase={state.phase}
players={state.players}
duelReveal={state.duelReveal}
lang={lang}
/>
</main>
)}

{/* SCREEN 4: RESULTS + AUTO-RETURN COUNTDOWN */}
{state.status === 'RESULTS' && (
<main
data-testid="tv-results-screen"
className="relative z-20 flex flex-1 flex-col items-center justify-center px-14 pb-10 text-center"
>
{state.mode === 'solo' && state.players[0] ? (
<div className="w-full max-w-4xl rounded-3xl border-4 border-[#C87544] bg-[#1C110C]/95 p-10 shadow-[0_0_70px_rgba(200,117,68,0.3)]">
{state.isNewRecord && (
<div className="mb-3 font-mono text-2xl font-black tracking-wider text-[#5EEAD4]">
{t.newRecordBadge}
</div>
)}
<h2 className="font-display text-5xl font-black text-[#F3E8DC]">
{state.players[0].name}
</h2>
<div className="mt-4 font-mono text-8xl font-black text-[#E3A074] tabular-nums">
{state.players[0].score.toLocaleString('uk-UA')}
</div>
{state.soloPlacementRank !== null && (
<div className="mt-3 text-3xl font-bold text-[#C084FC]">
{t.placedInTop} #{state.soloPlacementRank}
</div>
)}
<div className="mt-6 flex justify-center gap-12 font-mono text-2xl text-[#D6B8A3] tabular-nums">
<span>
✓ {state.players[0].hits} / {state.targetCards}
</span>
<span>
{t.streakCol}: ×{state.players[0].bestStreak}
</span>
</div>
</div>
) : (
<div className="w-full max-w-4xl rounded-3xl border-4 border-[#C87544] bg-[#1C110C]/95 p-10 shadow-[0_0_70px_rgba(200,117,68,0.3)]">
<div className="font-mono text-2xl font-bold tracking-wider text-[#E3A074]">
{t.duelWinnerTitle}
</div>
<h2
className="mt-3 font-display text-6xl font-black"
style={{
color:
state.winnerSlot !== null
? state.players[state.winnerSlot]?.color
: '#F3E8DC'
}}
>
{state.winnerSlot !== null
? state.players[state.winnerSlot]?.name
: ''}
</h2>

<div className="mt-8 grid grid-cols-2 gap-6">
{state.players.map((p) => (
<div
key={p.playerId}
className="rounded-2xl border-2 bg-[#140B08] p-6"
style={{ borderColor: p.color }}
>
<div
className="text-2xl font-bold"
style={{ color: p.color }}
>
{p.name}
</div>
<div className="mt-2 font-mono text-6xl font-black text-[#F3E8DC] tabular-nums">
{p.score}
</div>
</div>
))}
</div>
</div>
)}

{/* quiet auto-return countdown strip */}
<div className="mt-8 w-full max-w-xl">
<div className="mb-2 font-mono text-xl font-bold text-[#D6B8A3] tabular-nums">
{t.returningToMenu} {state.resultsSecondsLeft}
{t.afkSecondsUnit}
</div>
<div className="h-3 overflow-hidden rounded-full bg-[#2A1810]">
<div
className="h-full bg-[#C87544] transition-all duration-700 ease-linear"
style={{
width: `${Math.max(
0,
Math.min(
100,
(state.resultsSecondsLeft /
Math.max(1, state.settings.resultsReturnSec)) *
100
)
)}%`
}}
/>
</div>
</div>
</main>
)}

{/* banking-terminal afk overlay directly on tv cabinet */}
<AfkOverlay afk={state.afkWarning} lang={lang} />
</div>
</div>
</div>
);
}
