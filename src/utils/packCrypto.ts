// aes-256-gcm sealed pack format for remote card sync
// supports standalone named packs and built-in pack updates
import crypto from 'crypto';
import {
ALL_CARD_CATEGORIES,
CardCategory,
ChronoEvent
} from '../game/types';

export const PACK_MAGIC = 'CFPX1';
const BUILTIN_CATS = new Set<string>(ALL_CARD_CATEGORIES);

export interface SealedPackMeta {
packId?: string;
packTitle?: string;
}

export interface UnsealedPackResult {
packId: string;
packTitle: string;
cards: ChronoEvent[];
}

// clean pack slug to safe lowercase identifier
// keeps pack ids consistent between filenames and multiselect
export function cleanPackSlug(raw: string): string {
return raw
.trim()
.toLowerCase()
.replace(/\.cfpx$/i, '')
.replace(/[^a-z0-9_-]+/g, '-')
.replace(/^-+|-+$/g, '')
.slice(0, 40);
}

// derive 32-byte key from shared passphrase and random salt
// uses scrypt so short keys stay hard to brute-force offline
function derivePackKey(
passphrase: string,
salt: Buffer
): Buffer {
return crypto.scryptSync(
passphrase.trim(),
salt,
32
);
}

// check and clean raw parsed cards from json or sealed pack
// skips broken rows and clamps fields to safe arcade limits
export function validateCardList(
raw: unknown,
defaultCategory?: string
): ChronoEvent[] {
const list = Array.isArray(raw)
? raw
: raw &&
typeof raw === 'object' &&
Array.isArray((raw as { cards?: unknown }).cards)
? (raw as { cards: unknown[] }).cards
: null;
if (!list) return [];

const fallbackCat =
defaultCategory && cleanPackSlug(defaultCategory)
? cleanPackSlug(defaultCategory)
: 'custom';
const seen = new Set<string>();
const out: ChronoEvent[] = [];

for (const item of list) {
if (!item || typeof item !== 'object') continue;
const rec = item as Record<string, unknown>;
const id =
typeof rec.id === 'string'
? rec.id.trim().slice(0, 64)
: '';
const year =
typeof rec.year === 'number'
? Math.round(rec.year)
: Number.parseInt(String(rec.year ?? ''), 10);
const titleUk =
typeof rec.title_uk === 'string'
? rec.title_uk.trim().slice(0, 220)
: typeof rec.title === 'string'
? rec.title.trim().slice(0, 220)
: '';

if (
!id ||
seen.has(id) ||
!Number.isFinite(year) ||
year < 800 ||
year > 2026 ||
titleUk.length < 3
) {
continue;
}

const titleEn =
typeof rec.title_en === 'string' && rec.title_en.trim()
? rec.title_en.trim().slice(0, 220)
: titleUk;
const factUk =
typeof rec.fact_uk === 'string' && rec.fact_uk.trim()
? rec.fact_uk.trim().slice(0, 500)
: typeof rec.fact === 'string' && rec.fact.trim()
? rec.fact.trim().slice(0, 500)
: `${titleUk} (${year})`;
const factEn =
typeof rec.fact_en === 'string' && rec.fact_en.trim()
? rec.fact_en.trim().slice(0, 500)
: factUk;

const rawCat =
typeof rec.category === 'string'
? cleanPackSlug(rec.category)
: '';
const category: CardCategory =
defaultCategory && !BUILTIN_CATS.has(fallbackCat)
? fallbackCat
: rawCat || fallbackCat;

seen.add(id);
out.push({
id,
title_uk: titleUk,
title_en: titleEn,
year,
fact_uk: factUk,
fact_en: factEn,
category,
isCustom: true
});
}

return out;
}

// encrypt card list and optional pack metadata into .cfpx
// binds header magic as aad so tampering fails immediately
export function sealCardPack(
cards: ChronoEvent[],
passphrase: string,
meta?: SealedPackMeta
): string {
const keyStr = passphrase.trim();
if (keyStr.length < 6) {
throw new Error('Passphrase must be at least 6 characters');
}
const slug = meta?.packId ? cleanPackSlug(meta.packId) : '';
const title = meta?.packTitle
? meta.packTitle.trim().slice(0, 80)
: '';
const clean = validateCardList(cards, slug || undefined);
if (clean.length === 0) {
throw new Error('No valid cards to seal');
}

const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = derivePackKey(keyStr, salt);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
cipher.setAAD(Buffer.from(PACK_MAGIC, 'utf8'));

const payload: Record<string, unknown> = {
v: 2,
cards: clean
};
if (slug) payload.packId = slug;
if (title) payload.packTitle = title;

const body = JSON.stringify(payload);
const enc = Buffer.concat([
cipher.update(body, 'utf8'),
cipher.final()
]);
const tag = cipher.getAuthTag();

return [
PACK_MAGIC,
salt.toString('base64url'),
iv.toString('base64url'),
tag.toString('base64url'),
enc.toString('base64url')
].join('.');
}

// verify and decrypt .cfpx pack returning metadata and cards
// derives fallback pack id/title from filename when omitted
export function unsealCardPackWithMeta(
rawEnvelope: string,
passphrase: string,
fallbackSlug = ''
): UnsealedPackResult {
const keyStr = passphrase.trim();
if (!keyStr) {
throw new Error('Pack sync key is missing');
}
const parts = rawEnvelope.trim().split('.');
if (parts.length !== 5 || parts[0] !== PACK_MAGIC) {
throw new Error('Invalid sealed pack format');
}

const salt = Buffer.from(parts[1], 'base64url');
const iv = Buffer.from(parts[2], 'base64url');
const tag = Buffer.from(parts[3], 'base64url');
const data = Buffer.from(parts[4], 'base64url');

if (
salt.length !== 16 ||
iv.length !== 12 ||
tag.length !== 16 ||
data.length === 0
) {
throw new Error('Corrupted sealed pack header');
}

const key = derivePackKey(keyStr, salt);
const decipher = crypto.createDecipheriv(
'aes-256-gcm',
key,
iv
);
decipher.setAAD(Buffer.from(PACK_MAGIC, 'utf8'));
decipher.setAuthTag(tag);

let plain = '';
try {
const dec = Buffer.concat([
decipher.update(data),
decipher.final()
]);
plain = dec.toString('utf8');
} catch {
throw new Error('Wrong sync key or corrupted pack');
}

let parsed: unknown;
try {
parsed = JSON.parse(plain);
} catch {
throw new Error('Decrypted pack is not valid JSON');
}

const rec =
parsed && typeof parsed === 'object' && !Array.isArray(parsed)
? (parsed as Record<string, unknown>)
: null;
const rawPackId =
typeof rec?.packId === 'string'
? cleanPackSlug(rec.packId)
: '';
const packId =
rawPackId || cleanPackSlug(fallbackSlug) || 'custom';
const rawTitle =
typeof rec?.packTitle === 'string'
? rec.packTitle.trim().slice(0, 80)
: '';
const packTitle = rawTitle || packId;

const cards = validateCardList(parsed, packId).map((c) => ({
...c,
syncedFromPack: packId
}));
if (cards.length === 0) {
throw new Error('Pack contains no valid cards');
}

return { packId, packTitle, cards };
}

// simple wrapper returning only cards array for callers/tests
// preserves backwards compatibility with single-pack flows
export function unsealCardPack(
rawEnvelope: string,
passphrase: string
): ChronoEvent[] {
return unsealCardPackWithMeta(rawEnvelope, passphrase).cards;
}
