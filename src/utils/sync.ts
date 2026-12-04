// live websocket sync and localstorage player profile helpers
// keeps tv cabinet and smartphones in lockstep with zero lag
import { useEffect, useState } from 'react';
import { createInitialArcadeState } from '../game/engine';
import { ArcadeMode, ArcadeState } from '../game/types';

export interface LocalPlayerProfile {
playerId: string;
name: string;
seenIds: string[];
}

const PROFILE_KEY = 'chrono_qr_player_v1';

function getProfileKey(suffix?: string): string {
return suffix ? `${PROFILE_KEY}_${suffix}` : PROFILE_KEY;
}

// generate lightweight browser player id once per device
// persists in localstorage alongside name and seen cards
function makePlayerId(): string {
if (
typeof crypto !== 'undefined' &&
typeof crypto.randomUUID === 'function'
) {
return crypto.randomUUID();
}
return `pl-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

// load remembered name and seen card ids from localstorage
// falls back cleanly if tv ip changed or storage is blocked
export function loadLocalProfile(
suffix?: string
): LocalPlayerProfile {
try {
const raw = window.localStorage.getItem(getProfileKey(suffix));
if (raw) {
const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
return {
playerId:
typeof parsed.playerId === 'string' && parsed.playerId
? parsed.playerId
: makePlayerId(),
name: typeof parsed.name === 'string' ? parsed.name : '',
seenIds: Array.isArray(parsed.seenIds)
? parsed.seenIds.filter((x): x is string => typeof x === 'string')
: []
};
}
} catch {
// ignore private-mode storage blocks
}
return {
playerId: makePlayerId(),
name: '',
seenIds: []
};
}

// save updated player profile and merged seen card ids locally
// caps seen list at 160 recent cards to stay tiny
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
seenIds: uniqueSeen
})
);
} catch {
// ignore storage quota failures
}
}

// subscribe to authoritative arcade cabinet state over ws
// falls back to fast http polling if socket drops
export function useArcadeState(): {
state: ArcadeState;
connected: boolean;
lanOrigin: string;
} {
const [state, setState] = useState<ArcadeState>(() =>
createInitialArcadeState()
);
const [connected, setConnected] = useState(false);
const [lanOrigin, setLanOrigin] = useState('');

useEffect(() => {
let active = true;
let ws: WebSocket | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

// fetch detected lan ip so tv qr codes work on local wifi
fetch('/api/network')
.then((r) => (r.ok ? r.json() : null))
.then((data) => {
if (!active || !data) return;
if (typeof data.lanOrigin === 'string') {
setLanOrigin(data.lanOrigin);
}
})
.catch(() => {});

async function fetchSnapshot(): Promise<void> {
try {
const res = await fetch('/api/arcade/state');
if (!res.ok) return;
const data = (await res.json()) as ArcadeState;
if (active && data && typeof data.version === 'number') {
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
if (retryTimer) clearTimeout(retryTimer);
if (ws) ws.close();
};
}, []);

return { state, connected, lanOrigin };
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
