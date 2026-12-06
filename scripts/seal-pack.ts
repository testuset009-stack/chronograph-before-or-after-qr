// cli tool to seal a json card list into an encrypted .cfpx file
// upload the .cfpx file to your site so direct links cannot be read
import fs from 'fs';
import path from 'path';
import { sealCardPack, validateCardList } from '../src/utils/packCrypto';

const args = process.argv.slice(2);
const inputPath = args[0];
const outputPath = args[1];
const passphrase = args[2] || process.env.PACK_SYNC_KEY || '';

if (!inputPath || !outputPath || !passphrase) {
console.error(
'Usage: npx tsx scripts/seal-pack.ts <input.json> <output.cfpx> [key]'
);
console.error(
'Or set PACK_SYNC_KEY in environment.'
);
process.exit(1);
}

const absIn = path.resolve(inputPath);
const absOut = path.resolve(outputPath);

const rawJson = fs.readFileSync(absIn, 'utf8');
const parsed = JSON.parse(rawJson);
const valid = validateCardList(parsed);

if (valid.length === 0) {
console.error('No valid cards found in input JSON.');
process.exit(1);
}

const sealed = sealCardPack(valid, passphrase);
fs.writeFileSync(absOut, sealed, 'utf8');
console.log(
`Sealed ${valid.length} cards -> ${absOut}`
);
