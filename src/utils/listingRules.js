import { CITY_PLACES, COORD_LIMITS } from './geo';
import { CONDITIONS, LISTING_TYPES, PROPERTY_TYPES } from './propertyFilters';

/*
 * What a listing must look like before it is saved. The listing form and the
 * Excel import both use these rules, so a row that passes the import can
 * always be opened and saved in the form. Errors are i18n keys.
 */

export const MAX_PHOTOS = 10;
export const CITIES = Object.keys(CITY_PLACES);

export const EMPTY_FORM = {
  title: '',
  description: '',
  listing_type: 'sale',
  property_type: 'apartment',
  price: '',
  city: '',
  district: '',
  address: '',
  latitude: '',
  longitude: '',
  bedrooms: '',
  area_m2: '',
  floor: '',
  total_floors: '',
  condition: '',
  amenities: [],
  has_3d_tour: false,
};

const isInt = (v) => /^-?\d+$/.test(String(v).trim());
const isNum = (v) => v !== '' && Number.isFinite(Number(v));

/** Errors of one form step: { field: i18nKey }. Steps: 0 basic, 1 location, 2 details, 3 photos. */
export function validateStep(step, form, photos = [], { photosOptional = false } = {}) {
  const e = {};
  if (step === 0) {
    const title = form.title.trim();
    if (!title) e.title = 'validation.required';
    else if (title.length < 10) e.title = 'listingForm.errors.titleShort';
    else if (title.length > 200) e.title = 'listingForm.errors.titleLong';
    if (form.description.trim().length > 5000) e.description = 'listingForm.errors.descriptionLong';
    if (!LISTING_TYPES.includes(form.listing_type)) e.listing_type = 'validation.required';
    if (!PROPERTY_TYPES.includes(form.property_type)) e.property_type = 'validation.required';
  }
  if (step === 1) {
    if (form.price === '') e.price = 'validation.required';
    else if (!isNum(form.price) || Number(form.price) <= 0) e.price = 'listingForm.errors.positive';
    else if (Number(form.price) > 1e11) e.price = 'listingForm.errors.tooBig';
    if (!form.city.trim()) e.city = 'validation.required';
    if (form.address.trim().length > 200) e.address = 'listingForm.errors.tooLong';
    // The place on the map is optional, but half of it is a mistake.
    for (const [field, other] of [['latitude', 'longitude'], ['longitude', 'latitude']]) {
      const [min, max] = COORD_LIMITS[field];
      if (form[field] === '') {
        if (form[other] !== '') e[field] = 'listingForm.errors.bothCoords';
      } else if (!isNum(form[field]) || Number(form[field]) < min || Number(form[field]) > max)
        e[field] = `listingForm.errors.${field}`;
    }
  }
  if (step === 2) {
    if (form.bedrooms === '') e.bedrooms = 'validation.required';
    else if (!isInt(form.bedrooms) || Number(form.bedrooms) < 0 || Number(form.bedrooms) > 50)
      e.bedrooms = 'listingForm.errors.rooms';
    if (form.area_m2 === '') e.area_m2 = 'validation.required';
    else if (!isNum(form.area_m2) || Number(form.area_m2) <= 0 || Number(form.area_m2) > 100000)
      e.area_m2 = 'listingForm.errors.positive';
    if (form.total_floors !== '' && (!isInt(form.total_floors) || Number(form.total_floors) < 1 || Number(form.total_floors) > 200))
      e.total_floors = 'listingForm.errors.floors';
    if (form.floor !== '' && (!isInt(form.floor) || Number(form.floor) < -5 || Number(form.floor) > 200))
      e.floor = 'listingForm.errors.floors';
    if (!e.floor && !e.total_floors && form.floor !== '' && form.total_floors !== '' && Number(form.floor) > Number(form.total_floors))
      e.floor = 'listingForm.errors.floorAbove';
    if (!CONDITIONS.includes(form.condition)) e.condition = 'validation.required';
  }
  if (step === 3) {
    if (!photos.length) {
      if (!photosOptional) e.photos = 'listingForm.errors.photosMin';
    } else if (photos.length > MAX_PHOTOS) e.photos = 'listingForm.errors.photosMax';
    else if (photos.some((p) => p.status !== 'ready')) e.photos = 'listingForm.errors.photosBusy';
  }
  return e;
}

/** Everything except the photos. */
export const validateDetails = (form) => ({ ...validateStep(0, form), ...validateStep(1, form), ...validateStep(2, form) });
