import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');
const DATA_PATH = path.join(ROOT, 'src', 'data', 'pokemon200.json');
const TS_MANIFEST_PATH = path.join(ROOT, 'src', 'data', 'assetManifest.ts');

const BALLS = ['poke-ball', 'great-ball', 'ultra-ball', 'master-ball'];
const CONCURRENCY = 10;

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function fileExistsNonEmpty(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size > 100;
  } catch {
    return false;
  }
}

async function findExisting(destBaseWithoutExt, exts) {
  for (const ext of exts) {
    const full = `${destBaseWithoutExt}.${ext}`;
    if (await fileExistsNonEmpty(full)) {
      return `/${path.relative(path.join(ROOT, 'public'), full).replaceAll('\\', '/')}`;
    }
  }
  return null;
}

async function downloadFirstAvailable(candidates, destBaseWithoutExt, checkExts) {
  const existing = await findExisting(destBaseWithoutExt, checkExts);
  if (existing) return { ok: true, file: existing, cached: true };

  for (const candidate of candidates) {
    const { url, ext } = candidate;
    const dest = `${destBaseWithoutExt}.${ext}`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'pokemon-mezastar-h5-asset-fetcher/2.0' },
        signal: AbortSignal.timeout(14000),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100) continue;
      await fs.writeFile(dest, buf);
      return {
        ok: true,
        file: `/${path.relative(path.join(ROOT, 'public'), dest).replaceAll('\\', '/')}`,
        cached: false,
      };
    } catch {
      // try next mirror
    }
  }
  return { ok: false, file: null, cached: false };
}

async function fetchOnePokemon(p) {
  const isGen5Native = p.id <= 649;
  const frontCandidates = isGen5Native
    ? [
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/versions/generation-v/black-white/animated/${p.id}.gif`, ext: 'gif' },
        { url: `https://play.pokemonshowdown.com/sprites/gen5ani/${p.slug}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/${p.id}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${p.id}.png`, ext: 'png' },
      ]
    : [
        { url: `https://play.pokemonshowdown.com/sprites/gen5ani/${p.slug}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/${p.id}.gif`, ext: 'gif' },
        { url: `https://play.pokemonshowdown.com/sprites/gen5/${p.slug}.png`, ext: 'png' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${p.id}.png`, ext: 'png' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${p.id}.png`, ext: 'png' },
      ];

  const backCandidates = isGen5Native
    ? [
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/versions/generation-v/black-white/animated/back/${p.id}.gif`, ext: 'gif' },
        { url: `https://play.pokemonshowdown.com/sprites/gen5ani-back/${p.slug}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/${p.id}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/back/${p.id}.png`, ext: 'png' },
      ]
    : [
        { url: `https://play.pokemonshowdown.com/sprites/gen5ani-back/${p.slug}.gif`, ext: 'gif' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/${p.id}.gif`, ext: 'gif' },
        { url: `https://play.pokemonshowdown.com/sprites/gen5-back/${p.slug}.png`, ext: 'png' },
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/back/${p.id}.png`, ext: 'png' },
      ];

  const artworkCandidates = [
    { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${p.id}.png`, ext: 'png' },
    { url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`, ext: 'png' },
  ];

  const cryCandidates = [
    { url: `https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest/${p.id}.ogg`, ext: 'ogg' },
    { url: `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${p.id}.ogg`, ext: 'ogg' },
  ];

  const [front, back, artwork, cry] = await Promise.all([
    downloadFirstAvailable(frontCandidates, path.join(ASSETS_DIR, 'sprites', 'front', String(p.id)), ['gif', 'png']),
    downloadFirstAvailable(backCandidates, path.join(ASSETS_DIR, 'sprites', 'back', String(p.id)), ['gif', 'png']),
    downloadFirstAvailable(artworkCandidates, path.join(ASSETS_DIR, 'artwork', String(p.id)), ['png']),
    downloadFirstAvailable(cryCandidates, path.join(ASSETS_DIR, 'cries', String(p.id)), ['ogg']),
  ]);

  const frontFile = front.file ?? artwork.file;
  const backFile = back.file ?? frontFile;

  return {
    id: p.id,
    name: p.name,
    entry: {
      front: frontFile,
      back: backFile,
      artwork: artwork.file ?? frontFile,
      cry: cry.file ?? '',
    },
    summary: `[#${String(p.id).padStart(4, '0')} ${p.name}] front:${front.ok ? (front.cached ? 'CACHE' : 'OK') : 'FB'} back:${back.ok ? (back.cached ? 'CACHE' : 'OK') : 'FB'} art:${artwork.ok ? (artwork.cached ? 'CACHE' : 'OK') : 'FAIL'} cry:${cry.ok ? (cry.cached ? 'CACHE' : 'OK') : 'NONE'}`,
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function run() {
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  const pokemonList = JSON.parse(raw);

  await Promise.all([
    ensureDir(path.join(ASSETS_DIR, 'sprites', 'front')),
    ensureDir(path.join(ASSETS_DIR, 'sprites', 'back')),
    ensureDir(path.join(ASSETS_DIR, 'artwork')),
    ensureDir(path.join(ASSETS_DIR, 'cries')),
    ensureDir(path.join(ASSETS_DIR, 'balls')),
  ]);

  console.log(`开始并发拉取 ${pokemonList.length} 只宝可梦素材（并发=${CONCURRENCY}，已存在自动跳过）...`);

  const results = await runPool(pokemonList, CONCURRENCY, async (p, idx) => {
    const r = await fetchOnePokemon(p);
    console.log(`(${String(idx + 1).padStart(3, ' ')}/${pokemonList.length}) ${r.summary}`);
    return r;
  });

  const manifest = { pokemon: {}, balls: {} };
  for (const r of results) {
    manifest.pokemon[r.id] = r.entry;
  }

  for (const ball of BALLS) {
    const res = await downloadFirstAvailable(
      [
        { url: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/items/${ball}.png`, ext: 'png' },
        { url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${ball}.png`, ext: 'png' },
      ],
      path.join(ASSETS_DIR, 'balls', ball),
      ['png']
    );
    manifest.balls[ball] = res.file ?? `/assets/balls/${ball}.png`;
  }

  await fs.writeFile(path.join(ASSETS_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  const tsContent = `// Auto-generated by scripts/fetch-assets.mjs\nexport interface PokemonAssetEntry {\n  front: string;\n  back: string;\n  artwork: string;\n  cry: string;\n}\n\nexport const ASSET_MANIFEST: Record<number, PokemonAssetEntry> = ${JSON.stringify(manifest.pokemon, null, 2)};\n`;
  await fs.writeFile(TS_MANIFEST_PATH, tsContent, 'utf8');

  console.log(`全部 ${pokemonList.length} 只宝可梦素材校验完毕，已生成 src/data/assetManifest.ts！`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
