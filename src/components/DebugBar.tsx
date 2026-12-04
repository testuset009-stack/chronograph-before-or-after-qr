// temporary developer debug corner toggle and quick drawer
// supports standalone full-screen phone views for mobile testing
import { useState } from 'react';
import { ArcadeState } from '../game/types';

interface DebugBarProps {
state: ArcadeState;
route: string;
onNavigate: (url: string) => void;
}

export function DebugBar({
state,
route,
onNavigate
}: DebugBarProps) {
const [open, setOpen] = useState(false);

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

const soloPath = `/play?mode=solo&t=${encodeURIComponent(
state.soloToken
)}&sim=p1`;
const duelP1Path = `/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}&sim=p1`;
const duelP2Path = `/play?mode=duel&t=${encodeURIComponent(
state.duelToken
)}&sim=p2`;

return (
<div className="fixed right-3 bottom-3 z-[90] flex flex-col items-end gap-2">
{open && (
<div
data-testid="debug-drawer"
className="w-[272px] max-w-[calc(100vw-24px)] rounded-2xl border-2 border-[#C87544]/80 bg-[#140B08]/96 p-3 text-xs text-[#F3E8DC] shadow-2xl"
>
<div className="mb-2 flex items-center justify-between border-b border-[#C87544]/30 pb-1.5 font-mono text-[11px] font-bold text-[#E3A074]">
<span>DEBUG · {state.status}</span>
<button
type="button"
onClick={() => setOpen(false)}
className="px-2 py-0.5 text-[#B6947E] hover:text-white"
>
✕
</button>
</div>

<div className="flex flex-col gap-1.5">
{/* standalone full-screen phone buttons for mobile screens */}
<button
type="button"
data-testid="debug-go-solo"
onClick={() => {
setOpen(false);
onNavigate(soloPath);
}}
className="min-h-[40px] rounded-xl border border-[#A855F7]/80 bg-[#27152E] px-3 text-left font-bold text-[#D8B4FE]"
>
Тільки Телефон (Соло)
</button>

<div className="grid grid-cols-2 gap-1.5">
<button
type="button"
data-testid="debug-go-duel"
onClick={() => {
setOpen(false);
onNavigate(duelP1Path);
}}
className="min-h-[38px] rounded-xl border border-[#38BDF8]/75 bg-[#112330] px-2 font-bold text-[#7DD3FC]"
>
Тел 1 (Дуель)
</button>
<button
type="button"
data-testid="debug-go-duel-p2"
onClick={() => {
setOpen(false);
onNavigate(duelP2Path);
}}
className="min-h-[38px] rounded-xl border border-[#38BDF8]/75 bg-[#112330] px-2 font-bold text-[#7DD3FC]"
>
Тел 2 (Дуель)
</button>
</div>

<div className="grid grid-cols-2 gap-1.5">
<button
type="button"
data-testid="debug-go-tv"
onClick={() => {
setOpen(false);
onNavigate('/');
}}
className={`min-h-[38px] rounded-xl border px-2 font-bold ${
route === '/'
? 'border-[#E3A074] bg-[#2D1A11]'
: 'border-[#C87544]/40 bg-[#1F120D]'
}`}
>
Тільки ТВ (/)
</button>

<button
type="button"
data-testid="debug-go-sim"
onClick={() => {
setOpen(false);
onNavigate('/debug');
}}
className="min-h-[38px] rounded-xl border border-[#2DD4BF]/70 bg-[#13322D] px-2 font-bold text-[#5EEAD4]"
>
Симулятор
</button>
</div>

<button
type="button"
data-testid="debug-fast-timer"
disabled={
state.status !== 'PLAYING' ||
state.phase !== 'PLACING'
}
onClick={triggerFastTimer}
className="min-h-[38px] rounded-xl border border-[#FB7185]/70 bg-[#34151B] px-3 text-left font-bold text-[#FDA4AF] disabled:opacity-40"
>
Таймер ходу → 3с
</button>

<button
type="button"
data-testid="debug-trigger-afk"
disabled={
state.status !== 'PLAYING' &&
state.status !== 'WAITING_DUEL'
}
onClick={triggerAfk}
className="min-h-[38px] rounded-xl border border-[#C87544]/70 bg-[#321B11] px-3 text-left font-bold text-[#E3A074] disabled:opacity-40"
>
Тест «ВИ ЩЕ ТУТ?» (15с)
</button>

<button
type="button"
data-testid="debug-reset"
onClick={resetArcade}
className="min-h-[38px] rounded-xl border border-rose-400/60 bg-[#321319] px-3 text-left font-bold text-rose-200"
>
Скинути в меню (нові QR)
</button>

<button
type="button"
data-testid="debug-go-admin"
onClick={() => {
setOpen(false);
onNavigate('/admin');
}}
className="min-h-[38px] rounded-xl border border-[#C87544]/40 bg-[#1F120D] px-3 text-left font-bold text-[#D6B8A3]"
>
Адмінка (/admin)
</button>
</div>
</div>
)}

<button
type="button"
data-testid="debug-toggle-btn"
onClick={() => setOpen((v) => !v)}
className="rounded-lg border border-[#C87544]/45 bg-[#1A0F0B]/85 px-2.5 py-1 font-mono text-[11px] font-bold text-[#E3A074] opacity-45 transition-opacity hover:opacity-100 focus:opacity-100"
>
debug
</button>
</div>
);
}
