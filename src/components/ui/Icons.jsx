const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const make = (paths) =>
  function Icon({ className = 'h-5 w-5' }) {
    return (
      <svg viewBox="0 0 24 24" className={className} {...base}>
        {paths}
      </svg>
    );
  };

export const MenuIcon = make(<path d="M4 7h16M4 12h16M4 17h10" />);
export const CloseIcon = make(<path d="M6 6l12 12M18 6L6 18" />);
export const PlusIcon = make(<path d="M12 5v14M5 12h14" />);
export const ChevronDownIcon = make(<path d="M6 9l6 6 6-6" />);
export const ArrowRightIcon = make(<path d="M5 12h14M13 6l6 6-6 6" />);
export const EyeIcon = make(
  <>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </>
);
export const EyeOffIcon = make(
  <>
    <path d="M3 3l18 18" />
    <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </>
);
export const HomeIcon = make(
  <>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-6h4v6" />
  </>
);
/** A house with a magnifier in its corner: the assistant's button. */
export const HomeSearchIcon = make(
  <>
    <path d="M3 11 12 3.5 21 11" />
    <path d="M5.5 9.5V20h5.25" />
    <circle cx="16" cy="16" r="3.75" />
    <path d="M18.75 18.75 21.5 21.5" />
  </>
);
export const HeartIcon = make(
  <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
);
export const MessageIcon = make(<path d="M4 5h16v11H8l-4 4V5z" />);
export const SettingsIcon = make(
  <>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </>
);
export const ListIcon = make(<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />);
export const ShieldIcon = make(
  <>
    <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" />
    <path d="M9 12l2 2 4-4" />
  </>
);
export const UsersIcon = make(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c1.8.7 3 2.6 3.5 5.4" />
  </>
);
export const CubeIcon = make(
  <>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
  </>
);
export const GridIcon = make(
  <>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
  </>
);
export const LogoutIcon = make(
  <>
    <path d="M15 4h4v16h-4" />
    <path d="M10 8l-4 4 4 4M6 12h10" />
  </>
);

/* ---- Property & catalog icons ---- */
export const BedIcon = make(
  <>
    <path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" />
    <circle cx="7" cy="11" r="1.6" />
  </>
);
export const AreaIcon = make(
  <>
    <rect x="4" y="4" width="16" height="16" rx="1.5" />
    <path d="M9 4v3M15 4v3M4 9h3M4 15h3" />
  </>
);
export const PinIcon = make(
  <>
    <path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </>
);
export const StairsIcon = make(<path d="M4 20h4v-4h4v-4h4V8h4V4" />);
export const SearchIcon = make(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </>
);
export const SlidersIcon = make(
  <>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </>
);
export const ChevronLeftIcon = make(<path d="M15 6l-6 6 6 6" />);
export const ChevronRightIcon = make(<path d="M9 6l6 6-6 6" />);
export const ExpandIcon = make(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />);
export const CompareIcon = make(<path d="M7 4v16M17 4v16M3 8l4-4 4 4M13 16l4 4 4-4" />);
export const CheckIcon = make(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const PhoneIcon = make(
  <path d="M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2 4.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z" />
);
export const CarIcon = make(
  <>
    <path d="M5 16V11l2-5h10l2 5v5M3 11h18M5 16h14v2H5z" />
    <circle cx="8" cy="13.5" r=".6" />
    <circle cx="16" cy="13.5" r=".6" />
  </>
);
export const ElevatorIcon = make(
  <>
    <rect x="5" y="3" width="14" height="18" rx="1.5" />
    <path d="M9 10l3-3 3 3M9 14l3 3 3-3" />
  </>
);
export const BalconyIcon = make(<path d="M4 12h16M5 12v8M9 12v8M15 12v8M19 12v8M4 20h16M7 12V5h10v7" />);
export const SnowflakeIcon = make(
  <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
);
export const SofaIcon = make(
  <path d="M5 10V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 17v2M19 17v2" />
);
export const WavesIcon = make(
  <path d="M3 9c1.5 0 1.5-1.5 3-1.5S7.5 9 9 9s1.5-1.5 3-1.5S13.5 9 15 9s1.5-1.5 3-1.5S19.5 9 21 9M3 15c1.5 0 1.5-1.5 3-1.5S7.5 15 9 15s1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5" />
);
export const TreeIcon = make(<path d="M12 21v-6M12 3l-6 8h3l-3 4h12l-3-4h3z" />);
export const DumbbellIcon = make(<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />);
export const FlameIcon = make(
  <path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-1.5 2-2 3.5-2 5-1-1-2-1.5-3-3-1.5 2-3 4.5-3 8a6 6 0 0 0 6 6z" />
);
export const WifiIcon = make(
  <>
    <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0" />
    <circle cx="12" cy="19" r=".8" />
  </>
);
export const SunIcon = make(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </>
);
export const MoonIcon = make(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />);
export const DiamondIcon = make(<path d="M6 4h12l3 5-9 11L3 9zM3 9h18M9.5 4 8 9l4 11 4-11-1.5-5" />);
export const BoltIcon = make(<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />);
export const PlanIcon = make(
  <>
    <path d="M4 4h16v16H4z" />
    <path d="M4 11h7v9M11 4v4M15 11h5M15 11v4" />
  </>
);
export const KeyIcon = make(
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l9-9M16 7l3 3M18 5l2 2" />
  </>
);
export const BoxIcon = make(
  <>
    <path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" />
  </>
);
export const ChipIcon = make(
  <>
    <rect x="7" y="7" width="10" height="10" rx="1.5" />
    <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
  </>
);
export const CameraIcon = make(
  <>
    <path d="M3 7h4l2-2h6l2 2h4v12H3z" />
    <circle cx="12" cy="13" r="3.5" />
  </>
);
export const SmileIcon = make(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
  </>
);
export const SparkIcon = make(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />);
export const TagIcon = make(
  <>
    <path d="M3 12V4h8l10 10-8 8z" />
    <circle cx="7.5" cy="8.5" r="1.3" />
  </>
);
export const SendIcon = make(<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />);
export const CalculatorIcon = make(
  <>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 7h8M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01" />
  </>
);
export const ClipboardCheckIcon = make(
  <>
    <path d="M9 4h6v3H9zM9 5.5H6.5A1.5 1.5 0 0 0 5 7v12.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V7a1.5 1.5 0 0 0-1.5-1.5H15" />
    <path d="m9 14 2 2 4-4" />
  </>
);
export const BagIcon = make(
  <>
    <path d="M5 8h14l-1 12H6z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
  </>
);
export const UploadIcon = make(<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />);
export const TrashIcon = make(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />);
export const PencilIcon = make(<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />);
export const MapIcon = make(<path d="M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />);
export const RulerIcon = make(
  <>
    <path d="M3.5 15.5 15.5 3.5l5 5-12 12z" />
    <path d="M7 12l2 2M10 9l2 2M13 6l2 2" />
  </>
);
export const MouseIcon = make(
  <>
    <rect x="6.5" y="3" width="11" height="18" rx="5.5" />
    <path d="M12 7v3" />
  </>
);
export const MinusIcon = make(<path d="M5 12h14" />);
export const ReceiptIcon = make(
  <>
    <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </>
);

export const CalendarIcon = make(
  <>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </>
);

export const DropIcon = make(<path d="M12 3.5c3.2 4 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 2.8-6.5 6-10.5z" />);
export const PipeIcon = make(<path d="M3 5v6M3 6.5h7.5a5 5 0 0 1 5 5V18M3 9.5h7.5a2 2 0 0 1 2 2V18M11 18h6M11 18v2.5M17 18v2.5" />);
/** "Texnik ko'rinish": scan corners around a pipe run. */
export const XrayIcon = make(<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7.5 9.5H12v5h4.5M7.5 8v3M16.5 13v3" />);
export const LayersIcon = make(<path d="M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5" />);

export const TurnLeftIcon = make(<path d="M4 5v5h5M4.6 10A8 8 0 1 1 4 14" />);
export const TurnRightIcon = make(<path d="M20 5v5h-5M19.4 10A8 8 0 1 0 20 14" />);

/** Filled, unlike the rest: ratings. */
export function StarIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 2.6l2.83 6.02 6.6.8-4.86 4.54 1.27 6.53L12 17.26 6.16 20.5l1.27-6.53L2.57 9.42l6.6-.8z" />
    </svg>
  );
}
