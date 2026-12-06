// Mapzen/Tilezen Terrarium yükseklik karolarını indirir ve çözer (AWS Open Data, anahtarsız).
// Kullanım: node scripts/fetch-dem.mjs [zoom]
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const Z = Number(process.argv[2] || 15);
const BB = { s: 41.0150, w: 28.8780, n: 41.0360, e: 28.9050 }; // ızgara + pay
const tx = (lon) => Math.floor(((lon + 180) / 360) * 2 ** Z);
const ty = (lat) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z); };
export function decodePng(buf) {
  let p = 8, w, h, ct, idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
    if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp), stride = w * bpp;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? out[y * stride + i - bpp] : 0, b = y ? out[(y - 1) * stride + i] : 0, c = y && i >= bpp ? out[(y - 1) * stride + i - bpp] : 0;
      let v = row[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}
const tiles = [];
for (let x = tx(BB.w); x <= tx(BB.e); x++) for (let y = ty(BB.n); y <= ty(BB.s); y++) tiles.push([x, y]);
for (const [x, y] of tiles) {
  const f = new URL(`../data/dem/${Z}_${x}_${y}.png`, import.meta.url);
  if (existsSync(f)) continue;
  const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`);
  if (!r.ok) throw new Error(`karo ${x},${y}: ${r.status}`);
  writeFileSync(f, Buffer.from(await r.arrayBuffer()));
}
// Yükseklik örnekleyici
const cache = new Map();
export function elevation(lat, lon) {
  const n = 2 ** Z, fx = ((lon + 180) / 360) * n, r = (lat * Math.PI) / 180, fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  const x = Math.floor(fx), y = Math.floor(fy), key = `${x}_${y}`;
  if (!cache.has(key)) cache.set(key, decodePng(readFileSync(new URL(`../data/dem/${Z}_${key}.png`, import.meta.url))));
  const t = cache.get(key), px = Math.min(255, Math.floor((fx - x) * 256)), py = Math.min(255, Math.floor((fy - y) * 256)), i = (py * 256 + px) * t.bpp;
  return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
}
if (process.argv[1].endsWith('fetch-dem.mjs')) {
  console.log(`${tiles.length} karo (z${Z}) hazır`);
  const pts = { 'Büyük saha (41.02563,28.88592)': [41.02563, 28.88592], 'Saha 2 (41.02733,28.88687)': [41.02733, 28.88687], 'A101 (41.02660,28.88797)': [41.0266018, 28.8879658], 'Kütüphane çevresi': [41.0262, 28.8930], 'Kampüs merkezi': [41.0255, 28.8917] };
  for (const [k, [la, lo]] of Object.entries(pts)) console.log(k.padEnd(34), elevation(la, lo).toFixed(1), 'm');
}
