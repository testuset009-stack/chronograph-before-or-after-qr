// steampunk riveted copper timeline with spinning cogwheel slots
// displays solo selection or simultaneous dual-player duel pins
import { getCopy } from '../game/i18n';
import { getSlotBounds } from '../game/engine';
import {
ArcadeMode,
ArcadePhase,
ArcadePlayer,
DuelReveal,
Language,
TimelineCard
} from '../game/types';

interface SteampunkTimelineProps {
timeline: TimelineCard[];
mode: ArcadeMode;
phase: ArcadePhase;
players: ArcadePlayer[];
duelReveal: DuelReveal | null;
lang: Language;
}

export function SteampunkTimeline({
timeline,
mode,
phase,
players,
duelReveal,
lang
}: SteampunkTimelineProps) {
const t = getCopy(lang);
const bounds = getSlotBounds(timeline);
const isPlacing = phase === 'PLACING' || phase === 'REVEALING';
const showSlots = isPlacing;
const soloSlot =
mode === 'solo' && players[0] ? players[0].selectedSlot : null;
const compact = timeline.length >= 4;

// map duel pins shown over slots during reveal/result
function getPinsForSlot(slotIdx: number): ArcadePlayer[] {
if (mode !== 'duel') return [];
if (phase === 'RESULT_DUEL' && duelReveal) {
return players.filter((p) => {
const out = duelReveal.outcomes.find(
(o) => o.playerId === p.playerId
);
return out?.selectedSlot === slotIdx;
});
}
return [];
}

return (
<div
className="relative flex w-full flex-col items-center justify-center px-6 py-4"
data-testid="steampunk-timeline"
>
{/* riveted copper steam-pipe rail */}
<div
aria-hidden="true"
className="pointer-events-none absolute left-10 right-10 top-1/2 h-3 -translate-y-1/2 rounded-full border border-[#C87544]/70 bg-gradient-to-b from-[#9A5B36] via-[#4C2A1A] to-[#26140D]"
/>

<div className="relative z-10 flex w-full items-center justify-center gap-3 overflow-x-auto px-2 py-6">
{bounds.map((slot, sIdx) => {
const isSoloChosen = soloSlot === sIdx;
const pins = getPinsForSlot(sIdx);
const cardAfter = timeline[sIdx];
const narrowBonus = slot.precisionBonus;

const rangeHint =
slot.minYear === null && slot.maxYear !== null
? `< ${slot.maxYear}`
: slot.minYear !== null && slot.maxYear === null
? `> ${slot.minYear}`
: slot.minYear !== null && slot.maxYear !== null
? `${slot.minYear}–${slot.maxYear}`
: '';

return (
<div
key={`slot-group-${sIdx}`}
className="flex shrink-0 items-center gap-3"
>
{showSlots && (
<div
data-testid={`timeline-slot-${sIdx}`}
className={`relative flex flex-col items-center justify-center rounded-2xl border-2 px-3 py-3 transition-transform duration-200 ${
compact ? 'min-w-[110px]' : 'min-w-[138px]'
} ${
isSoloChosen
? 'scale-105 border-[#2DD4BF] bg-[#162C29] shadow-[0_0_24px_rgba(45,212,191,0.35)]'
: 'border-[#C87544]/55 bg-[#1D120D]/95'
}`}
>
{/* crisp steampunk brass cogwheel ring around slot number */}
<div className="relative flex h-12 w-12 items-center justify-center">
<svg
viewBox="0 0 48 48"
aria-hidden="true"
className={`absolute inset-0 h-full w-full ${
isSoloChosen
? 'text-[#2DD4BF]'
: 'text-[#C87544]/70'
}`}
>
<circle
cx="24"
cy="24"
r="20"
fill="none"
stroke="currentColor"
strokeWidth="2.5"
strokeDasharray="6 5"
/>
</svg>
<span
className={`relative z-10 font-mono text-2xl font-black tabular-nums ${
isSoloChosen
? 'text-[#5EEAD4]'
: 'text-[#F3E8DC]'
}`}
>
{sIdx + 1}
</span>
</div>

<div className="mt-1.5 text-center font-mono text-xs font-semibold text-[#D6B8A3] tabular-nums">
{rangeHint}
</div>

{narrowBonus > 0 && (
<div className="mt-1 text-center font-mono text-[11px] font-bold text-[#2DD4BF] tabular-nums">
+{narrowBonus} {t.narrowGapHint}
</div>
)}
</div>
)}

{!showSlots && pins.length > 0 && (
<div className="flex flex-col items-center gap-1.5 px-1">
{pins.map((p) => (
<div
key={p.playerId}
className="rounded-lg border px-2.5 py-1 text-xs font-bold text-white whitespace-nowrap"
style={{
backgroundColor: `${p.color}33`,
borderColor: p.color
}}
>
{p.name}
</div>
))}
</div>
)}

{/* open event card on the timeline */}
{cardAfter && (
<div
data-testid={`timeline-card-${cardAfter.event.id}`}
className={`relative flex flex-col justify-between rounded-2xl border-2 px-4 py-3.5 transition-transform duration-300 ${
compact ? 'w-[210px] min-h-[144px]' : 'w-[248px] min-h-[164px]'
} ${
cardAfter.justPlaced
? cardAfter.wasCorrect
? 'scale-105 border-[#2DD4BF] bg-[#142724] shadow-[0_0_26px_rgba(45,212,191,0.32)]'
: 'scale-105 border-rose-400 bg-[#2C1318] shadow-[0_0_26px_rgba(251,113,133,0.34)]'
: cardAfter.isAnchor
? 'border-[#C87544] bg-[#26160F]'
: 'border-[#8D5534]/80 bg-[#1B110C]'
}`}
>
{/* four corner brass rivets */}
<span
aria-hidden="true"
className="absolute left-2 top-2 h-1.5 w-1.5 rounded-full bg-[#C87544]/75"
/>
<span
aria-hidden="true"
className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#C87544]/75"
/>
<span
aria-hidden="true"
className="absolute bottom-2 left-2 h-1.5 w-1.5 rounded-full bg-[#C87544]/75"
/>
<span
aria-hidden="true"
className="absolute bottom-2 right-2 h-1.5 w-1.5 rounded-full bg-[#C87544]/75"
/>

<div className="flex items-center justify-between gap-2 pl-1">
<span
className={`font-mono font-black tabular-nums ${
compact ? 'text-3xl' : 'text-4xl'
} ${
cardAfter.justPlaced
? cardAfter.wasCorrect
? 'text-[#5EEAD4]'
: 'text-rose-300'
: 'text-[#E3A074]'
}`}
>
{cardAfter.event.year}
</span>
{cardAfter.isAnchor && (
<span className="text-[11px] font-semibold tracking-wide text-[#C87544]">
{t.anchorRefLabel}
</span>
)}
</div>

<p
className={`mt-2 line-clamp-3 font-semibold leading-snug text-[#F3E8DC] ${
compact ? 'text-sm' : 'text-base'
}`}
>
{lang === 'en'
? cardAfter.event.title_en
: cardAfter.event.title_uk}
</p>
</div>
)}
</div>
);
})}
</div>
</div>
);
}
