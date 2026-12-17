/**
 * Ask the image CDN for a smaller rendition when it supports it.
 * Unsplash (imgix) understands ?w=; other URLs are returned unchanged.
 */
export function sized(url, width) {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (u.hostname === 'images.unsplash.com') {
      u.searchParams.set('w', String(width));
      return u.toString();
    }
  } catch {
    /* not an absolute URL — leave it */
  }
  return url;
}

/** Curated, checked imagery for the marketing sections (Unsplash License). */
const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`;

export const SITE_IMAGES = {
  hero: unsplash('1600585154340-be6161a56a0c'),
  apartment: unsplash('1545324418-cc1a3fa10c00'),
  house: unsplash('1570129477492-45c003edd2be'),
  villa: unsplash('1613490493576-7fde63acd811'),
};
