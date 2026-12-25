/*
 * Listing pictures that are computer renders, not photos. They live in
 * public/listings/ (scripts/listing-photos.mjs makes them) and the listing's
 * property_images rows point at them (supabase/seed/021_…sql). Everything is
 * recognised by the picture's address, so a listing with ordinary photos is
 * never affected and no database column is needed.
 */
export const RENDER_FOLDER = '/listings/luxury-modern-apartment/';
/** Smaller copies, `<name>-480.webp` and so on. The full one, `<name>.webp`, is 1536 px wide. */
export const RENDER_WIDTHS = [480, 960, 1200];
export const FULL_WIDTH = 1536;

/** File name → room, as in tour.rooms.* of the translations. */
const ROOM_OF = {
  '01-mehmonxona': 'living',
  '02-oshxona': 'kitchen',
  '03-yotoqxona': 'bedroom1',
  '04-bolalar-xonasi': 'bedroom2',
  '05-hammom': 'bathroom',
  '06-dahliz': 'hall',
};
export const RENDER_FILES = Object.keys(ROOM_OF);

/** The render behind an address: { room, src(width), srcSet(max) }, or null for any other picture. */
export function renderOf(url) {
  if (!url) return null;
  // The database keeps the full address (Telegram needs one); the site loads its own copy, whatever the domain is.
  const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  if (!path.startsWith(RENDER_FOLDER)) return null;
  const name = path.slice(RENDER_FOLDER.length).replace(/\.webp$/, '');
  if (!Object.hasOwn(ROOM_OF, name)) return null;
  const file = (w) => `${RENDER_FOLDER}${name}${w ? `-${w}` : ''}.webp`;
  return {
    room: ROOM_OF[name],
    src: (width) => file(RENDER_WIDTHS.find((w) => w >= width)),
    srcSet: (max = Infinity) =>
      [...RENDER_WIDTHS.map((w) => [file(w), w]), [file(), FULL_WIDTH]]
        .filter(([, w]) => w <= max)
        .map(([src, w]) => `${src} ${w}w`)
        .join(', '),
  };
}
