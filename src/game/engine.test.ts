// fast node:test suite for chronograph qr arcade engine
// verifies bank math, precision bonus, duel overtime, and afk
import test from 'node:test';
import assert from 'node:assert/strict';
import {
applyArcadeAction,
calcDuelSpeedBonus,
calcPrecisionBonus,
createInitialArcadeState,
drawNextCard,
findTrueSlot,
getAvailablePool,
MAX_LEADERBOARD,
SOLO_LADDER_TOTALS,
SOLO_MAX_CARDS
} from './engine';
import { ChronoEvent } from './types';
import {
sealCardPack,
unsealCardPack,
unsealCardPackWithMeta
} from '../utils/packCrypto';

function makeEvent(id: string, year: number): ChronoEvent {
return {
id,
title_uk: `Подія ${year}`,
title_en: `Event ${year}`,
year,
fact_uk: `Факт ${year}`,
fact_en: `Fact ${year}`,
category: 'custom',
isCustom: true
};
}

test('precision bonus applies only to gaps <= 15 years and stays < 100', () => {
assert.equal(calcPrecisionBonus(null, 2000).bonus, 0);
assert.equal(calcPrecisionBonus(2000, null).bonus, 0);
assert.equal(calcPrecisionBonus(1980, 1996).bonus, 0);
assert.equal(calcPrecisionBonus(2000, 2015).bonus, 12);
assert.equal(calcPrecisionBonus(2000, 2010).bonus, 33);
assert.equal(calcPrecisionBonus(2000, 2005).bonus, 54);
assert.equal(calcPrecisionBonus(2000, 2001).bonus, 71);
assert.equal(calcPrecisionBonus(2000, 2000).bonus, 75);
});

test('solo smooth 5-step bank grows 100->230->400->620->900 and auto-banks', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(
s,
{
type: 'join_solo',
playerId: 'p1',
name: 'Олексій',
seenIds: [],
now: 1000
},
() => 0.1
);
assert.equal(s.status, 'PLAYING');
assert.equal(s.targetCards, SOLO_MAX_CARDS);

// set wide timeline gaps so precision bonus is 0 for ladder check
s = {
...s,
timeline: [{ event: makeEvent('a0', 1900), isAnchor: true }]
};

const years = [1930, 1960, 1990, 2020, 2050];
for (let i = 0; i < 5; i++) {
const ev = makeEvent(`c${i}`, years[i]);
s = { ...s, phase: 'PLACING', currentCard: ev };
const trueSlot = findTrueSlot(s.timeline, ev.year);
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: trueSlot,
now: 2000 + i * 1000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 2100 + i * 1000
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 2200 + i * 1000
});
if (i < 4) {
assert.equal(s.roundBank, SOLO_LADDER_TOTALS[i]);
assert.equal(s.players[0].score, 0);
s = applyArcadeAction(s, {
type: 'solo_continue',
playerId: 'p1',
seenIds: [],
now: 2300 + i * 1000
});
} else {
assert.equal(s.soloReveal?.autoBanked, true);
assert.equal(s.roundBank, 0);
assert.equal(s.players[0].score, 900);
}
}
});

test('solo narrow corridor adds precision bonus to bank and burns on miss', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Марія',
seenIds: [],
now: 1000
});
// corridor 2000..2005 -> gap 5 -> bonus +54
s = {
...s,
timeline: [
{ event: makeEvent('a1', 2000), isAnchor: true },
{ event: makeEvent('a2', 2005) }
],
currentCard: makeEvent('m1', 2003),
phase: 'PLACING'
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 2000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 2100
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 2200
});
assert.equal(s.soloReveal?.precisionBonus, 54);
assert.equal(s.roundBank, 154);

// risk next card and miss -> 154 burns
s = {
...s,
phase: 'PLACING',
currentCard: makeEvent('m2', 1950)
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 2,
now: 3000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 3100
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 3200
});
assert.equal(s.phase, 'RESULT_SOLO_LOSS');
assert.equal(s.soloReveal?.burnedPoints, 154);
assert.equal(s.roundBank, 0);
});

test('solo 15th card writes into top-15 leaderboard sorted cleanly', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Чемпіон',
seenIds: [],
now: 1000
});
s = {
...s,
cardsPlayed: 14,
players: [{ ...s.players[0], score: 2900, hits: 14 }],
timeline: [{ event: makeEvent('a1', 1950), isAnchor: true }],
currentCard: makeEvent('m15', 2010),
phase: 'PLACING'
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 5000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 5100
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 5200
});
s = applyArcadeAction(s, {
type: 'solo_continue',
playerId: 'p1',
seenIds: [],
now: 6000
});
assert.equal(s.status, 'RESULTS');
assert.equal(s.soloPlacementRank, 1);
assert.equal(s.isNewRecord, true);
assert.equal(s.leaderboard[0].name, 'Чемпіон');
assert.equal(s.leaderboard[0].score, 3000);
assert.ok(s.leaderboard.length <= MAX_LEADERBOARD);
});

test('sync duel locks secretly, reveals together, escalates 10->15->sudden death', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p1',
name: 'Анна',
seenIds: [],
now: 1000
});
assert.equal(s.status, 'WAITING_DUEL');
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p2',
name: 'Іван',
seenIds: [],
now: 2000
});
assert.equal(s.status, 'PLAYING');
assert.equal(s.mode, 'duel');
assert.equal(s.targetCards, 10);

// p1 locks -> still PLACING until p2 locks
s = {
...s,
cardsPlayed: 9,
players: [
{ ...s.players[0], score: 500 },
{ ...s.players[1], score: 500 }
],
timeline: [{ event: makeEvent('a1', 1980), isAnchor: true }],
currentCard: makeEvent('d10', 2010)
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 3000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 3100
});
assert.equal(s.phase, 'PLACING');

s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p2',
slot: 1,
now: 3200
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p2',
now: 3300
});
assert.equal(s.phase, 'REVEALING');

s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 3500
});
assert.equal(s.phase, 'RESULT_DUEL');
assert.equal(s.players[0].score, 600);
assert.equal(s.players[1].score, 600);

// tied after 10 -> +5 overtime
s = applyArcadeAction(s, {
type: 'duel_next_card',
seenIds: [],
now: 4000
});
assert.equal(s.status, 'PLAYING');
assert.equal(s.overtimeStage, 'plus5');
assert.equal(s.targetCards, 15);

// tie again at card 15 -> sudden death by 1
s = {
...s,
cardsPlayed: 15,
phase: 'RESULT_DUEL',
players: [
{ ...s.players[0], score: 900 },
{ ...s.players[1], score: 900 }
]
};
s = applyArcadeAction(s, {
type: 'duel_next_card',
seenIds: [],
now: 5000
});
assert.equal(s.overtimeStage, 'sudden_death');
assert.equal(s.targetCards, 16);

// p2 pulls ahead at card 16 -> duel ends with p2 winner
s = {
...s,
cardsPlayed: 16,
phase: 'RESULT_DUEL',
players: [
{ ...s.players[0], score: 900 },
{ ...s.players[1], score: 1000 }
]
};
s = applyArcadeAction(s, {
type: 'duel_next_card',
seenIds: [],
now: 6000
});
assert.equal(s.status, 'RESULTS');
assert.equal(s.winnerSlot, 1);
});

test('afk triggers at 180s, counts down 15s, dismisses on heartbeat, rotates on 0', () => {
let s = createInitialArcadeState('old-s', 'old-d', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Олег',
seenIds: [],
now: 1000
});

// 179s idle -> no warning yet
s = applyArcadeAction(s, {
type: 'tick_second',
now: 180_000,
nextSoloToken: 'new-s',
nextDuelToken: 'new-d'
});
assert.equal(s.afkWarning.active, false);

// 180s idle -> triggers 15s banking-terminal warning
s = applyArcadeAction(s, {
type: 'tick_second',
now: 181_000,
nextSoloToken: 'new-s',
nextDuelToken: 'new-d'
});
assert.equal(s.afkWarning.active, true);
assert.equal(s.afkWarning.secondsLeft, 15);

// heartbeat dismisses warning
s = applyArcadeAction(s, {
type: 'heartbeat',
playerId: 'p1',
now: 185_000
});
assert.equal(s.afkWarning.active, false);

// let it trigger again and count down to 0 -> returns to ATTRACT with new tokens
s = applyArcadeAction(s, {
type: 'tick_second',
now: 365_000,
nextSoloToken: 'rot-s',
nextDuelToken: 'rot-d'
});
assert.equal(s.afkWarning.active, true);
for (let i = 0; i < 15; i++) {
s = applyArcadeAction(s, {
type: 'tick_second',
now: 366_000 + i * 1000,
nextSoloToken: 'rot-s',
nextDuelToken: 'rot-d'
});
}
assert.equal(s.status, 'ATTRACT');
assert.equal(s.soloToken, 'rot-s');
assert.equal(s.duelToken, 'rot-d');
});

test('drawNextCard avoids player seenIds before repeating', () => {
const base = createInitialArcadeState('s1', 'd1', 1000);
const seenAllButOne = [
...base.customCards.map((c) => c.id)
];
// add two custom cards and use custom pack
let s = applyArcadeAction(base, {
type: 'update_settings',
patch: { enabledPacks: ['custom'] }
});
s = applyArcadeAction(s, {
type: 'add_custom_card',
year: 1995,
title: 'Seen Card',
fact: 'Seen'
});
s = applyArcadeAction(s, {
type: 'add_custom_card',
year: 2005,
title: 'Fresh Card',
fact: 'Fresh'
});
const seenId = s.customCards.find(
(c) => c.title_uk === 'Seen Card'
)!.id;
const pick = drawNextCard(
s,
[...seenAllButOne, seenId],
false,
() => 0
);
assert.equal(pick.card.title_uk, 'Fresh Card');
});

test('solo 25s timer hits zero -> timedOut no-answer loss burns bank', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Олексій',
seenIds: [],
now: 1000
});
assert.equal(s.turnSecondsLeft, 25);
s = {
...s,
roundBank: 230,
streak: 2,
timeline: [{ event: makeEvent('a1', 1980), isAnchor: true }],
currentCard: makeEvent('t1', 2010),
phase: 'PLACING'
};

// tick 24 times -> 1 second left with tick sound
for (let i = 0; i < 24; i++) {
s = applyArcadeAction(s, {
type: 'tick_second',
now: 2000 + i * 1000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
}
assert.equal(s.turnSecondsLeft, 1);
assert.equal(s.soundCue, 'tick');
assert.equal(s.phase, 'PLACING');

// 25th tick -> timeout no-answer
s = applyArcadeAction(s, {
type: 'tick_second',
now: 26_000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
assert.equal(s.phase, 'RESULT_SOLO_LOSS');
assert.equal(s.turnSecondsLeft, 0);
assert.equal(s.soundCue, 'timeup');
assert.equal(s.soloReveal?.timedOut, true);
assert.equal(s.soloReveal?.selectedSlot, null);
assert.equal(s.soloReveal?.burnedPoints, 230);
assert.equal(s.roundBank, 0);
assert.equal(s.players[0].misses, 1);
assert.equal(s.lastActivityAt, 1000);
});

test('duel 25s timer lets locked player score while absent player times out', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p1',
name: 'Тарас',
seenIds: [],
now: 1000
});
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p2',
name: 'Остап',
seenIds: [],
now: 1500
});
s = {
...s,
timeline: [{ event: makeEvent('a1', 1980), isAnchor: true }],
currentCard: makeEvent('d1', 2005),
phase: 'PLACING',
turnSecondsLeft: 1
};

// p1 answers right, p2 never answers (walked away)
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 2000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 2100
});
assert.equal(s.phase, 'PLACING');

// timer expires -> enters REVEALING with timeup cue
s = applyArcadeAction(s, {
type: 'tick_second',
now: 3000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
assert.equal(s.phase, 'REVEALING');
assert.equal(s.soundCue, 'timeup');

// complete_reveal scores p1 and marks p2 timedOut
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 5000
});
assert.equal(s.phase, 'RESULT_DUEL');
const o1 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p1');
const o2 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p2');
assert.equal(o1?.isCorrect, true);
assert.equal(o1?.timedOut, false);
assert.equal(o1?.totalPoints, 100);
assert.equal(o2?.isCorrect, false);
assert.equal(o2?.timedOut, true);
assert.equal(o2?.totalPoints, 0);
});

test('atomicStore writes safely and recovers automatically from corrupt primary via .bak', async () => {
const fs = await import('fs');
const os = await import('os');
const path = await import('path');
const { readJsonSafe, writeJsonAtomic } = await import(
'../utils/atomicStore'
);

const dir = fs.mkdtempSync(
path.join(os.tmpdir(), 'chrono-atomic-test-')
);
const target = path.join(dir, 'state.json');

assert.equal(writeJsonAtomic(target, { score: 500 }), true);
assert.equal(writeJsonAtomic(target, { score: 900 }), true);
assert.equal(fs.existsSync(`${target}.bak`), true);

// simulate sudden android tv power cut corrupting primary file
fs.writeFileSync(target, '{ "score": 90', 'utf8');
const recovered = readJsonSafe<{ score: number }>(target);
assert.equal(recovered?.score, 500);

fs.rmSync(dir, { recursive: true, force: true });
});

test('standalone cards.json deck has >= 100 cards (800-2026), ~25% Dnipro and ~25% Beer', async () => {
const { BUILTIN_EVENTS } = await import('./packs');
assert.ok(BUILTIN_EVENTS.length >= 100);

const ids = new Set<string>();
let dniproCount = 0;
let beerCount = 0;
let invCount = 0;

for (const c of BUILTIN_EVENTS) {
assert.ok(!ids.has(c.id), `duplicate card id: ${c.id}`);
ids.add(c.id);
assert.ok(
c.year >= 800 && c.year <= 2026,
`year out of 800..2026 range: ${c.id} (${c.year})`
);
assert.ok(c.title_uk.trim().length > 4);
assert.ok(c.title_en.trim().length > 4);
assert.ok(c.fact_uk.trim().length > 8);
if (c.category === 'dnipro') dniproCount++;
else if (c.category === 'beer') beerCount++;
else if (c.category === 'inventions_facts') invCount++;
}

assert.equal(dniproCount, 28);
assert.equal(beerCount, 100);
assert.equal(invCount, 56);
assert.equal(BUILTIN_EVENTS.length, 184);
});

test('solo timer expiry auto-submits selected slot as real answer', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Олексій',
seenIds: [],
now: 1000
});
s = {
...s,
timeline: [{ event: makeEvent('a1', 1950), isAnchor: true }],
currentCard: makeEvent('c1', 2000),
phase: 'PLACING',
turnSecondsLeft: 1
};
// select slot 1 (> 1950) without tapping confirm
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 2000
});
assert.equal(s.players[0].selectedSlot, 1);
assert.equal(s.players[0].lockedIn, false);

// timer expires -> auto-locks and reveals chosen slot
s = applyArcadeAction(s, {
type: 'tick_second',
now: 3000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
assert.equal(s.phase, 'REVEALING');
assert.equal(s.turnSecondsLeft, 0);
assert.equal(s.players[0].lockedIn, true);
assert.equal(s.soundCue, 'reveal');

// complete_reveal scores the auto-submitted slot cleanly
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 5200
});
assert.equal(s.phase, 'RESULT_SOLO_WIN');
assert.equal(s.soloReveal?.isCorrect, true);
assert.equal(s.soloReveal?.timedOut, false);
assert.equal(s.soloReveal?.selectedSlot, 1);
assert.equal(s.roundBank, 100);
});

test('duel timer expiry auto-submits unconfirmed selected slot while null slot times out', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p1',
name: 'Тарас',
seenIds: [],
now: 1000
});
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p2',
name: 'Остап',
seenIds: [],
now: 1500
});
s = {
...s,
timeline: [{ event: makeEvent('a1', 1950), isAnchor: true }],
currentCard: makeEvent('c1', 2005),
phase: 'PLACING',
turnSecondsLeft: 1
};
// p1 taps slot 1 without pressing confirm; p2 taps nothing
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 2000
});
assert.equal(s.players[0].lockedIn, false);

// timer hits 0 -> p1 auto-locks, enters REVEALING
s = applyArcadeAction(s, {
type: 'tick_second',
now: 3000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
assert.equal(s.phase, 'REVEALING');
assert.equal(s.players[0].lockedIn, true);
assert.equal(s.players[1].lockedIn, false);

// complete_reveal awards p1 and marks only p2 timedOut
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 5200
});
assert.equal(s.phase, 'RESULT_DUEL');
const o1 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p1');
const o2 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p2');
assert.equal(o1?.isCorrect, true);
assert.equal(o1?.timedOut, false);
assert.equal(o1?.selectedSlot, 1);
assert.equal(o1?.totalPoints, 100);
assert.equal(o2?.isCorrect, false);
assert.equal(o2?.timedOut, true);
assert.equal(o2?.totalPoints, 0);
});

test('duel speed bonus follows fibonacci per full second and ignores < 1s', () => {
assert.deepEqual(calcDuelSpeedBonus(0), { diffSec: 0, bonus: 0 });
assert.deepEqual(calcDuelSpeedBonus(999), { diffSec: 0, bonus: 0 });
assert.deepEqual(calcDuelSpeedBonus(1000), { diffSec: 1, bonus: 1 });
assert.deepEqual(calcDuelSpeedBonus(1999), { diffSec: 1, bonus: 1 });
assert.deepEqual(calcDuelSpeedBonus(2000), { diffSec: 2, bonus: 2 });
assert.deepEqual(calcDuelSpeedBonus(3500), { diffSec: 3, bonus: 3 });
assert.deepEqual(calcDuelSpeedBonus(4100), { diffSec: 4, bonus: 5 });
assert.deepEqual(calcDuelSpeedBonus(5800), { diffSec: 5, bonus: 8 });
assert.deepEqual(calcDuelSpeedBonus(6000), { diffSec: 6, bonus: 13 });
assert.deepEqual(calcDuelSpeedBonus(7200), { diffSec: 7, bonus: 21 });
assert.deepEqual(calcDuelSpeedBonus(8000), { diffSec: 8, bonus: 34 });
assert.deepEqual(calcDuelSpeedBonus(9000), { diffSec: 9, bonus: 55 });
assert.deepEqual(calcDuelSpeedBonus(20000), { diffSec: 20, bonus: 55 });
});

test('duel awards fibonacci speed bonus only to faster correct player on >= 1s lead', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p1',
name: 'Тарас',
seenIds: [],
now: 1000
});
s = applyArcadeAction(s, {
type: 'join_duel',
playerId: 'p2',
name: 'Остап',
seenIds: [],
now: 2000
});

// round 1: both right, p1 faster by 4.3s -> p1 gets +5 fib bonus
s = {
...s,
timeline: [{ event: makeEvent('a1', 1950), isAnchor: true }],
currentCard: makeEvent('c1', 2005),
phase: 'PLACING',
turnStartedAt: 2000
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 3500
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 4000
});
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p2',
slot: 1,
now: 8000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p2',
now: 8300
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 10500
});
let o1 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p1');
let o2 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p2');
assert.equal(o1?.speedDiffSec, 4);
assert.equal(o1?.speedBonus, 5);
assert.equal(o1?.totalPoints, 105);
assert.equal(o1?.answerTimeMs, 2000);
assert.equal(o2?.speedBonus, 0);
assert.equal(o2?.totalPoints, 100);
assert.equal(o2?.answerTimeMs, 6300);

// round 2: p1 faster by 5.2s but WRONG, p2 slower and RIGHT -> no speed bonus
s = applyArcadeAction(s, {
type: 'duel_next_card',
seenIds: [],
now: 15000
});
s = {
...s,
timeline: [{ event: makeEvent('a2', 1950), isAnchor: true }],
currentCard: makeEvent('c2', 2010),
phase: 'PLACING',
turnStartedAt: 15000
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 0,
now: 16000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 16200
});
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p2',
slot: 1,
now: 21000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p2',
now: 21400
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 23600
});
o1 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p1');
o2 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p2');
assert.equal(o1?.isCorrect, false);
assert.equal(o1?.speedBonus, 0);
assert.equal(o1?.totalPoints, 0);
assert.equal(o2?.isCorrect, true);
assert.equal(o2?.speedBonus, 0);
assert.equal(o2?.totalPoints, 120);

// round 3: p1 locks early, p2 picks slot unconfirmed until timer hits 0 (+5.1s gap)
s = applyArcadeAction(s, {
type: 'duel_next_card',
seenIds: [],
now: 30000
});
s = {
...s,
timeline: [{ event: makeEvent('a3', 1950), isAnchor: true }],
currentCard: makeEvent('c3', 2015),
phase: 'PLACING',
turnStartedAt: 30000,
turnSecondsLeft: 1
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 31000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 31500
});
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p2',
slot: 1,
now: 35000
});
s = applyArcadeAction(s, {
type: 'tick_second',
now: 36600,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 38800
});
o1 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p1');
o2 = s.duelReveal?.outcomes.find((o) => o.playerId === 'p2');
assert.equal(o1?.speedDiffSec, 5);
assert.equal(o1?.speedBonus, 8);
assert.equal(o1?.totalPoints, 108);
assert.equal(o2?.speedBonus, 0);
assert.equal(o2?.isCorrect, true);
});

test('solo 25s decision timer auto-banks roundBank at zero and moves to next card', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'join_solo',
playerId: 'p1',
name: 'Тарас',
seenIds: [],
now: 1000
});
s = {
...s,
timeline: [{ event: makeEvent('a1', 1950), isAnchor: true }],
currentCard: makeEvent('c1', 2000),
phase: 'PLACING'
};
s = applyArcadeAction(s, {
type: 'select_slot',
playerId: 'p1',
slot: 1,
now: 2000
});
s = applyArcadeAction(s, {
type: 'confirm_slot',
playerId: 'p1',
now: 2100
});
s = applyArcadeAction(s, {
type: 'complete_reveal',
now: 2200
});
assert.equal(s.phase, 'RESULT_SOLO_WIN');
assert.equal(s.roundBank, 100);
assert.equal(s.decisionSecondsLeft, 25);

// tick 24 times -> 1 second left with tick sound
for (let i = 0; i < 24; i++) {
s = applyArcadeAction(s, {
type: 'tick_second',
now: 3000 + i * 1000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
}
assert.equal(s.decisionSecondsLeft, 1);
assert.equal(s.soundCue, 'tick');
assert.equal(s.phase, 'RESULT_SOLO_WIN');
assert.equal(s.players[0].score, 0);

// 25th tick -> banks +100 and moves to next card
s = applyArcadeAction(s, {
type: 'tick_second',
now: 28_000,
nextSoloToken: 's2',
nextDuelToken: 'd2'
});
assert.equal(s.phase, 'PLACING');
assert.equal(s.players[0].score, 100);
assert.equal(s.roundBank, 0);
assert.equal(s.streak, 0);
assert.equal(s.soundCue, 'bank');
assert.equal(s.timeline.length, 1);
assert.equal(s.timeline[0].event.id, 'c1');
});

test('multi-select enabledPacks filters pool and keeps at least one pack', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'update_settings',
patch: { enabledPacks: ['dnipro', 'beer'] }
});
const pool = getAvailablePool(s);
assert.equal(pool.length, 128);
assert.ok(
pool.every(
(c) => c.category === 'dnipro' || c.category === 'beer'
)
);

// empty array falls back safely to all packs
s = applyArcadeAction(s, {
type: 'update_settings',
patch: { enabledPacks: [] }
});
assert.equal(s.settings.enabledPacks.length, 4);
});

test('rename_leaderboard_entry updates player name cleanly', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
const targetId = s.leaderboard[0].id;
s = applyArcadeAction(s, {
type: 'rename_leaderboard_entry',
id: targetId,
name: '  Степан  Козак  '
});
assert.equal(s.leaderboard[0].name, 'Степан Козак');
});

test('merge_synced_cards adds new and updates existing while keeping manual cards', () => {
let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'add_custom_card',
year: 2012,
title: 'Ручна картка',
fact: 'Факт'
});
const manualId = s.customCards[0].id;

s = applyArcadeAction(s, {
type: 'merge_synced_cards',
cards: [
{
id: 'sync-beer-1',
year: 1998,
title_uk: 'Синхронізована подія 1',
title_en: 'Synced event 1',
fact_uk: 'Факт 1',
fact_en: 'Fact 1',
category: 'beer',
isCustom: true
}
]
});
assert.equal(s.customCards.length, 2);
assert.ok(s.customCards.some((c) => c.id === manualId));

// re-sync same id updates it without duplicating
s = applyArcadeAction(s, {
type: 'merge_synced_cards',
cards: [
{
id: 'sync-beer-1',
year: 1999,
title_uk: 'Оновлена подія 1',
title_en: 'Updated event 1',
fact_uk: 'Оновлений факт',
fact_en: 'Updated fact',
category: 'beer',
isCustom: true
}
]
});
assert.equal(s.customCards.length, 2);
const updated = s.customCards.find((c) => c.id === 'sync-beer-1');
assert.equal(updated?.year, 1999);
assert.equal(updated?.title_uk, 'Оновлена подія 1');
});

test('packCrypto seals and unseals .cfpx packs and rejects wrong key or tampering', () => {
const sample: ChronoEvent[] = [
{
id: 'remote-1',
year: 1884,
title_uk: 'Перша партія локального елю',
title_en: 'First local ale batch',
fact_uk: 'Тестовий опис події для перевірки шифрування',
fact_en: 'Test fact',
category: 'beer',
isCustom: true
}
];
const sealed = sealCardPack(sample, 'super-secret-key-2026');
assert.ok(sealed.startsWith('CFPX1.'));
// plaintext title must never leak in sealed envelope
assert.equal(sealed.includes('Перша партія'), false);
assert.equal(sealed.includes('1884'), false);

const opened = unsealCardPack(sealed, 'super-secret-key-2026');
assert.equal(opened.length, 1);
assert.equal(opened[0].id, 'remote-1');
assert.equal(opened[0].year, 1884);
assert.equal(opened[0].category, 'beer');

// wrong passphrase throws
assert.throws(
() => unsealCardPack(sealed, 'wrong-key-123'),
/Wrong sync key/
);

// tampered ciphertext throws
const parts = sealed.split('.');
const firstChar = parts[4][0];
parts[4] = (firstChar === 'A' ? 'B' : 'A') + parts[4].slice(1);
assert.throws(
() => unsealCardPack(parts.join('.'), 'super-secret-key-2026'),
/Wrong sync key/
);
});

test('multi-pack .cfpx metadata and dynamic remotePacks multiselect filtering', () => {
const rockCards: ChronoEvent[] = [
{
id: 'rock-1',
year: 1969,
title_uk: 'Фестиваль Вудсток у США',
title_en: 'Woodstock festival',
fact_uk: 'Легендарний рок-фестиваль зібрав понад 400 тисяч людей.',
fact_en: 'Legendary rock festival.',
category: 'rock-history',
isCustom: true
}
];
const sealed = sealCardPack(rockCards, 'test-key-99', {
packId: 'rock-history',
packTitle: 'Історія року'
});
const opened = unsealCardPackWithMeta(sealed, 'test-key-99', 'rock');
assert.equal(opened.packId, 'rock-history');
assert.equal(opened.packTitle, 'Історія року');
assert.equal(opened.cards[0].category, 'rock-history');
assert.equal(opened.cards[0].syncedFromPack, 'rock-history');

let s = createInitialArcadeState('s1', 'd1', 1000);
s = applyArcadeAction(s, {
type: 'add_custom_card',
year: 2001,
title: 'Власна картка',
fact: 'Ручна'
});
s = applyArcadeAction(s, {
type: 'merge_synced_cards',
cards: opened.cards,
packs: [
{
id: opened.packId,
title: opened.packTitle,
fileName: 'rock-history.cfpx',
cardCount: 1,
syncedAt: 2000
}
],
replaceSynced: true
});
assert.equal(s.remotePacks.length, 1);
assert.equal(s.remotePacks[0].title, 'Історія року');
assert.ok(s.settings.enabledPacks.includes('rock-history'));
assert.equal(s.customCards.length, 2);

// select ONLY the synced remote pack -> pool has only rock-1
s = applyArcadeAction(s, {
type: 'update_settings',
patch: { enabledPacks: ['rock-history'] }
});
const onlyRock = getAvailablePool(s);
assert.equal(onlyRock.length, 1);
assert.equal(onlyRock[0].id, 'rock-1');
});


