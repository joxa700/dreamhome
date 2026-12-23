import { useTranslation } from 'react-i18next';
import Modal from '../ui/Modal';
import BundleCard from '../interior/BundleCard';
import ProductView from '../interior/ProductView';
import { localized } from '../../lib/furniture';

/*
 * Product card of the showroom. The colour chosen here also recolours the
 * piece on the showroom floor; the page adds the line to the cart and flies
 * the thumbnail to the cart button.
 */
export default function ProductModal({ product, zone, variant, rating, reviews, bundles = [], onAddBundle, onVariant, onAdd, onClose }) {
  const { t, i18n } = useTranslation();
  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product ? localized(product, 'name', i18n.resolvedLanguage) : ''}
      subtitle={zone ? t(`interior.zones.${zone}`) : ''}
      size="max-w-4xl"
    >
      {product && (
        <ProductView
          product={product}
          variant={variant}
          onVariant={onVariant}
          onAdd={onAdd}
          rating={rating}
          reviewsTo={reviews ? `/interior/products/${product.id}#reviews` : null}
        />
      )}
      {product && bundles.length > 0 && (
        <section className="mt-8 border-t border-beige pt-6">
          <h3 className="text-xl">{t('bundles.cheaper')}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {bundles.map((b) => (
              <BundleCard key={b.id} bundle={b} onAdd={onAddBundle} linked={false} />
            ))}
          </div>
        </section>
      )}
    </Modal>
  );
}
