// ADR-011 screenshot proof: one save, loaded into the React app (Vite dev, :5173) and the Rust
// build (rust/ui/dist, :5174); the same screens captured in both and compared pixel by pixel.
//   node rust/ui/tools/screens.mjs [outDir]
// Both servers must be running. Writes <screen>-react.png, <screen>-rust.png and prints the share
// of pixels that differ per screen.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = process.argv[2] || 'screens';
fs.mkdirSync(outDir, { recursive: true });
const APPS = { react: 'http://localhost:5173', rust: 'http://localhost:5174' };
const KEY = 'dynasty-academy-saves';
const VIEWPORT = { width: 1440, height: 900 };

// Minimal PNG decoder: 8-bit RGB/RGBA, non-interlaced (what Chromium writes).
function decodePng(buf) {
    let pos = 8, width = 0, height = 0, colorType = 0;
    const idat = [];
    while (pos < buf.length) {
        const len = buf.readUInt32BE(pos);
        const type = buf.toString('ascii', pos + 4, pos + 8);
        const data = buf.subarray(pos + 8, pos + 8 + len);
        if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); colorType = data[9]; }
        if (type === 'IDAT') idat.push(data);
        pos += 12 + len;
    }
    const bpp = colorType === 6 ? 4 : 3;
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = width * bpp;
    const out = Buffer.alloc(height * stride);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[y * stride + x - bpp] : 0;
            const b = y > 0 ? out[(y - 1) * stride + x] : 0;
            const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0;
            let v = line[x];
            if (filter === 1) v += a;
            else if (filter === 2) v += b;
            else if (filter === 3) v += (a + b) >> 1;
            else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
            out[y * stride + x] = v & 255;
        }
    }
    return { width, height, bpp, data: out };
}

function diffShare(fileA, fileB) {
    const a = decodePng(fs.readFileSync(fileA));
    const b = decodePng(fs.readFileSync(fileB));
    if (a.width !== b.width || a.height !== b.height) return 1;
    let differ = 0;
    for (let i = 0; i < a.width * a.height; i++) {
        let d = 0;
        for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(a.data[i * a.bpp + k] - b.data[i * b.bpp + k]));
        if (d > 24) differ++;
    }
    return differ / (a.width * a.height);
}

const nav = (page, label) => page.locator('#sidebar li', { hasText: label }).first().click();

async function playUntilMatch(page) {
    for (let i = 0; i < 8; i++) {
        await nav(page, 'Matchday');
        const button = page.locator('.hero-card button');
        if ((await button.innerText()) === 'Play Match') return true;
        await nav(page, 'Dashboard');
        const open = page.locator('.task-item button:not(:has-text("Done"))').first();
        while (await open.count() > 0) { await open.click(); await nav(page, 'Dashboard'); }
        await page.locator('.topbar-actions .topbar-button', { hasText: 'Advance Day' }).click();
    }
    return false;
}

const browser = await chromium.launch();
// One save, made by the React app.
const maker = await browser.newPage({ viewport: VIEWPORT });
await maker.goto(APPS.react);
await maker.getByRole('button', { name: 'Start New Save' }).click();
await maker.getByRole('button', { name: 'Create Save' }).click();
await maker.getByRole('button', { name: 'Save', exact: true }).click();
const saves = await maker.evaluate(k => localStorage.getItem(k), KEY);
await maker.close();

const screens = ['home', 'dashboard', 'squad', 'academy', 'recruitment', 'finances', 'matchday', 'live-match'];
for (const [app, url] of Object.entries(APPS)) {
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    await page.goto(url);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, saves]);
    await page.reload();
    await page.getByRole('heading', { name: 'Dynasty Academy Manager' }).waitFor();
    const shot = name => page.screenshot({ path: path.join(outDir, `${name}-${app}.png`) });
    await shot('home');
    await page.getByRole('button', { name: 'Continue Save' }).click();
    await page.locator('#sidebar').waitFor();
    await shot('dashboard');
    for (const [name, label] of [['squad', 'Squad'], ['academy', 'Academy'], ['recruitment', 'Recruitment'], ['finances', 'Finances'], ['matchday', 'Matchday']]) {
        await nav(page, label);
        await page.waitForTimeout(150);
        await shot(name);
    }
    if (await playUntilMatch(page)) {
        await page.locator('.hero-card button').click();
        await page.getByText('KICK-OFF').waitFor();
        await shot('live-match');
    }
    await context.close();
}
await browser.close();

for (const name of screens) {
    const a = path.join(outDir, `${name}-react.png`), b = path.join(outDir, `${name}-rust.png`);
    if (!fs.existsSync(a) || !fs.existsSync(b)) { console.log(`${name.padEnd(12)} missing`); continue; }
    console.log(`${name.padEnd(12)} ${(diffShare(a, b) * 100).toFixed(2)}% of pixels differ`);
}
