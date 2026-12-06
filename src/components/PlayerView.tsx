// ultra-minimalist smartphone remote for solo and sync 1v1 duel
// keeps eyes on tv: only numbered slot pads and action buttons
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { getSlotBounds } from '../game/engine';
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

export interface PlayerLaunchParams {
mode: ArcadeMode;
token: string;
sim: string;
}

interface PlayerViewProps {
state: ArcadeState;
loaded: boolean;
onSyncState: (next: ArcadeState) => void;
overrideParams?: PlayerLaunchParams;
embedded?: boolean;
}

export function PlayerView({
state,
loaded,
onSyncState,
overrideParams,
embedded = false
}: PlayerViewProps) {
const lang = state.settings.lang;
const t = getCopy(lang);

const urlParams = useMemo<PlayerLaunchParams>(() => {
if (overrideParams) return overrideParams;
const sp = new URLSearchParams(window.location.search);
const rawMode = sp.get('mode');
const mode: ArcadeMode = rawMode === 'duel' ? 'duel' : 'solo';
const token = (sp.get('t') || '').trim();
const sim = (sp.get('sim') || '').trim();
return { mode, token, sim };
}, [
overrideParams?.mode,
overrideParams?.token,
overrideParams?.sim
]);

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
const autoJoinKeyRef = useRef<string>('');
const savedName = profile.name.trim();

// auto-restore active seat on page reload with 3.5s safety guard
useEffect(() => {
let active = true;
const saved = loadSavedSeat(urlParams.sim);
if (!saved || saved.playerId !== profile.playerId) {
setCheckingSeat(false);
return;
}
const guard = setTimeout(() => {
if (active) setCheckingSeat(false);
}, 3500);
reattachArcadeSession({
seatToken: saved.seatToken,
playerId: saved.playerId
})
.then((res) => {
if (!active) return;
clearTimeout(guard);
if (res.ok && res.seatToken) {
if (res.state) onSyncState(res.state);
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
clearTimeout(guard);
if (active) setCheckingSeat(false);
});
return () => {
active = false;
clearTimeout(guard);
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
if (seatToken && !myPlayer && loaded && state.version > 1) {
setSeatToken(null);
clearSavedSeat(urlParams.sim);
setLockReason('expired');
}
}, [seatToken, myPlayer, loaded, state.version, urlParams.sim]);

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

// validate qr token only after first live state arrives
const preJoinCheck = useMemo(() => {
if (checkingSeat || !loaded) return 'checking';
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
loaded,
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

// submit join request and save locked profile locally
// shared by first-time form and returning auto-join
async function submitJoin(rawName: string): Promise<void> {
const trimmed = rawName.trim();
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
if (res.state) onSyncState(res.state);
setSeatToken(res.seatToken);
setLockReason('none');
}

// skip name prompt when browser already remembers player
// runs once per scanned qr token so returning scan starts fast
useEffect(() => {
if (
preJoinCheck !== 'ready' ||
seatToken ||
submitting ||
!savedName
) {
return;
}
const key = `${urlParams.mode}:${urlParams.token}`;
if (autoJoinKeyRef.current === key) return;
autoJoinKeyRef.current = key;
submitJoin(savedName);
}, [
preJoinCheck,
seatToken,
submitting,
savedName,
urlParams.mode,
urlParams.token
]);

async function handleJoin(e: FormEvent): Promise<void> {
e.preventDefault();
await submitJoin(savedName || nameInput);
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
if (res.state) {
onSyncState(res.state);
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

const accent = myPlayer?.color ||
(urlParams.mode === 'duel' ? '#38BDF8' : '#A855F7');

const shellHeight = embedded ? 'min-h-full h-full' : 'min-h-[100dvh]';

// BRIEF SEAT REATTACH CHECK ON RELOAD
if (preJoinCheck === 'checking') {
return (
<div
className={`flex ${shellHeight} items-center justify-center bg-[#120A07] text-[#E3A074]`}
>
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
className={`flex ${shellHeight} flex-col items-center justify-center bg-[#120A07] px-5 py-8 text-center text-[#F3E8DC]`}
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

// NAME ENTRY (FIRST VISIT ONLY) OR LOCKED AUTO-JOIN CARD
if (!seatToken || !myPlayer) {
return (
<div
data-testid="player-join-screen"
className={`flex ${shellHeight} flex-col items-center justify-center bg-[#120A07] px-5 py-6 text-[#F3E8DC]`}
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

{savedName ? (
<div className="mt-6 space-y-4">
<div
data-testid="player-saved-name"
className="rounded-2xl border-2 border-[#C87544]/55 bg-[#110906] px-4 py-3.5 text-center text-xl font-black text-[#F3E8DC]"
>
{savedName}
</div>
<button
type="button"
data-testid="player-join-btn"
disabled={submitting}
onClick={() => submitJoin(savedName)}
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
</div>
) : (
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
autoComplete="off"
value={nameInput}
onChange={(e) => setNameInput(e.target.value)}
className="mt-2 w-full min-h-[52px] rounded-2xl border-2 border-[#C87544]/65 bg-[#110906] px-4 text-lg font-bold text-[#F3E8DC] outline-none focus:border-[#2DD4BF]"
/>
</div>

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
)}
</div>
</div>
);
}

// ULTRA-MINIMALIST REMOTE: ZERO TEXT CLUTTER, EYES ON TV
return (
<div
data-testid="player-controller"
className={`relative flex ${shellHeight} flex-col bg-[#120A07] text-[#F3E8DC]`}
>
{/* whisper-thin player identity bar */}
<header
className="flex items-center justify-between border-b bg-[#180E0A] px-4 py-2.5"
style={{ borderColor: `${accent}88` }}
>
<div className="flex min-w-0 items-center gap-2.5">
<span
aria-hidden="true"
className="h-3 w-3 shrink-0 rounded-full"
style={{ backgroundColor: accent }}
/>
<span className="truncate font-mono text-sm font-black tracking-wide text-[#F3E8DC]">
{myPlayer.name}
</span>
</div>
<span className="font-mono text-[11px] font-bold tracking-wider text-[#9E7C67]">
{t.appTitle}
</span>
</header>

<main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-4 px-4 pt-5 pb-12">
{/* WAITING FOR DUEL OPPONENT */}
{state.status === 'WAITING_DUEL' && (
<div className="my-auto rounded-3xl border-2 border-[#38BDF8]/65 bg-[#161210] p-7 text-center">
<div className="font-display text-2xl font-black text-[#F3E8DC]">
{t.waitingOpponentTitle}
</div>
<div className="mt-2 font-mono text-xs font-bold text-[#7DD3FC]">
{t.lookAtTv}
</div>
</div>
)}

{/* REVEALING ODOMETER ON TV */}
{state.status === 'PLAYING' && state.phase === 'REVEALING' && (
<div
data-testid="phone-look-tv"
className="my-auto rounded-3xl border-2 border-[#C87544]/75 bg-[#1D110C] p-8 text-center"
>
<div className="font-display text-2xl font-black text-[#E3A074]">
{t.lookAtTv}
</div>
</div>
)}

{/* PLACING: NUMBERED SLOT PADS ONLY (QUESTION & DATES LIVE ON TV) */}
{state.status === 'PLAYING' && state.phase === 'PLACING' && (
<>
{state.mode === 'duel' && myPlayer.lockedIn ? (
<div
data-testid="duel-locked-banner"
className="my-auto rounded-3xl border-2 border-[#2DD4BF]/75 bg-[#122D28] p-8 text-center"
>
<div className="font-display text-3xl font-black text-[#5EEAD4]">
{t.lockedIn} ✓
</div>
<div className="mt-2 font-mono text-xs font-bold text-[#D6B8A3]">
{t.lookAtTv}
</div>
</div>
) : (
<>
<div className="text-center font-mono text-xs font-bold tracking-wider text-[#B6947E]">
{t.pickSlotOnTv}
</div>

{/* big tactile numbered slot grid matching tv cogwheels */}
<div
className={`my-auto grid gap-3 ${
bounds.length <= 2
? 'grid-cols-2'
: bounds.length <= 4
? 'grid-cols-2'
: 'grid-cols-3'
}`}
>
{bounds.map((slot) => {
const active = myPlayer.selectedSlot === slot.index;
return (
<button
key={slot.index}
type="button"
data-testid={`phone-slot-${slot.index}`}
aria-label={`${t.slotLabel} ${slot.index + 1}`}
aria-pressed={active}
onClick={() =>
runAction({
type: 'select_slot',
slot: slot.index
})
}
className={`flex min-h-[88px] flex-col items-center justify-center rounded-2xl border-2 font-mono transition-transform active:scale-95 ${
active
? 'border-[#2DD4BF] bg-[#163832] text-[#5EEAD4] shadow-[0_0_24px_rgba(45,212,191,0.3)]'
: 'border-[#C87544]/55 bg-[#1B100B] text-[#F3E8DC]'
}`}
>
<span className="text-4xl font-black tabular-nums">
{slot.index + 1}
</span>
</button>
);
})}
</div>

{/* primary thumb-zone confirm cta */}
<button
type="button"
data-testid="phone-confirm-btn"
disabled={myPlayer.selectedSlot === null}
onClick={() => runAction({ type: 'confirm_slot' })}
className="w-full min-h-[62px] rounded-2xl border-2 border-[#5EEAD4] bg-[#155248] px-5 text-xl font-black text-[#F3E8DC] transition-transform active:scale-95 disabled:opacity-35"
>
{state.mode === 'duel'
? t.lockChoiceBtn
: t.confirmSlotBtn}
</button>
</>
)}
</>
)}

{/* SOLO RESULT: ACTION BUTTONS ONLY (YEAR & MATH LIVE ON TV) */}
{state.status === 'PLAYING' &&
state.mode === 'solo' &&
(state.phase === 'RESULT_SOLO_WIN' ||
state.phase === 'RESULT_SOLO_LOSS') && (
<div className="my-auto flex flex-col gap-4">
<div className="text-center font-mono text-sm font-bold text-[#D6B8A3]">
{t.resultsOnTv}
</div>

{state.phase === 'RESULT_SOLO_WIN' &&
state.roundBank > 0 &&
state.cardsPlayed < state.targetCards ? (
<div className="flex flex-col gap-3">
<button
type="button"
data-testid="phone-bank-btn"
onClick={() => runAction({ type: 'solo_bank' })}
className="w-full min-h-[64px] rounded-2xl border-2 border-[#5EEAD4] bg-[#155248] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{t.bankNowBtn} (+{state.roundBank}) ·{' '}
{state.decisionSecondsLeft}
{t.afkSecondsUnit}
</button>
<button
type="button"
data-testid="phone-risk-btn"
onClick={() => runAction({ type: 'solo_continue' })}
className="w-full min-h-[64px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{t.riskNextBtn}
</button>
</div>
) : (
<button
type="button"
data-testid="phone-next-btn"
onClick={() => runAction({ type: 'solo_continue' })}
className="w-full min-h-[64px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95"
>
{state.cardsPlayed >= state.targetCards
? t.summaryBtn
: `${t.nextCardBtn} · ${state.decisionSecondsLeft}${t.afkSecondsUnit}`}
</button>
)}
</div>
)}

{/* DUEL RESULT: NEXT BUTTON ONLY (DETAILS LIVE ON TV) */}
{state.status === 'PLAYING' &&
state.mode === 'duel' &&
state.phase === 'RESULT_DUEL' && (
<div className="my-auto flex flex-col gap-4">
<div className="text-center font-mono text-sm font-bold text-[#D6B8A3]">
{t.resultsOnTv}
</div>
<button
type="button"
data-testid="phone-duel-next-btn"
disabled={myPlayer.readyNext}
onClick={() => runAction({ type: 'duel_ready_next' })}
className="w-full min-h-[64px] rounded-2xl border-2 border-[#C87544] bg-[#361D12] text-xl font-black text-[#F3E8DC] active:scale-95 disabled:opacity-50"
>
{myPlayer.readyNext ? `${t.lockedIn} ✓` : t.nextCardBtn}
</button>
</div>
)}

{/* FINAL RESULTS: SUMMARY LIVES ON TV, REMOTE HAS FINISH BUTTON */}
{state.status === 'RESULTS' && (
<div className="my-auto flex flex-col gap-4 text-center">
<div className="font-display text-2xl font-black text-[#E3A074]">
{t.lookAtTv}
</div>
<button
type="button"
data-testid="phone-finish-btn"
onClick={() => runAction({ type: 'finish_now' })}
className="w-full min-h-[60px] rounded-2xl border-2 border-[#C87544] bg-[#2D1A11] text-lg font-black text-[#F3E8DC] active:scale-95"
>
{t.finishNowBtn}
</button>
</div>
)}
</main>

{/* banking-terminal afk prompt mirrored on player's smartphone */}
<AfkOverlay
afk={state.afkWarning}
lang={lang}
interactive={true}
contained={embedded}
onConfirm={() => runAction({ type: 'heartbeat' })}
/>
</div>
);
}
