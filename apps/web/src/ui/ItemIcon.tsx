import type { ReactNode } from 'react';
import { ITEMS_BY_ID } from '@happy-valley/game-data';

interface ItemIconProps {
  itemId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mystery?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ItemIconProps['size']>, string> = {
  xs: 'h-5 w-5 rounded-md p-0.5',
  sm: 'h-7 w-7 rounded-lg p-1',
  md: 'h-10 w-10 rounded-xl p-1',
  lg: 'h-12 w-12 rounded-2xl p-1.5',
};

function renderCropGlyph(cropId: string): ReactNode {
  switch (cropId) {
    case 'wheat':
      return (
        <g>
          <path d="M24 41 L24 12" stroke="#b45309" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M24 38 L15 17" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24 38 L33 17" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="24" cy="14" rx="4.2" ry="7.5" fill="#fde047" stroke="#92400e" strokeWidth="1.6" />
          <ellipse cx="16" cy="19" rx="3.8" ry="6.8" transform="rotate(-18 16 19)" fill="#facc15" stroke="#92400e" strokeWidth="1.6" />
          <ellipse cx="32" cy="19" rx="3.8" ry="6.8" transform="rotate(18 32 19)" fill="#facc15" stroke="#92400e" strokeWidth="1.6" />
          <ellipse cx="18" cy="27" rx="3.2" ry="5.5" transform="rotate(-24 18 27)" fill="#eab308" stroke="#92400e" strokeWidth="1.4" />
          <ellipse cx="30" cy="27" rx="3.2" ry="5.5" transform="rotate(24 30 27)" fill="#eab308" stroke="#92400e" strokeWidth="1.4" />
          <rect x="17" y="33" width="14" height="4" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
        </g>
      );
    case 'carrot':
      return (
        <g>
          <path d="M27 16 C25 9 30 6 33 11" fill="#4ade80" stroke="#166534" strokeWidth="1.6" />
          <path d="M31 18 C34 10 41 11 38 18" fill="#22c55e" stroke="#166534" strokeWidth="1.6" />
          <path d="M32 21 C38 17 42 22 36 25" fill="#16a34a" stroke="#166534" strokeWidth="1.5" />
          <path
            d="M29 15 C34 18 34 25 27 32 L15 41 C11 43 8 40 10 36 L19 22 C22 17 25 14 29 15 Z"
            fill="#f97316"
            stroke="#9a3412"
            strokeWidth="2"
          />
          <path d="M21 24 L26 27 M17 30 L22 33 M14 35 L18 37" stroke="#c2410c" strokeWidth="1.7" strokeLinecap="round" />
          <ellipse cx="25" cy="20" rx="2.2" ry="4" transform="rotate(35 25 20)" fill="#fdba74" opacity="0.7" />
        </g>
      );
    case 'potato':
      return (
        <g>
          <ellipse cx="29" cy="21" rx="11" ry="8.5" transform="rotate(-14 29 21)" fill="#d4a373" stroke="#78350f" strokeWidth="2" />
          <ellipse cx="19" cy="31" rx="12" ry="9.2" transform="rotate(10 19 31)" fill="#c68b59" stroke="#78350f" strokeWidth="2" />
          <ellipse cx="16" cy="28" rx="4.5" ry="2.2" transform="rotate(-12 16 28)" fill="#f3d5b5" opacity="0.65" />
          <circle cx="24" cy="33" r="1.4" fill="#78350f" />
          <circle cx="15" cy="34" r="1.2" fill="#78350f" />
          <circle cx="31" cy="20" r="1.3" fill="#78350f" />
          <circle cx="26" cy="18" r="1.1" fill="#78350f" />
        </g>
      );
    case 'tomato':
      return (
        <g>
          <circle cx="24" cy="27" r="14" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
          <ellipse cx="18" cy="22" rx="4" ry="2.6" transform="rotate(-28 18 22)" fill="#fca5a5" opacity="0.8" />
          <path d="M24 14 L24 9" stroke="#166534" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M24 15 L17 12 L20 17 L14 19 L22 19 L24 23 L26 19 L34 19 L28 17 L31 12 Z"
            fill="#22c55e"
            stroke="#14532d"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'corn':
      return (
        <g>
          <ellipse cx="24" cy="21" rx="9" ry="14" fill="#facc15" stroke="#854d0e" strokeWidth="2" />
          <path d="M18 14 H30 M16 20 H32 M17 26 H31 M21 9 V32 M27 9 V32" stroke="#ca8a04" strokeWidth="1.2" />
          <path d="M13 24 C10 33 16 41 24 41 C20 34 18 29 13 24 Z" fill="#4ade80" stroke="#166534" strokeWidth="1.8" />
          <path d="M35 24 C38 33 32 41 24 41 C28 34 30 29 35 24 Z" fill="#22c55e" stroke="#166534" strokeWidth="1.8" />
          <path d="M24 41 L24 31" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'strawberry':
      return (
        <g>
          <path
            d="M24 41 C14 37 10 26 13 18 C16 12 32 12 35 18 C38 26 34 37 24 41 Z"
            fill="#f43f5e"
            stroke="#881337"
            strokeWidth="2"
          />
          <path
            d="M15 16 L20 19 L24 14 L28 19 L33 16 L29 11 L24 13 L19 11 Z"
            fill="#4ade80"
            stroke="#166534"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M24 13 L24 8" stroke="#166534" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19" cy="24" r="1.3" fill="#fef08a" />
          <circle cx="26" cy="23" r="1.3" fill="#fef08a" />
          <circle cx="30" cy="27" r="1.3" fill="#fef08a" />
          <circle cx="22" cy="30" r="1.3" fill="#fef08a" />
          <circle cx="27" cy="32" r="1.3" fill="#fef08a" />
          <circle cx="24" cy="36" r="1.2" fill="#fef08a" />
        </g>
      );
    case 'lavender':
      return (
        <g>
          <path d="M24 41 L24 15 M24 39 L15 20 M24 39 L33 20" stroke="#15803d" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="24" cy="14" rx="4.2" ry="8" fill="#a78bfa" stroke="#4c1d95" strokeWidth="1.6" />
          <ellipse cx="15" cy="20" rx="3.8" ry="7" transform="rotate(-18 15 20)" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="1.5" />
          <ellipse cx="33" cy="20" rx="3.8" ry="7" transform="rotate(18 33 20)" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="1.5" />
          <circle cx="24" cy="11" r="2" fill="#ede9fe" />
          <circle cx="14" cy="17" r="1.7" fill="#ddd6fe" />
          <circle cx="34" cy="17" r="1.7" fill="#ddd6fe" />
          <rect x="18" y="33" width="12" height="3.8" rx="1.8" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
        </g>
      );
    case 'blueberry':
      return (
        <g>
          <path d="M14 19 C11 11 19 9 23 15" fill="#4ade80" stroke="#166534" strokeWidth="1.6" />
          <path d="M34 19 C37 11 29 9 25 15" fill="#22c55e" stroke="#166534" strokeWidth="1.6" />
          <circle cx="18" cy="27" r="8" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2" />
          <circle cx="30" cy="27" r="8" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="2" />
          <circle cx="24" cy="33" r="8.2" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="2" />
          <circle cx="15.5" cy="24.5" r="2" fill="#93c5fd" />
          <circle cx="28" cy="24.5" r="2" fill="#bfdbfe" />
          <circle cx="21.5" cy="30.5" r="2.2" fill="#93c5fd" />
          <circle cx="24" cy="36" r="1.6" fill="#1e1b4b" />
        </g>
      );
    default:
      return null;
  }
}

function renderItemSvg(itemId: string): ReactNode {
  // Seed packets reuse crop emblem inside a cute kraft seed pouch
  if (itemId.startsWith('seed_')) {
    const cropId = itemId.slice(5);
    return (
      <g>
        <path
          d="M11 10 L37 10 L40 40 C40 42 38 43 36 43 L12 43 C10 43 8 42 8 40 Z"
          fill="#e7c697"
          stroke="#78350f"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M10 15 H38" stroke="#b45309" strokeWidth="1.8" strokeDasharray="3 2" />
        <rect x="13" y="18" width="22" height="20" rx="5" fill="#fffbeb" stroke="#b45309" strokeWidth="1.4" />
        <g transform="translate(10.5, 15.5) scale(0.56)">{renderCropGlyph(cropId)}</g>
      </g>
    );
  }

  // Crops
  const cropGlyph = renderCropGlyph(itemId);
  if (cropGlyph) return cropGlyph;

  switch (itemId) {
    case 'wood':
      return (
        <g>
          <rect x="8" y="24" width="26" height="11" rx="5" fill="#9a5b32" stroke="#451a03" strokeWidth="2" />
          <circle cx="34" cy="29.5" r="5.5" fill="#e7c697" stroke="#451a03" strokeWidth="1.8" />
          <circle cx="34" cy="29.5" r="2.2" fill="none" stroke="#92400e" strokeWidth="1.3" />
          <rect x="12" y="13" width="26" height="11" rx="5" fill="#b46936" stroke="#451a03" strokeWidth="2" />
          <circle cx="38" cy="18.5" r="5.5" fill="#f3d5b5" stroke="#451a03" strokeWidth="1.8" />
          <circle cx="38" cy="18.5" r="2.2" fill="none" stroke="#92400e" strokeWidth="1.3" />
          <path d="M16 17 H28 M13 28 H24" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'stone':
      return (
        <g>
          <path
            d="M10 34 L13 20 L25 14 L38 21 L40 34 L31 39 L15 39 Z"
            fill="#94a3b8"
            stroke="#334155"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M13 20 L24 25 L38 21" fill="none" stroke="#cbd5e1" strokeWidth="2" />
          <path d="M24 25 L26 39" fill="none" stroke="#475569" strokeWidth="1.8" />
          <path d="M14 21 L25 15 L35 20 L24 24 Z" fill="#cbd5e1" opacity="0.65" />
        </g>
      );

    case 'egg':
      return (
        <g>
          <ellipse cx="24" cy="39" rx="14" ry="4" fill="#d97706" opacity="0.45" />
          <path
            d="M24 9 C32 9 37 22 37 30 C37 37 31 41 24 41 C17 41 11 37 11 30 C11 22 16 9 24 9 Z"
            fill="#fef3c7"
            stroke="#92400e"
            strokeWidth="2"
          />
          <ellipse cx="19" cy="21" rx="3" ry="6" transform="rotate(14 19 21)" fill="#ffffff" opacity="0.85" />
          <circle cx="29" cy="27" r="1.5" fill="#d97706" opacity="0.55" />
          <circle cx="26" cy="33" r="1.2" fill="#d97706" opacity="0.55" />
        </g>
      );

    case 'milk':
      return (
        <g>
          <path
            d="M19 10 H29 L29 16 L34 23 V39 C34 41 32 42 30 42 H18 C16 42 14 41 14 39 V23 L19 16 Z"
            fill="#f8fafc"
            stroke="#334155"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="17" y="7" width="14" height="5" rx="2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.6" />
          <rect x="15.5" y="25" width="17" height="10" rx="2" fill="#38bdf8" opacity="0.32" />
          <path d="M18 22 V37" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );

    case 'wild_mushroom':
      return (
        <g>
          <path
            d="M19 26 H29 L31 39 C31 41 28 42 24 42 C20 42 17 41 17 39 Z"
            fill="#f5e6d3"
            stroke="#78350f"
            strokeWidth="2"
          />
          <path
            d="M8 26 C8 14 16 9 24 9 C32 9 40 14 40 26 C40 28 33 29 24 29 C15 29 8 28 8 26 Z"
            fill="#b45309"
            stroke="#451a03"
            strokeWidth="2"
          />
          <circle cx="18" cy="18" r="2.6" fill="#fef3c7" />
          <circle cx="28" cy="16" r="2.2" fill="#fef3c7" />
          <circle cx="32" cy="23" r="1.8" fill="#fef3c7" />
        </g>
      );

    case 'silver_fern':
      return (
        <g>
          <path d="M13 40 C15 24 22 14 35 11" fill="none" stroke="#0f766e" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="19" cy="31" rx="6" ry="2.6" transform="rotate(-30 19 31)" fill="#5eead4" stroke="#115e59" strokeWidth="1.4" />
          <ellipse cx="24" cy="24" rx="6.5" ry="2.8" transform="rotate(-24 24 24)" fill="#99f6e4" stroke="#115e59" strokeWidth="1.4" />
          <ellipse cx="29" cy="17" rx="5.5" ry="2.4" transform="rotate(-18 29 17)" fill="#ccfbf1" stroke="#115e59" strokeWidth="1.4" />
          <ellipse cx="26" cy="32" rx="5.5" ry="2.4" transform="rotate(15 26 32)" fill="#2dd4bf" stroke="#115e59" strokeWidth="1.4" />
          <ellipse cx="31" cy="25" rx="5.5" ry="2.4" transform="rotate(20 31 25)" fill="#5eead4" stroke="#115e59" strokeWidth="1.4" />
        </g>
      );

    case 'golden_herb':
      return (
        <g>
          <path d="M24 41 V14" stroke="#a16207" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M24 33 C14 32 10 25 14 21 C19 21 24 26 24 33 Z" fill="#facc15" stroke="#854d0e" strokeWidth="1.6" />
          <path d="M24 28 C34 27 38 20 34 16 C29 16 24 21 24 28 Z" fill="#fde047" stroke="#854d0e" strokeWidth="1.6" />
          <circle cx="24" cy="12" r="5" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.6" />
          <circle cx="24" cy="12" r="2" fill="#ffffff" />
        </g>
      );

    case 'moon_orchid':
      return (
        <g>
          <path d="M24 42 C24 34 23 28 24 24" stroke="#15803d" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="24" cy="14" rx="5.5" ry="7.5" fill="#f5d0fe" stroke="#86198f" strokeWidth="1.6" />
          <ellipse cx="14" cy="22" rx="7.5" ry="5.2" transform="rotate(-15 14 22)" fill="#e879f9" stroke="#86198f" strokeWidth="1.6" />
          <ellipse cx="34" cy="22" rx="7.5" ry="5.2" transform="rotate(15 34 22)" fill="#e879f9" stroke="#86198f" strokeWidth="1.6" />
          <ellipse cx="18" cy="30" rx="5" ry="6.2" transform="rotate(20 18 30)" fill="#f0abfc" stroke="#86198f" strokeWidth="1.5" />
          <ellipse cx="30" cy="30" rx="5" ry="6.2" transform="rotate(-20 30 30)" fill="#f0abfc" stroke="#86198f" strokeWidth="1.5" />
          <circle cx="24" cy="22" r="4.2" fill="#fef08a" stroke="#a21caf" strokeWidth="1.4" />
        </g>
      );

    case 'river_carp':
    case 'silver_trout':
    case 'emerald_perch':
    case 'golden_koi': {
      const palette =
        itemId === 'river_carp'
          ? { body: '#fb923c', fin: '#ea580c', stroke: '#7c2d12', spot: '#fed7aa' }
          : itemId === 'silver_trout'
            ? { body: '#cbd5e1', fin: '#64748b', stroke: '#1e293b', spot: '#f8fafc' }
            : itemId === 'emerald_perch'
              ? { body: '#34d399', fin: '#059669', stroke: '#064e3b', spot: '#a7f3d0' }
              : { body: '#facc15', fin: '#ef4444', stroke: '#854d0e', spot: '#fef9c3' };
      return (
        <g>
          <path d="M33 24 L42 15 L40 24 L42 33 Z" fill={palette.fin} stroke={palette.stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M18 16 L26 10 L29 17 Z" fill={palette.fin} stroke={palette.stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <ellipse cx="22" cy="24" rx="14" ry="9.5" fill={palette.body} stroke={palette.stroke} strokeWidth="2" />
          <ellipse cx="22" cy="21" rx="8" ry="3.2" fill={palette.spot} opacity="0.6" />
          <circle cx="14" cy="22" r="2.2" fill="#0f172a" />
          <circle cx="13.4" cy="21.4" r="0.8" fill="#ffffff" />
          <path d="M22 19 C24 22 24 26 22 29" fill="none" stroke={palette.stroke} strokeWidth="1.5" opacity="0.55" />
        </g>
      );
    }

    case 'copper_ore':
    case 'iron_ore':
    case 'silver_ore': {
      const nugget =
        itemId === 'copper_ore'
          ? { fill: '#f59e0b', hi: '#fde68a', rock: '#78716c' }
          : itemId === 'iron_ore'
            ? { fill: '#94a3b8', hi: '#e2e8f0', rock: '#57534e' }
            : { fill: '#e2e8f0', hi: '#ffffff', rock: '#64748b' };
      return (
        <g>
          <path
            d="M9 34 L13 18 L24 12 L37 19 L39 34 L28 40 L14 39 Z"
            fill={nugget.rock}
            stroke="#1c1917"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="16,22 23,18 25,25 18,27" fill={nugget.fill} stroke="#292524" strokeWidth="1.4" />
          <polygon points="27,25 34,22 35,30 28,32" fill={nugget.fill} stroke="#292524" strokeWidth="1.4" />
          <polygon points="17,31 24,30 25,36 18,37" fill={nugget.fill} stroke="#292524" strokeWidth="1.4" />
          <circle cx="20" cy="22" r="1.4" fill={nugget.hi} />
          <circle cx="31" cy="26" r="1.4" fill={nugget.hi} />
        </g>
      );
    }

    case 'mountain_crystal':
      return (
        <g>
          <polygon points="24,7 31,18 28,40 20,40 17,18" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="15,17 20,24 18,40 11,38 10,24" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="33,18 38,25 36,39 29,40 28,25" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="24,10 27,18 24,34 21,18" fill="#e0f2fe" opacity="0.7" />
        </g>
      );

    case 'artisan_bread':
      return (
        <g>
          <path
            d="M8 31 C8 19 15 14 24 14 C33 14 40 19 40 31 C40 36 36 38 24 38 C12 38 8 36 8 31 Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="2"
          />
          <path d="M16 18 L21 26 M23 16 L28 25 M30 18 L34 26" stroke="#fef3c7" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 'copper_ingot':
      return (
        <g>
          <polygon points="12,18 36,18 42,34 6,34" fill="#ea580c" stroke="#7c2d12" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="15,20 33,20 36,26 12,26" fill="#fdba74" opacity="0.85" />
          <path d="M10 34 L14 26 M38 34 L34 26" stroke="#7c2d12" strokeWidth="1.6" />
        </g>
      );

    case 'smoked_fish':
      return (
        <g>
          <ellipse cx="24" cy="34" rx="18" ry="7" fill="#a16207" stroke="#451a03" strokeWidth="1.8" />
          <ellipse cx="23" cy="25" rx="13" ry="7.5" fill="#d97706" stroke="#78350f" strokeWidth="2" />
          <path d="M35 25 L41 19 L40 25 L41 31 Z" fill="#b45309" stroke="#78350f" strokeWidth="1.6" />
          <path d="M18 20 L21 29 M24 19 L27 30 M29 21 L31 28" stroke="#451a03" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="15" cy="24" r="1.6" fill="#fef3c7" />
          <circle cx="22" cy="16" r="3" fill="#4ade80" stroke="#166534" strokeWidth="1.2" />
        </g>
      );

    case 'berry_jam':
      return (
        <g>
          <rect x="12" y="16" width="24" height="24" rx="6" fill="#db2777" stroke="#831843" strokeWidth="2" />
          <path d="M11 16 C11 11 17 9 24 9 C31 9 37 11 37 16 Z" fill="#fbcfe8" stroke="#9d174d" strokeWidth="1.8" />
          <rect x="16" y="23" width="16" height="10" rx="2.5" fill="#fffbeb" stroke="#9d174d" strokeWidth="1.2" />
          <circle cx="22" cy="28" r="2.6" fill="#f43f5e" />
          <circle cx="27" cy="28" r="2.4" fill="#3b82f6" />
        </g>
      );

    case 'lavender_oil':
      return (
        <g>
          <rect x="20" y="7" width="8" height="6" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.6" />
          <path
            d="M19 13 H29 L30 18 L36 25 C37 33 33 41 24 41 C15 41 11 33 12 25 L18 18 Z"
            fill="#a855f7"
            stroke="#581c87"
            strokeWidth="2"
          />
          <ellipse cx="20" cy="28" rx="3" ry="6" fill="#e9d5ff" opacity="0.65" />
          <circle cx="26" cy="31" r="3" fill="#fde047" />
        </g>
      );

    case 'deco_lantern':
      return (
        <g>
          <path d="M24 7 V13 M24 37 V42" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="24" cy="25" rx="12" ry="12" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
          <ellipse cx="24" cy="25" rx="6.5" ry="11" fill="#fef08a" opacity="0.85" />
          <rect x="17" y="12" width="14" height="3.5" rx="1.5" fill="#78350f" />
          <rect x="17" y="34.5" width="14" height="3.5" rx="1.5" fill="#78350f" />
        </g>
      );

    case 'deco_flower_arch':
      return (
        <g>
          <path d="M11 40 V25 C11 15 37 15 37 25 V40" fill="none" stroke="#7c4a26" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="13" cy="21" r="4.2" fill="#f472b6" stroke="#831843" strokeWidth="1.4" />
          <circle cx="24" cy="14" r="4.8" fill="#facc15" stroke="#854d0e" strokeWidth="1.4" />
          <circle cx="35" cy="21" r="4.2" fill="#c084fc" stroke="#581c87" strokeWidth="1.4" />
        </g>
      );

    case 'deco_fountain':
      return (
        <g>
          <ellipse cx="24" cy="34" rx="17" ry="7" fill="#94a3b8" stroke="#334155" strokeWidth="2" />
          <ellipse cx="24" cy="33" rx="13" ry="4.5" fill="#38bdf8" />
          <rect x="21" y="19" width="6" height="14" fill="#cbd5e1" stroke="#334155" strokeWidth="1.6" />
          <ellipse cx="24" cy="20" rx="8" ry="3.2" fill="#e2e8f0" stroke="#334155" strokeWidth="1.6" />
          <path d="M24 19 C24 11 18 11 16 17 M24 19 C24 11 30 11 32 17" fill="none" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'deco_windmill':
      return (
        <g>
          <polygon points="24,14 15,41 33,41" fill="#b46936" stroke="#451a03" strokeWidth="2" strokeLinejoin="round" />
          <rect x="21" y="31" width="6" height="10" rx="2" fill="#fef3c7" stroke="#451a03" strokeWidth="1.4" />
          <path d="M11 11 L37 29 M37 11 L11 29" stroke="#fde68a" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="24" cy="20" r="3.4" fill="#92400e" stroke="#451a03" strokeWidth="1.5" />
        </g>
      );

    default:
      return <circle cx="24" cy="24" r="14" fill={ITEMS_BY_ID.get(itemId)?.colorHex ?? '#fbbf24'} />;
  }
}

export function ItemIcon({
  itemId,
  size = 'md',
  mystery = false,
  className = '',
}: ItemIconProps) {
  const def = ITEMS_BY_ID.get(itemId);

  return (
    <span
      title={mystery ? 'Chưa khám phá' : (def?.name ?? itemId)}
      className={`inline-flex shrink-0 items-center justify-center border border-amber-200/25 bg-gradient-to-b from-stone-800/90 to-stone-950/90 shadow-inner ${SIZE_CLASSES[size]} ${className}`}
    >
      {mystery ? (
        <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
          <g opacity="0.22" style={{ filter: 'grayscale(1) brightness(0.4)' }}>
            {renderItemSvg(itemId)}
          </g>
          <text
            x="24"
            y="31"
            textAnchor="middle"
            fontSize="22"
            fontWeight="bold"
            fill="#a8a29e"
          >
            ?
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 48 48" className="h-full w-full drop-shadow-xs" aria-hidden="true">
          {renderItemSvg(itemId)}
        </svg>
      )}
    </span>
  );
}
