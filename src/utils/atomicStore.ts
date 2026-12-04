// crash-safe json file store for android tv 12
// uses temp file, fsync, backup, and atomic rename
import fs from 'fs';
import path from 'path';

// pick writable data dir from env or fallback
// android apk passes context.getFilesDir() via env
export function resolveDataDir(
fallbackDir: string
): string {
const fromEnv = (
process.env.CHRONO_DATA_DIR || ''
).trim();
const chosen = fromEnv
? path.resolve(fromEnv)
: path.resolve(fallbackDir);

try {
if (!fs.existsSync(chosen)) {
fs.mkdirSync(chosen, { recursive: true });
}
} catch {
// keep fallback if dir creation fails
}
return chosen;
}

// write json safely so sudden power loss
// never leaves a half-written corrupt file
export function writeJsonAtomic(
filePath: string,
data: unknown
): boolean {
const dir = path.dirname(filePath);
const tmpPath =
`${filePath}.tmp.${process.pid}.${Date.now()}`;
const bakPath = `${filePath}.bak`;
const body = JSON.stringify(data, null, 2);

try {
if (!fs.existsSync(dir)) {
fs.mkdirSync(dir, { recursive: true });
}

// write full text and flush to flash chip
const fd = fs.openSync(tmpPath, 'w');
try {
fs.writeSync(fd, body, 0, 'utf8');
fs.fsyncSync(fd);
} finally {
fs.closeSync(fd);
}

// keep last good copy as backup before swap
if (fs.existsSync(filePath)) {
try {
fs.copyFileSync(filePath, bakPath);
} catch {
// backup is best effort, rename still atomic
}
}

// posix rename swaps file pointer atomically
fs.renameSync(tmpPath, filePath);
return true;
} catch {
try {
if (fs.existsSync(tmpPath)) {
fs.unlinkSync(tmpPath);
}
} catch {
// skip cleanup error
}
return false;
}
}

// read json file with automatic backup recovery
// falls back to .bak if primary got damaged
export function readJsonSafe<T>(
filePath: string
): T | null {
const bakPath = `${filePath}.bak`;

for (const candidate of [filePath, bakPath]) {
try {
if (!fs.existsSync(candidate)) continue;
const text = fs.readFileSync(
candidate,
'utf8'
);
if (!text.trim()) continue;
const parsed = JSON.parse(text) as T;
if (candidate === bakPath) {
// heal main file from working backup
writeJsonAtomic(filePath, parsed);
}
return parsed;
} catch {
// try next candidate file
}
}

return null;
}
