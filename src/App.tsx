// root router for steampunk chronograph qr arcade cabinet
// / = tv, /play = qr phone, /admin = pin panel, /debug = simulator
import { useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { DebugBar } from './components/DebugBar';
import { DebugSplitView } from './components/DebugSplitView';
import { PlayerView } from './components/PlayerView';
import { TvView } from './components/TvView';
import { useArcadeState } from './utils/sync';

function getLocationKey(): string {
if (typeof window === 'undefined') return '/';
return `${window.location.pathname}${window.location.search}`;
}

export default function App() {
const [loc, setLoc] = useState(getLocationKey);
const { state, loaded, lanOrigin, syncState } = useArcadeState();

useEffect(() => {
function onPop(): void {
setLoc(getLocationKey());
window.scrollTo(0, 0);
}
window.addEventListener('popstate', onPop);
return () => window.removeEventListener('popstate', onPop);
}, []);

function navigate(url: string): void {
window.history.pushState({}, '', url);
setLoc(getLocationKey());
window.scrollTo(0, 0);
}

const pathname = loc.split('?')[0] || '/';
const isEmbedded = loc.includes('embedded=1');

let content = <TvView state={state} lanOrigin={lanOrigin} />;
if (pathname.startsWith('/play')) {
content = (
<PlayerView
key={loc}
state={state}
loaded={loaded}
onSyncState={syncState}
/>
);
} else if (pathname.startsWith('/admin')) {
content = <AdminView state={state} />;
} else if (pathname.startsWith('/debug')) {
content = (
<DebugSplitView
state={state}
loaded={loaded}
lanOrigin={lanOrigin}
onSyncState={syncState}
onNavigate={navigate}
/>
);
}

return (
<>
{content}
{!isEmbedded && !pathname.startsWith('/debug') && (
<DebugBar
state={state}
route={pathname}
onNavigate={navigate}
/>
)}
</>
);
}
