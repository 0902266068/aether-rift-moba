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
