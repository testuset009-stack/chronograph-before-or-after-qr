// live websocket sync and localstorage player profile helpers
// keeps tv cabinet and smartphones in lockstep with zero lag
import { useEffect, useState } from 'react';
import { createInitialArcadeState } from '../game/engine';
import { ArcadeMode, ArcadeState } from '../game/types';

export interface LocalPlayerProfile {
playerId: string;
name: string;
seenIds: string[];
bestScore: number;
gamesPlayed: number;
lastPlayedAt: number;
}

export interface SavedSeat {
seatToken: string;
playerId: string;
mode: ArcadeMode;
savedAt: number;
}

const PROFILE_KEY = 'chrono_qr_player_v1';
const SEAT_KEY = 'chrono_qr_seat_v1';

function getProfileKey(suffix?: string): string {
return suffix ? `${PROFILE_KEY}_${suffix}` : PROFILE_KEY;
}

function getSeatKey(suffix?: string): string {
return suffix ? `${SEAT_KEY}_${suffix}` : SEAT_KEY;
}

// generate invisible persistent player uuid once per device
// stays tied to phone even if display name changes later
function makePlayerId(): string {
if (
typeof crypto !== 'undefined' &&
typeof crypto.randomUUID === 'function'
) {
return crypto.randomUUID();
}
return `pl-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

// load full player profile from localstorage
// creates and stores invisible playerId immediately on first visit
export function loadLocalProfile(
suffix?: string
): LocalPlayerProfile {
try {
const raw = window.localStorage.getItem(getProfileKey(suffix));
if (raw) {
const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
const existingId =
typeof parsed.playerId === 'string' && parsed.playerId
? parsed.playerId
: makePlayerId();
const loaded: LocalPlayerProfile = {
playerId: existingId,
name: typeof parsed.name === 'string' ? parsed.name : '',
seenIds: Array.isArray(parsed.seenIds)
? parsed.seenIds.filter((x): x is string => typeof x === 'string')
: [],
bestScore:
typeof parsed.bestScore === 'number' &&
Number.isFinite(parsed.bestScore)
? parsed.bestScore
: 0,
gamesPlayed:
typeof parsed.gamesPlayed === 'number' &&
Number.isFinite(parsed.gamesPlayed)
? parsed.gamesPlayed
: 0,
lastPlayedAt:
typeof parsed.lastPlayedAt === 'number'
? parsed.lastPlayedAt
: 0
};
if (!parsed.playerId) {
saveLocalProfile(loaded, suffix);
}
return loaded;
}
} catch {
// ignore private-mode storage blocks
}
const fresh: LocalPlayerProfile = {
playerId: makePlayerId(),
name: '',
seenIds: [],
bestScore: 0,
gamesPlayed: 0,
lastPlayedAt: 0
};
saveLocalProfile(fresh, suffix);
return fresh;
}

// save player name, invisible id, seen cards, and personal stats
// caps seen list at 160 recent cards to keep storage tiny
export function saveLocalProfile(
profile: LocalPlayerProfile,
suffix?: string
): void {
try {
const uniqueSeen = Array.from(
new Set(profile.seenIds)
).slice(-160);
window.localStorage.setItem(
getProfileKey(suffix),
JSON.stringify({
playerId: profile.playerId,
name: profile.name,
seenIds: uniqueSeen,
bestScore: profile.bestScore || 0,
gamesPlayed: profile.gamesPlayed || 0,
lastPlayedAt: profile.lastPlayedAt || 0
})
);
} catch {
// ignore storage quota failures
}
}

// store active seat token so accidental tab reload keeps game alive
// cleared automatically once match ends or server rotates tokens
export function loadSavedSeat(suffix?: string): SavedSeat | null {
try {
const raw = window.localStorage.getItem(getSeatKey(suffix));
if (!raw) return null;
const parsed = JSON.parse(raw) as Partial<SavedSeat>;
if (
typeof parsed.seatToken === 'string' &&
parsed.seatToken &&
typeof parsed.playerId === 'string' &&
parsed.playerId &&
(parsed.mode === 'solo' || parsed.mode === 'duel')
) {
return {
seatToken: parsed.seatToken,
playerId: parsed.playerId,
mode: parsed.mode,
savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0
};
}
} catch {
// skip unreadable seat
}
return null;
}

export function saveActiveSeat(
seat: SavedSeat,
suffix?: string
): void {
try {
window.localStorage.setItem(
getSeatKey(suffix),
JSON.stringify(seat)
);
} catch {
// ignore storage write block
}
}

export function clearSavedSeat(suffix?: string): void {
try {
window.localStorage.removeItem(getSeatKey(suffix));
} catch {
// ignore storage error
}
}

// subscribe to authoritative arcade cabinet state over ws
// falls back to fast http polling if socket drops
export function useArcadeState(): {
state: ArcadeState;
loaded: boolean;
connected: boolean;
lanOrigin: string;
syncState: (next: ArcadeState) => void;
} {
const [state, setState] = useState<ArcadeState>(() =>
createInitialArcadeState()
);
const [loaded, setLoaded] = useState(false);
const [connected, setConnected] = useState(false);
const [lanOrigin, setLanOrigin] = useState('');

function syncState(next: ArcadeState): void {
setLoaded(true);
setState((cur) => {
// accept fresh state or higher version from same cycle
if (next.version >= cur.version || next.soloToken !== cur.soloToken) {
return next;
}
return cur;
});
}

useEffect(() => {
let active = true;
let ws: WebSocket | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

// refresh detected lan ip on boot, reconnect, and every 10s
// ensures android tv updates qr codes once wi-fi comes online
function fetchNetwork(): void {
fetch('/api/network')
.then((r) => (r.ok ? r.json() : null))
.then((data) => {
if (!active || !data) return;
if (typeof data.lanOrigin === 'string') {
setLanOrigin((prev) =>
prev === data.lanOrigin ? prev : data.lanOrigin
);
}
})
.catch(() => {});
}

fetchNetwork();
window.addEventListener('online', fetchNetwork);
const netPoll = setInterval(fetchNetwork, 10000);

async function fetchSnapshot(): Promise<void> {
try {
const res = await fetch('/api/arcade/state');
if (!res.ok) return;
const data = (await res.json()) as ArcadeState;
if (active && data && typeof data.version === 'number') {
setLoaded(true);
setState(data);
}
} catch {
// wait for next poll
}
}

function connectWs(): void {
if (!active) return;
const proto =
window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const url = `${proto}//${window.location.host}/ws`;
try {
ws = new WebSocket(url);
} catch {
return;
}

ws.onopen = () => {
if (active) setConnected(true);
};

ws.onmessage = (ev) => {
try {
const msg = JSON.parse(String(ev.data));
if (msg && msg.type === 'state' && msg.state && active) {
setLoaded(true);
setState(msg.state as ArcadeState);
}
} catch {
// ignore malformed frame
}
};

ws.onclose = () => {
if (!active) return;
setConnected(false);
retryTimer = setTimeout(connectWs, 1500);
};
}

fetchSnapshot();
connectWs();

const poll = setInterval(() => {
if (!ws || ws.readyState !== WebSocket.OPEN) {
fetchSnapshot();
}
}, 2000);

return () => {
active = false;
clearInterval(poll);
clearInterval(netPoll);
window.removeEventListener('online', fetchNetwork);
if (retryTimer) clearTimeout(retryTimer);
if (ws) ws.close();
};
}, []);

return { state, loaded, connected, lanOrigin, syncState };
}

export interface JoinResult {
ok: boolean;
error?: 'invalid_token' | 'busy' | 'bad_request';
seatToken?: string;
playerId?: string;
seenIds?: string[];
state?: ArcadeState;
}

// join active arcade session using scanned qr token
// merges seen cards with tv server profile memory
export async function joinArcadeSession(payload: {
mode: ArcadeMode;
token: string;
playerId: string;
name: string;
seenIds: string[];
}): Promise<JoinResult> {
try {
const res = await fetch('/api/arcade/join', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload)
});
return (await res.json()) as JoinResult;
} catch {
return { ok: false, error: 'bad_request' };
}
}

export interface PlayerActionResult {
ok: boolean;
error?: 'expired' | 'invalid_seat' | 'bad_request';
seenIds?: string[];
state?: ArcadeState;
}

// dispatch authenticated player move with seat token
// returns expired flag if session timed out or rotated
export async function sendPlayerAction(payload: {
seatToken: string;
action: Record<string, unknown>;
}): Promise<PlayerActionResult> {
try {
const res = await fetch('/api/arcade/player-action', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload)
});
return (await res.json()) as PlayerActionResult;
} catch {
return { ok: false, error: 'bad_request' };
}
}

// restore seated player session after tab reload or screen sleep
// succeeds only while cabinet match is still running for same id
export async function reattachArcadeSession(payload: {
seatToken: string;
playerId: string;
}): Promise<JoinResult> {
try {
const res = await fetch('/api/arcade/reattach', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload)
});
return (await res.json()) as JoinResult;
} catch {
return { ok: false, error: 'bad_request' };
}
}
