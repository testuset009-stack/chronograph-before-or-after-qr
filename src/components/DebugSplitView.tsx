// responsive developer simulator: live 16:9 tv + 2 virtual phones
// renders phones inline (no nested iframes) so proxy/mobile never hangs
import { useState } from 'react';
import { ArcadeState } from '../game/types';
import { PlayerLaunchParams, PlayerView } from './PlayerView';
import { TvView } from './TvView';

interface DebugSplitViewProps {
state: ArcadeState;
loaded: boolean;
lanOrigin: string;
onSyncState: (next: ArcadeState) => void;
onNavigate: (url: string) => void;
}

type SimViewMode = 'split' | 'tv' | 'p1' | 'p2';

function getInitialView(): SimViewMode {
if (typeof window !== 'undefined' && window.innerWidth < 1024) {
return 'p1';
}
return 'split';
}

export function DebugSplitView({
state,
loaded,
lanOrigin,
onSyncState,
onNavigate
}: DebugSplitViewProps) {
const [viewMode, setViewMode] = useState<SimViewMode>(getInitialView);
const [toolsOpen, setToolsOpen] = useState(false);
const [phone1Params, setPhone1Params] =
useState<PlayerLaunchParams | null>(null);
const [phone2Params, setPhone2Params] =
useState<PlayerLaunchParams | null>(null);
const [seq1, setSeq1] = useState(1);
const [seq2, setSeq2] = useState(1);

async function resolveLiveToken(
mode: 'solo' | 'duel'
): Promise<string> {
if (loaded) {
return mode === 'solo' ? state.soloToken : state.duelToken;
}
try {
const res = await fetch('/api/arcade/state');
if (res.ok) {
const snap = (await res.json()) as ArcadeState;
onSyncState(snap);
return mode === 'solo' ? snap.soloToken : snap.duelToken;
}
} catch {
// fall back to current state token
}
return mode === 'solo' ? state.soloToken : state.duelToken;
}

async function openSoloP1(): Promise<void> {
const token = await resolveLiveToken('solo');
setPhone1Params({ mode: 'solo', token, sim: 'p1' });
setSeq1((n) => n + 1);
if (viewMode !== 'split') setViewMode('p1');
setToolsOpen(false);
}

async function openDuelP1(): Promise<void> {
const token = await resolveLiveToken('duel');
setPhone1Params({ mode: 'duel', token, sim: 'p1' });
setSeq1((n) => n + 1);
if (viewMode !== 'split') setViewMode('p1');
setToolsOpen(false);
}

async function openDuelP2(): Promise<void> {
const token = await resolveLiveToken('duel');
setPhone2Params({ mode: 'duel', token, sim: 'p2' });
setSeq2((n) => n + 1);
if (viewMode !== 'split') setViewMode('p2');
setToolsOpen(false);
}

function openExpiredTest(): void {
setPhone2Params({
mode: 'solo',
token: 'EXPIRED_TEST',
sim: 'p2'
});
setSeq2((n) => n + 1);
if (viewMode !== 'split') setViewMode('p2');
setToolsOpen(false);
}

async function triggerAfk(): Promise<void> {
await fetch('/api/debug/trigger-afk', { method: 'POST' }).catch(
() => {}
);
setToolsOpen(false);
}

async function triggerFastTimer(): Promise<void> {
await fetch('/api/debug/fast-timer', { method: 'POST' }).catch(
() => {}
);
setToolsOpen(false);
}

async function resetArcade(): Promise<void> {
await fetch('/api/debug/reset', { method: 'POST' }).catch(() => {});
setToolsOpen(false);
}

const showTv = viewMode === 'split' || viewMode === 'tv';
const showP1 = viewMode === 'split' || viewMode === 'p1';
const showP2 = viewMode === 'split' || viewMode === 'p2';
const isSplit = viewMode === 'split';

return (
<div
data-testid="debug-split-view"
className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0A0604] text-[#F3E8DC]"
>
{/* compact top bar: pane switcher + expandable mobile tools */}
<header className="border-b border-[#C87544]/40 bg-[#180E0A] px-3 py-2 text-xs">
<div className="flex items-center justify-between gap-2">
{/* view mode tabs so mobile users view 1 full-screen pane */}
<div
data-testid="debug-view-tabs"
className="flex items-center gap-1 rounded-xl bg-[#0F0806] p-1"
>
<button
type="button"
data-testid="tab-view-split"
onClick={() => setViewMode('split')}
className={`hidden min-h-[34px] rounded-lg px-2.5 font-bold lg:inline-flex lg:items-center ${
viewMode === 'split'
? 'bg-[#C87544] text-[#120A07]'
: 'text-[#D6B8A3]'
}`}
>
Усі 3
</button>
<button
type="button"
data-testid="tab-view-tv"
onClick={() => setViewMode('tv')}
className={`min-h-[34px] rounded-lg px-3 font-bold ${
viewMode === 'tv'
? 'bg-[#C87544] text-[#120A07]'
: 'text-[#D6B8A3]'
}`}
>
ТВ
</button>
<button
type="button"
data-testid="tab-view-p1"
onClick={() => setViewMode('p1')}
className={`min-h-[34px] rounded-lg px-3 font-bold ${
viewMode === 'p1'
? 'bg-[#A855F7] text-white'
: 'text-[#D8B4FE]'
}`}
>
Тел 1
</button>
<button
type="button"
data-testid="tab-view-p2"
onClick={() => setViewMode('p2')}
className={`min-h-[34px] rounded-lg px-3 font-bold ${
viewMode === 'p2'
? 'bg-[#38BDF8] text-[#08151E]'
: 'text-[#7DD3FC]'
}`}
>
Тел 2
</button>
</div>

<div className="hidden items-center gap-2 font-mono text-[11px] text-[#B6947E] xl:flex">
<span>
{state.status} · {state.phase} · LAN: {lanOrigin || 'auto'}
</span>
</div>

{/* mobile drawer toggle button */}
<button
type="button"
data-testid="debug-mobile-tools-toggle"
onClick={() => setToolsOpen((v) => !v)}
className="min-h-[36px] rounded-xl border border-[#C87544]/65 bg-[#26150E] px-3 font-bold text-[#E3A074] lg:hidden"
>
{toolsOpen ? 'Сховати ▲' : 'Дії ▾'}
</button>

{/* desktop inline action buttons */}
<div className="hidden flex-wrap items-center gap-1.5 lg:flex">
<button
type="button"
onClick={openSoloP1}
className="rounded-lg border border-[#A855F7]/70 bg-[#27152E] px-2.5 py-1.5 font-bold text-[#D8B4FE]"
>
Скан QR: Соло (Тел 1)
</button>
<button
type="button"
onClick={openDuelP1}
className="rounded-lg border border-[#38BDF8]/70 bg-[#112330] px-2.5 py-1.5 font-bold text-[#7DD3FC]"
>
Скан QR: Дуель (Тел 1)
</button>
<button
type="button"
onClick={openDuelP2}
className="rounded-lg border border-[#38BDF8]/70 bg-[#112330] px-2.5 py-1.5 font-bold text-[#7DD3FC]"
>
Скан QR: Дуель (Тел 2)
</button>
<button
type="button"
onClick={openExpiredTest}
className="rounded-lg border border-[#C87544]/60 bg-[#25150E] px-2.5 py-1.5 font-bold text-[#D6B8A3]"
>
Тест старого QR
</button>
<button
type="button"
disabled={
state.status !== 'PLAYING' ||
state.phase !== 'PLACING'
}
onClick={triggerFastTimer}
className="rounded-lg border border-[#FB7185]/70 bg-[#34151B] px-2.5 py-1.5 font-bold text-[#FDA4AF] disabled:opacity-40"
>
Таймер → 3с
</button>
<button
type="button"
disabled={
state.status !== 'PLAYING' &&
state.status !== 'WAITING_DUEL'
}
onClick={triggerAfk}
className="rounded-lg border border-[#C87544] bg-[#361D12] px-2.5 py-1.5 font-bold text-[#E3A074] disabled:opacity-40"
>
ВИ ЩЕ ТУТ? (15с)
</button>
<button
type="button"
onClick={resetArcade}
className="rounded-lg border border-rose-400/70 bg-[#3B141C] px-2.5 py-1.5 font-bold text-rose-200"
>
Скинути в меню
</button>
<button
type="button"
onClick={() => onNavigate('/admin')}
className="rounded-lg border border-[#C87544]/50 bg-[#1F120D] px-2.5 py-1.5 font-bold text-[#F3E8DC]"
>
/admin
</button>
<button
type="button"
onClick={() => onNavigate('/')}
className="rounded-lg border border-[#2DD4BF]/70 bg-[#13322D] px-2.5 py-1.5 font-bold text-[#5EEAD4]"
>
Чистий ТВ /
</button>
</div>
</div>

{/* collapsible mobile action sheet */}
{toolsOpen && (
<div
data-testid="debug-mobile-tools-panel"
className="mt-2 grid grid-cols-2 gap-1.5 border-t border-[#C87544]/30 pt-2 lg:hidden"
>
<button
type="button"
onClick={openSoloP1}
className="min-h-[38px] rounded-xl border border-[#A855F7]/70 bg-[#27152E] px-2 font-bold text-[#D8B4FE]"
>
Скан: Соло (Т1)
</button>
<button
type="button"
onClick={openDuelP1}
className="min-h-[38px] rounded-xl border border-[#38BDF8]/70 bg-[#112330] px-2 font-bold text-[#7DD3FC]"
>
Скан: Дуель (Т1)
</button>
<button
type="button"
onClick={openDuelP2}
className="min-h-[38px] rounded-xl border border-[#38BDF8]/70 bg-[#112330] px-2 font-bold text-[#7DD3FC]"
>
Скан: Дуель (Т2)
</button>
<button
type="button"
onClick={openExpiredTest}
className="min-h-[38px] rounded-xl border border-[#C87544]/60 bg-[#25150E] px-2 font-bold text-[#D6B8A3]"
>
Старий QR (Т2)
</button>
<button
type="button"
disabled={
state.status !== 'PLAYING' ||
state.phase !== 'PLACING'
}
onClick={triggerFastTimer}
className="min-h-[38px] rounded-xl border border-[#FB7185]/70 bg-[#34151B] px-2 font-bold text-[#FDA4AF] disabled:opacity-40"
>
Таймер → 3с
</button>
<button
type="button"
disabled={
state.status !== 'PLAYING' &&
state.status !== 'WAITING_DUEL'
}
onClick={triggerAfk}
className="min-h-[38px] rounded-xl border border-[#C87544] bg-[#361D12] px-2 font-bold text-[#E3A074] disabled:opacity-40"
>
ВИ ЩЕ ТУТ? (15с)
</button>
<button
type="button"
onClick={resetArcade}
className="min-h-[38px] rounded-xl border border-rose-400/70 bg-[#3B141C] px-2 font-bold text-rose-200"
>
Скинути в меню
</button>
<button
type="button"
onClick={() => onNavigate('/admin')}
className="min-h-[38px] rounded-xl border border-[#C87544]/50 bg-[#1F120D] px-2 font-bold text-[#F3E8DC]"
>
Адмінка /admin
</button>
<button
type="button"
onClick={() => onNavigate('/')}
className="col-span-2 min-h-[38px] rounded-xl border border-[#2DD4BF]/70 bg-[#13322D] px-2 font-bold text-[#5EEAD4]"
>
Відкрити чистий екран ТВ (/)
</button>
</div>
)}
</header>

{/* panes stay mounted so tab switches never reload phones */}
<div
className={
isSplit
? 'grid min-h-0 flex-1 grid-cols-12 gap-3 p-3'
: 'flex min-h-0 flex-1 flex-col p-2'
}
>
<div
className={`${
showTv ? 'flex' : 'hidden'
} ${
isSplit ? 'col-span-7' : 'flex-1'
} min-h-0 overflow-hidden rounded-2xl border border-[#C87544]/40 bg-black`}
>
<TvView
state={state}
lanOrigin={lanOrigin}
embedded={true}
/>
</div>

<div
className={`${
showP1 || showP2 ? (isSplit ? 'grid col-span-5 grid-cols-2 gap-3' : 'flex flex-1') : 'hidden'
} min-h-0`}
>
<div
data-testid="sim-pane-p1"
className={`${
showP1 ? 'flex' : 'hidden'
} min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#A855F7]/65 bg-[#120A07]`}
>
<div className="flex items-center justify-between border-b border-[#A855F7]/40 bg-[#1E1124] px-3 py-1.5 font-mono text-[11px] font-bold text-[#D8B4FE]">
<span>ТЕЛЕФОН 1 (P1 / SOLO)</span>
<button
type="button"
onClick={() => {
const m = phone1Params?.mode || 'solo';
const tok = m === 'duel' ? state.duelToken : state.soloToken;
onNavigate(
`/play?mode=${m}&t=${encodeURIComponent(tok)}&sim=p1`
);
}}
className="rounded border border-[#A855F7]/60 px-2 py-0.5 text-[10px] text-white"
>
На весь екран ↗
</button>
</div>
{phone1Params ? (
<div className="relative min-h-0 flex-1 overflow-y-auto">
<PlayerView
key={`p1-${seq1}`}
state={state}
loaded={loaded}
onSyncState={onSyncState}
overrideParams={phone1Params}
embedded={true}
/>
</div>
) : (
<div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center text-sm text-[#B6947E]">
<span>Запустіть телефон гравця 1 в один клік</span>
<div className="flex flex-wrap justify-center gap-2">
<button
type="button"
onClick={openSoloP1}
className="min-h-[44px] rounded-xl border border-[#A855F7] bg-[#2B1533] px-4 py-2 font-bold text-white"
>
Симулювати Соло
</button>
<button
type="button"
onClick={openDuelP1}
className="min-h-[44px] rounded-xl border border-[#38BDF8] bg-[#102636] px-4 py-2 font-bold text-white"
>
Симулювати Дуель P1
</button>
</div>
</div>
)}
</div>

<div
data-testid="sim-pane-p2"
className={`${
showP2 ? 'flex' : 'hidden'
} min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-[#38BDF8]/65 bg-[#120A07]`}
>
<div className="flex items-center justify-between border-b border-[#38BDF8]/40 bg-[#0F202C] px-3 py-1.5 font-mono text-[11px] font-bold text-[#7DD3FC]">
<span>ТЕЛЕФОН 2 (P2 DUEL)</span>
<button
type="button"
onClick={() =>
onNavigate(
`/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}&sim=p2`
)
}
className="rounded border border-[#38BDF8]/60 px-2 py-0.5 text-[10px] text-white"
>
На весь екран ↗
</button>
</div>
{phone2Params ? (
<div className="relative min-h-0 flex-1 overflow-y-auto">
<PlayerView
key={`p2-${seq2}`}
state={state}
loaded={loaded}
onSyncState={onSyncState}
overrideParams={phone2Params}
embedded={true}
/>
</div>
) : (
<div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center text-sm text-[#B6947E]">
<span>Для синхронної дуелі запустіть Тел 1 і Тел 2</span>
<button
type="button"
onClick={openDuelP2}
className="min-h-[44px] rounded-xl border border-[#38BDF8] bg-[#102636] px-4 py-2 font-bold text-white"
>
Симулювати Дуель P2
</button>
</div>
)}
</div>
</div>
</div>
</div>
);
}
