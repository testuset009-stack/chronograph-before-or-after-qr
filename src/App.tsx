// root router for steampunk chronograph qr arcade cabinet
// / = tv screen, /play = qr phone controller, /admin = pin panel
import { useEffect, useState } from 'react';
import { AdminView } from './components/AdminView';
import { PlayerView } from './components/PlayerView';
import { TvView } from './components/TvView';
import { useArcadeState } from './utils/sync';

function getRoutePath(): string {
if (typeof window === 'undefined') return '/';
return window.location.pathname || '/';
}

export default function App() {
const [route, setRoute] = useState(getRoutePath);
const { state, lanOrigin } = useArcadeState();

useEffect(() => {
function onPop(): void {
setRoute(getRoutePath());
window.scrollTo(0, 0);
}
window.addEventListener('popstate', onPop);
return () => window.removeEventListener('popstate', onPop);
}, []);

if (route.startsWith('/play')) {
return <PlayerView state={state} />;
}

if (route.startsWith('/admin')) {
return <AdminView state={state} />;
}

return <TvView state={state} lanOrigin={lanOrigin} />;
}
