import { renderOf } from './listingRenders';

/**
 * Ask the image CDN for a smaller rendition when it supports it.
 * Unsplash (imgix) understands ?w=, our own renders have ready copies; other
 * URLs are returned unchanged.
 */
export function sized(url, width) {
  if (!url) return url;
  const render = renderOf(url);
  if (render) return render.src(width);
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

/**
 * src (+ srcSet and sizes when the picture has ready copies), so that phones
 * load a small one. `sizes`: how wide it is on the page, as in <img sizes>;
 * `max`: the widest copy worth loading there, even on a very sharp screen.
 */
export function photoProps(url, width, sizes, max) {
  const srcSet = renderOf(url)?.srcSet(max);
  return srcSet ? { src: sized(url, width), srcSet, sizes } : { src: sized(url, width) };
}

/** Alt text: "Mehmonxona — <title>" when the room is known, otherwise the title. */
export function photoAlt(url, title, t) {
  const room = renderOf(url)?.room;
  return [room && t(`tour.rooms.${room}`), title].filter(Boolean).join(' — ');
}

/** Curated, checked imagery for the marketing sections (Unsplash License). */
const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`;

export const SITE_IMAGES = {
  apartment: unsplash('1545324418-cc1a3fa10c00'),
  house: unsplash('1570129477492-45c003edd2be'),
  villa: unsplash('1613490493576-7fde63acd811'),
};
