/**
 * What the city's light boxes say: generic North Point and Quarry Bay street trades
 * in Traditional Chinese, some with English, and made-up building and estate names.
 * No brands, no real buildings, no pictures of people.
 *
 * The scene's Chinese font is a subset holding only these characters (plus the
 * gantry's), made by scripts/subset-fonts.py: add a word here, then re-run it.
 */

/** Shop signs: Chinese, with English on some. */
export const TRADES: readonly { zh: string; en?: string }[] = [
  { zh: '藥房', en: 'PHARMACY' },
  { zh: '大藥房' },
  { zh: '酒家', en: 'RESTAURANT' },
  { zh: '海鮮酒家', en: 'SEAFOOD' },
  { zh: '茶餐廳' },
  { zh: '冰室' },
  { zh: '金行', en: 'GOLDSMITH' },
  { zh: '珠寶', en: 'JEWELLERY' },
  { zh: '鐘錶', en: 'WATCHES' },
  { zh: '眼鏡', en: 'OPTICAL' },
  { zh: '電器', en: 'ELECTRICAL' },
  { zh: '地產', en: 'PROPERTY' },
  { zh: '找換', en: 'MONEY EXCHANGE' },
  { zh: '押' },
  { zh: '麻雀' },
  { zh: '粥麵' },
  { zh: '燒臘' },
  { zh: '涼茶' },
  { zh: '士多' },
  { zh: '五金', en: 'HARDWARE' },
  { zh: '洗衣', en: 'LAUNDRY' },
  { zh: '時裝', en: 'FASHION' },
  { zh: '中醫' },
  { zh: '跌打' },
  { zh: '牙科', en: 'DENTAL' },
  { zh: '診所', en: 'CLINIC' },
  { zh: '補習' },
  { zh: '酒店', en: 'HOTEL' },
  { zh: '賓館' },
  { zh: '卡拉OK', en: 'KARAOKE' },
  { zh: '汽車維修' },
  { zh: '停車場', en: 'CAR PARK' },
  { zh: '火鍋', en: 'HOT POT' },
  { zh: '點心' },
  { zh: '茶樓' },
  { zh: '雲吞麵' },
  { zh: '車仔麵' },
  { zh: '燒鵝' },
  { zh: '糖水' },
  { zh: '美食' },
];

/** Two characters picked to make up building and estate names (no real ones). */
export const NAME_PARTS = '康福安泰華樂怡景海灣東興明富寶豐德祥瑞金麗雅星龍鳳嘉';

/** What follows a made-up name: building, centre, garden estate, court, estate. */
export const NAME_ENDINGS: readonly string[] = ['大廈', '中心', '花園', '苑', '邨', '廣場', '樓'];

/** Every Chinese character the scene draws, for the font subset. */
export function sceneCharacters(): string {
  const all = TRADES.map((t) => t.zh).join('') + NAME_PARTS + NAME_ENDINGS.join('');
  return [...new Set(all)].join('');
}
