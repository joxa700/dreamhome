import {
  BalconyIcon,
  BoxIcon,
  CameraIcon,
  CarIcon,
  CheckIcon,
  ChipIcon,
  DumbbellIcon,
  ElevatorIcon,
  FlameIcon,
  KeyIcon,
  ShieldIcon,
  SmileIcon,
  SnowflakeIcon,
  SofaIcon,
  SunIcon,
  TreeIcon,
  WavesIcon,
  WifiIcon,
} from '../ui/Icons';

/** Amenity codes stored in properties.amenities → icon. Labels: i18n "amenities.<code>". */
export const AMENITY_ICONS = {
  parking: CarIcon,
  elevator: ElevatorIcon,
  balcony: BalconyIcon,
  air_conditioning: SnowflakeIcon,
  furniture: SofaIcon,
  security: ShieldIcon,
  cctv: CameraIcon,
  pool: WavesIcon,
  garden: TreeIcon,
  gym: DumbbellIcon,
  heating: FlameIcon,
  fireplace: FlameIcon,
  internet: WifiIcon,
  playground: SmileIcon,
  terrace: SunIcon,
  concierge: KeyIcon,
  storage: BoxIcon,
  smart_home: ChipIcon,
};

export const amenityIcon = (code) => AMENITY_ICONS[code] ?? CheckIcon;
