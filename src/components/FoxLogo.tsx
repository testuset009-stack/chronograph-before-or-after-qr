// animated running purple fox logo from site-fox repo
// renders inline svg directly so safari mobile never lags
import { useId } from 'react';

export function PurpleFoxMark({
size = 68
}: {
size?: number;
}) {
const uid = useId().replace(/:/g, '');
const furId = `fox-fur-${uid}`;
const furLightId = `fox-fur-light-${uid}`;
const tailId = `fox-tail-${uid}`;
const height = Math.round((size * 160) / 240);

return (
<svg
width={size}
height={height}
viewBox="0 0 240 160"
fill="none"
aria-hidden="true"
data-pose="running"
data-testid="running-fox-logo"
className="fox shrink-0"
>
<defs>
<linearGradient
id={furId}
x1="0"
y1="0"
x2="1"
y2="1"
>
<stop offset="0%" stopColor="#a855f7" />
<stop offset="55%" stopColor="#7c3aed" />
<stop offset="100%" stopColor="#4c1d95" />
</linearGradient>
<linearGradient
id={furLightId}
x1="0"
y1="0"
x2="1"
y2="1"
>
<stop offset="0%" stopColor="#c4b5fd" />
<stop offset="100%" stopColor="#8b5cf6" />
</linearGradient>
<linearGradient
id={tailId}
x1="0"
y1="1"
x2="1"
y2="0"
>
<stop offset="0%" stopColor="#4c1d95" />
<stop offset="55%" stopColor="#3b82f6" />
<stop offset="100%" stopColor="#f5f3ff" />
</linearGradient>
</defs>

<g className="fox-rig">
{/* sweeping tail with pale white tip */}
<g className="fox-part fox-tail">
<path
d="M74,78 C42,82 8,70 2,42 C0,20 14,4 34,4 C40,4 44,8 44,16 C44,26 36,32 28,42 C20,52 28,64 46,70 C56,74 64,78 74,78 Z"
fill={`url(#${tailId})`}
/>
<path
d="M34,4 C40,4 44,8 44,16 C44,26 36,32 28,42 C20,34 18,20 22,10 C24,6 28,4 34,4 Z"
fill="#f5f3ff"
opacity="0.92"
/>
</g>

{/* back legs with white fox socks */}
<g className="fox-part fox-leg-bl">
<rect
x="80"
y="100"
width="14"
height="30"
rx="6"
fill="#5b21b6"
/>
<rect
x="82"
y="123"
width="10"
height="19"
rx="5"
fill="#f5f3ff"
/>
<ellipse cx="87" cy="144" rx="6" ry="3.6" fill="#f5f3ff" />
</g>
<g className="fox-part fox-leg-br">
<rect
x="100"
y="102"
width="14"
height="30"
rx="6"
fill="#4c1d95"
/>
<rect
x="102"
y="125"
width="10"
height="19"
rx="5"
fill="#f5f3ff"
/>
<ellipse cx="107" cy="146" rx="6" ry="3.6" fill="#f5f3ff" />
</g>

{/* fox body and white belly */}
<path
className="fox-part fox-body"
d="M66,74 C64,58 82,48 108,48 C138,48 158,54 168,70 C176,82 174,98 158,104 L82,104 C68,102 60,90 66,74 Z"
fill={`url(#${furId})`}
/>
<ellipse
className="fox-part fox-belly"
cx="112"
cy="98"
rx="34"
ry="13"
fill="#f5f3ff"
opacity="0.9"
/>

{/* front legs */}
<g className="fox-part fox-leg-fl">
<rect
x="134"
y="102"
width="14"
height="30"
rx="6"
fill="#5b21b6"
/>
<rect
x="136"
y="125"
width="10"
height="19"
rx="5"
fill="#f5f3ff"
/>
<ellipse cx="141" cy="146" rx="6" ry="3.6" fill="#f5f3ff" />
</g>
<g className="fox-part fox-leg-fr">
<rect
x="154"
y="100"
width="14"
height="30"
rx="6"
fill="#4c1d95"
/>
<rect
x="156"
y="123"
width="10"
height="19"
rx="5"
fill="#f5f3ff"
/>
<ellipse cx="161" cy="144" rx="6" ry="3.6" fill="#f5f3ff" />
</g>

{/* head with cyan inner ears and pale muzzle */}
<g className="fox-part fox-head">
<g className="fox-ear-left-group">
<path
className="fox-ear fox-ear-left"
d="M172,36 L160,6 L190,32 Z"
fill="#4c1d95"
/>
<path
className="fox-ear-inner fox-ear-left-inner"
d="M172,30 L165,14 L182,28 Z"
fill="#22d3ee"
/>
</g>
<g className="fox-ear-right-group">
<path
className="fox-ear fox-ear-right"
d="M198,32 L212,4 L182,30 Z"
fill="#7c3aed"
/>
<path
className="fox-ear-inner fox-ear-right-inner"
d="M197,26 L207,10 L188,26 Z"
fill="#22d3ee"
/>
</g>
<ellipse
cx="186"
cy="50"
rx="30"
ry="26"
fill={`url(#${furLightId})`}
/>
<path
d="M206,33 Q222,34 233,39 Q238,42 233,46 Q222,54 206,59 Q200,46 206,33 Z"
fill={`url(#${furLightId})`}
/>
<path
d="M208,46 Q222,45 231,47 Q234,49 230,52 Q220,58 208,58 Q205,52 208,46 Z"
fill="#f5f3ff"
opacity="0.95"
/>
<circle
className="fox-eye"
cx="196"
cy="44"
r="4"
fill="#0b0712"
/>
<circle cx="233" cy="43" r="2.6" fill="#0b0712" />
<path
className="fox-eye-closed"
d="M188,44 q8,6 16,0"
stroke="#0b0712"
strokeWidth="2.2"
fill="none"
strokeLinecap="round"
/>
</g>
</g>
</svg>
);
}

// steampunk brass and verdigris chronometer dial emblem
export function ChronoDialEmblem({
size = 196
}: {
size?: number;
}) {
const ticks = Array.from({ length: 24 }, (_, i) => i);
const primary = '#C87544';
const secondary = '#2DD4BF';
const handLight = '#F3E8DC';

return (
<svg
width={size}
height={size}
viewBox="0 0 220 220"
fill="none"
aria-hidden="true"
className="shrink-0"
>
<circle
cx="110"
cy="110"
r="102"
stroke={primary}
strokeOpacity="0.32"
strokeWidth="1.8"
/>
<circle
cx="110"
cy="110"
r="86"
stroke={primary}
strokeOpacity="0.78"
strokeWidth="2.2"
strokeDasharray="10 6"
/>
<circle
cx="110"
cy="110"
r="64"
stroke={secondary}
strokeOpacity="0.58"
strokeWidth="1.8"
/>
{ticks.map((i) => {
const ang = (i * 15 * Math.PI) / 180;
const major = i % 6 === 0;
const r1 = major ? 74 : 80;
const r2 = 86;
const x1 = 110 + Math.cos(ang) * r1;
const y1 = 110 + Math.sin(ang) * r1;
const x2 = 110 + Math.cos(ang) * r2;
const y2 = 110 + Math.sin(ang) * r2;
return (
<line
key={i}
x1={x1}
y1={y1}
x2={x2}
y2={y2}
stroke={major ? primary : '#94A3B8'}
strokeOpacity={major ? 0.95 : 0.4}
strokeWidth={major ? 2.6 : 1.2}
strokeLinecap="round"
/>
);
})}
<line
x1="110"
y1="110"
x2="110"
y2="54"
stroke={primary}
strokeWidth="3.2"
strokeLinecap="round"
/>
<line
x1="110"
y1="110"
x2="152"
y2="128"
stroke={handLight}
strokeWidth="2.6"
strokeLinecap="round"
/>
<circle cx="110" cy="110" r="7" fill={primary} />
<circle cx="110" cy="110" r="3" fill="#08090E" />
</svg>
);
}
