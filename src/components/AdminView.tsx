// pin-protected steampunk /admin cabinet settings panel
// holds admin bearer token strictly in react memory
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { getCopy } from '../game/i18n';
import { BUILTIN_EVENTS } from '../game/packs';
import {
ALL_CARD_CATEGORIES,
ArcadeState,
CardCategory
} from '../game/types';
import { PurpleFoxMark } from './FoxLogo';

interface AdminViewProps {
state: ArcadeState;
}

type AdminTab = 'settings' | 'wifi' | 'records' | 'cards' | 'security';

export function AdminView({ state }: AdminViewProps) {
const t = getCopy(state.settings.lang);

const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
const [usingEnvPin, setUsingEnvPin] = useState(false);
const [syncReady, setSyncReady] = useState(true);
const [authToken, setAuthToken] = useState<string | null>(null);
const [pinInput, setPinInput] = useState('');
const [pinConfirm, setPinConfirm] = useState('');
const [authErr, setAuthErr] = useState('');

const [tab, setTab] = useState<AdminTab>('settings');
const [savedNote, setSavedNote] = useState('');

// local form buffers for settings (ukrainian only, multi-pack)
const [enabledPacks, setEnabledPacks] = useState<CardCategory[]>(
state.settings.enabledPacks || ALL_CARD_CATEGORIES
);
const [afkTimeout, setAfkTimeout] = useState(
state.settings.afkTimeoutSec
);
const [afkWarn, setAfkWarn] = useState(
state.settings.afkCountdownSec
);
const [resultsSec, setResultsSec] = useState(
state.settings.resultsReturnSec
);
const [publicUrl, setPublicUrl] = useState(
state.settings.publicBaseUrl
);
const [soundMuted, setSoundMuted] = useState(
state.settings.soundMuted
);
const [wifiSsid, setWifiSsid] = useState(
state.settings.wifiSsid || ''
);
const [wifiPassword, setWifiPassword] = useState(
state.settings.wifiPassword || ''
);
const [wifiSavedNote, setWifiSavedNote] = useState('');

// top-15 inline rename and two-step clear confirmation
const [confirmClear, setConfirmClear] = useState(false);
const [editingId, setEditingId] = useState<string | null>(null);
const [editingName, setEditingName] = useState('');

// custom card inputs and one-click pack sync
const [cardYear, setCardYear] = useState('2007');
const [cardTitle, setCardTitle] = useState('');
const [cardFact, setCardFact] = useState('');
const [bulkText, setBulkText] = useState('');
const [syncBusy, setSyncBusy] = useState(false);
const [syncMsg, setSyncMsg] = useState<{
ok: boolean;
text: string;
} | null>(null);

// change pin inputs
const [curPin, setCurPin] = useState('');
const [nextPin, setNextPin] = useState('');
const [pinMsg, setPinMsg] = useState('');

// live card counts per pack combining built-in and synced cards
const packCounts = useMemo(() => {
const byId = new Map<string, CardCategory>();
for (const c of BUILTIN_EVENTS) byId.set(c.id, c.category);
for (const c of state.customCards) byId.set(c.id, c.category);
const counts: Record<string, number> = {
dnipro: 0,
beer: 0,
inventions_facts: 0,
custom: 0
};
for (const p of state.remotePacks || []) {
counts[p.id] = 0;
}
for (const cat of byId.values()) {
counts[cat] = (counts[cat] || 0) + 1;
}
return counts;
}, [state.customCards, state.remotePacks]);

const manualCards = useMemo(
() => state.customCards.filter((c) => !c.syncedFromPack),
[state.customCards]
);

useEffect(() => {
fetch('/api/admin/status')
.then((r) => r.json())
.then((d) => {
setNeedsSetup(Boolean(d.needsSetup));
setUsingEnvPin(Boolean(d.usingEnvPin));
setSyncReady(Boolean(d.syncReady));
})
.catch(() => setNeedsSetup(false));
}, []);

useEffect(() => {
setEnabledPacks(
state.settings.enabledPacks || ALL_CARD_CATEGORIES
);
setAfkTimeout(state.settings.afkTimeoutSec);
setAfkWarn(state.settings.afkCountdownSec);
setResultsSec(state.settings.resultsReturnSec);
setPublicUrl(state.settings.publicBaseUrl);
setSoundMuted(state.settings.soundMuted);
setWifiSsid(state.settings.wifiSsid || '');
setWifiPassword(state.settings.wifiPassword || '');
}, [state.settings]);

function togglePack(cat: CardCategory): void {
setEnabledPacks((prev) => {
const exists = prev.includes(cat);
if (exists) {
if (prev.length <= 1) return prev;
return prev.filter((x) => x !== cat);
}
return [...prev, cat];
});
}

async function handleBootstrap(e: FormEvent): Promise<void> {
e.preventDefault();
setAuthErr('');
if (!/^\d{4,8}$/.test(pinInput)) {
setAuthErr('Потрібно 4–8 цифр');
return;
}
if (pinInput !== pinConfirm) {
setAuthErr('PIN-коди не збігаються');
return;
}
const res = await fetch('/api/admin/bootstrap', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ pin: pinInput })
});
const data = await res.json();
if (!res.ok || !data.token) {
setAuthErr(data.error || 'Помилка збереження');
return;
}
setNeedsSetup(false);
setAuthToken(data.token);
setPinInput('');
setPinConfirm('');
}

async function handleLogin(e: FormEvent): Promise<void> {
e.preventDefault();
setAuthErr('');
const res = await fetch('/api/admin/login', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ pin: pinInput })
});
const data = await res.json();
if (!res.ok || !data.token) {
setAuthErr(data.error || 'Невірний PIN');
return;
}
setAuthToken(data.token);
setPinInput('');
}

async function handleLogout(): Promise<void> {
if (authToken) {
await fetch('/api/admin/logout', {
method: 'POST',
headers: { Authorization: `Bearer ${authToken}` }
}).catch(() => {});
}
setAuthToken(null);
}

async function adminCall(
payload: Record<string, unknown>
): Promise<boolean> {
if (!authToken) return false;
const res = await fetch('/api/admin/action', {
method: 'POST',
headers: {
'Content-Type': 'application/json',
Authorization: `Bearer ${authToken}`
},
body: JSON.stringify(payload)
});
if (res.status === 401) {
setAuthToken(null);
return false;
}
return res.ok;
}

async function handleSaveSettings(e: FormEvent): Promise<void> {
e.preventDefault();
const ok = await adminCall({
type: 'update_settings',
patch: {
enabledPacks,
afkTimeoutSec: Number(afkTimeout),
afkCountdownSec: Number(afkWarn),
resultsReturnSec: Number(resultsSec),
publicBaseUrl: publicUrl.trim(),
soundMuted
}
});
if (ok) {
setSavedNote(t.adminSavedOk);
setTimeout(() => setSavedNote(''), 2000);
}
}

async function handleSaveWifi(e: FormEvent): Promise<void> {
e.preventDefault();
const ok = await adminCall({
type: 'update_settings',
patch: {
wifiSsid: wifiSsid.trim(),
wifiPassword: wifiPassword.trim()
}
});
if (ok) {
setWifiSavedNote(t.adminSavedOk);
setTimeout(() => setWifiSavedNote(''), 2000);
}
}

async function handleClearWifi(): Promise<void> {
setWifiSsid('');
setWifiPassword('');
const ok = await adminCall({
type: 'update_settings',
patch: {
wifiSsid: '',
wifiPassword: ''
}
});
if (ok) {
setWifiSavedNote(t.adminSavedOk);
setTimeout(() => setWifiSavedNote(''), 2000);
}
}

async function handleSaveRename(id: string): Promise<void> {
const trimmed = editingName.trim();
if (!trimmed) return;
const ok = await adminCall({
type: 'rename_leaderboard_entry',
id,
name: trimmed
});
if (ok) {
setEditingId(null);
setEditingName('');
}
}

async function handleConfirmClearRecords(): Promise<void> {
const ok = await adminCall({ type: 'clear_leaderboard' });
if (ok) {
setConfirmClear(false);
}
}

async function handleAddCard(e: FormEvent): Promise<void> {
e.preventDefault();
if (!cardTitle.trim()) return;
const ok = await adminCall({
type: 'add_custom_card',
year: Number(cardYear),
title: cardTitle.trim(),
fact: cardFact.trim()
});
if (ok) {
setCardTitle('');
setCardFact('');
}
}

async function handleBulkImport(): Promise<void> {
if (!bulkText.trim()) return;
const ok = await adminCall({
type: 'import_custom_cards',
rawText: bulkText
});
if (ok) setBulkText('');
}

// one-click sync of sealed .cfpx packs from configured repo
// server uses built-in repo url and bundled env decryption key
async function handleRemoteSync(): Promise<void> {
if (!authToken || syncBusy) return;
setSyncBusy(true);
setSyncMsg(null);
try {
const res = await fetch('/api/admin/sync-packs', {
method: 'POST',
headers: {
Authorization: `Bearer ${authToken}`
}
});
if (res.status === 401) {
setAuthToken(null);
return;
}
const data = await res.json();
if (!res.ok || !data.ok) {
setSyncMsg({
ok: false,
text: data.error || 'Не вдалося синхронізувати'
});
} else {
const packWord =
data.packsCount === 1
? 'пакет'
: data.packsCount >= 2 && data.packsCount <= 4
? 'пакети'
: 'пакетів';
setSyncMsg({
ok: true,
text: `Синхронізовано ${data.packsCount} ${packWord}: +${data.added} нових, оновлено ${data.updated}`
});
}
} catch {
setSyncMsg({
ok: false,
text: 'Немає з’єднання з сервером автомата'
});
} finally {
setSyncBusy(false);
}
}

async function handleChangePin(e: FormEvent): Promise<void> {
e.preventDefault();
setPinMsg('');
if (!authToken) return;
const res = await fetch('/api/admin/change-pin', {
method: 'POST',
headers: {
'Content-Type': 'application/json',
Authorization: `Bearer ${authToken}`
},
body: JSON.stringify({ currentPin: curPin, newPin: nextPin })
});
const data = await res.json();
if (!res.ok) {
setPinMsg(data.error || 'Помилка');
return;
}
if (data.token) setAuthToken(data.token);
setCurPin('');
setNextPin('');
setPinMsg(t.adminSavedOk);
}

const packOptions: {
id: CardCategory;
label: string;
isRemote?: boolean;
}[] = [
{ id: 'dnipro', label: t.packPop },
{ id: 'beer', label: t.packHistory },
{ id: 'inventions_facts', label: t.packScience },
{ id: 'custom', label: t.packCustom },
...(state.remotePacks || []).map((p) => ({
id: p.id,
label: p.title,
isRemote: true
}))
];

// PIN SETUP OR LOGIN GATE
if (!authToken) {
return (
<div
data-testid="admin-auth-gate"
className="flex min-h-screen flex-col items-center justify-center bg-[#120A07] px-5 py-10 text-[#F3E8DC]"
>
<div className="w-full max-w-md rounded-3xl border-2 border-[#C87544]/75 bg-[#1D110C] p-7">
<div className="flex items-center gap-3">
<PurpleFoxMark size={60} />
<div>
<div className="font-mono text-xs font-bold text-[#E3A074]">
{t.appTitle}
</div>
<h1 className="font-display text-2xl font-black text-[#F3E8DC]">
{needsSetup ? t.adminSetupTitle : t.adminLoginTitle}
</h1>
</div>
</div>

{needsSetup === null ? (
<p className="mt-6 text-sm text-[#B6947E]">...</p>
) : needsSetup ? (
<form onSubmit={handleBootstrap} className="mt-5 space-y-4">
<p className="text-sm text-[#D6B8A3]">{t.adminSetupDesc}</p>
<div>
<label
htmlFor="admin-pin-setup"
className="block text-sm font-bold text-[#D6B8A3]"
>
{t.adminPinLabel}
</label>
<input
id="admin-pin-setup"
data-testid="admin-pin-input"
type="password"
inputMode="numeric"
pattern="[0-9]{4,8}"
maxLength={8}
required
value={pinInput}
onChange={(e) => setPinInput(e.target.value)}
className="mt-1.5 w-full min-h-[48px] rounded-xl border-2 border-[#C87544]/60 bg-[#110906] px-4 font-mono text-2xl tracking-widest text-[#F3E8DC]"
/>
</div>
<div>
<label
htmlFor="admin-pin-confirm"
className="block text-sm font-bold text-[#D6B8A3]"
>
{t.adminPinConfirm}
</label>
<input
id="admin-pin-confirm"
data-testid="admin-pin-confirm"
type="password"
inputMode="numeric"
pattern="[0-9]{4,8}"
maxLength={8}
required
value={pinConfirm}
onChange={(e) => setPinConfirm(e.target.value)}
className="mt-1.5 w-full min-h-[48px] rounded-xl border-2 border-[#C87544]/60 bg-[#110906] px-4 font-mono text-2xl tracking-widest text-[#F3E8DC]"
/>
</div>
{authErr && (
<p className="text-sm font-bold text-rose-400">{authErr}</p>
)}
<button
type="submit"
data-testid="admin-submit-btn"
className="w-full min-h-[52px] rounded-xl border-2 border-[#5EEAD4] bg-[#155248] text-lg font-black text-[#F3E8DC]"
>
{t.adminSetPinBtn}
</button>
</form>
) : (
<form onSubmit={handleLogin} className="mt-5 space-y-4">
<div>
<label
htmlFor="admin-pin-login"
className="block text-sm font-bold text-[#D6B8A3]"
>
{t.adminPinLabel}
</label>
<input
id="admin-pin-login"
data-testid="admin-pin-input"
type="password"
inputMode="numeric"
maxLength={8}
required
value={pinInput}
onChange={(e) => setPinInput(e.target.value)}
className="mt-1.5 w-full min-h-[48px] rounded-xl border-2 border-[#C87544]/60 bg-[#110906] px-4 font-mono text-2xl tracking-widest text-[#F3E8DC]"
/>
</div>
{authErr && (
<p className="text-sm font-bold text-rose-400">{authErr}</p>
)}
<button
type="submit"
data-testid="admin-submit-btn"
className="w-full min-h-[52px] rounded-xl border-2 border-[#C87544] bg-[#361D12] text-lg font-black text-[#F3E8DC]"
>
{t.adminLoginBtn}
</button>
</form>
)}
</div>
</div>
);
}

// AUTHENTICATED ADMIN DASHBOARD
return (
<div
data-testid="admin-dashboard"
className="min-h-screen bg-[#120A07] px-4 py-6 text-[#F3E8DC]"
>
<div className="mx-auto max-w-4xl space-y-5">
<header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#C87544]/65 bg-[#1D110C] px-5 py-4">
<div className="flex items-center gap-3">
<PurpleFoxMark size={52} />
<div>
<h1 className="font-display text-xl font-black text-[#F3E8DC]">
{t.adminTitle}
</h1>
<p className="font-mono text-xs text-[#B6947E]">
{state.status} · {state.players.length} гравц.
</p>
</div>
</div>

<div className="flex items-center gap-2.5">
<button
type="button"
data-testid="admin-reset-arcade-btn"
onClick={() => adminCall({ type: 'return_to_attract' })}
className="min-h-[44px] rounded-xl border-2 border-[#2DD4BF]/70 bg-[#14342F] px-4 text-sm font-bold text-[#5EEAD4]"
>
{t.adminResetArcadeBtn}
</button>
<button
type="button"
onClick={handleLogout}
className="min-h-[44px] rounded-xl border border-[#C87544]/50 bg-[#281710] px-4 text-sm font-bold text-[#D6B8A3]"
>
{t.adminLogoutBtn}
</button>
</div>
</header>

<nav className="grid grid-cols-5 gap-2 rounded-2xl bg-[#1D110C] p-1.5">
{(
[
['settings', t.adminSettingsTab],
['wifi', t.adminWifiTab],
['records', t.adminRecordsTab],
['cards', t.adminCardsTab],
['security', t.adminSecurityTab]
] as const
).map(([id, label]) => (
<button
key={id}
type="button"
data-testid={`admin-tab-${id}`}
onClick={() => {
setTab(id);
setConfirmClear(false);
}}
className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
tab === id
? 'bg-[#C87544] text-[#140B08]'
: 'text-[#D6B8A3] hover:bg-[#2B1911]'
}`}
>
{label}
</button>
))}
</nav>

{/* TAB 1: CABINET SETTINGS (UK ONLY + MULTI-SELECT PACKS) */}
{tab === 'settings' && (
<form
onSubmit={handleSaveSettings}
className="space-y-5 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6"
>
<div>
<div className="text-sm font-bold text-[#D6B8A3]">
{t.adminPackLabel}
</div>
<p className="mt-0.5 text-xs text-[#B6947E]">
{t.adminPacksHint}
</p>
<div
data-testid="admin-packs-multiselect"
className="mt-2.5 grid gap-2.5 sm:grid-cols-2"
>
{packOptions.map((opt) => {
const checked = enabledPacks.includes(opt.id);
const count = packCounts[opt.id] || 0;
return (
<label
key={opt.id}
data-testid={`admin-pack-${opt.id}`}
className={`flex cursor-pointer items-center justify-between rounded-xl border-2 px-4 py-3 text-sm font-bold transition-colors ${
checked
? 'border-[#2DD4BF]/80 bg-[#14342F] text-[#F3E8DC]'
: 'border-[#C87544]/35 bg-[#110906] text-[#B6947E]'
}`}
>
<span className="flex min-w-0 items-center gap-2.5">
<input
type="checkbox"
checked={checked}
onChange={() => togglePack(opt.id)}
className="h-5 w-5 shrink-0 accent-[#2DD4BF]"
/>
<span className="truncate">{opt.label}</span>
{opt.isRemote && (
<span className="shrink-0 rounded bg-[#0F2F42] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7DD3FC]">
sync
</span>
)}
</span>
<span className="font-mono text-xs font-black text-[#E3A074] tabular-nums">
{count}
</span>
</label>
);
})}
</div>
</div>

<div className="grid gap-4 sm:grid-cols-2">
<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminAfkIdleLabel}
</label>
<input
type="number"
min={20}
max={900}
value={afkTimeout}
onChange={(e) => setAfkTimeout(Number(e.target.value))}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold text-[#F3E8DC]"
/>
</div>

<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminAfkWarnLabel}
</label>
<input
type="number"
min={5}
max={60}
value={afkWarn}
onChange={(e) => setAfkWarn(Number(e.target.value))}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold text-[#F3E8DC]"
/>
</div>

<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminResultsSecLabel}
</label>
<input
type="number"
min={4}
max={60}
value={resultsSec}
onChange={(e) => setResultsSec(Number(e.target.value))}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold text-[#F3E8DC]"
/>
</div>

<div className="flex items-center pt-5">
<label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-[#F3E8DC]">
<input
type="checkbox"
checked={soundMuted}
onChange={(e) => setSoundMuted(e.target.checked)}
className="h-5 w-5 accent-[#2DD4BF]"
/>
{t.adminMuteAudio}
</label>
</div>
</div>

<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminPublicUrlLabel}
</label>
<input
type="url"
value={publicUrl}
onChange={(e) => setPublicUrl(e.target.value)}
placeholder="http://chronograph.local:3000"
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-sm text-[#F3E8DC]"
/>
<p className="mt-1 text-xs text-[#B6947E]">
{t.adminPublicUrlHint}
</p>
</div>

<div className="flex items-center gap-4 pt-2">
<button
type="submit"
data-testid="admin-save-settings-btn"
className="min-h-[48px] rounded-xl border-2 border-[#5EEAD4] bg-[#155248] px-6 text-base font-black text-[#F3E8DC]"
>
{t.adminSaveSettings}
</button>
{savedNote && (
<span className="font-mono text-sm font-bold text-[#5EEAD4]">
{savedNote} ✓
</span>
)}
</div>
</form>
)}

{/* TAB 2: GUEST WI-FI DISPLAY ON TV ATTRACT SCREEN */}
{tab === 'wifi' && (
<form
onSubmit={handleSaveWifi}
data-testid="admin-wifi-form"
className="space-y-5 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6"
>
<div>
<h2 className="font-display text-lg font-black text-[#F3E8DC]">
{t.adminWifiTitle}
</h2>
<p className="mt-1 text-xs text-[#B6947E]">
{t.adminWifiDesc}
</p>
</div>

<div className="grid gap-4 sm:grid-cols-2">
<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminWifiSsidLabel}
</label>
<input
type="text"
maxLength={64}
data-testid="admin-wifi-ssid-input"
value={wifiSsid}
onChange={(e) => setWifiSsid(e.target.value)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold text-[#F3E8DC]"
/>
</div>

<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminWifiPassLabel}
</label>
<input
type="text"
maxLength={64}
data-testid="admin-wifi-pass-input"
value={wifiPassword}
onChange={(e) => setWifiPassword(e.target.value)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold text-[#F3E8DC]"
/>
</div>
</div>

<div className="flex flex-wrap items-center gap-3 pt-1">
<button
type="submit"
data-testid="admin-save-wifi-btn"
className="min-h-[48px] rounded-xl border-2 border-[#5EEAD4] bg-[#155248] px-6 text-base font-black text-[#F3E8DC]"
>
{t.adminWifiSaveBtn}
</button>
{(wifiSsid.trim() || wifiPassword.trim()) && (
<button
type="button"
data-testid="admin-clear-wifi-btn"
onClick={handleClearWifi}
className="min-h-[48px] rounded-xl border border-[#C87544]/60 bg-[#281710] px-5 text-sm font-bold text-[#D6B8A3]"
>
{t.adminWifiClearBtn}
</button>
)}
{wifiSavedNote && (
<span className="font-mono text-sm font-bold text-[#5EEAD4]">
{wifiSavedNote} ✓
</span>
)}
</div>
</form>
)}

{/* TAB 3: TOP-15 LEADERBOARD (INLINE RENAME + CLEAR CONFIRM) */}
{tab === 'records' && (
<div className="space-y-4 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6">
<div className="flex flex-wrap items-center gap-3">
{!confirmClear ? (
<button
type="button"
data-testid="admin-clear-records-btn"
onClick={() => setConfirmClear(true)}
className="min-h-[44px] rounded-xl border border-rose-400/70 bg-[#3B141C] px-4 text-sm font-bold text-rose-200"
>
{t.adminClearRecords}
</button>
) : (
<div
data-testid="admin-clear-confirm-bar"
className="flex flex-wrap items-center gap-2.5 rounded-xl border-2 border-rose-400 bg-[#3B141C] px-3.5 py-2"
>
<span className="text-sm font-bold text-rose-100">
{t.adminClearConfirmText}
</span>
<button
type="button"
data-testid="admin-clear-confirm-yes"
onClick={handleConfirmClearRecords}
className="min-h-[38px] rounded-lg bg-rose-600 px-3.5 text-xs font-black text-white"
>
{t.adminClearConfirmYes}
</button>
<button
type="button"
data-testid="admin-clear-confirm-no"
onClick={() => setConfirmClear(false)}
className="min-h-[38px] rounded-lg border border-[#C87544]/60 bg-[#1D110C] px-3.5 text-xs font-bold text-[#D6B8A3]"
>
{t.adminCancelBtn}
</button>
</div>
)}

<button
type="button"
onClick={() => {
setConfirmClear(false);
adminCall({ type: 'seed_demo_leaderboard' });
}}
className="min-h-[44px] rounded-xl border border-[#C87544]/70 bg-[#2C1910] px-4 text-sm font-bold text-[#E3A074]"
>
{t.adminRestoreDemo}
</button>
</div>

<div className="space-y-2">
{state.leaderboard.map((row, idx) => {
const isEditing = editingId === row.id;
return (
<div
key={row.id}
data-testid={`admin-record-row-${idx}`}
className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C87544]/30 bg-[#140B08] px-4 py-2.5 font-mono text-sm tabular-nums"
>
<div className="flex min-w-0 flex-1 items-center gap-3">
<span className="w-7 shrink-0 font-black text-[#E3A074]">
#{idx + 1}
</span>
{isEditing ? (
<div className="flex min-w-0 flex-1 items-center gap-2">
<input
type="text"
maxLength={24}
data-testid="admin-rename-input"
value={editingName}
onChange={(e) => setEditingName(e.target.value)}
onKeyDown={(e) => {
if (e.key === 'Enter') {
e.preventDefault();
handleSaveRename(row.id);
} else if (e.key === 'Escape') {
setEditingId(null);
}
}}
className="min-h-[36px] w-full max-w-[220px] rounded-lg border border-[#2DD4BF] bg-[#110906] px-2.5 font-sans text-sm font-bold text-[#F3E8DC]"
/>
<button
type="button"
data-testid="admin-rename-save"
onClick={() => handleSaveRename(row.id)}
className="min-h-[36px] rounded-lg border border-[#5EEAD4] bg-[#155248] px-3 font-sans text-xs font-black text-[#F3E8DC]"
>
{t.adminSaveBtn}
</button>
<button
type="button"
onClick={() => setEditingId(null)}
className="min-h-[36px] rounded-lg border border-[#C87544]/50 px-2.5 font-sans text-xs font-bold text-[#D6B8A3]"
>
✕
</button>
</div>
) : (
<span className="truncate font-sans font-bold text-[#F3E8DC]">
{row.name}
</span>
)}
</div>

<div className="flex items-center gap-2.5">
<span className="font-black text-[#5EEAD4]">
{row.score}
</span>
{!isEditing && (
<button
type="button"
data-testid={`admin-rename-btn-${idx}`}
onClick={() => {
setEditingId(row.id);
setEditingName(row.name);
}}
className="rounded-lg border border-[#C87544]/60 bg-[#26150E] px-2.5 py-1 font-sans text-xs font-bold text-[#E3A074]"
>
{t.adminEditBtn}
</button>
)}
<button
type="button"
aria-label={`Delete ${row.name}`}
onClick={() =>
adminCall({
type: 'delete_leaderboard_entry',
id: row.id
})
}
className="rounded-lg border border-rose-400/50 px-2.5 py-1 text-xs font-bold text-rose-300"
>
✕
</button>
</div>
</div>
);
})}
</div>
</div>
)}

{/* TAB 3: CUSTOM CARDS + ONE-CLICK ENCRYPTED PACK SYNC */}
{tab === 'cards' && (
<div className="space-y-5 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6">
<div
data-testid="admin-sync-form"
className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#38BDF8]/55 bg-[#121922] p-4"
>
<div className="min-w-0 flex-1">
<h2 className="font-display text-lg font-black text-[#7DD3FC]">
{t.adminSyncTitle}
</h2>
<p className="mt-1 text-xs leading-relaxed text-[#D6B8A3]">
{t.adminSyncDesc}
</p>
{!syncReady && (
<p className="mt-1 text-xs font-bold text-rose-300">
PACK_SYNC_KEY не заданий у .env цієї збірки.
</p>
)}
{syncMsg && (
<p
data-testid="admin-sync-msg"
className={`mt-2 font-mono text-xs font-bold ${
syncMsg.ok ? 'text-[#5EEAD4]' : 'text-rose-300'
}`}
>
{syncMsg.text}
</p>
)}
</div>

<button
type="button"
data-testid="admin-sync-btn"
disabled={syncBusy || !syncReady}
onClick={handleRemoteSync}
className="min-h-[48px] shrink-0 rounded-xl border-2 border-[#38BDF8] bg-[#0F2F42] px-6 text-sm font-black text-[#F3E8DC] transition-transform active:scale-95 disabled:opacity-45"
>
{syncBusy ? t.adminSyncRunning : t.adminSyncBtn}
</button>

{(state.remotePacks || []).length > 0 && (
<div
data-testid="admin-synced-packs-list"
className="flex w-full flex-wrap gap-2 border-t border-[#38BDF8]/25 pt-3"
>
{state.remotePacks.map((p) => (
<span
key={p.id}
className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#0D141C] px-3 py-1 text-xs font-bold text-[#F3E8DC]"
>
<span>{p.title}</span>
<span className="font-mono text-[#7DD3FC] tabular-nums">
{packCounts[p.id] ?? p.cardCount}
</span>
</span>
))}
</div>
)}
</div>

<form
onSubmit={handleAddCard}
className="grid gap-3 border-t border-[#C87544]/30 pt-4 sm:grid-cols-12"
>
<input
type="number"
min={800}
max={2026}
value={cardYear}
onChange={(e) => setCardYear(e.target.value)}
placeholder="Рік"
className="min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold sm:col-span-3"
/>
<input
type="text"
value={cardTitle}
onChange={(e) => setCardTitle(e.target.value)}
placeholder="Назва події"
className="min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 text-base sm:col-span-5"
/>
<input
type="text"
value={cardFact}
onChange={(e) => setCardFact(e.target.value)}
placeholder="Короткий факт (необов’язково)"
className="min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 text-base sm:col-span-4"
/>
<button
type="submit"
className="min-h-[46px] rounded-xl border-2 border-[#5EEAD4] bg-[#155248] px-5 text-sm font-black sm:col-span-4"
>
{t.adminAddCardBtn}
</button>
</form>

<div className="space-y-2 border-t border-[#C87544]/30 pt-4">
<textarea
rows={3}
value={bulkText}
onChange={(e) => setBulkText(e.target.value)}
placeholder="2007 | Перший iPhone | Представлено Стівом Джобсом"
className="w-full rounded-xl border border-[#C87544]/60 bg-[#110906] p-3 font-mono text-xs text-[#F3E8DC]"
/>
<button
type="button"
onClick={handleBulkImport}
className="min-h-[44px] rounded-xl border border-[#C87544] bg-[#361D12] px-4 text-sm font-bold"
>
{t.adminBulkImportBtn}
</button>
</div>

<div className="space-y-2">
{manualCards.map((c) => (
<div
key={c.id}
className="flex items-center justify-between rounded-xl border border-[#C87544]/30 bg-[#140B08] px-4 py-2 text-sm"
>
<span>
<strong className="font-mono text-[#E3A074]">
{c.year}
</strong>{' '}
— {c.title_uk}
</span>
<button
type="button"
aria-label={`Delete ${c.title_uk}`}
onClick={() =>
adminCall({ type: 'delete_custom_card', id: c.id })
}
className="rounded-lg border border-rose-400/50 px-2.5 py-1 text-xs font-bold text-rose-300"
>
✕
</button>
</div>
))}
</div>
</div>
)}

{/* TAB 4: CHANGE ADMIN PIN */}
{tab === 'security' && (
<form
onSubmit={handleChangePin}
className="max-w-md space-y-4 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6"
>
<h2 className="font-display text-xl font-black text-[#E3A074]">
{t.adminChangePinTitle}
</h2>
{usingEnvPin ? (
<p className="text-sm text-[#D6B8A3]">
PIN керується через змінну середовища ADMIN_PIN.
</p>
) : (
<>
<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminCurrentPin}
</label>
<input
type="password"
inputMode="numeric"
maxLength={8}
required
value={curPin}
onChange={(e) => setCurPin(e.target.value)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-4 font-mono text-xl"
/>
</div>
<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminNewPin}
</label>
<input
type="password"
inputMode="numeric"
pattern="[0-9]{4,8}"
maxLength={8}
required
value={nextPin}
onChange={(e) => setNextPin(e.target.value)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-4 font-mono text-xl"
/>
</div>
{pinMsg && (
<p className="font-mono text-sm font-bold text-[#5EEAD4]">
{pinMsg}
</p>
)}
<button
type="submit"
className="min-h-[48px] rounded-xl border-2 border-[#5EEAD4] bg-[#155248] px-6 text-base font-black"
>
{t.adminUpdatePinBtn}
</button>
</>
)}
</form>
)}
</div>
</div>
);
}
