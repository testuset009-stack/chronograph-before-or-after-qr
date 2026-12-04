// load 112 curated historical cards from standalone json file
// covers 800-2026 across dnipro, beer, and inventions/facts
import rawCards from '../data/cards.json';
import { ChronoEvent } from './types';

export const BUILTIN_EVENTS: ChronoEvent[] = (
rawCards as ChronoEvent[]
).map((card) => ({
...card,
isCustom: false
}));
