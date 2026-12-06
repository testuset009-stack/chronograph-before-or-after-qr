// cli tool to seal a json card list into an encrypted .cfpx file
// supports optional --id and --title flags or json metadata
import fs from 'fs';
import path from 'path';
import {
cleanPackSlug,
sealCardPack,
validateCardList
} from '../src/utils/packCrypto';

const args = process.argv.slice(2);
const positional: string[] = [];
let flagId = '';
let flagTitle = '';

for (let i = 0; i < args.length; i++) {
if (args[i] === '--id' && args[i + 1]) {
flagId = args[++i];
} else if (args[i] === '--title' && args[i + 1]) {
flagTitle = args[++i];
} else {
positional.push(args[i]);
}
}

const inputPath = positional[0];
const outputPath = positional[1];
const passphrase =
positional[2] || process.env.PACK_SYNC_KEY || '';

if (!inputPath || !outputPath || !passphrase) {
console.error(
'Usage: npx tsx scripts/seal-pack.ts <in.json> <out.cfpx> [key] [--id slug] [--title "Назва"]'
);
console.error('Or set PACK_SYNC_KEY in environment.');
process.exit(1);
}

const absIn = path.resolve(inputPath);
const absOut = path.resolve(outputPath);

const rawJson = fs.readFileSync(absIn, 'utf8');
const parsed = JSON.parse(rawJson);
const obj =
parsed && typeof parsed === 'object' && !Array.isArray(parsed)
? (parsed as Record<string, unknown>)
: null;

const defaultSlug = cleanPackSlug(
path.basename(outputPath, '.cfpx')
);
const packId =
cleanPackSlug(
flagId ||
(typeof obj?.packId === 'string' ? obj.packId : '') ||
defaultSlug
) || 'custom';
const packTitle = (
flagTitle ||
(typeof obj?.packTitle === 'string' ? obj.packTitle : '') ||
packId
).trim();

const valid = validateCardList(parsed, packId);
if (valid.length === 0) {
console.error('No valid cards found in input JSON.');
process.exit(1);
}

const sealed = sealCardPack(valid, passphrase, {
packId,
packTitle
});
fs.writeFileSync(absOut, sealed, 'utf8');
console.log(
`Sealed pack "${packTitle}" (${packId}, ${valid.length} cards) -> ${absOut}`
);
