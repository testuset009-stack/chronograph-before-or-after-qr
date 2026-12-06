// core data models for chronograph qr arcade
// shared across server, tv, phone, and admin
export type Language = 'uk';

export type BuiltinCategory =
| 'dnipro'
| 'beer'
| 'inventions_facts'
| 'custom';

export type CardCategory = string;

export const ALL_CARD_CATEGORIES: BuiltinCategory[] = [
'dnipro',
'beer',
'inventions_facts',
'custom'
];

export type PackId = 'all' | CardCategory;

export interface RemotePackMeta {
id: string;
title: string;
fileName: string;
cardCount: number;
syncedAt: number;
}

export type ArcadeStatus =
| 'ATTRACT'
| 'WAITING_DUEL'
| 'PLAYING'
| 'RESULTS';

export type ArcadeMode = 'solo' | 'duel';

export type ArcadePhase =
| 'PLACING'
| 'REVEALING'
| 'RESULT_SOLO_WIN'
| 'RESULT_SOLO_LOSS'
| 'RESULT_DUEL';

export type OvertimeStage =
| 'none'
| 'plus5'
| 'sudden_death';

export type SoundCue =
| 'none'
| 'start'
| 'slot'
| 'reveal'
| 'win'
| 'loss'
| 'timeup'
| 'bank'
| 'jackpot'
| 'tick'
| 'afk';

export interface ChronoEvent {
id: string;
title_uk: string;
title_en: string;
year: number;
fact_uk: string;
fact_en: string;
category: CardCategory;
isCustom?: boolean;
syncedFromPack?: string;
}

export interface TimelineCard {
event: ChronoEvent;
isAnchor?: boolean;
justPlaced?: boolean;
wasCorrect?: boolean;
timedOut?: boolean;
}

export interface SlotBounds {
index: number;
minYear: number | null;
maxYear: number | null;
gapYears: number | null;
precisionBonus: number;
}

export interface ArcadePlayer {
slot: 0 | 1;
playerId: string;
name: string;
color: string;
score: number;
hits: number;
misses: number;
streak: number;
bestStreak: number;
selectedSlot: number | null;
lockedIn: boolean;
answeredAt: number | null;
readyNext: boolean;
}

export interface SoloReveal {
event: ChronoEvent;
selectedSlot: number | null;
correctSlot: number;
isCorrect: boolean;
timedOut: boolean;
baseStepPoints: number;
precisionBonus: number;
gapYears: number | null;
autoBanked: boolean;
awardedPoints: number;
burnedPoints: number;
}

export interface DuelPlayerOutcome {
playerId: string;
name: string;
color: string;
selectedSlot: number | null;
isCorrect: boolean;
timedOut: boolean;
basePoints: number;
streakBonus: number;
precisionBonus: number;
speedBonus: number;
speedDiffSec: number;
answerTimeMs: number | null;
totalPoints: number;
}

export interface DuelReveal {
event: ChronoEvent;
correctSlot: number;
gapYears: number | null;
outcomes: DuelPlayerOutcome[];
}

export interface LeaderboardEntry {
id: string;
playerId?: string;
name: string;
score: number;
hits: number;
misses: number;
bestStreak: number;
durationSec: number;
createdAt: string;
isDemo?: boolean;
}

export interface AfkWarning {
active: boolean;
secondsLeft: number;
totalSeconds: number;
}

export interface ArcadeSettings {
lang: Language;
enabledPacks: CardCategory[];
soundMuted: boolean;
turnTimerSec: number;
afkTimeoutSec: number;
afkCountdownSec: number;
resultsReturnSec: number;
publicBaseUrl: string;
syncPackUrl: string;
wifiSsid: string;
wifiPassword: string;
}

export interface ArcadeState {
version: number;
status: ArcadeStatus;
mode: ArcadeMode;
phase: ArcadePhase;
soloToken: string;
duelToken: string;
players: ArcadePlayer[];
timeline: TimelineCard[];
currentCard: ChronoEvent | null;
lastResolvedCard: ChronoEvent | null;
cardsPlayed: number;
targetCards: number;
overtimeStage: OvertimeStage;
turnSecondsLeft: number;
decisionSecondsLeft: number;
turnStartedAt: number;
streak: number;
roundBank: number;
usedIds: string[];
soloReveal: SoloReveal | null;
duelReveal: DuelReveal | null;
winnerSlot: 0 | 1 | null;
soloPlacementRank: number | null;
isNewRecord: boolean;
startedAt: number;
lastActivityAt: number;
resultsSecondsLeft: number;
afkWarning: AfkWarning;
leaderboard: LeaderboardEntry[];
recentNames: string[];
customCards: ChronoEvent[];
remotePacks: RemotePackMeta[];
settings: ArcadeSettings;
soundCue: SoundCue;
soundSeq: number;
}

export type EngineAction =
| {
type: 'join_solo';
playerId: string;
name: string;
seenIds: string[];
now: number;
}
| {
type: 'join_duel';
playerId: string;
name: string;
seenIds: string[];
now: number;
}
| {
type: 'select_slot';
playerId: string;
slot: number;
now: number;
}
| {
type: 'confirm_slot';
playerId: string;
now: number;
}
| {
type: 'complete_reveal';
now: number;
}
| {
type: 'solo_bank';
playerId: string;
seenIds?: string[];
now: number;
}
| {
type: 'solo_continue';
playerId: string;
seenIds: string[];
now: number;
}
| {
type: 'duel_next_card';
seenIds: string[];
now: number;
}
| {
type: 'duel_ready_next';
playerId: string;
seenIds: string[];
now: number;
}
| {
type: 'heartbeat';
playerId: string;
now: number;
}
| {
type: 'trigger_afk';
now: number;
}
| {
type: 'set_turn_timer';
seconds: number;
}
| {
type: 'tick_second';
now: number;
nextSoloToken: string;
nextDuelToken: string;
}
| {
type: 'return_to_attract';
nextSoloToken: string;
nextDuelToken: string;
now: number;
}
| {
type: 'update_settings';
patch: Partial<ArcadeSettings>;
}
| {
type: 'add_custom_card';
year: number;
title: string;
fact: string;
}
| {
type: 'import_custom_cards';
rawText: string;
}
| {
type: 'merge_synced_cards';
cards: ChronoEvent[];
packs?: RemotePackMeta[];
replaceSynced?: boolean;
}
| {
type: 'delete_custom_card';
id: string;
}
| {
type: 'rename_leaderboard_entry';
id: string;
name: string;
}
| {
type: 'delete_leaderboard_entry';
id: string;
}
| {
type: 'clear_leaderboard';
}
| {
type: 'seed_demo_leaderboard';
};
