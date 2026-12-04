// crisp procedural inline svg qr code component
// builds single svg path from qrcode matrix with safe quiet zone
import { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
value: string;
size?: number;
label?: string;
}

export function QrCodeSvg({
value,
size = 240,
label = 'QR Code'
}: QrCodeSvgProps) {
const { viewSize, pathData } = useMemo(() => {
const qr = QRCode.create(value || 'http://localhost:3000', {
errorCorrectionLevel: 'M'
});
const count = qr.modules.size;
const margin = 3;
const total = count + margin * 2;
const parts: string[] = [];

for (let r = 0; r < count; r++) {
for (let c = 0; c < count; c++) {
if (qr.modules.get(r, c)) {
const x = c + margin;
const y = r + margin;
parts.push(`M${x},${y}h1v1h-1z`);
}
}
}
return {
viewSize: total,
pathData: parts.join('')
};
}, [value]);

return (
<svg
width={size}
height={size}
viewBox={`0 0 ${viewSize} ${viewSize}`}
role="img"
aria-label={label}
shapeRendering="crispEdges"
className="block rounded-xl"
>
<rect
x="0"
y="0"
width={viewSize}
height={viewSize}
fill="#FAF6F0"
/>
<path d={pathData} fill="#1B100B" />
</svg>
);
}
