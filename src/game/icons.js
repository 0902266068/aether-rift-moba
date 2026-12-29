/**
 * 原創 SVG 向量圖示庫（全面取代 Emoji，對齊 V2 細金 #C9AA72 / 淺象牙 #F2E8CF / 己藍 #5FC5FF）
 */
export const UI_ICONS = {
  attackSword: `<svg viewBox="0 0 48 48" fill="none"><path d="M36 8L17 27L14 24L33 5L38 6L36 8Z" fill="#E8F1F8" stroke="#C9AA72" stroke-width="1.6"/><path d="M12 22L22 32" stroke="#C9AA72" stroke-width="3.2" stroke-linecap="round"/><path d="M15 29L9 35" stroke="#8C6D3F" stroke-width="3.4" stroke-linecap="round"/><circle cx="8" cy="36" r="2.2" fill="#C9AA72"/></svg>`,
  shop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l1 12H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>`,
  coin: `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8" fill="#C9AA72" stroke="#F2E8CF" stroke-width="1.5"/><circle cx="10" cy="10" r="4.5" stroke="#0B1423" stroke-width="1.2"/></svg>`,
};

// 凌辰專屬三技能原創圖示（對齊 V2 規格：斜青色劍氣、御劍殘影、萬劍法陣）
export const HERO_SKILL_ICONS = {
  lingchen: [
    `<svg viewBox="0 0 48 48" fill="none"><path d="M8 38C18 32 30 22 40 10C34 24 24 35 12 41L8 38Z" fill="#5FC5FF"/><path d="M11 33C20 27 29 19 37 11" stroke="#F2E8CF" stroke-width="2" stroke-linecap="round"/></svg>`,
    `<svg viewBox="0 0 48 48" fill="none"><path d="M10 34L22 24L18 20L36 12L28 30L24 26L14 38L10 34Z" fill="#5FC5FF" opacity="0.9"/><path d="M6 28L16 20M8 21L16 15" stroke="#C9AA72" stroke-width="2" stroke-linecap="round"/></svg>`,
    `<svg viewBox="0 0 48 48" fill="none"><ellipse cx="24" cy="36" rx="16" ry="5" stroke="#5FC5FF" stroke-width="2"/><path d="M24 8V34M15 13V33M33 13V33" stroke="#E8F1F8" stroke-width="2.4" stroke-linecap="round"/><path d="M21 15H27M12 19H18M30 19H36" stroke="#C9AA72" stroke-width="2" stroke-linecap="round"/></svg>`,
  ],
};

// 通用技能類型原創 SVG 圖示
export function getSkillIconSvg(heroId, skillIndex, skillType) {
  if (HERO_SKILL_ICONS[heroId] && HERO_SKILL_ICONS[heroId][skillIndex]) {
    return HERO_SKILL_ICONS[heroId][skillIndex];
  }
  switch (skillType) {
    case 'projectile':
      return `<svg viewBox="0 0 48 48" fill="none"><path d="M10 38L36 12M36 12L24 14M36 12L34 24" stroke="#5FC5FF" stroke-width="3" stroke-linecap="round"/><circle cx="35" cy="13" r="4" fill="#F2E8CF"/></svg>`;
    case 'dash':
    case 'blink_strike':
      return `<svg viewBox="0 0 48 48" fill="none"><path d="M10 34L26 22L20 18L38 12L30 30L26 25L14 38Z" fill="#5FC5FF"/><path d="M8 24H18" stroke="#C9AA72" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'beam':
      return `<svg viewBox="0 0 48 48" fill="none"><path d="M8 38L40 10" stroke="#5FC5FF" stroke-width="6" stroke-linecap="round" opacity="0.45"/><path d="M8 38L40 10" stroke="#F2E8CF" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'buff':
      return `<svg viewBox="0 0 48 48" fill="none"><path d="M24 8L38 14V25C38 33 32 38 24 41C16 38 10 33 10 25V14L24 8Z" stroke="#C9AA72" stroke-width="2.4" fill="rgba(95,197,255,0.2)"/><path d="M24 17V31M17 24H31" stroke="#F2E8CF" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case 'aoe':
    case 'nova':
    default:
      return `<svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="14" stroke="#C9AA72" stroke-width="2.2" stroke-dasharray="5 3"/><circle cx="24" cy="24" r="7" fill="#5FC5FF" opacity="0.7"/><circle cx="24" cy="24" r="3" fill="#F2E8CF"/></svg>`;
  }
}

export function getItemCategoryIconSvg(category) {
  if (category === 'atk') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#C9AA72" stroke-width="1.8" stroke-linecap="round"><path d="M19 5L9 15M6 12l6 6M5 19l3-3"/></svg>`;
  }
  if (category === 'magic') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#5FC5FF" stroke-width="1.8"><circle cx="12" cy="10" r="5"/><path d="M12 15v5M9 20h6"/></svg>`;
  }
  if (category === 'def') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="#C9AA72" stroke-width="1.8"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#5FC5FF" stroke-width="1.8" stroke-linecap="round"><path d="M5 18h14M7 18l3-9 4 3 3-6"/></svg>`;
}

export function getItemTier(cost) {
  if (cost >= 1150) return 'legendary';
  if (cost >= 750) return 'epic';
  return 'rare';
}

/**
 * 12 件專屬商用質感裝備圖示（雙層金屬漸層＋發光核心＋專屬造型，不再共用單調分類線框）
 */
export function getItemIconSvg(item) {
  const id = typeof item === 'string' ? item : item?.id;
  const col = (typeof item === 'object' && item?.color) ? item.color : '#c9aa72';
  const wrap = (inner) => `
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g-${id}" cx="50%" cy="38%" r="62%">
          <stop offset="0%" stop-color="${col}" stop-opacity="0.48"/>
          <stop offset="70%" stop-color="#101b2e" stop-opacity="0.94"/>
          <stop offset="100%" stop-color="#070d18" stop-opacity="1"/>
        </radialGradient>
        <linearGradient id="m-${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4d2"/>
          <stop offset="48%" stop-color="${col}"/>
          <stop offset="100%" stop-color="#5c4724"/>
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="45" height="45" rx="7" fill="url(#g-${id})" stroke="url(#m-${id})" stroke-width="2"/>
      ${inner}
    </svg>`;

  switch (id) {
    case 'boots_wind':
      return wrap(`<path d="M12 33h24l2-5-8-2-4-11-7 1 2 10-7 3-2 4Z" fill="url(#m-${id})" stroke="#e0f2fe" stroke-width="1.4"/><path d="M29 15l9-4-3 6 6-1-7 5" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>`);
    case 'boots_aether':
      return wrap(`<path d="M11 34h25l2-6-9-2-3-12-8 2 2 10-7 3-2 5Z" fill="url(#m-${id})" stroke="#e0e7ff" stroke-width="1.4"/><path d="M27 11c6 1 11 5 12 10-5-1-9 0-12 2" fill="#818cf8" fill-opacity="0.65" stroke="#e0e7ff" stroke-width="1.4"/>`);
    case 'blade_fang':
      return wrap(`<path d="M35 10L20 27l-5-4-3 3 5 4-5 6 3 2 5-6 4 4 3-3-4-4 15-16 1-3Z" fill="url(#m-${id})" stroke="#fef3c7" stroke-width="1.3"/><path d="M34 11L19 28" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.8"/>`);
    case 'blade_vamp':
      return wrap(`<path d="M16 37L30 14c7 1 10 7 6 14-3-4-7-5-10-4l-7 14-3-1Z" fill="url(#m-${id})" stroke="#fecaca" stroke-width="1.4"/><circle cx="31" cy="18" r="2.8" fill="#ffffff"/>`);
    case 'blade_infinity':
      return wrap(`<path d="M37 8L18 28l-5-4-3 3 5 4-6 7 3 2 6-7 5 4 3-3-5-4L39 11l-2-3Z" fill="url(#m-${id})" stroke="#fffbeb" stroke-width="1.5"/><circle cx="24" cy="24" r="14" stroke="#fbbf24" stroke-opacity="0.45" stroke-dasharray="4 3" stroke-width="1.5"/><path d="M36 9L19 27" stroke="#ffffff" stroke-width="2"/>`);
    case 'orb_arcana':
      return wrap(`<circle cx="24" cy="24" r="11" fill="url(#m-${id})" stroke="#f3e8ff" stroke-width="1.6"/><ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(-28 24 24)" stroke="#e9d5ff" stroke-width="1.5"/><circle cx="21" cy="20" r="3" fill="#ffffff" fill-opacity="0.85"/>`);
    case 'staff_void':
      return wrap(`<path d="M13 38L29 19" stroke="#d8b4fe" stroke-width="3.2" stroke-linecap="round"/><circle cx="32" cy="15" r="6.5" fill="url(#m-${id})" stroke="#faf5ff" stroke-width="1.6"/><path d="M24 12c3-5 12-5 15 1" stroke="#e9d5ff" stroke-width="1.5" stroke-linecap="round"/>`);
    case 'crown_cosmos':
      return wrap(`<path d="M10 33L13 17l7 6 4-10 4 10 7-6 3 16H10Z" fill="url(#m-${id})" stroke="#fdf4ff" stroke-width="1.5"/><circle cx="24" cy="24" r="3" fill="#ffffff"/><circle cx="15" cy="26" r="1.8" fill="#fef08a"/><circle cx="33" cy="26" r="1.8" fill="#fef08a"/>`);
    case 'armor_jade':
      return wrap(`<path d="M24 9l13 5v9c0 8-5.5 14-13 17-7.5-3-13-9-13-17v-9l13-5Z" fill="url(#m-${id})" stroke="#d1fae5" stroke-width="1.5"/><circle cx="24" cy="23" r="5" fill="#ecfdf5" fill-opacity="0.75" stroke="#059669" stroke-width="1.5"/>`);
    case 'armor_cyber':
      return wrap(`<path d="M15 12h18l4 8-4 16H15l-4-16 4-8Z" fill="url(#m-${id})" stroke="#cffafe" stroke-width="1.5"/><path d="M18 19h12l-2 9h-8l-2-9Z" fill="#083344" stroke="#67e8f9" stroke-width="1.4"/><circle cx="24" cy="23" r="2.6" fill="#a5f3fc"/>`);
    case 'armor_titan':
      return wrap(`<path d="M24 8l15 6v10c0 9-6.5 15-15 18-8.5-3-15-9-15-18V14l15-6Z" fill="url(#m-${id})" stroke="#dbeafe" stroke-width="1.6"/><path d="M24 13v23M14 21h20" stroke="#fef3c7" stroke-width="2.2" stroke-linecap="round"/>`);
    case 'relic_dragon':
      return wrap(`<polygon points="24,7 37,24 24,41 11,24" fill="url(#m-${id})" stroke="#ffe4e6" stroke-width="1.6"/><polygon points="24,13 31,24 24,35 17,24" fill="#fff1f2" fill-opacity="0.65"/><circle cx="24" cy="24" r="3.5" fill="#ffffff"/>`);
    default:
      return wrap(`<circle cx="24" cy="24" r="10" fill="url(#m-${id})" stroke="#fff" stroke-width="1.5"/>`);
  }
}
