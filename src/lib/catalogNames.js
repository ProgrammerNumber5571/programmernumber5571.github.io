// Catalogue names are written in Azerbaijani (Albums.jsx, Merch.jsx). This turns the Azerbaijani part of a
// name into the visitor's language and leaves the rest (artists' own titles, brand names) as it is.
// A new Azerbaijani word in the catalogue needs a line here, otherwise it shows untranslated.

// [Azerbaijani, English, Russian], matched exactly as written, capitals included
const PHRASES = [
  // record editions
  ['Kolleksiyaçı Nəşr', "Collector's Edition", 'Коллекционное издание'],
  ['İlk Basma Nəşr', 'First Pressing', 'Первый тираж'],

  // design variants
  ['TUNEL NƏŞRİ', 'TUNNEL EDITION', 'ИЗДАНИЕ TUNNEL'],
  ['OXUDULMA NƏŞRİ', 'PLAYBACK EDITION', 'ИЗДАНИЕ PLAYBACK'],
  ['NÜVƏ NƏŞRİ', 'NUCLEAR EDITION', 'ИЗДАНИЕ NUCLEAR'],
  ['SP5DER NƏŞRİ', 'SP5DER EDITION', 'ИЗДАНИЕ SP5DER'],
  ['ALTERNATİV ÖRTÜK', 'ALTERNATE COVER', 'АЛЬТЕРНАТИВНАЯ ОБЛОЖКА'],
  ['Alternativ Örtük', 'Alternate Cover', 'Альтернативная обложка'],
  ['Maska Versiyası', 'Mask Version', 'Версия с маской'],
  ['Qırmızı Fon', 'Red Background', 'Красный фон'],
  ['Ağ Fon', 'White Background', 'Белый фон'],
  ['AĞ VİNİL', 'WHITE VINYL', 'БЕЛЫЙ ВИНИЛ'],
  ['QARA VİNİL', 'BLACK VINYL', 'ЧЁРНЫЙ ВИНИЛ'],
  ['Qara Vinil', 'Black Vinyl', 'Чёрный винил'],
  ['Qırmızı Vinil', 'Red Vinyl', 'Красный винил'],
  ['Şəffaf Vinil', 'Clear Vinyl', 'Прозрачный винил'],
  ['Xrom Vinil', 'Chrome Vinyl', 'Хромированный винил'],
  ['Boz Vinil', 'Grey Vinyl', 'Серый винил'],
  ['Qəhvəyi Rəngli Vinil', 'Brown Colored Vinyl', 'Винил коричневого цвета'],
  ['Qəhvəyi Vinil', 'Brown Vinyl', 'Коричневый винил'],
  ['Mavi Vinil', 'Blue Vinyl', 'Синий винил'],
  ['Çəhrayı Vinil', 'Pink Vinyl', 'Розовый винил'],
  ['Qara Kaset', 'Black Cassette', 'Чёрная кассета'],
  ['Ağ Kaset', 'White Cassette', 'Белая кассета'],
  ['(Kaset)', '(Cassette)', '(Кассета)'],

  // merch
  ['QARA AÇIQ IDMAN ŞALVARLAR', 'BLACK OPEN-HEM SWEATPANTS', 'ЧЁРНЫЕ СПОРТИВНЫЕ ШТАНЫ БЕЗ МАНЖЕТ'],
  ['AÇIQ IDMAN ŞALVARLAR', 'OPEN-HEM SWEATPANTS', 'СПОРТИВНЫЕ ШТАНЫ БЕЗ МАНЖЕТ'],
  ['TOUR İKİLİ ZİPHONE', 'TOUR DOUBLE-ZIP HOODIE', 'ТУРОВОЕ ХУДИ С ДВОЙНОЙ МОЛНИЕЙ'],
  ['FERMUARLI KAPÜŞONLU', 'ZIP-UP HOODIE', 'ХУДИ НА МОЛНИИ'],
  ['QARA FUTBOLKA', 'BLACK T-SHIRT', 'ЧЁРНАЯ ФУТБОЛКА'],
  ['AG TUR FUTBOLKA', 'WHITE TOUR T-SHIRT', 'БЕЛАЯ ТУРОВАЯ ФУТБОЛКА'],
  ['AG FUTBOLKA', 'WHITE T-SHIRT', 'БЕЛАЯ ФУТБОЛКА'],
  ['ULDUZ FUTBOLKA', 'STAR T-SHIRT', 'ФУТБОЛКА СО ЗВЕЗДОЙ'],
  ['FUTBOLKA', 'T-SHIRT', 'ФУТБОЛКА'],
  ['QIRMIZI HOODIE', 'RED HOODIE', 'КРАСНОЕ ХУДИ'],
  ['QARA HOODIE', 'BLACK HOODIE', 'ЧЁРНОЕ ХУДИ'],
  ['OPIUM HOODIE', 'OPIUM HOODIE', 'ХУДИ OPIUM'],
  ['X HOODIE', 'X HOODIE', 'ХУДИ X'],
  ['UZUNQOLLU', 'LONG SLEEVE', 'ЛОНГСЛИВ'],
  ['UZUNGOLLU', 'LONG SLEEVE', 'ЛОНГСЛИВ'],
  ['UZUNQOL', 'LONG SLEEVE', 'ЛОНГСЛИВ'],
  ['DUBINKA FƏNƏRİ', 'BAT FLASHLIGHT', 'ФОНАРЬ-БИТА'],
  ['ŞORTLAR', 'SHORTS', 'ШОРТЫ'],
  ['Körpə Futbolkası', 'Baby Tee', 'Бэби-футболка'],
  ['Pirsinqli Qız Köynəyi', 'Pierced Girl Shirt', 'Футболка «Девушка с пирсингом»'],
  ['Cadugər Uzunqollu Futbolka', 'Witch Long Sleeve', 'Лонгслив «Ведьма»'],
  ['Loqo Mania Hoodie', 'Logo Mania Hoodie', 'Худи Logo Mania'],
  ['Top Floor Boss Şeir Futbolka', 'Top Floor Boss Poem Tee', 'Футболка Top Floor Boss со стихом'],
  ['Qara Kəsikli Futbolka', 'Black Cutoff Tee', 'Чёрная футболка с обрезанными рукавами'],
  ['Kəsmə Köynək', 'Cutoff Shirt', 'Футболка с обрезанными рукавами'],
  ['Flames Futbolkası', 'Flames T-Shirt', 'Футболка Flames'],
  ['Metal Futbolkası', 'Metal T-Shirt', 'Футболка Metal'],
  ['Külək Qırıcısı', 'Windbreaker', 'Ветровка'],
  ['Flames Hoodie', 'Flames Hoodie', 'Худи Flames'],
  ['Hardy Hoodie', 'Hardy Hoodie', 'Худи Hardy'],
  ['Lifestyle Hoodie', 'Lifestyle Hoodie', 'Худи Lifestyle'],
  ['Flames Şalvar', 'Flames Pants', 'Штаны Flames'],
  ['İkiqat Qatlı Termal', 'Double-Layer Thermal', 'Двухслойный термолонгслив'],
  ['Qara Flames Yük Maşını', 'Black Flames Trucker Hat', 'Чёрная кепка тракер Flames'],
  ['Ağ Flames Yük Maşını', 'White Flames Trucker Hat', 'Белая кепка тракер Flames'],
];

// longest first, so a whole phrase wins over a word inside it
const ORDERED = [...PHRASES].sort((a, b) => b[0].length - a[0].length);

// merch colours, translated only when they are the whole value
const COLORS = {
  Qara: ['Black', 'Чёрный'],
  'Ağ': ['White', 'Белый'],
  'Qırmızı': ['Red', 'Красный'],
};

export function localizeName(name, language) {
  const column = { en: 1, ru: 2 }[language];
  if (!column || !name) return name;
  if (COLORS[name]) return COLORS[name][column - 1];
  return ORDERED.reduce((result, row) => result.split(row[0]).join(row[column]), String(name));
}

// every way a name can appear on the site, so search finds it whichever language it is typed in
export const nameVariants = (name) => [name, localizeName(name, 'en'), localizeName(name, 'ru')];
