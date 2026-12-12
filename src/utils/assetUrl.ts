/**
 * 将站内静态素材路径自动拼接 Vite BASE_URL：
 * - 本地开发 dev: /assets/...
 * - GitHub Pages 生产部署: /AI-pokemon/assets/...
 */
export function assetUrl(path: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${normalizedBase}${cleanPath}`;
}
