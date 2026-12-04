// pin-protected steampunk /admin cabinet settings panel
// holds admin bearer token strictly in react memory
import { FormEvent, useEffect, useState } from 'react';
import { getCopy } from '../game/i18n';
import { ArcadeState, Language, PackId } from '../game/types';
import { PurpleFoxMark } from './FoxLogo';

interface AdminViewProps {
state: ArcadeState;
}

type AdminTab = 'settings' | 'records' | 'cards' | 'security';

export function AdminView({ state }: AdminViewProps) {
const t = getCopy(state.settings.lang);

const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
const [usingEnvPin, setUsingEnvPin] = useState(false);
const [authToken, setAuthToken] = useState<string | null>(null);
const [pinInput, setPinInput] = useState('');
const [pinConfirm, setPinConfirm] = useState('');
const [authErr, setAuthErr] = useState('');

const [tab, setTab] = useState<AdminTab>('settings');
const [savedNote, setSavedNote] = useState('');

// local form buffers for settings
const [langVal, setLangVal] = useState<Language>(state.settings.lang);
const [packVal, setPackVal] = useState<PackId>(state.settings.pack);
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
const [prioCustom, setPrioCustom] = useState(
state.settings.prioritizeCustom
);

// custom card inputs
const [cardYear, setCardYear] = useState('2007');
const [cardTitle, setCardTitle] = useState('');
const [cardFact, setCardFact] = useState('');
const [bulkText, setBulkText] = useState('');

// change pin inputs
const [curPin, setCurPin] = useState('');
const [nextPin, setNextPin] = useState('');
const [pinMsg, setPinMsg] = useState('');

useEffect(() => {
fetch('/api/admin/status')
.then((r) => r.json())
.then((d) => {
setNeedsSetup(Boolean(d.needsSetup));
setUsingEnvPin(Boolean(d.usingEnvPin));
})
.catch(() => setNeedsSetup(false));
}, []);

useEffect(() => {
setLangVal(state.settings.lang);
setPackVal(state.settings.pack);
setAfkTimeout(state.settings.afkTimeoutSec);
setAfkWarn(state.settings.afkCountdownSec);
setResultsSec(state.settings.resultsReturnSec);
setPublicUrl(state.settings.publicBaseUrl);
setSoundMuted(state.settings.soundMuted);
setPrioCustom(state.settings.prioritizeCustom);
}, [state.settings]);

async function handleBootstrap(e: FormEvent): Promise<void> {
e.preventDefault();
setAuthErr('');
if (!/^\d{4,8}$/.test(pinInput)) {
setAuthErr('4–8 digits required');
return;
}
if (pinInput !== pinConfirm) {
setAuthErr('PIN mismatch');
return;
}
const res = await fetch('/api/admin/bootstrap', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ pin: pinInput })
});
const data = await res.json();
if (!res.ok || !data.token) {
setAuthErr(data.error || 'Setup failed');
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
setAuthErr(data.error || 'Invalid PIN');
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
lang: langVal,
pack: packVal,
afkTimeoutSec: Number(afkTimeout),
afkCountdownSec: Number(afkWarn),
resultsReturnSec: Number(resultsSec),
publicBaseUrl: publicUrl.trim(),
soundMuted,
prioritizeCustom: prioCustom
}
});
if (ok) {
setSavedNote(t.adminSavedOk);
setTimeout(() => setSavedNote(''), 2000);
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
setPinMsg(data.error || 'Error');
return;
}
if (data.token) setAuthToken(data.token);
setCurPin('');
setNextPin('');
setPinMsg(t.adminSavedOk);
}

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
{state.status} · {state.players.length} pl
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

<nav className="grid grid-cols-4 gap-2 rounded-2xl bg-[#1D110C] p-1.5">
{(
[
['settings', t.adminSettingsTab],
['records', t.adminRecordsTab],
['cards', t.adminCardsTab],
['security', t.adminSecurityTab]
] as const
).map(([id, label]) => (
<button
key={id}
type="button"
onClick={() => setTab(id)}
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

{/* TAB 1: CABINET SETTINGS */}
{tab === 'settings' && (
<form
onSubmit={handleSaveSettings}
className="space-y-4 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6"
>
<div className="grid gap-4 sm:grid-cols-2">
<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminLangLabel}
</label>
<select
value={langVal}
onChange={(e) => setLangVal(e.target.value as Language)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 text-base font-bold text-[#F3E8DC]"
>
<option value="uk">Українська (UK)</option>
<option value="en">English (EN)</option>
</select>
</div>

<div>
<label className="block text-sm font-bold text-[#D6B8A3]">
{t.adminPackLabel}
</label>
<select
value={packVal}
onChange={(e) => setPackVal(e.target.value as PackId)}
className="mt-1.5 w-full min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 text-base font-bold text-[#F3E8DC]"
>
<option value="all">{t.packAll}</option>
<option value="dnipro">{t.packPop}</option>
<option value="beer">{t.packHistory}</option>
<option value="inventions_facts">{t.packScience}</option>
<option value="custom">{t.packCustom}</option>
</select>
</div>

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

<div className="flex flex-col justify-center gap-3 pt-2">
<label className="flex items-center gap-2.5 text-sm font-bold text-[#F3E8DC]">
<input
type="checkbox"
checked={soundMuted}
onChange={(e) => setSoundMuted(e.target.checked)}
className="h-5 w-5"
/>
{t.adminMuteAudio}
</label>
<label className="flex items-center gap-2.5 text-sm font-bold text-[#F3E8DC]">
<input
type="checkbox"
checked={prioCustom}
onChange={(e) => setPrioCustom(e.target.checked)}
className="h-5 w-5"
/>
{t.adminPrioritizeCustom}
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

{/* TAB 2: TOP-15 LEADERBOARD MANAGEMENT */}
{tab === 'records' && (
<div className="space-y-4 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6">
<div className="flex flex-wrap gap-3">
<button
type="button"
onClick={() => adminCall({ type: 'clear_leaderboard' })}
className="min-h-[44px] rounded-xl border border-rose-400/70 bg-[#3B141C] px-4 text-sm font-bold text-rose-200"
>
{t.adminClearRecords}
</button>
<button
type="button"
onClick={() =>
adminCall({ type: 'seed_demo_leaderboard' })
}
className="min-h-[44px] rounded-xl border border-[#C87544]/70 bg-[#2C1910] px-4 text-sm font-bold text-[#E3A074]"
>
{t.adminRestoreDemo}
</button>
</div>

<div className="space-y-2">
{state.leaderboard.map((row, idx) => (
<div
key={row.id}
className="flex items-center justify-between rounded-xl border border-[#C87544]/30 bg-[#140B08] px-4 py-2.5 font-mono text-sm tabular-nums"
>
<div className="flex items-center gap-3">
<span className="w-6 font-black text-[#E3A074]">
#{idx + 1}
</span>
<span className="font-sans font-bold text-[#F3E8DC]">
{row.name}
</span>
</div>
<div className="flex items-center gap-4">
<span className="font-black text-[#5EEAD4]">
{row.score}
</span>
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
))}
</div>
</div>
)}

{/* TAB 3: CUSTOM EVENT CARDS */}
{tab === 'cards' && (
<div className="space-y-5 rounded-2xl border-2 border-[#C87544]/50 bg-[#1D110C] p-6">
<form
onSubmit={handleAddCard}
className="grid gap-3 sm:grid-cols-12"
>
<input
type="number"
min={800}
max={2030}
value={cardYear}
onChange={(e) => setCardYear(e.target.value)}
placeholder="Year"
className="min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 font-mono text-base font-bold sm:col-span-3"
/>
<input
type="text"
value={cardTitle}
onChange={(e) => setCardTitle(e.target.value)}
placeholder="Event title"
className="min-h-[46px] rounded-xl border border-[#C87544]/60 bg-[#110906] px-3 text-base sm:col-span-5"
/>
<input
type="text"
value={cardFact}
onChange={(e) => setCardFact(e.target.value)}
placeholder="Short fact (optional)"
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
placeholder="2007 | First iPhone | Announced by Steve Jobs"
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
{state.customCards.map((c) => (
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
PIN is managed via ADMIN_PIN environment variable.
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
