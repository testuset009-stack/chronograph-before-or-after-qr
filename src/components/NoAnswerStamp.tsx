// steampunk jammed-chronometer and steam-vent no-answer badge
// visually distinct from wrong-slot misses on tv and phone
import { getCopy } from '../game/i18n';
import { Language } from '../game/types';

interface NoAnswerStampProps {
lang: Language;
size?: 'sm' | 'md' | 'lg';
subText?: string;
}

export function NoAnswerStamp({
lang,
size = 'md',
subText
}: NoAnswerStampProps) {
const t = getCopy(lang);
const isLg = size === 'lg';
const isSm = size === 'sm';
const iconPx = isLg ? 74 : isSm ? 42 : 56;

return (
<div
data-testid="no-answer-stamp"
className={`inline-flex items-center gap-3 rounded-2xl border-2 border-[#FB7185]/80 bg-gradient-to-br from-[#34151B] via-[#241013] to-[#170B0C] shadow-[0_0_28px_rgba(251,113,133,0.28)] animate-timeout-stamp ${
isLg
? 'px-6 py-4'
: isSm
? 'px-3 py-2'
: 'px-4 py-3'
}`}
>
{/* jammed brass pocket chronometer venting steam puffs */}
<div
className="relative shrink-0"
style={{ width: iconPx, height: iconPx }}
>
<svg
viewBox="0 0 64 64"
aria-hidden="true"
className="h-full w-full overflow-visible"
>
{/* three rising steam puffs escaping top pressure valve */}
<circle
cx="27"
cy="8"
r="4"
fill="#E2E8F0"
className="animate-steam-puff"
/>
<circle
cx="37"
cy="6"
r="3.2"
fill="#CBD5E1"
className="animate-steam-puff-delay"
/>
<circle
cx="32"
cy="4"
r="2.6"
fill="#F1F5F9"
className="animate-steam-puff-late"
/>

{/* shuddering brass clock housing */}
<g className="animate-clock-jam">
{/* crown & steam valve */}
<rect
x="28"
y="9"
width="8"
height="6"
rx="1.5"
fill="#C87544"
/>
<line
x1="25"
y1="10"
x2="39"
y2="10"
stroke="#E3A074"
strokeWidth="2.5"
strokeLinecap="round"
/>

{/* outer copper bezel */}
<circle
cx="32"
cy="36"
r="22"
fill="#1D110C"
stroke="#C87544"
strokeWidth="3.5"
/>
<circle
cx="32"
cy="36"
r="17"
fill="#120A07"
stroke="#FB7185"
strokeWidth="1.8"
strokeDasharray="4 4"
/>

{/* 00 frozen chronometer hands + diagonal lock slash */}
<line
x1="32"
y1="36"
x2="32"
y2="23"
stroke="#F3E8DC"
strokeWidth="2.8"
strokeLinecap="round"
/>
<line
x1="32"
y1="36"
x2="41"
y2="36"
stroke="#FB7185"
strokeWidth="2.6"
strokeLinecap="round"
/>
<circle cx="32" cy="36" r="3" fill="#E3A074" />

{/* crimson crossed slash */}
<line
x1="15"
y1="19"
x2="49"
y2="53"
stroke="#FB7185"
strokeWidth="3.2"
strokeLinecap="round"
/>
</g>
</svg>
</div>

<div className="min-w-0 text-left">
<div
className={`font-display font-black tracking-wide text-[#FDA4AF] ${
isLg
? 'text-3xl leading-none'
: isSm
? 'text-base leading-tight'
: 'text-xl leading-tight'
}`}
>
{t.noAnswerBadge}
</div>
<div
className={`mt-1 font-mono font-bold text-[#D6B8A3] ${
isLg ? 'text-lg' : isSm ? 'text-[11px]' : 'text-xs'
}`}
>
{subText || t.timeExpiredSub}
</div>
</div>
</div>
);
}
