import type React from 'react';
import { assetUrl } from './assetUrl';

export type PokemonImageKind = 'illustration' | 'artwork' | 'front' | 'back' | 'ball';

/** 离线兜底 SVG 精灵球图标，确保任何极端断网下也不出现浏览器裂图 */
const FALLBACK_POKEBALL_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<circle cx="32" cy="32" r="28" fill="#ffffff" stroke="#0f172a" stroke-width="5"/>' +
      '<path d="M4 32a28 28 0 0 1 56 0Z" fill="#ef4444" stroke="#0f172a" stroke-width="5"/>' +
      '<line x1="4" y1="32" x2="60" y2="32" stroke="#0f172a" stroke-width="6"/>' +
      '<circle cx="32" cy="32" r="9" fill="#ffffff" stroke="#0f172a" stroke-width="5"/>' +
    '</svg>'
  );

function withRetryParam(rawUrl: string, attempt: number): string {
  const clean = rawUrl.replace(/([?&])_r=\d+(&?)/, (_, p1, p2) => (p2 ? p1 : ''));
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}_r=${attempt}`;
}

function buildFallbackChain(
  originalSrc: string,
  speciesId: number,
  kind: PokemonImageKind
): string[] {
  const chain: string[] = [];
  const pushUnique = (url: string) => {
    if (url && !chain.includes(url)) chain.push(url);
  };

  // 1. 先对原本地地址做 2 次带缓存破坏参数的重试（解决 GitHub Pages / 弱网瞬时 HTTP/2 断连）
  if (originalSrc && !originalSrc.startsWith('data:')) {
    pushUnique(withRetryParam(originalSrc, 1));
    pushUnique(withRetryParam(originalSrc, 2));
  }

  if (kind === 'ball') {
    pushUnique(FALLBACK_POKEBALL_SVG);
    return chain;
  }

  // 2. 跨本地素材降级链（零外网依赖，瞬间回退）
  const localArtwork3d = assetUrl(`/assets/artwork-3d/${speciesId}.png`);
  const localArtwork = assetUrl(`/assets/artwork/${speciesId}.png`);
  const localFront = assetUrl(`/assets/sprites/front/${speciesId}.gif`);

  if (kind === 'illustration') {
    pushUnique(localArtwork3d);
    pushUnique(localArtwork);
    pushUnique(localFront);
  } else if (kind === 'artwork') {
    pushUnique(localArtwork);
    pushUnique(localFront);
  } else if (kind === 'back') {
    pushUnique(localFront);
    pushUnique(localArtwork);
  } else if (kind === 'front') {
    pushUnique(localArtwork);
  }

  // 3. 多线路公网 CDN 镜像兜底（优先 fastly 节点，再退回 GitHub Raw）
  pushUnique(
    `https://fastly.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${speciesId}.png`
  );
  pushUnique(
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${speciesId}.png`
  );

  // 4. 终极内联矢量兜底，杜绝裂图图标
  pushUnique(FALLBACK_POKEBALL_SVG);
  return chain;
}

/**
 * 统一图片容错与弱网自动重试处理器：
 * - 自动对瞬时断连执行阶梯延迟重试（300ms / 900ms）
 * - 依次降级本地备用图 -> fastly/raw 镜像 -> 内联 SVG 精灵球
 */
export function handlePokemonImgError(
  e: React.SyntheticEvent<HTMLImageElement>,
  speciesId: number,
  kind: PokemonImageKind = 'artwork'
): void {
  const img = e.currentTarget;
  const origSrc = img.dataset.origSrc || img.getAttribute('src') || '';
  if (!img.dataset.origSrc && origSrc) {
    img.dataset.origSrc = origSrc;
  }

  const chain = buildFallbackChain(origSrc, speciesId, kind);
  const step = Number(img.dataset.fbStep || '0');
  if (step >= chain.length) return;

  const nextUrl = chain[step];
  img.dataset.fbStep = String(step + 1);

  // 前两次重试短暂退避，避免弱网瞬时拥塞连续失败
  const delayMs = step === 0 ? 280 : step === 1 ? 850 : 0;
  if (delayMs > 0) {
    window.setTimeout(() => {
      if (img.isConnected && img.dataset.fbStep === String(step + 1)) {
        img.src = nextUrl;
      }
    }, delayMs);
  } else {
    img.src = nextUrl;
  }
}
