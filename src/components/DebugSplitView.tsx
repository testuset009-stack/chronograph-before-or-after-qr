// temporary developer simulator: live 16:9 tv + 2 virtual smartphones
// lets tester play full solo, sync duel, and afk flows on one screen
import { useState } from 'react';
import { ArcadeState } from '../game/types';
import { TvView } from './TvView';

interface DebugSplitViewProps {
state: ArcadeState;
lanOrigin: string;
onNavigate: (url: string) => void;
}

export function DebugSplitView({
state,
lanOrigin,
onNavigate
}: DebugSplitViewProps) {
const [phone1Url, setPhone1Url] = useState<string>('');
const [phone2Url, setPhone2Url] = useState<string>('');
const [seq1, setSeq1] = useState(1);
const [seq2, setSeq2] = useState(1);

function openSoloP1(): void {
setPhone1Url(
`/play?mode=solo&t=${encodeURIComponent(
state.soloToken
)}&embedded=1&sim=p1`
);
setSeq1((n) => n + 1);
}

function openDuelP1(): void {
setPhone1Url(
`/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}&embedded=1&sim=p1`
);
setSeq1((n) => n + 1);
}

function openDuelP2(): void {
setPhone2Url(
`/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}&embedded=1&sim=p2`
);
setSeq2((n) => n + 1);
}

function openExpiredTest(): void {
setPhone2Url(
'/play?mode=solo&t=EXPIRED_TEST&embedded=1&sim=p2'
);
setSeq2((n) => n + 1);
}

async function triggerAfk(): Promise<void> {
await fetch('/api/debug/trigger-afk', { method: 'POST' }).catch(
() => {}
);
}

async function triggerFastTimer(): Promise<void> {
await fetch('/api/debug/fast-timer', { method: 'POST' }).catch(
() => {}
);
}

async function resetArcade(): Promise<void> {
await fetch('/api/debug/reset', { method: 'POST' }).catch(() => {});
}

return (
<div
data-testid="debug-split-view"
className="flex h-screen w-screen flex-col overflow-hidden bg-[#0A0604] text-[#F3E8DC]"
>
{/* top simulator toolbar */}
<header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C87544]/40 bg-[#180E0A] px-4 py-2 text-xs">
<div className="flex items-center gap-3 font-mono">
<span className="font-black text-[#E3A074]">
DEBUG SIMULATOR
</span>
<span className="text-[#B6947E]">
{state.status} · {state.phase} · LAN: {lanOrigin || 'auto'}
</span>
</div>

<div className="flex flex-wrap items-center gap-2">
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
</header>

{/* live 16:9 tv on left + two virtual phones on right */}
<div className="grid min-h-0 flex-1 grid-cols-12 gap-3 p-3">
<div className="col-span-7 min-h-0 overflow-hidden rounded-2xl border border-[#C87544]/40 bg-black">
<TvView
state={state}
lanOrigin={lanOrigin}
embedded={true}
/>
</div>

<div className="col-span-5 grid min-h-0 grid-cols-2 gap-3">
<div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-[#A855F7]/65 bg-[#120A07]">
<div className="border-b border-[#A855F7]/40 bg-[#1E1124] px-3 py-1.5 font-mono text-[11px] font-bold text-[#D8B4FE]">
ТЕЛЕФОН 1 (P1 / SOLO)
</div>
{phone1Url ? (
<iframe
key={`p1-${seq1}`}
title="Phone 1 Simulator"
src={phone1Url}
className="h-full w-full flex-1 border-0"
/>
) : (
<div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-xs text-[#B6947E]">
<span>Натисніть зверху «Скан QR: Соло» або «Дуель (Тел 1)»</span>
<button
type="button"
onClick={openSoloP1}
className="rounded-xl border border-[#A855F7] bg-[#2B1533] px-4 py-2 font-bold text-white"
>
Симулювати скан Соло
</button>
</div>
)}
</div>

<div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border-2 border-[#38BDF8]/65 bg-[#120A07]">
<div className="border-b border-[#38BDF8]/40 bg-[#0F202C] px-3 py-1.5 font-mono text-[11px] font-bold text-[#7DD3FC]">
ТЕЛЕФОН 2 (P2 DUEL)
</div>
{phone2Url ? (
<iframe
key={`p2-${seq2}`}
title="Phone 2 Simulator"
src={phone2Url}
className="h-full w-full flex-1 border-0"
/>
) : (
<div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center text-xs text-[#B6947E]">
<span>Для синхронної дуелі запустіть Тел 1 і Тел 2</span>
<button
type="button"
onClick={openDuelP2}
className="rounded-xl border border-[#38BDF8] bg-[#102636] px-4 py-2 font-bold text-white"
>
Симулювати скан Дуель P2
</button>
</div>
)}
</div>
</div>
</div>
</div>
);
}
