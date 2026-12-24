// Furnishing estimate: the home price is in USD, the furniture in so'm. The only
// copy of the arithmetic: the listing page (src/lib/estimate.js) and the send-lead
// Edge Function both import this file. After changing it, redeploy send-lead.

/**
 * Home and furniture in both currencies. Without a rate nothing is converted;
 * for a rental there is no total: rent is paid every month, furniture once.
 * @param {{ homeUsd: number, listingType: string, furnitureUzs: number, rate: number | null }} input
 * @returns {{ home_uzs: number | null, furniture_usd: number | null, total_uzs: number | null, total_usd: number | null }}
 */
export function estimateTotals({ homeUsd, listingType, furnitureUzs, rate }) {
  const known = Number.isFinite(rate) && Number(rate) > 0;
  if (!known) return { home_uzs: null, furniture_usd: null, total_uzs: null, total_usd: null };
  const home_uzs = Math.round(homeUsd * Number(rate));
  const furniture_usd = Math.round(furnitureUzs / Number(rate));
  const sale = listingType === 'sale';
  return {
    home_uzs,
    furniture_usd,
    total_uzs: sale ? home_uzs + furnitureUzs : null,
    total_usd: sale ? Math.round(homeUsd + furnitureUzs / Number(rate)) : null,
  };
}
