// pure state machine and math engine for chronograph qr arcade
// handles solo 15-card bank, sync 1v1 duel, top-15 records, and afk
import { BUILTIN_EVENTS } from './packs';
import {
ALL_CARD_CATEGORIES,
ArcadePlayer,
ArcadeState,
CardCategory,
ChronoEvent,
DuelPlayerOutcome,
EngineAction,
LeaderboardEntry,
RemotePackMeta,
SlotBounds,
SoundCue,
TimelineCard
} from './types';

export const SOLO_STEP_DELTAS = [100, 130, 170, 220, 280];
export const SOLO_LADDER_TOTALS = [100, 230, 400, 620, 900];
export const SOLO_MAX_CARDS = 15;
export const DUEL_BASE_CARDS = 10;
export const DUEL_OVERTIME_STEP = 5;
export const DUEL_MAX_TIMELINE = 6;
export const MAX_LEADERBOARD = 15;
export const DEFAULT_TURN_TIMER_SEC = 25;
// fibonacci speed bonus per full second gap
// capped at 55 so speed stays a small live bonus
export const DUEL_SPEED_FIB = [
1, 2, 3, 5, 8, 13, 21, 34, 55
];
export const PLAYER_COLORS: [string, string] = [
'#A855F7',
'#38BDF8'
];

// 5 starter records with modest scores so new players beat them easily
// rows 6-15 stay open on the top-15 arcade board
export const DEMO_LEADERBOARD: LeaderboardEntry[] = [
{
id: 'demo-1',
name: 'Тарас',
score: 864,
hits: 7,
misses: 8,
bestStreak: 3,
durationSec: 175,
createdAt: '2026-12-01T18:10:00.000Z',
isDemo: true
},
{
id: 'demo-2',
name: 'Богдан',
score: 742,
hits: 6,
misses: 9,
bestStreak: 2,
durationSec: 186,
createdAt: '2026-12-01T18:45:00.000Z',
isDemo: true
},
{
id: 'demo-3',
name: 'Назар',
score: 635,
hits: 5,
misses: 10,
bestStreak: 2,
durationSec: 192,
createdAt: '2026-12-02T14:20:00.000Z',
isDemo: true
},
{
id: 'demo-4',
name: 'Максим',
score: 518,
hits: 4,
misses: 11,
bestStreak: 2,
durationSec: 204,
createdAt: '2026-12-02T16:40:00.000Z',
isDemo: true
},
{
id: 'demo-5',
name: 'Остап',
score: 412,
hits: 4,
misses: 11,
bestStreak: 1,
durationSec: 215,
createdAt: '2026-12-03T11:30:00.000Z',
isDemo: true
}
];

// calculate small honest precision bonus for narrow gaps
// only applies between two cards when gap <= 15 years
export function calcPrecisionBonus(
minYear: number | null,
maxYear: number | null
): { gapYears: number | null; bonus: number } {
if (minYear === null || maxYear === null) {
return { gapYears: null, bonus: 0 };
}
const gap = Math.max(0, maxYear - minYear);
if (gap > 15) {
return { gapYears: gap, bonus: 0 };
}
const bonus = Math.round(75 - gap * 4.2);
return { gapYears: gap, bonus: Math.max(12, bonus) };
}

// compute fibonacci speed bonus for duel answer gap
// ignores sub-second gaps and caps at 55 points
export function calcDuelSpeedBonus(
diffMs: number
): { diffSec: number; bonus: number } {
const diffSec = Math.floor(Math.max(0, diffMs) / 1000);
if (diffSec < 1) {
return { diffSec: 0, bonus: 0 };
}
const idx = Math.min(diffSec - 1, DUEL_SPEED_FIB.length - 1);
return {
diffSec,
bonus: DUEL_SPEED_FIB[idx]
};
}

// build slot year bounds and precision bonus for each slot
// timeline of n cards always exposes n + 1 insertion slots
export function getSlotBounds(
timeline: TimelineCard[]
): SlotBounds[] {
const slots: SlotBounds[] = [];
for (let i = 0; i <= timeline.length; i++) {
const minYear = i === 0 ? null : timeline[i - 1].event.year;
const maxYear =
i === timeline.length ? null : timeline[i].event.year;
const { gapYears, bonus } = calcPrecisionBonus(
minYear,
maxYear
);
slots.push({
index: i,
minYear,
maxYear,
gapYears,
precisionBonus: bonus
});
}
return slots;
}

// check if card year belongs inside chosen slot bounds
// equal year to either neighbor always counts as correct
export function evaluateSlotGuess(
timeline: TimelineCard[],
slotIndex: number,
actualYear: number
): boolean {
const bounds = getSlotBounds(timeline);
const slot = bounds[slotIndex];
if (!slot) return false;
const okMin =
slot.minYear === null || actualYear >= slot.minYear;
const okMax =
slot.maxYear === null || actualYear <= slot.maxYear;
return okMin && okMax;
}

// find true chronological slot for revealing missed cards
// places equal years cleanly right after matching date
export function findTrueSlot(
timeline: TimelineCard[],
actualYear: number
): number {
for (let i = 0; i < timeline.length; i++) {
if (actualYear < timeline[i].event.year) {
return i;
}
}
return timeline.length;
}

// insert resolved card into sorted timeline copy
// highlights newly placed card with win, loss, or timeout
export function insertIntoTimeline(
timeline: TimelineCard[],
event: ChronoEvent,
wasCorrect: boolean,
timedOut = false
): TimelineCard[] {
const cleaned = timeline.map((c) => ({
...c,
justPlaced: false
}));
const idx = findTrueSlot(cleaned, event.year);
const next = [...cleaned];
next.splice(idx, 0, {
event,
isAnchor: false,
justPlaced: true,
wasCorrect,
timedOut
});
return next;
}

// sort leaderboard strictly by score then fair tie-breakers
// caps output at top 15 entries for the tv attract board
export function sortAndCapLeaderboard(
entries: LeaderboardEntry[]
): LeaderboardEntry[] {
return [...entries]
.sort((a, b) => {
if (b.score !== a.score) return b.score - a.score;
if (a.misses !== b.misses) return a.misses - b.misses;
if (b.bestStreak !== a.bestStreak) {
return b.bestStreak - a.bestStreak;
}
return a.durationSec - b.durationSec;
})
.slice(0, MAX_LEADERBOARD);
}

// clean multi-select pack array keeping built-in and synced ids
// falls back to all active packs when input is missing or empty
export function cleanEnabledPacks(
raw: unknown,
extraPackIds: string[] = []
): CardCategory[] {
const allValid = Array.from(
new Set<string>([...ALL_CARD_CATEGORIES, ...extraPackIds])
);
if (!Array.isArray(raw)) {
return allValid;
}
const allowed = new Set<string>(allValid);
const unique = Array.from(
new Set(
raw.filter(
(x): x is CardCategory =>
typeof x === 'string' && allowed.has(x)
)
)
);
return unique.length > 0 ? unique : allValid;
}

// pick playable cards from checked admin packs (built-in + remote)
// custom/synced cards override built-in ids when matching
export function getAvailablePool(
state: Pick<ArcadeState, 'customCards' | 'settings'> & {
remotePacks?: RemotePackMeta[];
}
): ChronoEvent[] {
const extraIds = (state.remotePacks || []).map((p) => p.id);
const enabled = new Set<CardCategory>(
cleanEnabledPacks(state.settings.enabledPacks, extraIds)
);
const merged = new Map<string, ChronoEvent>();
for (const c of BUILTIN_EVENTS) {
merged.set(c.id, c);
}
for (const c of state.customCards) {
merged.set(c.id, c);
}
const pool = Array.from(merged.values()).filter((c) =>
enabled.has(c.category)
);
return pool.length > 0 ? pool : BUILTIN_EVENTS;
}

// draw next card prioritizing unseen cards for active players
// avoids repeats across sessions while keeping anchors friendly
export function drawNextCard(
state: Pick<
ArcadeState,
'customCards' | 'settings' | 'usedIds' | 'timeline'
>,
seenIds: string[],
isAnchor: boolean,
rng: () => number = Math.random
): { card: ChronoEvent; usedIds: string[] } {
const pool = getAvailablePool(state);
const seenSet = new Set(seenIds);
const timelineIds = new Set(
state.timeline.map((c) => c.event.id)
);

let candidates = pool.filter(
(e) =>
!state.usedIds.includes(e.id) &&
!timelineIds.has(e.id)
);
let nextUsed = [...state.usedIds];

if (candidates.length === 0) {
candidates = pool.filter((e) => !timelineIds.has(e.id));
nextUsed = [...timelineIds];
}
if (candidates.length === 0) {
candidates = pool;
nextUsed = [];
}

// prefer cards player has not seen in prior sessions
const freshForPlayer = candidates.filter(
(e) => !seenSet.has(e.id)
);
const preferred =
freshForPlayer.length > 0 ? freshForPlayer : candidates;

// anchor prefers familiar years 1700-2016 for wide 800-2026 deck
if (isAnchor) {
const middle = preferred.filter(
(c) => c.year >= 1700 && c.year <= 2016
);
if (middle.length > 0) {
const pick =
middle[Math.floor(rng() * middle.length)];
return {
card: pick,
usedIds: [...nextUsed, pick.id]
};
}
}

const pick =
preferred[Math.floor(rng() * preferred.length)];
return {
card: pick,
usedIds: [...nextUsed, pick.id]
};
}

// parse bulk pasted lines into custom event cards
// supports pipe, semicolon, tab, or comma year;title;fact
export function parseBulkCustomEvents(
rawText: string
): ChronoEvent[] {
const lines = rawText
.split(/\r?\n/)
.map((l) => l.trim())
.filter(Boolean);
const parsed: ChronoEvent[] = [];
const stamp = Date.now();

for (let i = 0; i < lines.length; i++) {
const line = lines[i];
const sep = line.includes('|')
? '|'
: line.includes('\t')
? '\t'
: line.includes(';')
? ';'
: ',';
const parts = line.split(sep).map((p) => p.trim());
if (parts.length < 2) continue;
const yearNum = Number.parseInt(parts[0], 10);
if (
!Number.isFinite(yearNum) ||
yearNum < 800 ||
yearNum > 2030
) {
continue;
}
const title = parts[1];
if (!title) continue;
const fact = parts[2] || `${title} (${yearNum})`;
parsed.push({
id: `custom-${stamp}-${i}`,
title_uk: title,
title_en: title,
year: yearNum,
fact_uk: fact,
fact_en: fact,
category: 'custom',
isCustom: true
});
}
return parsed;
}

// sanitize short player display name
// trims whitespace and caps length at 24 characters
export function cleanPlayerName(raw: string): string {
const trimmed = raw.trim().replace(/\s+/g, ' ');
if (!trimmed) return 'Гравець';
return trimmed.slice(0, 24);
}

// create fresh idle attract cabinet state
// rotates tokens cleanly and seeds demo top-15 board
export function createInitialArcadeState(
soloToken = 'init-solo',
duelToken = 'init-duel',
now = Date.now()
): ArcadeState {
return {
version: 1,
status: 'ATTRACT',
mode: 'solo',
phase: 'PLACING',
soloToken,
duelToken,
players: [],
timeline: [],
currentCard: null,
lastResolvedCard: null,
cardsPlayed: 0,
targetCards: SOLO_MAX_CARDS,
overtimeStage: 'none',
turnSecondsLeft: DEFAULT_TURN_TIMER_SEC,
decisionSecondsLeft: DEFAULT_TURN_TIMER_SEC,
turnStartedAt: now,
streak: 0,
roundBank: 0,
usedIds: [],
soloReveal: null,
duelReveal: null,
winnerSlot: null,
soloPlacementRank: null,
isNewRecord: false,
startedAt: now,
lastActivityAt: now,
resultsSecondsLeft: 0,
afkWarning: {
active: false,
secondsLeft: 15,
totalSeconds: 15
},
leaderboard: sortAndCapLeaderboard(DEMO_LEADERBOARD),
recentNames: [],
customCards: [],
remotePacks: [],
settings: {
lang: 'uk',
enabledPacks: [...ALL_CARD_CATEGORIES],
soundMuted: false,
turnTimerSec: DEFAULT_TURN_TIMER_SEC,
afkTimeoutSec: 180,
afkCountdownSec: 15,
resultsReturnSec: 12,
publicBaseUrl: '',
syncPackUrl: '',
wifiSsid: '',
wifiPassword: ''
},
soundCue: 'none',
soundSeq: 0
};
}

function withSound(
state: ArcadeState,
cue: SoundCue
): ArcadeState {
if (cue === 'none') return state;
return {
...state,
soundCue: cue,
soundSeq: state.soundSeq + 1
};
}

function clearAfk(
state: ArcadeState,
now: number
): ArcadeState {
return {
...state,
lastActivityAt: now,
afkWarning: {
active: false,
secondsLeft: state.settings.afkCountdownSec,
totalSeconds: state.settings.afkCountdownSec
}
};
}

// record finished solo run into top-15 leaderboard
// returns updated state in RESULTS phase with rank badge
function finalizeSoloRun(
state: ArcadeState,
now: number
): ArcadeState {
const player = state.players[0];
if (!player) return state;

// auto-bank any remaining chain bank on final card
const finalScore = player.score + state.roundBank;
const updatedPlayer: ArcadePlayer = {
...player,
score: finalScore
};
const durationSec = Math.max(
1,
Math.round((now - state.startedAt) / 1000)
);
const entryId = `rec-${now}-${Math.floor(Math.random() * 9999)}`;
const entry: LeaderboardEntry = {
id: entryId,
playerId: player.playerId,
name: player.name,
score: finalScore,
hits: player.hits,
misses: player.misses,
bestStreak: player.bestStreak,
durationSec,
createdAt: new Date(now).toISOString()
};

const prevBest = state.leaderboard[0]?.score ?? 0;
const nextBoard = sortAndCapLeaderboard([
...state.leaderboard,
entry
]);
const rankIdx = nextBoard.findIndex((e) => e.id === entryId);
const rank = rankIdx >= 0 ? rankIdx + 1 : null;
const isNewRecord = rank === 1 && finalScore > prevBest;

return withSound(
{
...clearAfk(state, now),
status: 'RESULTS',
phase: 'PLACING',
players: [updatedPlayer],
roundBank: 0,
streak: 0,
soloPlacementRank: rank,
isNewRecord,
resultsSecondsLeft: state.settings.resultsReturnSec,
leaderboard: nextBoard
},
isNewRecord ? 'jackpot' : 'bank'
);
}

// main immutable state reducer for all arcade events
// validates phases, computes fair scores, and runs afk watchdog
export function applyArcadeAction(
prev: ArcadeState,
action: EngineAction,
rng: () => number = Math.random
): ArcadeState {
const base: ArcadeState = {
...prev,
version: prev.version + 1,
soundCue: 'none'
};

if (action.type === 'return_to_attract') {
return {
...base,
status: 'ATTRACT',
mode: 'solo',
phase: 'PLACING',
soloToken: action.nextSoloToken,
duelToken: action.nextDuelToken,
players: [],
timeline: [],
currentCard: null,
lastResolvedCard: null,
cardsPlayed: 0,
targetCards: SOLO_MAX_CARDS,
overtimeStage: 'none',
turnSecondsLeft: base.settings.turnTimerSec,
decisionSecondsLeft: base.settings.turnTimerSec,
turnStartedAt: action.now,
streak: 0,
roundBank: 0,
usedIds: [],
soloReveal: null,
duelReveal: null,
winnerSlot: null,
soloPlacementRank: null,
isNewRecord: false,
resultsSecondsLeft: 0,
lastActivityAt: action.now,
afkWarning: {
active: false,
secondsLeft: base.settings.afkCountdownSec,
totalSeconds: base.settings.afkCountdownSec
}
};
}

if (action.type === 'join_solo') {
if (base.status !== 'ATTRACT') return prev;
const cleanName = cleanPlayerName(action.name);
const anchor = drawNextCard(
{ ...base, timeline: [], usedIds: [] },
action.seenIds,
true,
rng
);
const initTimeline: TimelineCard[] = [
{ event: anchor.card, isAnchor: true }
];
const firstCard = drawNextCard(
{ ...base, timeline: initTimeline, usedIds: anchor.usedIds },
action.seenIds,
false,
rng
);
const player: ArcadePlayer = {
slot: 0,
playerId: action.playerId,
name: cleanName,
color: PLAYER_COLORS[0],
score: 0,
hits: 0,
misses: 0,
streak: 0,
bestStreak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
};
return withSound(
{
...clearAfk(base, action.now),
status: 'PLAYING',
mode: 'solo',
phase: 'PLACING',
players: [player],
timeline: initTimeline,
currentCard: firstCard.card,
lastResolvedCard: anchor.card,
cardsPlayed: 0,
targetCards: SOLO_MAX_CARDS,
overtimeStage: 'none',
turnSecondsLeft: base.settings.turnTimerSec,
decisionSecondsLeft: base.settings.turnTimerSec,
turnStartedAt: action.now,
streak: 0,
roundBank: 0,
usedIds: firstCard.usedIds,
soloReveal: null,
duelReveal: null,
winnerSlot: null,
soloPlacementRank: null,
isNewRecord: false,
startedAt: action.now
},
'start'
);
}

if (action.type === 'join_duel') {
const cleanName = cleanPlayerName(action.name);
// first duel player opens waiting room for opponent
if (base.status === 'ATTRACT') {
const p1: ArcadePlayer = {
slot: 0,
playerId: action.playerId,
name: cleanName,
color: PLAYER_COLORS[0],
score: 0,
hits: 0,
misses: 0,
streak: 0,
bestStreak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
};
return withSound(
{
...clearAfk(base, action.now),
status: 'WAITING_DUEL',
mode: 'duel',
phase: 'PLACING',
players: [p1],
timeline: [],
currentCard: null,
lastResolvedCard: null,
cardsPlayed: 0,
targetCards: DUEL_BASE_CARDS,
overtimeStage: 'none',
streak: 0,
roundBank: 0,
usedIds: [],
soloReveal: null,
duelReveal: null,
winnerSlot: null,
startedAt: action.now
},
'slot'
);
}

// second duel player triggers immediate match start
if (
base.status === 'WAITING_DUEL' &&
base.mode === 'duel' &&
base.players.length === 1
) {
if (base.players[0].playerId === action.playerId) {
return clearAfk(base, action.now);
}
const p2: ArcadePlayer = {
slot: 1,
playerId: action.playerId,
name: cleanName,
color: PLAYER_COLORS[1],
score: 0,
hits: 0,
misses: 0,
streak: 0,
bestStreak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
};
const anchor = drawNextCard(
{ ...base, timeline: [], usedIds: [] },
action.seenIds,
true,
rng
);
const initTimeline: TimelineCard[] = [
{ event: anchor.card, isAnchor: true }
];
const firstCard = drawNextCard(
{ ...base, timeline: initTimeline, usedIds: anchor.usedIds },
action.seenIds,
false,
rng
);
return withSound(
{
...clearAfk(base, action.now),
status: 'PLAYING',
mode: 'duel',
phase: 'PLACING',
players: [
{ ...base.players[0], answeredAt: null },
p2
],
timeline: initTimeline,
currentCard: firstCard.card,
lastResolvedCard: anchor.card,
cardsPlayed: 0,
targetCards: DUEL_BASE_CARDS,
overtimeStage: 'none',
turnSecondsLeft: base.settings.turnTimerSec,
decisionSecondsLeft: base.settings.turnTimerSec,
turnStartedAt: action.now,
usedIds: firstCard.usedIds,
duelReveal: null,
winnerSlot: null,
startedAt: action.now
},
'start'
);
}

return prev;
}

if (action.type === 'heartbeat') {
const isParticipant = base.players.some(
(p) => p.playerId === action.playerId
);
if (!isParticipant) return prev;
return clearAfk(base, action.now);
}

if (action.type === 'trigger_afk') {
if (
base.status !== 'WAITING_DUEL' &&
base.status !== 'PLAYING'
) {
return prev;
}
return withSound(
{
...base,
afkWarning: {
active: true,
secondsLeft: base.settings.afkCountdownSec,
totalSeconds: base.settings.afkCountdownSec
}
},
'afk'
);
}

if (action.type === 'set_turn_timer') {
if (base.status !== 'PLAYING') {
return prev;
}
const clamped = Math.max(
1,
Math.min(60, Math.round(action.seconds))
);
if (base.phase === 'PLACING') {
return {
...base,
turnSecondsLeft: clamped
};
}
if (
base.mode === 'solo' &&
(base.phase === 'RESULT_SOLO_WIN' ||
base.phase === 'RESULT_SOLO_LOSS')
) {
return {
...base,
decisionSecondsLeft: clamped
};
}
return prev;
}

if (action.type === 'select_slot') {
if (base.status !== 'PLAYING' || base.phase !== 'PLACING') {
return prev;
}
const maxSlot = base.timeline.length;
if (action.slot < 0 || action.slot > maxSlot) return prev;
const idx = base.players.findIndex(
(p) => p.playerId === action.playerId
);
if (idx < 0) return prev;
if (base.mode === 'duel' && base.players[idx].lockedIn) {
return prev;
}
const players = base.players.map((p, i) =>
i === idx ? { ...p, selectedSlot: action.slot } : p
);
return withSound(
{ ...clearAfk(base, action.now), players },
'slot'
);
}

if (action.type === 'confirm_slot') {
if (
base.status !== 'PLAYING' ||
base.phase !== 'PLACING' ||
!base.currentCard
) {
return prev;
}
const idx = base.players.findIndex(
(p) => p.playerId === action.playerId
);
if (idx < 0) return prev;
const me = base.players[idx];
if (me.selectedSlot === null) return prev;

if (base.mode === 'solo') {
const players = base.players.map((p, i) =>
i === idx
? {
...p,
lockedIn: true,
answeredAt: p.answeredAt ?? action.now
}
: p
);
return withSound(
{
...clearAfk(base, action.now),
phase: 'REVEALING',
players
},
'reveal'
);
}

// lock duel player with timestamp once
// reveal starts as soon as both players lock in
const players = base.players.map((p, i) =>
i === idx
? {
...p,
lockedIn: true,
answeredAt: p.answeredAt ?? action.now
}
: p
);
const bothLocked =
players.length === 2 &&
players[0].lockedIn &&
players[1].lockedIn;

return withSound(
{
...clearAfk(base, action.now),
phase: bothLocked ? 'REVEALING' : 'PLACING',
players
},
bothLocked ? 'reveal' : 'slot'
);
}

if (action.type === 'complete_reveal') {
if (
base.status !== 'PLAYING' ||
base.phase !== 'REVEALING' ||
!base.currentCard
) {
return prev;
}
const card = base.currentCard;
const bounds = getSlotBounds(base.timeline);
const trueSlot = findTrueSlot(base.timeline, card.year);
const nextCardsPlayed = base.cardsPlayed + 1;

if (base.mode === 'solo') {
const p = base.players[0];
if (!p || p.selectedSlot === null) return prev;
const isCorrect = evaluateSlotGuess(
base.timeline,
p.selectedSlot,
card.year
);
const chosenBound = bounds[p.selectedSlot];
const nextTimeline = insertIntoTimeline(
base.timeline,
card,
isCorrect
);

if (isCorrect) {
const nextStreak = Math.min(
SOLO_STEP_DELTAS.length,
base.streak + 1
);
const baseStep =
SOLO_STEP_DELTAS[nextStreak - 1] || 100;
const precBonus = chosenBound?.precisionBonus ?? 0;
const nextBank = base.roundBank + baseStep + precBonus;
const reachedCap = nextStreak >= SOLO_STEP_DELTAS.length;
const isLastCard = nextCardsPlayed >= base.targetCards;
const autoBanked = reachedCap || isLastCard;

const nextPlayer: ArcadePlayer = {
...p,
score: autoBanked ? p.score + nextBank : p.score,
hits: p.hits + 1,
streak: p.streak + 1,
bestStreak: Math.max(p.bestStreak, p.streak + 1),
selectedSlot: null,
lockedIn: false,
answeredAt: null
};

return withSound(
{
...clearAfk(base, action.now),
phase: 'RESULT_SOLO_WIN',
decisionSecondsLeft: base.settings.turnTimerSec,
players: [nextPlayer],
timeline: nextTimeline,
lastResolvedCard: card,
cardsPlayed: nextCardsPlayed,
streak: autoBanked ? 0 : nextStreak,
roundBank: autoBanked ? 0 : nextBank,
soloReveal: {
event: card,
selectedSlot: p.selectedSlot,
correctSlot: trueSlot,
isCorrect: true,
timedOut: false,
baseStepPoints: baseStep,
precisionBonus: precBonus,
gapYears: chosenBound?.gapYears ?? null,
autoBanked,
awardedPoints: autoBanked ? nextBank : 0,
burnedPoints: 0
}
},
autoBanked ? 'jackpot' : 'win'
);
}

// solo miss burns active chain bank and resets streak
const burned = base.roundBank;
const nextPlayer: ArcadePlayer = {
...p,
misses: p.misses + 1,
streak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null
};

return withSound(
{
...clearAfk(base, action.now),
phase: 'RESULT_SOLO_LOSS',
decisionSecondsLeft: base.settings.turnTimerSec,
players: [nextPlayer],
timeline: nextTimeline,
lastResolvedCard: card,
cardsPlayed: nextCardsPlayed,
streak: 0,
roundBank: 0,
soloReveal: {
event: card,
selectedSlot: p.selectedSlot,
correctSlot: trueSlot,
isCorrect: false,
timedOut: false,
baseStepPoints: 0,
precisionBonus: 0,
gapYears: chosenBound?.gapYears ?? null,
autoBanked: false,
awardedPoints: 0,
burnedPoints: burned
}
},
'loss'
);
}

// evaluate both duel players at once
// faster correct player gets fibonacci bonus for full-sec lead
const outcomes: DuelPlayerOutcome[] = [];
let anyCorrect = false;
let anyTimedOut = false;

const p0 = base.players[0];
const p1 = base.players[1];
const bothAnswered = Boolean(
p0 &&
p1 &&
p0.lockedIn &&
p0.selectedSlot !== null &&
p0.answeredAt !== null &&
p1.lockedIn &&
p1.selectedSlot !== null &&
p1.answeredAt !== null
);

let fasterId: string | null = null;
let leadDiffSec = 0;
let leadBonus = 0;
if (bothAnswered && p0 && p1) {
const t0 = p0.answeredAt as number;
const t1 = p1.answeredAt as number;
const gap = calcDuelSpeedBonus(Math.abs(t0 - t1));
if (gap.bonus > 0 && t0 !== t1) {
fasterId = t0 < t1 ? p0.playerId : p1.playerId;
leadDiffSec = gap.diffSec;
leadBonus = gap.bonus;
}
}

const nextPlayers = base.players.map((p) => {
const didAnswer = p.lockedIn && p.selectedSlot !== null;
if (!didAnswer) {
anyTimedOut = true;
outcomes.push({
playerId: p.playerId,
name: p.name,
color: p.color,
selectedSlot: null,
isCorrect: false,
timedOut: true,
basePoints: 0,
streakBonus: 0,
precisionBonus: 0,
speedBonus: 0,
speedDiffSec: 0,
answerTimeMs: null,
totalPoints: 0
});
return {
...p,
misses: p.misses + 1,
streak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
};
}

const slot = p.selectedSlot as number;
const ok = evaluateSlotGuess(base.timeline, slot, card.year);
if (ok) anyCorrect = true;
const b = bounds[slot];
const basePts = ok ? 100 : 0;
const streakBonus = ok ? Math.min(80, p.streak * 20) : 0;
const precBonus = ok ? b?.precisionBonus ?? 0 : 0;
const isFaster = fasterId === p.playerId;
const speedBonus = ok && isFaster ? leadBonus : 0;
const speedDiffSec = ok && isFaster ? leadDiffSec : 0;
const answerTimeMs =
p.answeredAt !== null
? Math.max(0, p.answeredAt - base.turnStartedAt)
: null;
const total =
basePts + streakBonus + precBonus + speedBonus;
outcomes.push({
playerId: p.playerId,
name: p.name,
color: p.color,
selectedSlot: slot,
isCorrect: ok,
timedOut: false,
basePoints: basePts,
streakBonus,
precisionBonus: precBonus,
speedBonus,
speedDiffSec,
answerTimeMs,
totalPoints: total
});
const nextStreak = ok ? p.streak + 1 : 0;
return {
...p,
score: p.score + total,
hits: ok ? p.hits + 1 : p.hits,
misses: ok ? p.misses : p.misses + 1,
streak: nextStreak,
bestStreak: Math.max(p.bestStreak, nextStreak),
lockedIn: false,
answeredAt: null,
readyNext: false
};
});

const nextTimeline = insertIntoTimeline(
base.timeline,
card,
anyCorrect,
!anyCorrect && anyTimedOut
);
const trueBound = bounds[trueSlot];

return withSound(
{
...base,
phase: 'RESULT_DUEL',
players: nextPlayers,
timeline: nextTimeline,
lastResolvedCard: card,
cardsPlayed: nextCardsPlayed,
duelReveal: {
event: card,
correctSlot: trueSlot,
gapYears: trueBound?.gapYears ?? null,
outcomes
}
},
anyCorrect ? 'win' : anyTimedOut ? 'timeup' : 'loss'
);
}

if (action.type === 'solo_bank') {
if (
base.status !== 'PLAYING' ||
base.mode !== 'solo' ||
base.phase !== 'RESULT_SOLO_WIN'
) {
return prev;
}
const p = base.players[0];
if (!p || p.playerId !== action.playerId) return prev;
if (base.roundBank <= 0) return prev;

const bankedPlayer: ArcadePlayer = {
...p,
score: p.score + base.roundBank,
selectedSlot: null,
lockedIn: false,
answeredAt: null
};

const afterBank: ArcadeState = {
...clearAfk(base, action.now),
players: [bankedPlayer],
roundBank: 0,
streak: 0
};

if (afterBank.cardsPlayed >= afterBank.targetCards) {
return finalizeSoloRun(afterBank, action.now);
}

// reset chain timeline using last resolved card as anchor
const anchorEvent =
afterBank.lastResolvedCard || afterBank.timeline[0]?.event;
const nextTimeline: TimelineCard[] = anchorEvent
? [{ event: anchorEvent, isAnchor: true }]
: [];
const draw = drawNextCard(
{ ...afterBank, timeline: nextTimeline },
action.seenIds || [],
false,
rng
);

return withSound(
{
...afterBank,
phase: 'PLACING',
timeline: nextTimeline,
currentCard: draw.card,
usedIds: draw.usedIds,
turnSecondsLeft: afterBank.settings.turnTimerSec,
decisionSecondsLeft: afterBank.settings.turnTimerSec,
turnStartedAt: action.now,
soloReveal: null
},
'bank'
);
}

if (action.type === 'solo_continue') {
if (base.status !== 'PLAYING' || base.mode !== 'solo') {
return prev;
}
if (
base.phase !== 'RESULT_SOLO_WIN' &&
base.phase !== 'RESULT_SOLO_LOSS'
) {
return prev;
}
const p = base.players[0];
if (!p || p.playerId !== action.playerId) return prev;

if (base.cardsPlayed >= base.targetCards) {
return finalizeSoloRun(base, action.now);
}

// if chain ended (miss or auto-banked 5th card), reset to anchor
const resetChain =
base.phase === 'RESULT_SOLO_LOSS' ||
Boolean(base.soloReveal?.autoBanked);
const anchorEvent =
base.lastResolvedCard || base.timeline[0]?.event;
const nextTimeline: TimelineCard[] =
resetChain && anchorEvent
? [{ event: anchorEvent, isAnchor: true }]
: base.timeline.map((c) => ({ ...c, justPlaced: false }));

const draw = drawNextCard(
{ ...base, timeline: nextTimeline },
action.seenIds,
false,
rng
);

return withSound(
{
...clearAfk(base, action.now),
phase: 'PLACING',
timeline: nextTimeline,
currentCard: draw.card,
usedIds: draw.usedIds,
turnSecondsLeft: base.settings.turnTimerSec,
decisionSecondsLeft: base.settings.turnTimerSec,
turnStartedAt: action.now,
soloReveal: null
},
'slot'
);
}

if (
action.type === 'duel_ready_next' ||
action.type === 'duel_next_card'
) {
if (
base.status !== 'PLAYING' ||
base.mode !== 'duel' ||
base.phase !== 'RESULT_DUEL'
) {
return prev;
}
let players = base.players;
if (action.type === 'duel_ready_next') {
const idx = players.findIndex(
(p) => p.playerId === action.playerId
);
if (idx < 0) return prev;
players = players.map((p, i) =>
i === idx ? { ...p, readyNext: true } : p
);
const allReady = players.every((p) => p.readyNext);
if (!allReady) {
return { ...clearAfk(base, action.now), players };
}
}

// evaluate duel finish, +5 overtime, or sudden death
const p0 = players[0];
const p1 = players[1];
let nextTarget = base.targetCards;
let nextOvertime = base.overtimeStage;

if (base.cardsPlayed >= base.targetCards && p0 && p1) {
if (p0.score !== p1.score) {
return withSound(
{
...clearAfk(base, action.now),
status: 'RESULTS',
phase: 'PLACING',
players: players.map((p) => ({
...p,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
})),
winnerSlot: p0.score > p1.score ? 0 : 1,
resultsSecondsLeft: base.settings.resultsReturnSec
},
'jackpot'
);
}

// tied score escalates: 10 -> +5 -> sudden death by 1
if (base.overtimeStage === 'none') {
nextOvertime = 'plus5';
nextTarget = base.targetCards + DUEL_OVERTIME_STEP;
} else {
nextOvertime = 'sudden_death';
nextTarget = base.cardsPlayed + 1;
}
}

// keep duel rail readable by resetting after 6 open cards
const anchorEvent =
base.lastResolvedCard || base.timeline[0]?.event;
const nextTimeline: TimelineCard[] =
base.timeline.length >= DUEL_MAX_TIMELINE && anchorEvent
? [{ event: anchorEvent, isAnchor: true }]
: base.timeline.map((c) => ({ ...c, justPlaced: false }));

const draw = drawNextCard(
{ ...base, timeline: nextTimeline },
action.seenIds,
false,
rng
);

const nextBase =
action.type === 'duel_ready_next'
? clearAfk(base, action.now)
: base;

return withSound(
{
...nextBase,
phase: 'PLACING',
players: players.map((p) => ({
...p,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
})),
timeline: nextTimeline,
currentCard: draw.card,
usedIds: draw.usedIds,
targetCards: nextTarget,
overtimeStage: nextOvertime,
turnSecondsLeft: base.settings.turnTimerSec,
turnStartedAt: action.now,
duelReveal: null
},
'start'
);
}

if (action.type === 'tick_second') {
if (base.status === 'RESULTS') {
const left = base.resultsSecondsLeft - 1;
if (left <= 0) {
return applyArcadeAction(base, {
type: 'return_to_attract',
nextSoloToken: action.nextSoloToken,
nextDuelToken: action.nextDuelToken,
now: action.now
});
}
return { ...base, resultsSecondsLeft: left };
}

if (
base.status === 'WAITING_DUEL' ||
base.status === 'PLAYING'
) {
if (base.afkWarning.active) {
const left = base.afkWarning.secondsLeft - 1;
if (left <= 0) {
return applyArcadeAction(base, {
type: 'return_to_attract',
nextSoloToken: action.nextSoloToken,
nextDuelToken: action.nextDuelToken,
now: action.now
});
}
return withSound(
{
...base,
afkWarning: {
...base.afkWarning,
secondsLeft: left
}
},
left <= 5 ? 'tick' : 'none'
);
}

const idleSec = Math.floor(
(action.now - base.lastActivityAt) / 1000
);
if (idleSec >= base.settings.afkTimeoutSec) {
return withSound(
{
...base,
afkWarning: {
active: true,
secondsLeft: base.settings.afkCountdownSec,
totalSeconds: base.settings.afkCountdownSec
}
},
'afk'
);
}

// 25-second card decision countdown for solo and duel
// does not touch lastActivityAt so full walkaway still triggers afk
if (
base.status === 'PLAYING' &&
base.phase === 'PLACING' &&
base.currentCard
) {
const left = base.turnSecondsLeft - 1;
if (left > 0) {
return withSound(
{
...base,
turnSecondsLeft: left
},
left <= 5 ? 'tick' : 'none'
);
}

// turn timer reached zero: selected slot counts as answer
// only players with no slot chosen get a no-answer timeout
const card = base.currentCard;
const bounds = getSlotBounds(base.timeline);
const trueSlot = findTrueSlot(base.timeline, card.year);
const nextCardsPlayed = base.cardsPlayed + 1;

if (base.mode === 'solo') {
const p = base.players[0];
if (!p) return prev;
if (p.selectedSlot !== null) {
const lockedSolo: ArcadePlayer = {
...p,
lockedIn: true
};
return withSound(
{
...base,
phase: 'REVEALING',
turnSecondsLeft: 0,
players: [lockedSolo]
},
'reveal'
);
}
const burned = base.roundBank;
const nextTimeline = insertIntoTimeline(
base.timeline,
card,
false,
true
);
const nextPlayer: ArcadePlayer = {
...p,
misses: p.misses + 1,
streak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null
};
return withSound(
{
...base,
phase: 'RESULT_SOLO_LOSS',
turnSecondsLeft: 0,
decisionSecondsLeft: base.settings.turnTimerSec,
players: [nextPlayer],
timeline: nextTimeline,
lastResolvedCard: card,
cardsPlayed: nextCardsPlayed,
streak: 0,
roundBank: 0,
soloReveal: {
event: card,
selectedSlot: null,
correctSlot: trueSlot,
isCorrect: false,
timedOut: true,
baseStepPoints: 0,
precisionBonus: 0,
gapYears: null,
autoBanked: false,
awardedPoints: 0,
burnedPoints: burned
}
},
'timeup'
);
}

// duel timeout: auto-lock any player who picked a slot
// stamps expiry time so earlier lock still gets speed bonus
const anyPicked = base.players.some(
(p) => p.selectedSlot !== null
);
if (anyPicked) {
const autoLocked = base.players.map((p) =>
p.selectedSlot !== null
? {
...p,
lockedIn: true,
answeredAt: p.answeredAt ?? action.now
}
: p
);
const allPicked = autoLocked.every((p) => p.lockedIn);
return withSound(
{
...base,
phase: 'REVEALING',
turnSecondsLeft: 0,
players: autoLocked
},
allPicked ? 'reveal' : 'timeup'
);
}

const outcomes: DuelPlayerOutcome[] = base.players.map(
(p) => ({
playerId: p.playerId,
name: p.name,
color: p.color,
selectedSlot: null,
isCorrect: false,
timedOut: true,
basePoints: 0,
streakBonus: 0,
precisionBonus: 0,
speedBonus: 0,
speedDiffSec: 0,
answerTimeMs: null,
totalPoints: 0
})
);
const nextPlayers = base.players.map((p) => ({
...p,
misses: p.misses + 1,
streak: 0,
selectedSlot: null,
lockedIn: false,
answeredAt: null,
readyNext: false
}));
const nextTimeline = insertIntoTimeline(
base.timeline,
card,
false,
true
);
const trueBound = bounds[trueSlot];

return withSound(
{
...base,
phase: 'RESULT_DUEL',
turnSecondsLeft: 0,
players: nextPlayers,
timeline: nextTimeline,
lastResolvedCard: card,
cardsPlayed: nextCardsPlayed,
duelReveal: {
event: card,
correctSlot: trueSlot,
gapYears: trueBound?.gapYears ?? null,
outcomes
}
},
'timeup'
);
}

// 25-second decision countdown after solo reveal
// auto-banks active chain at zero and advances cleanly
if (
base.status === 'PLAYING' &&
base.mode === 'solo' &&
(base.phase === 'RESULT_SOLO_WIN' ||
base.phase === 'RESULT_SOLO_LOSS')
) {
const left = base.decisionSecondsLeft - 1;
if (left > 0) {
return withSound(
{
...base,
decisionSecondsLeft: left
},
left <= 5 ? 'tick' : 'none'
);
}

const p = base.players[0];
if (!p) return prev;
const shouldBank =
base.phase === 'RESULT_SOLO_WIN' &&
base.roundBank > 0;
const nextPlayer: ArcadePlayer = shouldBank
? {
...p,
score: p.score + base.roundBank,
selectedSlot: null,
lockedIn: false,
answeredAt: null
}
: {
...p,
selectedSlot: null,
lockedIn: false,
answeredAt: null
};
const settled: ArcadeState = {
...base,
players: [nextPlayer],
roundBank: 0,
streak: 0
};

if (settled.cardsPlayed >= settled.targetCards) {
return finalizeSoloRun(settled, action.now);
}

const anchorEvent =
settled.lastResolvedCard ||
settled.timeline[0]?.event;
const nextTimeline: TimelineCard[] = anchorEvent
? [{ event: anchorEvent, isAnchor: true }]
: [];
const draw = drawNextCard(
{ ...settled, timeline: nextTimeline },
[],
false,
rng
);

return withSound(
{
...settled,
phase: 'PLACING',
timeline: nextTimeline,
currentCard: draw.card,
usedIds: draw.usedIds,
turnSecondsLeft: settled.settings.turnTimerSec,
decisionSecondsLeft: settled.settings.turnTimerSec,
turnStartedAt: action.now,
soloReveal: null
},
shouldBank ? 'bank' : 'slot'
);
}
}

return prev;
}

if (action.type === 'update_settings') {
const nextSettings = {
...base.settings,
...action.patch
};
const remoteIds = base.remotePacks.map((p) => p.id);
return {
...base,
settings: {
...nextSettings,
lang: 'uk',
enabledPacks: cleanEnabledPacks(
nextSettings.enabledPacks,
remoteIds
),
syncPackUrl:
typeof nextSettings.syncPackUrl === 'string'
? nextSettings.syncPackUrl.trim().slice(0, 300)
: base.settings.syncPackUrl,
publicBaseUrl:
typeof nextSettings.publicBaseUrl === 'string'
? nextSettings.publicBaseUrl.trim().slice(0, 200)
: base.settings.publicBaseUrl,
wifiSsid:
typeof nextSettings.wifiSsid === 'string'
? nextSettings.wifiSsid.trim().slice(0, 64)
: base.settings.wifiSsid,
wifiPassword:
typeof nextSettings.wifiPassword === 'string'
? nextSettings.wifiPassword.trim().slice(0, 64)
: base.settings.wifiPassword,
turnTimerSec: Math.max(
10,
Math.min(60, Math.round(nextSettings.turnTimerSec))
),
afkTimeoutSec: Math.max(
20,
Math.min(900, Math.round(nextSettings.afkTimeoutSec))
),
afkCountdownSec: Math.max(
5,
Math.min(60, Math.round(nextSettings.afkCountdownSec))
),
resultsReturnSec: Math.max(
4,
Math.min(60, Math.round(nextSettings.resultsReturnSec))
)
}
};
}

if (action.type === 'add_custom_card') {
const yearNum = Math.round(action.year);
const cleanTitle = action.title.trim();
if (
!cleanTitle ||
yearNum < 800 ||
yearNum > 2030
) {
return prev;
}
const fact =
action.fact.trim() || `${cleanTitle} (${yearNum})`;
const card: ChronoEvent = {
id: `custom-${Date.now()}-${Math.floor(rng() * 9999)}`,
title_uk: cleanTitle,
title_en: cleanTitle,
year: yearNum,
fact_uk: fact,
fact_en: fact,
category: 'custom',
isCustom: true
};
return {
...base,
customCards: [card, ...base.customCards]
};
}

if (action.type === 'import_custom_cards') {
const imported = parseBulkCustomEvents(action.rawText);
if (imported.length === 0) return prev;
return {
...base,
customCards: [...imported, ...base.customCards]
};
}

if (action.type === 'merge_synced_cards') {
if (!Array.isArray(action.cards)) {
return prev;
}
if (!action.replaceSynced && action.cards.length === 0) {
return prev;
}
const byId = new Map<string, ChronoEvent>();
for (const c of base.customCards) {
// full repo sync replaces prior synced cards, keeps manual ones
if (action.replaceSynced && c.syncedFromPack) continue;
byId.set(c.id, c);
}
for (const c of action.cards) {
if (
!c ||
!c.id ||
!Number.isFinite(c.year) ||
c.year < 800 ||
c.year > 2026 ||
!c.title_uk.trim()
) {
continue;
}
byId.set(c.id, { ...c, isCustom: true });
}

const builtinSet = new Set<string>(ALL_CARD_CATEGORIES);
const nextPacks = Array.isArray(action.packs)
? action.packs.filter((p) => !builtinSet.has(p.id))
: base.remotePacks;

const prevPackIds = new Set(base.remotePacks.map((p) => p.id));
const nextPackIds = nextPacks.map((p) => p.id);
const newlyAddedIds = nextPackIds.filter(
(id) => !prevPackIds.has(id)
);
const nextEnabled = cleanEnabledPacks(
[...base.settings.enabledPacks, ...newlyAddedIds],
nextPackIds
);

return {
...base,
customCards: Array.from(byId.values()),
remotePacks: nextPacks,
settings: {
...base.settings,
enabledPacks: nextEnabled
}
};
}

if (action.type === 'delete_custom_card') {
return {
...base,
customCards: base.customCards.filter(
(c) => c.id !== action.id
)
};
}

if (action.type === 'rename_leaderboard_entry') {
const clean = cleanPlayerName(action.name);
let changed = false;
const nextBoard = base.leaderboard.map((e) => {
if (e.id === action.id) {
changed = true;
return { ...e, name: clean };
}
return e;
});
if (!changed) return prev;
return {
...base,
leaderboard: nextBoard
};
}

if (action.type === 'delete_leaderboard_entry') {
return {
...base,
leaderboard: base.leaderboard.filter(
(e) => e.id !== action.id
)
};
}

if (action.type === 'clear_leaderboard') {
return { ...base, leaderboard: [] };
}

if (action.type === 'seed_demo_leaderboard') {
return {
...base,
leaderboard: sortAndCapLeaderboard(DEMO_LEADERBOARD)
};
}

return prev;
}
