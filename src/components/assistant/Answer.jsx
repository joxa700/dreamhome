import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ImageWithFallback from '../ui/ImageWithFallback';
import { ArrowRightIcon } from '../ui/Icons';
import { roleHome, useAuth } from '../../context/AuthContext';
import { assistantErrorKey, canRetry, MESSAGE_MAX, offersCatalog } from '../../lib/assistant';
import { localized, parseMaterials } from '../../lib/furniture';
import { sized } from '../../lib/images';
import { formatArea, formatDay, formatPrice, formatRate, formatUsd, formatUzs, placeLabel } from '../../utils/format';
import { EMPTY_FURNITURE_FILTERS, furnitureSearchParams } from '../../utils/furnitureFilters';
import { EMPTY_FILTERS, toSearchParams } from '../../utils/propertyFilters';

/*
 * What the assistant says. Every sentence is one of the site's own
 * translations and every number comes from the database: no text of the AI
 * model is shown.
 */

export default function Answer({ answer, onNavigate }) {
  const { t } = useTranslation();
  if (answer.intent === 'greeting') return <Say>{t('assistant.greeting')}</Say>;
  if (answer.intent === 'help') return <Help topic={answer.help_topic} onNavigate={onNavigate} />;
  if (answer.intent !== 'search') return <Say>{t('assistant.offTopic')}</Say>;
  return (
    <div className="space-y-5">
      {answer.property && <Homes result={answer.property} rate={answer.rate} onNavigate={onNavigate} />}
      {answer.furniture && <Furniture result={answer.furniture} rate={answer.rate} onNavigate={onNavigate} />}
      {answer.unsupported.length > 0 && (
        <Note>{t('assistant.unsupported', { list: answer.unsupported.map((p) => `“${p}”`).join(', ') })}</Note>
      )}
      {answer.redacted && <Note>{t('assistant.redacted')}</Note>}
    </div>
  );
}

const Say = ({ children }) => <p className="text-sm leading-relaxed text-ink">{children}</p>;
const Note = ({ children }) => <p className="text-xs leading-relaxed text-muted">{children}</p>;

function More({ to, onNavigate, children }) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink transition-colors hover:text-gold-dark"
    >
      {children}
      <ArrowRightIcon className="h-4 w-4" />
    </Link>
  );
}

function Help({ topic, onNavigate }) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const to = {
    contact: '/contact',
    sell: '/contact?type=sell',
    mortgage: '/about#mortgage',
    showroom: '/interior/showroom',
    planner: '/interior/planner',
    orders: `${roleHome(profile?.role)}/orders`,
  }[topic];
  return (
    <div>
      <Say>{t(`assistant.help.${topic}.text`)}</Say>
      {to && (
        <More to={to} onNavigate={onNavigate}>
          {t(`assistant.help.${topic}.link`)}
        </More>
      )}
    </div>
  );
}

export function ErrorAnswer({ error, onRetry, onNavigate }) {
  const { t } = useTranslation();
  return (
    <div role="alert">
      <Say>{t(assistantErrorKey(error.code), { limit: error.limit, max: MESSAGE_MAX })}</Say>
      <div className="flex flex-wrap gap-x-5">
        {canRetry(error.code) && (
          <button type="button" onClick={onRetry} className="min-h-11 text-sm font-medium text-ink transition-colors hover:text-gold-dark">
            {t('assistant.retry')}
          </button>
        )}
        {offersCatalog(error.code) && (
          <>
            <More to="/properties" onNavigate={onNavigate}>
              {t('assistant.homes')}
            </More>
            <More to="/interior" onNavigate={onNavigate}>
              {t('assistant.interior')}
            </More>
          </>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- results */

/** The filters the search really used, so a misunderstanding is visible at once. */
function Conditions({ items }) {
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-muted">
      {t('assistant.filters')}: {items.join(' · ')}
    </p>
  );
}

const relaxedText = (relaxed, t) => relaxed.map((key) => t(`assistant.relaxed.${key}`)).join(', ');

function priceText(f, t) {
  if (f.price_min === null && f.price_max === null) return null;
  const money = (v) => (f.currency === 'UZS' ? formatUzs(v, t) : formatUsd(v));
  if (f.price_min === null) return t('assistant.to', { value: money(f.price_max) });
  if (f.price_max === null) return t('assistant.from', { value: money(f.price_min) });
  return `${money(f.price_min)} – ${money(f.price_max)}`;
}

function roomsText({ rooms_min: from, rooms_max: to }, t) {
  if (from === null && to === null) return null;
  if (from === to) return t('assistant.roomsExact', { value: from });
  if (from === null) return t('assistant.roomsTo', { value: to });
  if (to === null) return t('assistant.roomsFrom', { value: from });
  return t('assistant.roomsRange', { from, to });
}

function areaText({ area_min: from, area_max: to }, t) {
  if (from === null && to === null) return null;
  const area = (v) => t('assistant.area', { value: formatArea(v) });
  if (from === null) return t('assistant.to', { value: area(to) });
  if (to === null) return t('assistant.from', { value: area(from) });
  return from === to ? area(from) : `${area(from)} – ${area(to)}`;
}

function RateNote({ rate }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  return <Note>{t('estimate.rate', { rate: formatRate(rate.usd_uzs, lng), date: formatDay(rate.rate_date, lng) })}</Note>;
}

function Homes({ result, rate, onNavigate }) {
  const { t } = useTranslation();
  const { filters: f, items, total, relaxed } = result;
  const conditions = [
    f.listing_type && t(`property.listing.${f.listing_type}`),
    f.property_type && t(`property.types.${f.property_type}`),
    placeLabel(f),
    roomsText(f, t),
    !result.no_rate && priceText(f, t),
    areaText(f, t),
    f.condition && t(`property.condition.${f.condition}`),
    ...f.amenities.map((a) => t(`amenities.${a}`)),
    f.has_3d_tour && t('property.tour3d'),
  ].filter(Boolean);

  let text;
  if (!result.city_known && result.cities.length) text = t('assistant.property.noCity', { city: f.city, cities: result.cities.join(', ') });
  else if (!items.length) text = t('assistant.property.none');
  else if (relaxed.length) text = t('assistant.property.close', { what: relaxedText(relaxed, t) });
  else text = t('assistant.property.found', { count: total });

  const catalog = toSearchParams({
    ...EMPTY_FILTERS,
    city: f.city ?? '',
    district: f.city ? (f.district ?? '') : '',
    listing: f.listing_type ?? '',
    type: f.property_type ?? '',
    minPrice: f.usd_min ?? '',
    maxPrice: f.usd_max ?? '',
    beds: f.rooms_min ?? '',
    minArea: f.area_min ?? '',
    maxArea: f.area_max ?? '',
    condition: f.condition ?? '',
    sort: f.sort ?? 'newest',
  });

  return (
    <section>
      <Say>{text}</Say>
      <Conditions items={conditions} />
      {items.length > 0 && (
        <ul className="mt-3 space-y-2">
          {items.map((home) => (
            <Row
              key={home.id}
              to={`/properties/${home.id}`}
              onNavigate={onNavigate}
              image={sized(home.image, 240)}
              price={formatPrice(home.price, home.listing_type, t)}
              title={home.title}
              details={[
                placeLabel(home),
                home.bedrooms != null && t('property.rooms', { count: home.bedrooms }),
                home.area_m2 != null && t('property.area', { value: formatArea(home.area_m2) }),
              ]}
            />
          ))}
        </ul>
      )}
      {result.no_rate && <Note>{t('assistant.noRate')}</Note>}
      {f.currency === 'UZS' && !result.no_rate && rate && (
        <div className="mt-2">
          <RateNote rate={rate} />
        </div>
      )}
      {!relaxed.length && total > items.length && (
        <More to={`/properties?${catalog}`} onNavigate={onNavigate}>
          {t('assistant.seeAll')}
        </More>
      )}
    </section>
  );
}

function Furniture({ result, rate, onNavigate }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const { filters: f, items, total, relaxed } = result;
  const conditions = [
    ...f.categories.map((c) => t(`interior.categories.${c}`)),
    f.room && t(`interior.zones.${f.room}`),
    f.name,
    ...f.colors.map((c) => t(`interior.colors.${c}`)),
    ...f.materials.map((m) => t(`interior.materials.${m}`)),
    !result.no_rate && priceText(f, t),
    f.width_max_cm && t('assistant.width', { value: f.width_max_cm }),
  ].filter(Boolean);

  let text;
  if (!items.length) text = t('assistant.furniture.none');
  else if (relaxed.length) text = t('assistant.furniture.close', { what: relaxedText(relaxed, t) });
  else text = t('assistant.furniture.found', { count: total });

  const catalog = furnitureSearchParams({
    ...EMPTY_FURNITURE_FILTERS,
    q: f.name ?? '',
    // The catalogue filters by one category at a time.
    category: f.categories.length === 1 ? f.categories[0] : '',
    minPrice: f.uzs_min === null ? '' : String(Math.round(f.uzs_min)),
    maxPrice: f.uzs_max === null ? '' : String(Math.round(f.uzs_max)),
    color: f.colors,
    material: f.materials,
    sort: f.sort === 'price_asc' || f.sort === 'price_desc' ? f.sort : 'default',
  });

  return (
    <section>
      <Say>{text}</Say>
      <Conditions items={conditions} />
      {items.length > 0 && (
        <ul className="mt-3 space-y-2">
          {items.map((product) => (
            <Row
              key={product.id}
              to={`/interior/products/${product.id}`}
              onNavigate={onNavigate}
              image={product.thumbnail_url}
              cutOut
              price={formatUzs(product.price_uzs, t)}
              title={localized(product, 'name', lng)}
              details={[
                parseMaterials(product.material)
                  .map((m) => t(`interior.materials.${m}`, { defaultValue: m }))
                  .join(', '),
              ]}
            />
          ))}
        </ul>
      )}
      {result.no_rate && <Note>{t('assistant.noRate')}</Note>}
      {f.currency === 'USD' && !result.no_rate && rate && (
        <div className="mt-2">
          <RateNote rate={rate} />
        </div>
      )}
      {!relaxed.length && total > items.length && (
        <More to={`/interior?${catalog}`} onNavigate={onNavigate}>
          {t('assistant.seeAll')}
        </More>
      )}
    </section>
  );
}

function Row({ to, onNavigate, image, cutOut = false, price, title, details }) {
  return (
    <li>
      <Link
        to={to}
        onClick={onNavigate}
        className="flex gap-3 rounded-2xl border border-beige bg-surface p-2 transition-colors duration-300 hover:border-beige-dark hover:bg-beige/30"
      >
        <ImageWithFallback
          src={image}
          alt=""
          showLabel={false}
          className={`h-20 w-24 shrink-0 rounded-xl ${cutOut ? 'furn-tile' : ''}`}
          imgClassName={cutOut ? 'object-contain! p-1.5' : ''}
        />
        <span className="min-w-0 flex-1 self-center pr-2">
          <span className="block text-sm font-semibold text-ink tabular-nums">{price}</span>
          <span className="mt-0.5 line-clamp-1 text-sm text-ink">{title}</span>
          <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{details.filter(Boolean).join(' · ')}</span>
        </span>
      </Link>
    </li>
  );
}
