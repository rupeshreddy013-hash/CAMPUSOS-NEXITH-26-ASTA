/**
 * Prepares sanitized standalone HTML for safe sandboxed <iframe srcDoc> rendering.
 * - Injects <meta name="referrer" content="no-referrer"> so college CDNs don't block hotlinks.
 * - Upgrades http:// image sources to https:// when the parent app is served over HTTPS.
 * - Resolves relative /api/discovery/image-proxy paths to absolute origin URLs so they work
 *   inside about:srcdoc frames.
 */
export function prepareSandboxedPreviewHtml(rawHtml: string, useImageProxyForExternal = false): string {
  let html = String(rawHtml || '').trim();
  if (!html) return '';

  // Remove any residual dangerous tags just in case (defense in depth)
  html = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '#blocked:')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '');

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';

  // Ensure <meta name="referrer" content="no-referrer"> exists in <head>
  if (!/<meta[^>]+name=["']referrer["']/i.test(html)) {
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (m) => `${m}\n<meta name="referrer" content="no-referrer" />`);
    } else if (/<html[^>]*>/i.test(html)) {
      html = html.replace(/<html[^>]*>/i, (m) => `${m}\n<head><meta name="referrer" content="no-referrer" /></head>`);
    } else {
      html = `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta name="referrer" content="no-referrer" /></head><body>${html}</body></html>`;
    }
  }

  // Rewrite <img> tags for reliable loading in sandboxed srcDoc iframes
  html = html.replace(/<img\b([^>]*?)>/gi, (fullTag, attrs: string) => {
    let nextAttrs = attrs;

    const srcMatch = nextAttrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (srcMatch) {
      const originalSrc = (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '').trim();
      let rewritten = originalSrc;

      if (rewritten.startsWith('//')) {
        rewritten = `https:${rewritten}`;
      } else if (rewritten.startsWith('/api/discovery/image-proxy') && origin) {
        rewritten = `${origin}${rewritten}`;
      } else if (/^https?:\/\//i.test(rewritten)) {
        if (isHttpsPage && rewritten.startsWith('http://')) {
          rewritten = rewritten.replace(/^http:\/\//i, 'https://');
        }
        if (useImageProxyForExternal && origin) {
          rewritten = `${origin}/api/discovery/image-proxy?url=${encodeURIComponent(originalSrc.startsWith('//') ? `https:${originalSrc}` : originalSrc)}`;
        }
      }

      if (rewritten !== originalSrc) {
        nextAttrs = nextAttrs.replace(srcMatch[0], `src="${rewritten}"`);
      }
    }

    if (!/\breferrerpolicy\s*=/i.test(nextAttrs)) {
      nextAttrs = `${nextAttrs} referrerpolicy="no-referrer"`;
    }
    return `<img${nextAttrs}>`;
  });

  return html;
}
