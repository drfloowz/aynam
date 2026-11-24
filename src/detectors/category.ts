/** Ürün başlığı/URL'sinden kaba giysi kategorisi tahmini. */
export type GarmentCategory = 'top' | 'bottom' | 'dress' | 'shoes' | 'accessory' | 'unknown';

const TR_ASCII: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  â: 'a',
  î: 'i',
  û: 'u',
};

/** Türkçe karakterleri ASCII'ye indirger, küçültür, harf/rakam dışını boşluk yapar. */
export function normalizeText(input: string): string {
  return input
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (c) => TR_ASCII[c] ?? c)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Her kural normalize edilmiş metindeki tek bir kelimeyle (kelime başı) eşleşir.
// Türkçe ve İngilizce ürün adlarında asıl isim genelde sondadır ("Jean Ceket",
// "Sweat Şort", "Gömlek Elbise"), bu yüzden en SON eşleşen kelime kazanır.
const RULES: ReadonlyArray<readonly [Exclude<GarmentCategory, 'unknown'>, RegExp]> = [
  ['top', /^(ust|ustu|ustleri)$/],
  ['bottom', /^(alt|alti|altlari)$/],
  [
    'top',
    /^(kazak\w*|kazag\w*|hirka\w*|tisort\w*|t ?shirt\w*|tshirt\w*|tee|gomlek\w*|gomleg\w*|ceket\w*|sweat|sweatshirt\w*|bluz\w*|mont\w*|kaban\w*|yelek\w*|yeleg\w*|triko\w*|polo|atlet\w*|crop|top|bustiyer\w*|body|bodysuit|hoodie\w*|kapusonlu|parka\w*|trenckot\w*|blazer\w*|bomber|overshirt|sweater\w*|jumper\w*|cardigan\w*|blouse\w*|shirt\w*|jacket\w*|coat\w*|tank|tops|tunik\w*|tunic\w*|kimono\w*|anorak\w*|pullover\w*|gilet\w*|vest)$/,
  ],
  [
    'bottom',
    /^(pantolon\w*|jean\w*|jeans|sort\w*|etek\w*|tayt\w*|jogger\w*|trousers?|pants|chinos?|skirts?|shorts|leggings?|bermuda\w*|kapri\w*|culottes?|palazzo)$/,
  ],
  ['dress', /^(elbise\w*|tulum\w*|dress\w*|jumpsuit\w*|romper\w*|playsuit\w*|abiye\w*|kaftan\w*)$/],
  [
    'shoes',
    /^(ayakkabi\w*|sneaker\w*|bot|botu|botlar\w*|bootie\w*|boots?|cizme\w*|sandalet\w*|terlik\w*|loafer\w*|babet\w*|shoes?|heels?|sandals?|slippers?|trainers?|espadril\w*|mokasen\w*)$/,
  ],
  [
    'accessory',
    /^(canta\w*|sapka\w*|bere|kemer|kolye\w*|kupe\w*|bileklik\w*|yuzuk\w*|saat|gozluk\w*|cuzdan\w*|sal|fular\w*|atki\w*|corap\w*|eldiven\w*|bags?|hat|caps?|belts?|necklace\w*|earrings?|bracelet\w*|watch\w*|sunglasses|wallet\w*|scarf|scarves|socks?|gloves?|beanie\w*|parfum\w*|perfume\w*)$/,
  ],
];

export function classifyGarment(...texts: Array<string | null | undefined>): GarmentCategory {
  const words = normalizeText(texts.filter(Boolean).join(' ')).split(' ');
  let found: GarmentCategory = 'unknown';
  for (let i = 0; i < words.length; i++) {
    const w = words[i] ?? '';
    // "t shirt" iki kelimeye bölünmüş olabilir.
    const pair = i + 1 < words.length ? `${w} ${words[i + 1]}` : '';
    for (const [cat, re] of RULES) {
      if (re.test(w) || (pair && re.test(pair))) {
        found = cat;
        break;
      }
    }
  }
  return found;
}

/** MVP: yalnızca üst giyim; emin olunamayanlarda da rozet gösterilir. */
export function isSupportedCategory(cat: GarmentCategory): boolean {
  return cat === 'top' || cat === 'unknown';
}
