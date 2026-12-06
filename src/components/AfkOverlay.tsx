// banking-terminal "are you still there?" afk overlay
// rendered simultaneously on tv cabinet and active smartphones
import { getCopy } from '../game/i18n';
import { AfkWarning, Language } from '../game/types';

interface AfkOverlayProps {
afk: AfkWarning;
lang: Language;
interactive?: boolean;
contained?: boolean;
onConfirm?: () => void;
}

export function AfkOverlay({
afk,
lang,
interactive = false,
contained = false,
onConfirm
}: AfkOverlayProps) {
if (!afk.active) return null;
const t = getCopy(lang);
const pct = Math.max(
0,
Math.min(100, (afk.secondsLeft / Math.max(1, afk.totalSeconds)) * 100)
);

return (
<div
role="alertdialog"
aria-modal="true"
data-testid="afk-modal"
className={`${
contained ? 'absolute' : 'fixed'
} inset-0 z-50 flex items-center justify-center bg-[#090504]/90 p-6`}
>
<div className="relative w-full max-w-2xl rounded-3xl border-4 border-[#C87544] bg-gradient-to-b from-[#2B1911] to-[#140B08] p-8 text-center shadow-[0_0_70px_rgba(200,117,68,0.4)]">
{/* brass corner rivets */}
<span
aria-hidden="true"
className="absolute left-4 top-4 h-3 w-3 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute right-4 top-4 h-3 w-3 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute bottom-4 left-4 h-3 w-3 rounded-full bg-[#C87544]"
/>
<span
aria-hidden="true"
className="absolute bottom-4 right-4 h-3 w-3 rounded-full bg-[#C87544]"
/>

<h2 className="font-display text-4xl font-black tracking-wide text-[#F3E8DC] sm:text-6xl">
{t.afkTitle}
</h2>

<p className="mt-3 text-lg font-medium text-[#D6B8A3] sm:text-2xl">
{t.afkSub}
</p>

{/* banking-terminal countdown progress bar */}
<div className="mt-7 overflow-hidden rounded-full border-2 border-[#C87544]/70 bg-[#0D0705] p-1">
<div
data-testid="afk-countdown-bar"
className="h-6 rounded-full bg-gradient-to-r from-rose-500 via-[#C87544] to-[#2DD4BF] transition-all duration-700 ease-linear"
style={{ width: `${pct}%` }}
/>
</div>

<div
data-testid="afk-seconds"
className="mt-4 font-mono text-5xl font-black text-[#E3A074] tabular-nums sm:text-6xl"
>
{afk.secondsLeft}
{t.afkSecondsUnit}
</div>

{interactive && onConfirm && (
<button
type="button"
data-testid="afk-confirm-btn"
onClick={onConfirm}
className="mt-6 w-full min-h-[60px] rounded-2xl border-2 border-[#5EEAD4] bg-[#164E46] px-6 py-4 text-xl font-black text-[#F3E8DC] transition-transform active:scale-95"
>
{t.afkStayBtn}
</button>
)}
</div>
</div>
);
}
