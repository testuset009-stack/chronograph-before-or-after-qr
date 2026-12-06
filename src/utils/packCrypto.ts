// aes-256-gcm sealed pack format for remote card sync
// keeps hosted .cfpx files unreadable if opened by direct link
import crypto from 'crypto';
import {
ALL_CARD_CATEGORIES,
CardCategory,
ChronoEvent
} from '../game/types';

export const PACK_MAGIC = 'CFPX1';
const VALID_CATS = new Set<string>(ALL_CARD_CATEGORIES);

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
raw: unknown
): ChronoEvent[] {
const list = Array.isArray(raw)
? raw
: raw &&
typeof raw === 'object' &&
Array.isArray((raw as { cards?: unknown }).cards)
? (raw as { cards: unknown[] }).cards
: null;
if (!list) return [];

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
? rec.category.trim()
: '';
const category: CardCategory = VALID_CATS.has(rawCat)
? (rawCat as CardCategory)
: 'custom';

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

// encrypt card list into compact authenticated .cfpx string
// binds header magic as aad so tampering fails immediately
export function sealCardPack(
cards: ChronoEvent[],
passphrase: string
): string {
const keyStr = passphrase.trim();
if (keyStr.length < 6) {
throw new Error('Passphrase must be at least 6 characters');
}
const clean = validateCardList(cards);
if (clean.length === 0) {
throw new Error('No valid cards to seal');
}

const salt = crypto.randomBytes(16);
const iv = crypto.randomBytes(12);
const key = derivePackKey(keyStr, salt);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
cipher.setAAD(Buffer.from(PACK_MAGIC, 'utf8'));

const body = JSON.stringify({ v: 1, cards: clean });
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

// verify and decrypt .cfpx pack fetched from owner website
// throws clear error on wrong key, bad format, or tampering
export function unsealCardPack(
rawEnvelope: string,
passphrase: string
): ChronoEvent[] {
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

const cards = validateCardList(parsed);
if (cards.length === 0) {
throw new Error('Pack contains no valid cards');
}
return cards;
}
