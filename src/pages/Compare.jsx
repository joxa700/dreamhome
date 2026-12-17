import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Page from '../components/Page';
import ImageWithFallback from '../components/ui/ImageWithFallback';
import { amenityIcon } from '../components/property/amenities';
import { CheckIcon, CloseIcon, CompareIcon, PlusIcon } from '../components/ui/Icons';
import { useCompare } from '../hooks/useCompare';
import { useToast } from '../components/ui/Toast';
import { compareList } from '../lib/localList';
import { fetchPropertiesByIds } from '../lib/properties';
import { sized } from '../lib/images';
import { formatArea, formatPrice, formatUsd, placeLabel } from '../utils/format';

const CONDITION_RANK = { new: 3, renovated: 2, needs_repair: 1 };

/**
 * Indexes of the best values. dir: 'min' | 'max'.
 * Nothing is marked when fewer than two values exist or all are equal.
 */
function bestIndexes(values, dir) {
  const known = values.map((v, i) => [v, i]).filter(([v]) => v != null && Number.isFinite(v));
  if (known.length < 2) return new Set();
  const target = dir === 'min' ? Math.min(...known.map(([v]) => v)) : Math.max(...known.map(([v]) => v));
  const winners = known.filter(([v]) => v === target).map(([, i]) => i);
  return winners.length === known.length ? new Set() : new Set(winners);
}

/** Neither the first nor the top floor — the usual local preference. */
function goodFloor(p) {
  if (p.floor == null || p.total_floors == null || p.total_floors < 3) return null;
  return p.floor > 1 && p.floor < p.total_floors ? 1 : 0;
}

const num = (v) => (v == null || v === '' ? null : Number(v));
const perM2 = (p) => (num(p.area_m2) > 0 ? Number(p.price) / Number(p.area_m2) : null);

export default function Compare() {
  const { t } = useTranslation();
  const toast = useToast();
  const { items, remove, clear, max } = useCompare();
  const [properties, setProperties] = useState(null);
  const [error, setError] = useState(false);

  const idsKey = items.map((x) => x.id).join(',');

  useEffect(() => {
    let alive = true;
    const ids = idsKey ? idsKey.split(',') : [];
    setError(false);
    if (!ids.length) {
      setProperties([]);
      return;
    }
    fetchPropertiesByIds(ids, { full: true })
      .then((list) => {
        if (!alive) return;
        setProperties(list);
        // Listings that were removed or hidden since they were added.
        const gone = ids.filter((id) => !list.some((p) => p.id === id));
        if (gone.length) {
          gone.forEach((id) => compareList.remove(id));
          toast.show(t('compare.toast.gone', { count: gone.length }));
        }
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [idsKey, t, toast]);

  const list = properties ?? [];
  const sameListing = list.length > 0 && list.every((p) => p.listing_type === list[0].listing_type);

  const rows = useMemo(() => {
    const amenityCount = list.map((p) => p.amenities?.length ?? 0);
    return [
      {
        key: 'price',
        best: sameListing ? bestIndexes(list.map((p) => num(p.price)), 'min') : new Set(),
        render: (p) => <span className="font-serif text-xl">{formatPrice(p.price, p.listing_type, t)}</span>,
      },
      {
        key: 'pricePerM2',
        best: sameListing ? bestIndexes(list.map(perM2), 'min') : new Set(),
        render: (p) => (perM2(p) != null ? t('compare.perM2Value', { price: formatUsd(perM2(p)) }) : '—'),
      },
      {
        key: 'area',
        best: bestIndexes(list.map((p) => num(p.area_m2)), 'max'),
        render: (p) => (p.area_m2 != null ? t('property.area', { value: formatArea(p.area_m2) }) : '—'),
      },
      {
        key: 'rooms',
        best: bestIndexes(list.map((p) => num(p.bedrooms)), 'max'),
        render: (p) => p.bedrooms ?? '—',
      },
      {
        key: 'floor',
        best: bestIndexes(list.map(goodFloor), 'max'),
        render: (p) =>
          p.floor != null && p.total_floors != null
            ? t('detail.floorOf', { floor: p.floor, total: p.total_floors })
            : p.total_floors != null
              ? t('detail.floorsTotal', { count: p.total_floors })
              : '—',
      },
      {
        key: 'condition',
        best: bestIndexes(list.map((p) => CONDITION_RANK[p.condition] ?? null), 'max'),
        render: (p) => (p.condition ? t(`property.condition.${p.condition}`) : '—'),
      },
      {
        key: 'type',
        best: new Set(),
        render: (p) => (
          <>
            {t(`property.types.${p.property_type}`)}
            <span className="block text-xs text-muted">{t(`property.listing.${p.listing_type}`)}</span>
          </>
        ),
      },
      {
        key: 'amenities',
        best: bestIndexes(amenityCount, 'max'),
        render: (p) =>
          p.amenities?.length ? (
            <ul className="space-y-1.5">
              {p.amenities.map((code) => {
                const Icon = amenityIcon(code);
                return (
                  <li key={code} className="flex items-center gap-2 text-[0.8rem]">
                    <Icon className="h-4 w-4 shrink-0 text-gold-dark" />
                    {t(`amenities.${code}`, { defaultValue: code.replace(/_/g, ' ') })}
                  </li>
                );
              })}
            </ul>
          ) : (
            '—'
          ),
      },
    ];
  }, [list, sameListing, t]);

  const header = (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="eyebrow">{t('compare.eyebrow')}</p>
        <h1 className="mt-3 text-3xl sm:text-5xl">{t('compare.title')}</h1>
        <p className="mt-3 max-w-xl text-ink-soft">{t('compare.subtitle', { max })}</p>
      </div>
      {list.length > 0 && (
        <button type="button" onClick={clear} className="btn btn-outline self-start sm:self-auto">
          {t('compare.clear')}
        </button>
      )}
    </header>
  );

  if (error) {
    return (
      <Page className="container-lux space-y-10 py-10 lg:py-14">
        {header}
        <div className="card-lux p-12 text-center text-sm text-ink-soft">{t('compare.loadError')}</div>
      </Page>
    );
  }

  if (properties === null) {
    return (
      <div className="container-lux py-10 lg:py-14" aria-hidden>
        <div className="h-10 w-72 animate-pulse rounded bg-beige/70" />
        <div className="mt-10 h-[28rem] animate-pulse rounded-3xl bg-beige/60" />
      </div>
    );
  }

  if (!list.length) {
    return (
      <Page className="container-lux space-y-10 py-10 lg:py-14">
        {header}
        <div className="card-lux flex flex-col items-center gap-5 p-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ivory text-gold-dark">
            <CompareIcon className="h-6 w-6" />
          </span>
          <h2 className="text-2xl">{t('compare.empty.title')}</h2>
          <p className="max-w-md text-sm leading-relaxed text-ink-soft">{t('compare.empty.text', { max })}</p>
          <Link to="/properties" className="btn btn-primary">
            {t('compare.empty.cta')}
          </Link>
        </div>
      </Page>
    );
  }

  const cols = `var(--label-col) repeat(${list.length}, minmax(11rem, 1fr))${list.length < max ? ' minmax(9rem, 0.7fr)' : ''}`;

  return (
    <Page className="container-lux space-y-8 py-10 lg:py-14">
      {header}

      {!sameListing && <p className="rounded-xl border border-beige bg-white px-4 py-3 text-sm text-ink-soft">{t('compare.mixedListing')}</p>}

      <div className="card-lux overflow-x-auto">
        <table
          className="w-full text-sm [--label-col:minmax(6.5rem,7.5rem)] sm:[--label-col:minmax(8.5rem,11rem)]"
          style={{ display: 'grid', gridTemplateColumns: cols }}
        >
          <thead className="contents">
            <tr className="contents">
              <th scope="col" className="sticky left-0 z-10 border-b border-beige bg-white p-4 text-left align-bottom sm:p-5">
                <span className="sr-only">{t('compare.columnLabel')}</span>
              </th>
              {list.map((p) => (
                <th key={p.id} scope="col" className="border-b border-l border-beige p-4 text-left font-normal sm:p-5">
                  <div className="group relative">
                    <Link to={`/properties/${p.id}`} className="block overflow-hidden rounded-2xl">
                      <ImageWithFallback
                        src={sized(p.image, 600)}
                        alt={p.title}
                        className="aspect-[4/3]"
                        imgClassName="transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(p.id)}
                      aria-label={t('compare.removeNamed', { title: p.title })}
                      className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink backdrop-blur transition-colors hover:bg-ink hover:text-white"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <Link
                    to={`/properties/${p.id}`}
                    className="mt-3 line-clamp-2 font-sans text-[0.95rem] font-medium text-ink transition-colors hover:text-gold-dark"
                  >
                    {p.title}
                  </Link>
                  <p className="mt-1 line-clamp-1 text-xs text-muted">{placeLabel(p)}</p>
                </th>
              ))}
              {list.length < max && (
                <th scope="col" className="border-b border-l border-beige p-4 sm:p-5">
                  <Link
                    to="/properties"
                    className="card-hover flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-beige-dark text-sm font-normal text-ink-soft hover:text-ink"
                  >
                    <PlusIcon className="h-5 w-5" />
                    {t('compare.addMore')}
                  </Link>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="contents">
            {rows.map((row) => (
              <tr key={row.key} className="contents">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-b border-beige bg-white p-3 text-left text-[0.7rem] font-medium tracking-[0.1em] text-muted uppercase sm:p-5 sm:text-xs"
                >
                  {t(`compare.rows.${row.key}`)}
                </th>
                {list.map((p, i) => {
                  const best = row.best.has(i);
                  return (
                    <td
                      key={p.id}
                      className={`border-b border-l border-beige p-4 align-top text-ink sm:p-5 ${best ? 'bg-[#f6efe0]' : ''}`}
                    >
                      <div className="flex flex-col-reverse items-start gap-2 xl:flex-row xl:justify-between">
                        <div className="min-w-0">{row.render(p)}</div>
                        {best && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[0.6rem] font-medium tracking-[0.14em] text-white uppercase">
                            <CheckIcon className="h-3 w-3" />
                            {t('compare.best')}
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
                {list.length < max && <td className="border-b border-l border-beige" />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-relaxed text-muted">{t('compare.legend')}</p>
    </Page>
  );
}
