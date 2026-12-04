// smartphone qr player controller for solo and sync 1v1 duel
// remembers name and seen cards in localstorage and syncs with tv
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { getSlotBounds, SOLO_LADDER_TOTALS } from '../game/engine';
import { getCopy } from '../game/i18n';
import { ArcadeMode, ArcadeState } from '../game/types';
import {
clearSavedSeat,
joinArcadeSession,
loadLocalProfile,
loadSavedSeat,
reattachArcadeSession,
saveActiveSeat,
saveLocalProfile,
sendPlayerAction
} from '../utils/sync';
import { AfkOverlay } from './AfkOverlay';
import { PurpleFoxMark } from './FoxLogo';
import { NoAnswerStamp } from './NoAnswerStamp';

interface PlayerViewProps {
state: ArcadeState;
}

export function PlayerView({ state }: PlayerViewProps) {
const lang = state.settings.lang;
const t = getCopy(lang);

const urlParams = useMemo(() => {
const sp = new URLSearchParams(window.location.search);
const rawMode = sp.get('mode');
const mode: ArcadeMode = rawMode === 'duel' ? 'duel' : 'solo';
const token = (sp.get('t') || '').trim();
const sim = (sp.get('sim') || '').trim();
return { mode, token, sim };
}, []);

const [profile, setProfile] = useState(() =>
loadLocalProfile(urlParams.sim)
);
const [nameInput, setNameInput] = useState(
() => loadLocalProfile(urlParams.sim).name
);
const [seatToken, setSeatToken] = useState<string | null>(null);
const [checkingSeat, setCheckingSeat] = useState(true);
const [lockReason, setLockReason] = useState<
'none' | 'expired' | 'busy'
>('none');
const [submitting, setSubmitting] = useState(false);
const recordedResultRef = useRef<number>(0);

// auto-restore active seat on page reload or phone wake
useEffect(() => {
let active = true;
const saved = loadSavedSeat(urlParams.sim);
if (!saved || saved.playerId !== profile.playerId) {
setCheckingSeat(false);
return;
}
reattachArcadeSession({
seatToken: saved.seatToken,
playerId: saved.playerId
})
.then((res) => {
if (!active) return;
if (res.ok && res.seatToken) {
setSeatToken(res.seatToken);
setLockReason('none');
if (res.seenIds && res.seenIds.length > 0) {
const next = { ...profile, seenIds: res.seenIds };
setProfile(next);
saveLocalProfile(next, urlParams.sim);
}
} else {
clearSavedSeat(urlParams.sim);
}
setCheckingSeat(false);
})
.catch(() => {
if (active) setCheckingSeat(false);
});
return () => {
active = false;
};
}, []);

const myPlayer = useMemo(() => {
if (!seatToken) return null;
return (
state.players.find((p) => p.playerId === profile.playerId) ||
null
);
}, [seatToken, state.players, profile.playerId]);

// detect when session ended or rotated while player was away
useEffect(() => {
if (seatToken && !myPlayer && state.version > 1) {
setSeatToken(null);
clearSavedSeat(urlParams.sim);
setLockReason('expired');
}
}, [seatToken, myPlayer, state.version, urlParams.sim]);

// save personal best score to localstorage once match ends
useEffect(() => {
if (
state.status === 'RESULTS' &&
myPlayer &&
recordedResultRef.current !== state.startedAt
) {
recordedResultRef.current = state.startedAt;
const next = {
...profile,
bestScore: Math.max(profile.bestScore, myPlayer.score),
gamesPlayed: profile.gamesPlayed + 1,
lastPlayedAt: Date.now()
};
setProfile(next);
saveLocalProfile(next, urlParams.sim);
}
}, [state.status, state.startedAt, myPlayer, profile, urlParams.sim]);

// validate qr token before joining
const preJoinCheck = useMemo(() => {
if (checkingSeat) return 'checking';
if (seatToken) return 'seated';
if (lockReason === 'expired') return 'expired';
if (lockReason === 'busy') return 'busy';

const expected =
urlParams.mode === 'solo'
? state.soloToken
: state.duelToken;

if (!urlParams.token || urlParams.token !== expected) {
return 'expired';
}
// allow same playerId to re-enter active game smoothly
const alreadyInGame = state.players.some(
(p) => p.playerId === profile.playerId
);
if (alreadyInGame && state.mode === urlParams.mode) {
return 'ready';
}
if (urlParams.mode === 'solo' && state.status !== 'ATTRACT') {
return 'busy';
}
if (urlParams.mode === 'duel') {
const okDuel =
state.status === 'ATTRACT' ||
(state.status === 'WAITING_DUEL' &&
state.mode === 'duel' &&
state.players.length < 2);
if (!okDuel) return 'busy';
}
return 'ready';
}, [
checkingSeat,
seatToken,
lockReason,
urlParams.mode,
urlParams.token,
state.soloToken,
state.duelToken,
state.status,
state.mode,
state.players,
profile.playerId
]);

async function handleJoin(e: FormEvent): Promise<void> {
e.preventDefault();
const trimmed = nameInput.trim();
if (!trimmed || submitting) return;
setSubmitting(true);

const res = await joinArcadeSession({
mode: urlParams.mode,
token: urlParams.token,
playerId: profile.playerId,
name: trimmed,
seenIds: profile.seenIds
});

setSubmitting(false);

if (!res.ok || !res.seatToken) {
setLockReason(res.error === 'busy' ? 'busy' : 'expired');
return;
}

const nextProfile = {
...profile,
playerId: res.playerId || profile.playerId,
name: trimmed,
seenIds: res.seenIds || profile.seenIds,
lastPlayedAt: Date.now()
};
setProfile(nextProfile);
saveLocalProfile(nextProfile, urlParams.sim);
saveActiveSeat(
{
seatToken: res.seatToken,
playerId: nextProfile.playerId,
mode: urlParams.mode,
savedAt: Date.now()
},
urlParams.sim
);
setSeatToken(res.seatToken);
setLockReason('none');
}

async function runAction(
action: Record<string, unknown>
): Promise<void> {
if (!seatToken) return;
const res = await sendPlayerAction({ seatToken, action });
if (!res.ok) {
setSeatToken(null);
clearSavedSeat(urlParams.sim);
setLockReason('expired');
return;
}
if (res.seenIds && res.seenIds.length > 0) {
const next = { ...profile, seenIds: res.seenIds };
setProfile(next);
saveLocalProfile(next, urlParams.sim);
}
}

const bounds = useMemo(
() => getSlotBounds(state.timeline),
[state.timeline]
);

const cardTitle = state.currentCard
? lang === 'en'
? state.currentCard.title_en
: state.currentCard.title_uk
: '';

const accent = myPlayer?.color ||
(urlParams.mode === 'duel' ? '#38BDF8' : '#A855F7');

// BRIEF SEAT REATTACH CHECK ON RELOAD
if (preJoinCheck === 'checking') {
return (
<div className="flex min-h-screen items-center justify-center bg-[#120A07] text-[#E3A074]">
<PurpleFoxMark size={76} />
</div>
);
}

// LOCKED / EXPIRED / BUSY SCREEN
if (preJoinCheck === 'expired' || preJoinCheck === 'busy') {
const isBusy = preJoinCheck === 'busy';
return (
<div
data-testid="player-locked-screen"
className="flex min-h-screen flex-col items-center justify-center bg-[#120A07] px-5 py-10 text-center text-[#F3E8DC]"
>
<PurpleFoxMark size={92} />
<div className="mt-6 w-full max-w-md rounded-3xl border-2 border-[#C87544]/75 bg-[#1D110C] p-7">
<h1 className="font-display text-2xl font-black text-[#E3A074]">
{isBusy ? t.cabinetBusyTitle : t.sessionExpiredTitle}
</h1>
<p className="mt-3 text-base leading-relaxed text-[#D6B8A3]">
{isBusy ? t.cabinetBusyBody : t.sessionExpiredBody}
</p>
<div className="mt-6 rounded-xl border border-[#C87544]/40 bg-[#140B08] px-4 py-3 font-mono text-xs font-bold text-[#B6947E]">
{t.rescanHint}
</div>
</div>
</div>
);
}

// NAME ENTRY / JOIN SCREEN
if (!seatToken || !myPlayer) {
return (
<div
data-testid="player-join-screen"
className="flex min-h-screen flex-col items-center justify-center bg-[#120A07] px-5 py-8 text-[#F3E8DC]"
>
<div className="w-full max-w-md rounded-3xl border-2 border-[#C87544]/75 bg-[#1D110C] p-6 shadow-[0_14px_40px_rgba(0,0,0,0.5)]">
<div className="flex items-center gap-3">
<PurpleFoxMark size={64} />
<div>
<div className="font-mono text-xs font-bold tracking-wider text-[#E3A074]">
{t.appTitle}
</div>
<h1 className="font-display text-2xl font-black text-[#F3E8DC]">
{urlParams.mode === 'duel'
? t.joinTitleDuel
: t.joinTitleSolo}
</h1>
</div>
</div>

<form onSubmit={handleJoin} className="mt-6 space-y-4">
<div>
<label
htmlFor="player-name-input"
className="block text-sm font-bold text-[#D6B8A3]"
>
{t.yourNameLabel}
</label>
<input
id="player-name-input"
data-testid="player-name-input"
type="text"
maxLength={24}
required
value={nameInput}
onChange={(e) => setNameInput(e.target.value)}
placeholder={t.yourNamePlaceholder}
className="mt-2 w-full min-h-[52px] rounded-2xl border-2 border-[#C87544]/65 bg-[#110906] px-4 text-lg font-bold text-[#F3E8DC] outline-none focus:border-[#2DD4BF]"
/>
</div>

{state.recentNames.length > 0 && (
<div>
<div className="text-xs font-semibold text-[#B6947E]">
{t.recentPlayersHint}
</div>
<div className="mt-2 flex flex-wrap gap-2">
{state.recentNames.slice(0, 6).map((rn) => (
<button
key={rn}
type="button"
onClick={() => setNameInput(rn)}
className="min-h-[40px] rounded-xl border border-[#C87544]/50 bg-[#281710] px-3.5 text-sm font-bold text-[#F3E8DC] active:scale-95"
>
{rn}
</button>
))}
</div>
</div>
)}

<button
type="submit"
data-testid="player-join-btn"
disabled={submitting || !nameInput.trim()}
className="w-full min-h-[56px] rounded-2xl border-2 px-5 text-lg font-black text-white transition-transform active:scale-95 disabled:opacity-50"
style={{
backgroundColor: accent,
borderColor: '#F3E8DC'
}}
>
{urlParams.mode === 'duel'
? t.joinDuelBtn
: t.startSoloBtn}
</button>
</form>
</div>
</div>
);
}

// ACTIVE GAMEPLAY CONTROLLER ON SMARTPHONE
return (
<div
data-testid="player-controller"
className="flex min-h-screen flex-col bg-[#120A07] text-[#F3E8DC]"
>
{/* compact top player bar (<= 15% mobile height) */}
<header
className="flex items-center justify-between border-b-2 bg-[#1D110C] px-4 py-3"
style={{ borderColor: accent }}
>
<div className="min-w-0">
<div
className="font-mono text-xs font-bold truncate"
style={{ color: accent }}
>
{myPlayer.name}
</div>
<div className="font-mono text-xs text-[#B6947E] tabular-nums">
{t.cardProgress}{' '}
{Math.min(
state.cardsPlayed +
(state.phase === 'PLACING' || state.phase === 'REVEALING'
? 1
: 0),
state.targetCards
)}{' '}
/ {state.targetCards}
</div>
</div>

<div className="flex items-center gap-4 font-mono tabular-nums">
{state.mode === 'solo' && (
<div className="text-right">
<div className="text-[10px] font-bold text-[#5EEAD4]">
{t.roundBank}
</div>
<div className="text-lg font-black text-[#5EEAD4]">
+{state.roundBank}
</div>
</div>
)}
<div className="text-right">
<div className="text-[10px] font-bold text-[#B6947E]">
{t.safeScore}
</div>
<div
data-testid="player-score"
className="text-xl font-black text-[#F3E8DC]"
>
{myPlayer.score}
</div>
</div>
</div>
</header>

<main className="flex flex-1 flex-col justify-between gap-4 px-4 py-4">
{/* WAITING FOR DUEL OPPONENT */}
{state.status === 'WAITING_DUEL' && (
<div className="my-auto rounded-3xl border-2 border-[#38BDF8]/65 bg-[#181210] p-6 text-center">
<h2 className="font-display text-2xl font-black text-[#F3E8DC]">
{t.waitingOpponentTitle}
</h2>
<p className="mt-2 text-base text-[#D6B8A3]">
{t.waitingOpponentSub}
</p>
</div>
)}

{/* PLACING CARD PHASE */}
{state.status === 'PLAYING' &&
(state.phase === 'PLACING' || state.phase === 'REVEALING') && (
<>
<div className="rounded-2xl border-2 border-[#C87544]/70 bg-[#21130D] p-4">
{/* 25-second brass decision timer strip on phone */}
{state.phase === 'PLACING' && (
<div
data-testid="phone-turn-timer"
className="mb-3 flex items-center gap-3"
>
<div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#120A07]">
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
<span
className={`font-mono text-base font-black tabular-nums ${
state.turnSecondsLeft <= 5
? 'text-[#FDA4AF] animate-timer-urgent'
: 'text-[#E3A074]'
}`}
>
{String(state.turnSecondsLeft).padStart(2, '0')}
{t.afkSecondsUnit}
</span>
</div>
)}
<h2 className="font-display text-xl font-black leading-snug text-[#F3E8DC]">
{cardTitle}
</h2>
{state.mode === 'solo' && (
<div className="mt-2 flex items-center gap-1.5 font-mono text-xs tabular-nums">
{SOLO_LADDER_TOTALS.map((v, i) => (
<span
key={v}
className={`rounded-md px-2 py-0.5 font-bold ${
state.streak > i
? 'bg-[#14342F] text-[#5EEAD4]'
: state.streak === i
? 'bg-[#361F13] text-[#E3A074]'
: 'text-[#6D5040]'
}`}
>
{v}
</span>
))}
</div>
)}
</div>

{/* duel waiting after lock-in */}
{state.mode === 'duel' && myPlayer.lockedIn ? (
<div
data-testid="duel-locked-banner"
className="my-auto rounded-2xl border-2 border-[#2DD4BF]/75 bg-[#122D28] p-6 text-center"
>
<div className="font-display text-2xl font-black text-[#5EEAD4]">
{t.lockedIn} ✓
</div>
<p className="mt-2 text-base text-[#D6B8A3]">
{t.waitingOtherPlayer}
</p>
</div>
) : (
<>
{/* slot picker buttons */}
<div className="flex flex-col gap-2.5">
{bounds.map((slot) => {
const active = myPlayer.selectedSlot === slot.index;
const labelText =
slot.minYear === null && slot.maxYear !== null
? `${t.beforeAll} ${slot.maxYear}`
: slot.minYear !== null && slot.maxYear === null
? `${t.afterAll} ${slot.minYear}`
: `${slot.minYear} — ${slot.maxYear}`;

return (
<button
key={slot.index}
type="button"
data-testid={`phone-slot-${slot.index}`}
disabled={state.phase === 'REVEALING'}
onClick={() =>
runAction({
type: 'select_slot',
slot: slot.index
})
}
className={`flex min-h-[54px] w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition-transform active:scale-[0.98] ${
active
? 'border-[#2DD4BF] bg-[#16332E] text-[#F3E8DC]'
: 'border-[#C87544]/50 bg-[#1B100B] text-[#E5D2C3]'
}`}
>
<div className="flex items-center gap-3">
<span
className={`flex h-9 w-9 items-center justify-center rounded-xl font-mono text-lg font-black tabular-nums ${
active
? 'bg-[#2DD4BF] text-[#091816]'
: 'bg-[#2D1A11] text-[#E3A074]'
}`}
>
{slot.index + 1}
</span>
<span className="font-mono text-lg font-black tabular-nums">
{labelText}
</span>
</div>
{slot.precisionBonus > 0 && (
<span className="font-mono text-xs font-bold text-[#5EEAD4] tabular-nums">
+{slot.precisionBonus} {t.narrowGapHint}
</span>
)}
</button>
);
})}
</div>

{/* primary thumb-zone confirm cta */}
<div className="pt-2">
<button
type="button"
data-testid="phone-confirm-btn"
disabled={
myPlayer.selectedSlot === null ||
state.phase === 'REVEALING'
}
onClick={() => runAction({ type: 'confirm_slot' })}
className="w-full min-h-[58px] rounded-2xl border-2 border-[#5EEAD4] bg-[#155248] px-5 text-xl font-black text-[#F3E8DC] transition-transform active:scale-95 disabled:opacity-40"
>
{state.mode === 'duel'
? t.lockChoiceBtn
: t.confirmSlotBtn}
</button>
</div>
</>
)}
</>
)}

{/* SOLO WIN / LOSS RESULT CONTROLS */}
{state.status === 'PLAYING' &&
state.mode === 'solo' &&
(state.phase === 'RESULT_SOLO_WIN' ||
state.phase === 'RESULT_SOLO_LOSS') &&
state.soloReveal && (
<div className="my-auto flex flex-col gap-4">
<div
className={`rounded-3xl border-2 p-6 text-center ${
state.soloReveal.isCorrect
? 'border-[#2DD4BF] bg-[#122D28]'
: 'border-rose-400 bg-[#2E1318]'
}`}
>
<div className="font-mono text-5xl font-black text-[#F3E8DC] tabular-nums">
{state.soloReveal.event.year}
</div>
{state.soloReveal.timedOut ? (
<div className="mt-4 flex justify-center">
<NoAnswerStamp lang={lang} size="md" />
</div>
) : (
<div
className={`mt-2 font-display text-2xl font-black ${
state.soloReveal.isCorrect
? 'text-[#5EEAD4]'
: 'text-rose-300'
}`}
>
{state.soloReveal.isCorrect
? `${t.correctBadge} +${
state.soloReveal.baseStepPoints +
state.soloReveal.precisionBonus
}`
: t.missBadge}
</div>
)}
{state.soloReveal.autoBanked && (
<div className="mt-2 font-bold text-[#C084FC]">
{t.autoBanked}
</div>
)}
</div>

{state.phase === 'RESULT_SOLO_WIN' &&
state.roundBank > 0 &&
state.cardsPlayed < state.targetCards ? (
<div className="grid grid-cols-1 gap-3">
<button
type="button"
data-testid="phone-bank-btn"
onClick={() => runAction({ type: 'solo_bank' })}
className="w-full min-h-[58px] rounded-2xl border-2 border-[#5EEAD4] bg-[#155248] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{t.bankNowBtn} (+{state.roundBank})
</button>
<button
type="button"
data-testid="phone-risk-btn"
onClick={() => runAction({ type: 'solo_continue' })}
className="w-full min-h-[58px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{t.riskNextBtn}
</button>
</div>
) : (
<button
type="button"
data-testid="phone-next-btn"
onClick={() => runAction({ type: 'solo_continue' })}
className="w-full min-h-[58px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{t.nextCardBtn}
</button>
)}
</div>
)}

{/* DUEL RESULT CONTROLS */}
{state.status === 'PLAYING' &&
state.mode === 'duel' &&
state.phase === 'RESULT_DUEL' &&
state.duelReveal && (
<div className="my-auto flex flex-col gap-4">
{(() => {
const mine = state.duelReveal.outcomes.find(
(o) => o.playerId === myPlayer.playerId
);
return (
<div
className={`rounded-3xl border-2 p-6 text-center ${
mine?.isCorrect
? 'border-[#2DD4BF] bg-[#122D28]'
: 'border-rose-400 bg-[#2E1318]'
}`}
>
<div className="font-mono text-5xl font-black text-[#F3E8DC] tabular-nums">
{state.duelReveal.event.year}
</div>
{mine?.timedOut ? (
<div className="mt-4 flex justify-center">
<NoAnswerStamp lang={lang} size="md" />
</div>
) : (
<div
className={`mt-2 font-display text-2xl font-black ${
mine?.isCorrect
? 'text-[#5EEAD4]'
: 'text-rose-300'
}`}
>
{mine?.isCorrect
? `${t.correctBadge} +${mine.totalPoints}`
: t.missBadge}
</div>
)}
</div>
);
})()}

<button
type="button"
data-testid="phone-duel-next-btn"
disabled={myPlayer.readyNext}
onClick={() => runAction({ type: 'duel_ready_next' })}
className="w-full min-h-[56px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95 disabled:opacity-50"
>
{myPlayer.readyNext ? t.lockedIn : t.nextCardBtn}
</button>
</div>
)}

{/* RESULTS SCREEN ON PHONE */}
{state.status === 'RESULTS' && (
<div className="my-auto flex flex-col gap-4 text-center">
<div className="rounded-3xl border-2 border-[#C87544] bg-[#1D110C] p-6">
<div className="font-mono text-sm font-bold text-[#E3A074]">
{state.mode === 'solo'
? t.soloCardTitle
: t.duelWinnerTitle}
</div>
<div className="mt-3 font-mono text-6xl font-black text-[#F3E8DC] tabular-nums">
{myPlayer.score}
</div>
{state.mode === 'solo' && state.soloPlacementRank && (
<div className="mt-2 text-xl font-bold text-[#C084FC]">
{t.placedInTop} #{state.soloPlacementRank}
</div>
)}
</div>

<button
type="button"
data-testid="phone-finish-btn"
onClick={() => runAction({ type: 'finish_now' })}
className="w-full min-h-[56px] rounded-2xl border-2 border-[#C87544] bg-[#2D1A11] text-lg font-black text-[#F3E8DC] active:scale-95"
>
{t.finishNowBtn} ({state.resultsSecondsLeft}
{t.afkSecondsUnit})
</button>
</div>
)}
</main>

{/* banking-terminal afk prompt mirrored on player's smartphone */}
<AfkOverlay
afk={state.afkWarning}
lang={lang}
interactive={true}
onConfirm={() => runAction({ type: 'heartbeat' })}
/>
</div>
);
}
