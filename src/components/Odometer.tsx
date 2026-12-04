// steampunk riveted cast-iron mechanical year odometer
// spins drums with procedural ratchet ticks before locking year
import { useEffect, useRef, useState } from 'react';
import { chronoSound } from '../utils/sound';

interface OdometerProps {
targetYear: number;
spinning: boolean;
revealed: boolean;
status: 'idle' | 'win' | 'loss';
}

export function Odometer({
targetYear,
spinning,
revealed,
status
}: OdometerProps) {
const targetStr = String(targetYear).padStart(4, '0');
const [digits, setDigits] = useState<string[]>([
'?',
'?',
'?',
'?'
]);
const tickRef = useRef(0);

useEffect(() => {
if (!spinning && !revealed) {
setDigits(['?', '?', '?', '?']);
return;
}

if (revealed && !spinning) {
setDigits(targetStr.split(''));
return;
}

const startAt = Date.now();
const lockTimes = [760, 1180, 1580, 1980];
tickRef.current = 0;

const iv = setInterval(() => {
const elapsed = Date.now() - startAt;
tickRef.current += 1;
const next: string[] = [];

for (let i = 0; i < 4; i++) {
if (elapsed >= lockTimes[i]) {
next.push(targetStr[i]);
} else {
const rand = (tickRef.current * 3 + i * 7) % 10;
next.push(String(rand));
}
}
setDigits(next);

if (elapsed < 1980) {
chronoSound.playRatchet(0.85 + (elapsed / 2000) * 0.45);
} else {
setDigits(targetStr.split(''));
clearInterval(iv);
}
}, 68);

return () => clearInterval(iv);
}, [spinning, revealed, targetStr]);

const borderClass =
status === 'win'
? 'border-[#2DD4BF] shadow-[0_0_26px_rgba(45,212,191,0.35)]'
: status === 'loss'
? 'border-rose-400 shadow-[0_0_26px_rgba(251,113,133,0.38)]'
: 'border-[#C87544]/70';

const digitColor =
status === 'win'
? 'text-[#5EEAD4]'
: status === 'loss'
? 'text-rose-300'
: revealed
? 'text-[#F3E8DC]'
: 'text-[#E3A074]';

return (
<div
className="inline-flex items-center gap-2.5"
aria-label={revealed ? String(targetYear) : 'Hidden year'}
>
{digits.map((ch, idx) => (
<div
key={idx}
className={`relative flex h-24 w-18 items-center justify-center rounded-xl border-2 bg-gradient-to-b from-[#2A1A13] via-[#170E0A] to-[#23140E] font-mono text-6xl font-black tabular-nums ${borderClass} ${digitColor}`}
>
<span
aria-hidden="true"
className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] bg-black/60"
/>
<span
aria-hidden="true"
className="pointer-events-none absolute left-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#C87544]/70"
/>
<span
aria-hidden="true"
className="pointer-events-none absolute right-1.5 bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#C87544]/70"
/>
<span className="relative z-10">{ch}</span>
</div>
))}
</div>
);
}
