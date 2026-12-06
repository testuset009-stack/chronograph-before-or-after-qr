// authoritative steampunk qr arcade cabinet server
// manages rotating qr tokens, seat auth, afk watchdog, and pin admin
import crypto from 'crypto';
import dns from 'dns/promises';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import http from 'http';
import https from 'https';
import net from 'net';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
applyArcadeAction,
cleanEnabledPacks,
cleanPlayerName,
createInitialArcadeState,
sortAndCapLeaderboard
} from './src/game/engine';
import {
ALL_CARD_CATEGORIES,
ArcadeMode,
ArcadeState,
CardCategory,
ChronoEvent,
EngineAction,
RemotePackMeta
} from './src/game/types';
import {
readJsonSafe,
resolveDataDir,
writeJsonAtomic
} from './src/utils/atomicStore';
import { unsealCardPackWithMeta } from './src/utils/packCrypto';

// resolve server folder safely in both esm dev and cjs android bundle
// avoids import.meta.url crashes when esbuild compiles to cjs
const SERVER_DIR =
typeof __dirname === 'string' && __dirname
? __dirname
: path.dirname(fileURLToPath(import.meta.url));

// load build-time env file when present next to server
// supports pack-sync.env too because android aapt drops dotfiles
function loadLocalEnvFile(filePath: string): void {
try {
if (!fs.existsSync(filePath)) return;
const raw = fs.readFileSync(filePath, 'utf8');
for (const line of raw.split(/\r?\n/)) {
const trimmed = line.trim();
if (!trimmed || trimmed.startsWith('#')) continue;
const eq = trimmed.indexOf('=');
if (eq <= 0) continue;
const key = trimmed.slice(0, eq).trim();
let val = trimmed.slice(eq + 1).trim();
if (
(val.startsWith('"') && val.endsWith('"')) ||
(val.startsWith("'") && val.endsWith("'"))
) {
val = val.slice(1, -1);
}
if (key && val) {
process.env[key] = val;
}
}
} catch {
// ignore unreadable env file
}
}

loadLocalEnvFile(path.join(SERVER_DIR, '.env'));
loadLocalEnvFile(path.join(SERVER_DIR, 'pack-sync.env'));

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// public github repository hosting encrypted packs/*.cfpx files
// lightweight built-in deck key keeps raw links non-spoiler
const DEFAULT_PACKS_REPO =
'testuset009-stack/chronograph-packs';
const DEFAULT_PACKS_BRANCH = 'main';
const DEFAULT_PACKS_DIR = 'packs';
const DEFAULT_PACK_SYNC_KEY = 'purplefox-chrono-deck-v1';
const MAX_REMOTE_PACKS = 30;

function getPackSyncKey(): string {
return (process.env.PACK_SYNC_KEY || '').trim() || DEFAULT_PACK_SYNC_KEY;
}

// android tv apk passes private files dir via CHRONO_DATA_DIR
// local dev falls back cleanly to ./data folder
const DATA_DIR = resolveDataDir(path.join(SERVER_DIR, 'data'));
loadLocalEnvFile(path.join(DATA_DIR, '.env'));
loadLocalEnvFile(path.join(DATA_DIR, 'pack-sync.env'));
const STATE_FILE = path.join(DATA_DIR, 'arcade-state.json');
const PLAYERS_FILE = path.join(DATA_DIR, 'players.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

// create unguessable short token for each qr attract cycle
// prevents manual url typing or stale tab hijack
function makeToken(bytes = 7): string {
return crypto.randomBytes(bytes).toString('base64url');
}

// hash pin with scrypt and random 16-byte salt
// keeps admin pin unreadable even if disk file is viewed
function hashPin(pin: string, saltHex?: string): {
salt: string;
hash: string;
} {
const salt = saltHex || crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
return { salt, hash: derived };
}

function timingSafeStrEqual(a: string, b: string): boolean {
const ba = Buffer.from(a, 'utf8');
const bb = Buffer.from(b, 'utf8');
if (ba.length !== bb.length) return false;
return crypto.timingSafeEqual(ba, bb);
}

interface StoredAdminPin {
salt: string;
hash: string;
}

function getEnvPin(): string {
return (process.env.ADMIN_PIN || '').trim();
}

function loadStoredAdminPin(): StoredAdminPin | null {
const raw = readJsonSafe<Partial<StoredAdminPin>>(ADMIN_FILE);
if (
raw &&
typeof raw.salt === 'string' &&
typeof raw.hash === 'string' &&
raw.salt &&
raw.hash
) {
return { salt: raw.salt, hash: raw.hash };
}
return null;
}

function saveStoredAdminPin(record: StoredAdminPin): void {
writeJsonAtomic(ADMIN_FILE, record);
}

function verifyAdminPin(candidate: string): boolean {
const envPin = getEnvPin();
if (envPin) {
return timingSafeStrEqual(candidate, envPin);
}
const stored = loadStoredAdminPin();
if (!stored) return false;
const check = hashPin(candidate, stored.salt);
return timingSafeStrEqual(check.hash, stored.hash);
}

function isValidPinFormat(pin: string): boolean {
return /^\d{4,8}$/.test(pin);
}

// server-side player memory indexed strictly by invisible playerId
// prevents two players with the same name from sharing seen cards
interface PlayersDb {
byId: Record<
string,
{ name: string; seenIds: string[]; updatedAt: number }
>;
recentNames: string[];
}

function loadPlayersDb(): PlayersDb {
const raw = readJsonSafe<Partial<PlayersDb>>(PLAYERS_FILE);
if (raw && typeof raw === 'object') {
return {
byId: raw.byId && typeof raw.byId === 'object' ? raw.byId : {},
recentNames: Array.isArray(raw.recentNames)
? raw.recentNames.slice(0, 12)
: []
};
}
return { byId: {}, recentNames: [] };
}

const playersDb = loadPlayersDb();

function savePlayersDb(): void {
writeJsonAtomic(PLAYERS_FILE, playersDb);
}

function normName(name: string): string {
return name.trim().toLowerCase();
}

// merge phone seenIds with server record strictly by playerId
// display name is visual only and never merges distinct players
function mergePlayerProfile(
playerId: string,
name: string,
clientSeen: string[]
): string[] {
const clean = cleanPlayerName(name);
const key = normName(clean);
const fromId = playersDb.byId[playerId]?.seenIds || [];
const merged = Array.from(
new Set([...fromId, ...clientSeen])
).slice(-160);

playersDb.byId[playerId] = {
name: clean,
seenIds: merged,
updatedAt: Date.now()
};

const nextRecent = [
clean,
...playersDb.recentNames.filter(
(n) => normName(n) !== key
)
].slice(0, 10);
playersDb.recentNames = nextRecent;
savePlayersDb();
return merged;
}

function recordCardSeenForActive(cardId: string | undefined): void {
if (!cardId || arcadeState.players.length === 0) return;
for (const p of arcadeState.players) {
const cur = playersDb.byId[p.playerId]?.seenIds || [];
if (!cur.includes(cardId)) {
const next = [...cur, cardId].slice(-160);
playersDb.byId[p.playerId] = {
name: p.name,
seenIds: next,
updatedAt: Date.now()
};
}
}
savePlayersDb();
}

function getCombinedSeenIds(): string[] {
const all: string[] = [];
for (const p of arcadeState.players) {
const ids = playersDb.byId[p.playerId]?.seenIds || [];
all.push(...ids);
}
return Array.from(new Set(all));
}

// migrate legacy single pack setting into multi-select array
// keeps older arcade-state.json files working after upgrade
function migrateEnabledPacks(
rawSettings: Record<string, unknown> | undefined,
remotePackIds: string[] = []
): CardCategory[] {
if (!rawSettings) {
return [...ALL_CARD_CATEGORIES, ...remotePackIds];
}
if (Array.isArray(rawSettings.enabledPacks)) {
return cleanEnabledPacks(
rawSettings.enabledPacks,
remotePackIds
);
}
const legacy = rawSettings.pack;
if (typeof legacy === 'string' && legacy !== 'all') {
return cleanEnabledPacks([legacy], remotePackIds);
}
return [...ALL_CARD_CATEGORIES, ...remotePackIds];
}

// load persisted top-15 leaderboard, custom cards, and settings
// always boots cleanly into ATTRACT with fresh rotated qr tokens
function loadArcadeState(): ArcadeState {
const fresh = createInitialArcadeState(
makeToken(),
makeToken(),
Date.now()
);
fresh.recentNames = playersDb.recentNames;
const raw = readJsonSafe<Partial<ArcadeState>>(STATE_FILE);
if (raw && typeof raw === 'object') {
const rawSettings = raw.settings as
| Record<string, unknown>
| undefined;
const remotePacks: RemotePackMeta[] = Array.isArray(
raw.remotePacks
)
? raw.remotePacks.filter(
(p): p is RemotePackMeta =>
Boolean(p && typeof p.id === 'string' && p.id)
)
: [];
const remoteIds = remotePacks.map((p) => p.id);
return {
...fresh,
leaderboard: Array.isArray(raw.leaderboard)
? sortAndCapLeaderboard(raw.leaderboard)
: fresh.leaderboard,
customCards: Array.isArray(raw.customCards)
? raw.customCards
: [],
remotePacks,
settings: {
...fresh.settings,
...(raw.settings || {}),
lang: 'uk',
enabledPacks: migrateEnabledPacks(rawSettings, remoteIds),
syncPackUrl:
typeof rawSettings?.syncPackUrl === 'string'
? rawSettings.syncPackUrl.trim()
: '',
wifiSsid:
typeof rawSettings?.wifiSsid === 'string'
? rawSettings.wifiSsid.trim().slice(0, 64)
: '',
wifiPassword:
typeof rawSettings?.wifiPassword === 'string'
? rawSettings.wifiPassword.trim().slice(0, 64)
: ''
},
recentNames: playersDb.recentNames
};
}
return fresh;
}

// block loopback, lan, link-local, and metadata ip addresses
// protects server-side pack fetch from ssrf attacks
function isBlockedIp(addr: string): boolean {
const lower = addr.trim().toLowerCase();
if (lower.startsWith('::ffff:')) {
return isBlockedIp(lower.slice(7));
}
if (net.isIPv4(lower)) {
const parts = lower.split('.').map(Number);
if (parts.length !== 4 || parts.some(Number.isNaN)) {
return true;
}
const [a, b] = parts;
if (a === 0 || a === 10 || a === 127) return true;
if (a === 169 && b === 254) return true;
if (a === 172 && b >= 16 && b <= 31) return true;
if (a === 192 && b === 168) return true;
if (a === 100 && b >= 64 && b <= 127) return true;
if (a >= 224) return true;
return false;
}
if (net.isIPv6(lower)) {
if (lower === '::' || lower === '::1') return true;
if (lower.startsWith('fc') || lower.startsWith('fd')) {
return true;
}
if (/^fe[89ab]/.test(lower)) return true;
if (lower.startsWith('ff')) return true;
return false;
}
return true;
}

// check remote pack url is public https and resolves outside lan
// blocks redirects and local hosts before making any network call
async function assertSafeHttpsUrl(
rawUrl: string
): Promise<URL> {
let parsed: URL;
try {
parsed = new URL(rawUrl.trim());
} catch {
throw new Error('Невірний формат посилання');
}
if (parsed.protocol !== 'https:') {
throw new Error('Дозволено лише HTTPS-посилання');
}
if (parsed.username || parsed.password) {
throw new Error('Посилання не повинно містити логін/пароль');
}
const host = parsed.hostname.toLowerCase();
if (
!host ||
host === 'localhost' ||
host.endsWith('.local') ||
host.endsWith('.internal')
) {
throw new Error('Локальні адреси заборонені');
}
if (net.isIP(host)) {
if (isBlockedIp(host)) {
throw new Error('Приватні IP-адреси заборонені');
}
return parsed;
}
const records = await dns.lookup(host, {
all: true,
verbatim: true
});
if (!records.length) {
throw new Error('Не вдалося знайти домен');
}
for (const rec of records) {
if (isBlockedIp(rec.address)) {
throw new Error('Домен веде на приватну адресу');
}
}
return parsed;
}

// download https text with strict no-redirect, timeout, and byte cap
// uses built-in node https so older android nodejs-mobile runtimes work
function httpsGetBounded(
targetUrl: URL,
headers: Record<string, string>,
maxBytes = 2 * 1024 * 1024,
timeoutMs = 8000
): Promise<{ status: number; body: string }> {
return new Promise((resolve, reject) => {
const req = https.request(
{
protocol: targetUrl.protocol,
hostname: targetUrl.hostname,
port: targetUrl.port || 443,
path: `${targetUrl.pathname}${targetUrl.search}`,
method: 'GET',
headers,
timeout: timeoutMs
},
(res) => {
const status = res.statusCode || 0;
if (status >= 300 && status < 400) {
res.resume();
reject(new Error('Редиректи заборонені'));
return;
}
const chunks: Buffer[] = [];
let total = 0;
res.on('data', (chunk: Buffer) => {
total += chunk.byteLength;
if (total > maxBytes) {
req.destroy(new Error('Файл занадто великий (> 2 МБ)'));
return;
}
chunks.push(chunk);
});
res.on('end', () => {
resolve({
status,
body: Buffer.concat(chunks).toString('utf8')
});
});
res.on('error', reject);
}
);
req.on('timeout', () => {
req.destroy(new Error('Час очікування вичерпано'));
});
req.on('error', reject);
req.end();
});
}

function saveArcadeState(state: ArcadeState): void {
const persist = {
leaderboard: state.leaderboard,
customCards: state.customCards,
remotePacks: state.remotePacks,
settings: state.settings
};
writeJsonAtomic(STATE_FILE, persist);
}

// rank local ipv4 interfaces preferring real wifi/ethernet lan
// skips docker, vpn tunnels, and link-local virtual bridges
function getLocalIpInfo(): {
ip: string;
candidates: { iface: string; address: string }[];
} {
const nets = os.networkInterfaces();
const skipRe =
/^(lo|docker|veth|br-|virbr|tun|tap|wg|tailscale|zt|vbox|vmnet)/i;
const found: {
iface: string;
address: string;
score: number;
}[] = [];

for (const name of Object.keys(nets)) {
if (skipRe.test(name)) continue;
const list = nets[name] || [];
for (const net of list) {
if (
net.family !== 'IPv4' ||
net.internal ||
net.address.startsWith('169.254.')
) {
continue;
}
let score = 10;
if (/^(wlan|wi-?fi|eth|en\d|enp)/i.test(name)) score += 30;
if (net.address.startsWith('192.168.')) score += 40;
else if (net.address.startsWith('10.')) score += 20;
else if (/^172\.(1[6-9]|2\d|3[01])\./.test(net.address)) {
score += 15;
}
found.push({ iface: name, address: net.address, score });
}
}

found.sort((a, b) => b.score - a.score);
return {
ip: found[0]?.address || '127.0.0.1',
candidates: found.map((f) => ({
iface: f.iface,
address: f.address
}))
};
}

let arcadeState: ArcadeState = loadArcadeState();

// in-memory seat tokens bound to active session only
// cleared immediately whenever cabinet returns to ATTRACT
const activeSeats = new Map<string, string>();

// in-memory admin bearer sessions with 2-hour expiration
const adminSessions = new Map<string, number>();
const ADMIN_TTL_MS = 2 * 60 * 60 * 1000;

function createAdminSession(): string {
const token = crypto.randomBytes(24).toString('base64url');
adminSessions.set(token, Date.now() + ADMIN_TTL_MS);
return token;
}

function requireAdminAuth(
req: Request,
res: Response,
next: NextFunction
): void {
const auth = req.headers.authorization || '';
if (!auth.startsWith('Bearer ')) {
res.status(401).json({ ok: false, error: 'Unauthorized' });
return;
}
const token = auth.slice(7).trim();
const exp = adminSessions.get(token);
if (!exp || exp < Date.now()) {
adminSessions.delete(token);
res.status(401).json({ ok: false, error: 'Session expired' });
return;
}
next();
}

let revealTimer: ReturnType<typeof setTimeout> | null = null;
let autoNextTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers(): void {
if (revealTimer) {
clearTimeout(revealTimer);
revealTimer = null;
}
if (autoNextTimer) {
clearTimeout(autoNextTimer);
autoNextTimer = null;
}
}

const app = express();
app.use(express.json({ limit: '1mb' }));

const httpServer = http.createServer(app);
const wss = new WebSocketServer({
server: httpServer,
path: '/ws'
});

function broadcastState(): void {
const payload = JSON.stringify({
type: 'state',
state: arcadeState
});
wss.clients.forEach((client) => {
if (client.readyState === WebSocket.OPEN) {
client.send(payload);
}
});
}

// apply engine action, sync persistence, and schedule timers
// single authoritative dispatch pipeline for the cabinet
function dispatchArcade(action: EngineAction): ArcadeState {
const prevStatus = arcadeState.status;
const prevPhase = arcadeState.phase;
const prevCardId = arcadeState.currentCard?.id;

const next = applyArcadeAction(arcadeState, action);
if (next === arcadeState) {
return arcadeState;
}

arcadeState = {
...next,
recentNames: playersDb.recentNames
};

// clear seat bindings whenever cabinet returns to attract
if (arcadeState.status === 'ATTRACT') {
activeSeats.clear();
clearTimers();
}

// record newly revealed or drawn cards in players memory
if (
arcadeState.currentCard?.id &&
arcadeState.currentCard.id !== prevCardId
) {
recordCardSeenForActive(arcadeState.currentCard.id);
}
if (arcadeState.timeline[0]?.event.id && prevStatus !== 'PLAYING') {
recordCardSeenForActive(arcadeState.timeline[0].event.id);
}

// persist when records, cards, or settings change
if (
arcadeState.status === 'RESULTS' ||
action.type === 'update_settings' ||
action.type === 'add_custom_card' ||
action.type === 'import_custom_cards' ||
action.type === 'merge_synced_cards' ||
action.type === 'delete_custom_card' ||
action.type === 'rename_leaderboard_entry' ||
action.type === 'delete_leaderboard_entry' ||
action.type === 'clear_leaderboard' ||
action.type === 'seed_demo_leaderboard'
) {
saveArcadeState(arcadeState);
}

broadcastState();

// schedule odometer spin finish (2.2s)
if (
prevPhase !== 'REVEALING' &&
arcadeState.phase === 'REVEALING'
) {
clearTimers();
revealTimer = setTimeout(() => {
revealTimer = null;
if (arcadeState.phase === 'REVEALING') {
dispatchArcade({
type: 'complete_reveal',
now: Date.now()
});
}
}, 2200);
}

// auto-advance duel after 4.2s result reveal
if (
prevPhase !== 'RESULT_DUEL' &&
arcadeState.phase === 'RESULT_DUEL'
) {
if (autoNextTimer) clearTimeout(autoNextTimer);
autoNextTimer = setTimeout(() => {
autoNextTimer = null;
if (arcadeState.phase === 'RESULT_DUEL') {
dispatchArcade({
type: 'duel_next_card',
seenIds: getCombinedSeenIds(),
now: Date.now()
});
}
}, 4200);
}

// auto-finish solo final 15th card after 3.4s celebration
if (
arcadeState.mode === 'solo' &&
(arcadeState.phase === 'RESULT_SOLO_WIN' ||
arcadeState.phase === 'RESULT_SOLO_LOSS') &&
arcadeState.cardsPlayed >= arcadeState.targetCards
) {
if (autoNextTimer) clearTimeout(autoNextTimer);
autoNextTimer = setTimeout(() => {
autoNextTimer = null;
const p0 = arcadeState.players[0];
if (
p0 &&
arcadeState.status === 'PLAYING' &&
arcadeState.cardsPlayed >= arcadeState.targetCards
) {
dispatchArcade({
type: 'solo_continue',
playerId: p0.playerId,
seenIds: getCombinedSeenIds(),
now: Date.now()
});
}
}, 3400);
}

return arcadeState;
}

// 1-second authoritative loop for afk watchdog and results return
const watchdogLoop = setInterval(() => {
if (
arcadeState.status === 'WAITING_DUEL' ||
arcadeState.status === 'PLAYING' ||
arcadeState.status === 'RESULTS'
) {
dispatchArcade({
type: 'tick_second',
now: Date.now(),
nextSoloToken: makeToken(),
nextDuelToken: makeToken()
});
}
}, 1000);

wss.on('connection', (ws) => {
ws.send(
JSON.stringify({
type: 'state',
state: arcadeState
})
);
});

// public cabinet state and lan discovery endpoints
app.get('/api/arcade/state', (_req, res) => {
res.json(arcadeState);
});

app.get('/api/network', (_req, res) => {
const info = getLocalIpInfo();
res.json({
ip: info.ip,
port: PORT,
lanOrigin: `http://${info.ip}:${PORT}`,
candidates: info.candidates
});
});

// expose standalone event deck file directly for review
app.get('/cards.json', (_req, res) => {
res.sendFile(path.join(SERVER_DIR, 'src', 'data', 'cards.json'));
});

// dev-only debug shortcuts (never exposed in production builds)
if (!IS_PROD) {
app.post('/api/debug/trigger-afk', (_req, res) => {
const updated = dispatchArcade({
type: 'trigger_afk',
now: Date.now()
});
res.json({ ok: true, state: updated });
});

app.post('/api/debug/fast-timer', (_req, res) => {
const updated = dispatchArcade({
type: 'set_turn_timer',
seconds: 3
});
res.json({ ok: true, state: updated });
});

app.post('/api/debug/reset', (_req, res) => {
const updated = dispatchArcade({
type: 'return_to_attract',
nextSoloToken: makeToken(),
nextDuelToken: makeToken(),
now: Date.now()
});
res.json({ ok: true, state: updated });
});
}

// restore active player seat after phone reload or screen lock
app.post('/api/arcade/reattach', (req, res) => {
const body = req.body as {
seatToken?: string;
playerId?: string;
};
const seatToken =
typeof body.seatToken === 'string' ? body.seatToken.trim() : '';
const playerId =
typeof body.playerId === 'string' ? body.playerId.trim() : '';

if (!seatToken || !playerId) {
res.status(403).json({ ok: false, error: 'expired' });
return;
}

const mappedPlayer = activeSeats.get(seatToken);
const stillSeated = arcadeState.players.some(
(p) => p.playerId === playerId
);
if (!mappedPlayer || mappedPlayer !== playerId || !stillSeated) {
res.status(403).json({ ok: false, error: 'expired' });
return;
}

res.json({
ok: true,
seatToken,
playerId,
seenIds: playersDb.byId[playerId]?.seenIds || [],
state: arcadeState
});
});

// player joins solo or duel by presenting scanned qr token
app.post('/api/arcade/join', (req, res) => {
const body = req.body as {
mode?: ArcadeMode;
token?: string;
playerId?: string;
name?: string;
seenIds?: string[];
};
const mode = body.mode;
const token = typeof body.token === 'string' ? body.token.trim() : '';
const playerId =
typeof body.playerId === 'string' && body.playerId.trim()
? body.playerId.trim().slice(0, 64)
: '';
const name = typeof body.name === 'string' ? body.name : '';
const clientSeen = Array.isArray(body.seenIds)
? body.seenIds.filter((x): x is string => typeof x === 'string')
: [];

if ((mode !== 'solo' && mode !== 'duel') || !playerId) {
res.status(400).json({ ok: false, error: 'bad_request' });
return;
}

const expectedToken =
mode === 'solo' ? arcadeState.soloToken : arcadeState.duelToken;

// reject stale or manually guessed tokens immediately
if (!token || !timingSafeStrEqual(token, expectedToken)) {
res.status(403).json({ ok: false, error: 'invalid_token' });
return;
}

// allow already-seated playerId to resume seamlessly on reload
const alreadySeated = arcadeState.players.some(
(p) => p.playerId === playerId
);
if (alreadySeated && arcadeState.mode === mode) {
const seatToken = makeToken(18);
activeSeats.set(seatToken, playerId);
res.json({
ok: true,
seatToken,
playerId,
seenIds: playersDb.byId[playerId]?.seenIds || clientSeen,
state: arcadeState
});
return;
}

// check cabinet availability for requested mode
if (mode === 'solo' && arcadeState.status !== 'ATTRACT') {
res.status(409).json({ ok: false, error: 'busy' });
return;
}
if (mode === 'duel') {
const canJoinDuel =
arcadeState.status === 'ATTRACT' ||
(arcadeState.status === 'WAITING_DUEL' &&
arcadeState.mode === 'duel' &&
arcadeState.players.length < 2);
if (!canJoinDuel) {
res.status(409).json({ ok: false, error: 'busy' });
return;
}
}

const mergedSeen = mergePlayerProfile(playerId, name, clientSeen);
const seatToken = makeToken(18);
activeSeats.set(seatToken, playerId);

const updated = dispatchArcade(
mode === 'solo'
? {
type: 'join_solo',
playerId,
name,
seenIds: mergedSeen,
now: Date.now()
}
: {
type: 'join_duel',
playerId,
name,
seenIds: Array.from(
new Set([...getCombinedSeenIds(), ...mergedSeen])
),
now: Date.now()
}
);

res.json({
ok: true,
seatToken,
playerId,
seenIds: playersDb.byId[playerId]?.seenIds || mergedSeen,
state: updated
});
});

// authenticated player gameplay actions (verified by seatToken)
app.post('/api/arcade/player-action', (req, res) => {
const body = req.body as {
seatToken?: string;
action?: { type?: string; slot?: number };
};
const seatToken =
typeof body.seatToken === 'string' ? body.seatToken : '';
const playerId = activeSeats.get(seatToken);

if (!playerId) {
res.status(403).json({ ok: false, error: 'expired' });
return;
}

const isSeated = arcadeState.players.some(
(p) => p.playerId === playerId
);
if (!isSeated) {
activeSeats.delete(seatToken);
res.status(403).json({ ok: false, error: 'expired' });
return;
}

const act = body.action;
if (!act || typeof act.type !== 'string') {
res.status(400).json({ ok: false, error: 'bad_request' });
return;
}

const now = Date.now();
let updated = arcadeState;

if (act.type === 'select_slot' && typeof act.slot === 'number') {
updated = dispatchArcade({
type: 'select_slot',
playerId,
slot: Math.round(act.slot),
now
});
} else if (act.type === 'confirm_slot') {
updated = dispatchArcade({
type: 'confirm_slot',
playerId,
now
});
} else if (act.type === 'solo_bank') {
updated = dispatchArcade({
type: 'solo_bank',
playerId,
seenIds: getCombinedSeenIds(),
now
});
} else if (act.type === 'solo_continue') {
updated = dispatchArcade({
type: 'solo_continue',
playerId,
seenIds: getCombinedSeenIds(),
now
});
} else if (act.type === 'duel_ready_next') {
updated = dispatchArcade({
type: 'duel_ready_next',
playerId,
seenIds: getCombinedSeenIds(),
now
});
} else if (act.type === 'heartbeat') {
updated = dispatchArcade({
type: 'heartbeat',
playerId,
now
});
} else if (act.type === 'finish_now') {
if (arcadeState.status === 'RESULTS') {
updated = dispatchArcade({
type: 'return_to_attract',
nextSoloToken: makeToken(),
nextDuelToken: makeToken(),
now
});
}
} else {
res.status(400).json({ ok: false, error: 'bad_request' });
return;
}

res.json({
ok: true,
seenIds: playersDb.byId[playerId]?.seenIds || [],
state: updated
});
});

// admin pin status (never exposes pin or hash)
app.get('/api/admin/status', (_req, res) => {
const usingEnvPin = Boolean(getEnvPin());
const hasStored = Boolean(loadStoredAdminPin());
const syncReady = Boolean(getPackSyncKey());
res.json({
needsSetup: !usingEnvPin && !hasStored,
usingEnvPin,
syncReady
});
});

// one-time admin pin bootstrap when no pin is configured yet
app.post('/api/admin/bootstrap', (req, res) => {
if (getEnvPin() || loadStoredAdminPin()) {
res.status(409).json({ ok: false, error: 'Already configured' });
return;
}
const pin =
typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
if (!isValidPinFormat(pin)) {
res.status(400).json({
ok: false,
error: 'PIN must be 4-8 digits'
});
return;
}
saveStoredAdminPin(hashPin(pin));
const token = createAdminSession();
res.json({ ok: true, token });
});

// admin pin login returning in-memory bearer session token
app.post('/api/admin/login', (req, res) => {
const pin =
typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
if (!pin || !verifyAdminPin(pin)) {
res.status(401).json({ ok: false, error: 'Invalid PIN' });
return;
}
const token = createAdminSession();
res.json({ ok: true, token });
});

app.post('/api/admin/logout', requireAdminAuth, (req, res) => {
const token = (req.headers.authorization || '').slice(7).trim();
adminSessions.delete(token);
res.json({ ok: true });
});

app.post('/api/admin/change-pin', requireAdminAuth, (req, res) => {
if (getEnvPin()) {
res.status(400).json({
ok: false,
error: 'PIN is locked by ADMIN_PIN environment variable'
});
return;
}
const currentPin =
typeof req.body?.currentPin === 'string'
? req.body.currentPin.trim()
: '';
const newPin =
typeof req.body?.newPin === 'string'
? req.body.newPin.trim()
: '';
if (!verifyAdminPin(currentPin)) {
res.status(401).json({
ok: false,
error: 'Current PIN is incorrect'
});
return;
}
if (!isValidPinFormat(newPin)) {
res.status(400).json({
ok: false,
error: 'New PIN must be 4-8 digits'
});
return;
}
saveStoredAdminPin(hashPin(newPin));
adminSessions.clear();
const nextToken = createAdminSession();
res.json({ ok: true, token: nextToken });
});

// protected admin mutations for settings, records, cards, reset
app.post('/api/admin/action', requireAdminAuth, (req, res) => {
const body = req.body as Record<string, unknown>;
const type = typeof body?.type === 'string' ? body.type : '';
const now = Date.now();

let updated = arcadeState;
if (type === 'return_to_attract') {
updated = dispatchArcade({
type: 'return_to_attract',
nextSoloToken: makeToken(),
nextDuelToken: makeToken(),
now
});
} else if (type === 'update_settings' && body.patch) {
updated = dispatchArcade({
type: 'update_settings',
patch: body.patch as Partial<ArcadeState['settings']>
});
} else if (type === 'add_custom_card') {
updated = dispatchArcade({
type: 'add_custom_card',
year: Number(body.year),
title: String(body.title || ''),
fact: String(body.fact || '')
});
} else if (type === 'import_custom_cards') {
updated = dispatchArcade({
type: 'import_custom_cards',
rawText: String(body.rawText || '')
});
} else if (type === 'delete_custom_card') {
updated = dispatchArcade({
type: 'delete_custom_card',
id: String(body.id || '')
});
} else if (type === 'rename_leaderboard_entry') {
updated = dispatchArcade({
type: 'rename_leaderboard_entry',
id: String(body.id || ''),
name: String(body.name || '')
});
} else if (type === 'delete_leaderboard_entry') {
updated = dispatchArcade({
type: 'delete_leaderboard_entry',
id: String(body.id || '')
});
} else if (type === 'clear_leaderboard') {
updated = dispatchArcade({ type: 'clear_leaderboard' });
} else if (type === 'seed_demo_leaderboard') {
updated = dispatchArcade({ type: 'seed_demo_leaderboard' });
} else {
res.status(400).json({ ok: false, error: 'Unsupported action' });
return;
}

res.json({ ok: true, state: updated });
});

// one-click multi-pack sync scanning packs/*.cfpx in github repo
// builds raw urls strictly from allowlisted filenames and repo
app.post('/api/admin/sync-packs', requireAdminAuth, async (_req, res) => {
const keyStr = getPackSyncKey();

const repoSlug =
(process.env.PACK_SYNC_REPO || '').trim() ||
DEFAULT_PACKS_REPO;
if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoSlug)) {
res.status(400).json({
ok: false,
error: 'Некоректна назва репозиторію пакетів'
});
return;
}

const listUrlStr = `https://api.github.com/repos/${repoSlug}/contents/${DEFAULT_PACKS_DIR}?ref=${DEFAULT_PACKS_BRANCH}`;
let safeListUrl: URL;
try {
safeListUrl = await assertSafeHttpsUrl(listUrlStr);
} catch (err) {
res.status(400).json({
ok: false,
error:
err instanceof Error ? err.message : 'Недопустима адреса'
});
return;
}

// fetch list of *.cfpx files inside packs/ folder
let fileNames: string[] = [];
try {
const listRes = await httpsGetBounded(
safeListUrl,
{
Accept: 'application/vnd.github+json',
'User-Agent': 'Chronograph-Arcade',
'Cache-Control': 'no-cache'
},
512 * 1024,
8000
);
if (listRes.status < 200 || listRes.status >= 300) {
res.status(502).json({
ok: false,
error: `GitHub повернув HTTP ${listRes.status}`
});
return;
}
const parsed = JSON.parse(listRes.body);
if (!Array.isArray(parsed)) {
res.status(502).json({
ok: false,
error: 'Неочікуваний формат каталогу пакетів'
});
return;
}
fileNames = parsed
.filter(
(item): item is { type: string; name: string } =>
Boolean(
item &&
typeof item === 'object' &&
item.type === 'file' &&
typeof item.name === 'string' &&
/^[a-z0-9][a-z0-9_-]{0,48}\.cfpx$/i.test(item.name)
)
)
.map((item) => item.name)
.sort()
.slice(0, MAX_REMOTE_PACKS);
} catch (err) {
res.status(502).json({
ok: false,
error:
err instanceof Error
? `Не вдалося отримати список пакетів: ${err.message}`
: 'Помилка мережі при запиті каталогу'
});
return;
}

if (fileNames.length === 0) {
res.status(400).json({
ok: false,
error: 'У папці packs/ немає файлів .cfpx'
});
return;
}

// download and decrypt each .cfpx pack from raw.githubusercontent
const now = Date.now();
const packs: RemotePackMeta[] = [];
const allCards: ChronoEvent[] = [];
const packMap = new Map<string, RemotePackMeta>();

for (const fileName of fileNames) {
const rawUrlStr = `https://raw.githubusercontent.com/${repoSlug}/${DEFAULT_PACKS_BRANCH}/${DEFAULT_PACKS_DIR}/${encodeURIComponent(fileName)}?ts=${now}`;
let safeRawUrl: URL;
try {
safeRawUrl = await assertSafeHttpsUrl(rawUrlStr);
} catch (err) {
res.status(400).json({
ok: false,
error:
err instanceof Error ? err.message : 'Недопустима адреса'
});
return;
}

let rawPack = '';
try {
const upstream = await httpsGetBounded(
safeRawUrl,
{
Accept: 'text/plain, application/octet-stream',
'User-Agent': 'Chronograph-Arcade',
'Cache-Control': 'no-cache'
},
2 * 1024 * 1024,
8000
);
if (upstream.status < 200 || upstream.status >= 300) {
res.status(502).json({
ok: false,
error: `Помилка завантаження ${fileName} (HTTP ${upstream.status})`
});
return;
}
rawPack = upstream.body;
} catch (err) {
res.status(502).json({
ok: false,
error:
err instanceof Error
? `Не вдалося завантажити ${fileName}: ${err.message}`
: `Помилка мережі для ${fileName}`
});
return;
}

try {
const stem = fileName.replace(/\.cfpx$/i, '');
const opened = unsealCardPackWithMeta(rawPack, keyStr, stem);
for (const card of opened.cards) {
allCards.push(card);
}
const existingPack = packMap.get(opened.packId);
if (existingPack) {
existingPack.cardCount += opened.cards.length;
} else {
const meta: RemotePackMeta = {
id: opened.packId,
title: opened.packTitle,
fileName,
cardCount: opened.cards.length,
syncedAt: now
};
packMap.set(opened.packId, meta);
packs.push(meta);
}
} catch (err) {
res.status(400).json({
ok: false,
error: `${fileName}: ${
err instanceof Error
? err.message
: 'помилка розшифровки'
}`
});
return;
}
}

const prevSyncedIds = new Set(
arcadeState.customCards
.filter((c) => Boolean(c.syncedFromPack))
.map((c) => c.id)
);
const nextSyncedIds = new Set(allCards.map((c) => c.id));
let added = 0;
let updatedCount = 0;
let removed = 0;
for (const id of nextSyncedIds) {
if (prevSyncedIds.has(id)) updatedCount++;
else added++;
}
for (const id of prevSyncedIds) {
if (!nextSyncedIds.has(id)) removed++;
}

const nextState = dispatchArcade({
type: 'merge_synced_cards',
cards: allCards,
packs,
replaceSynced: true
});

res.json({
ok: true,
packsCount: packs.length,
added,
updated: updatedCount,
removed,
totalSynced: allCards.length,
state: nextState
});
});

async function startServer(): Promise<void> {
if (!IS_PROD) {
const { createServer: createViteServer } = await import('vite');
const vite = await createViteServer({
server: { middlewareMode: true },
appType: 'spa'
});
app.use(vite.middlewares);
} else {
const distDir = path.join(SERVER_DIR, 'dist');
app.use(express.static(distDir));
app.get('*', (_req, res) => {
res.sendFile(path.join(distDir, 'index.html'));
});
}

httpServer.listen(PORT, '0.0.0.0', () => {
console.log(
`Chronograph QR Arcade server ready on http://0.0.0.0:${PORT}`
);
});
}

startServer();

function stopServer(): void {
clearInterval(watchdogLoop);
clearTimers();
wss.close();
httpServer.close(() => process.exit(0));
}

process.on('SIGINT', stopServer);
process.on('SIGTERM', stopServer);
