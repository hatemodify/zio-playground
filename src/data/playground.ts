import { z } from 'zod';
import { ANIMALS, FOODS, VEHICLES, picturePath, type PictureId } from './picture-content';

const themes = [
  'town',
  'castle',
  'beach',
  'meadow',
  'bakery',
  'space',
  'ocean',
  'snow',
  'construction',
  'night',
  'paper',
] as const;
export const backgrounds: Record<(typeof themes)[number], [string, string]> = {
  town: ['우리 마을', 'Town'],
  castle: ['무지개 성', 'Castle'],
  beach: ['바닷가', 'Beach'],
  meadow: ['초록 들판', 'Meadow'],
  bakery: ['빵집', 'Bakery'],
  space: ['우주', 'Space'],
  ocean: ['바닷속', 'Ocean'],
  snow: ['눈 마을', 'Snow'],
  construction: ['공사장', 'Building site'],
  night: ['별빛 밤', 'Night'],
  paper: ['흰 도화지', 'Paper'],
};
export function backgroundUrl(theme: keyof typeof backgrounds) {
  return theme === 'paper' ? undefined : '/assets/toys/backgrounds/' + theme + '.webp';
}

function pictures(items: readonly { id: PictureId; name: string; english: string }[]) {
  return items.map(({ id, name, english }) => ({ id, name, english, src: picturePath(id) }));
}
function extras(items: Record<string, [string, string]>, pack: 'items' | 'fluent' = 'items') {
  return Object.entries(items).map(([id, [name, english]]) => ({
    id,
    name,
    english,
    src: '/assets/toys/' + pack + '/' + id + (pack === 'items' ? '.webp' : '.png'),
  }));
}
const animals = [
  ...pictures(ANIMALS),
  ...extras(
    {
      cat: ['고양이', 'Cat'],
      fox: ['여우', 'Fox'],
      lion: ['사자', 'Lion'],
      tiger: ['호랑이', 'Tiger'],
    },
    'fluent',
  ),
];
const vehicles = [...pictures(VEHICLES), ...extras({ rocket: ['로켓', 'Rocket'] })];
const snacks = [
  ...extras({
    donut: ['도넛', 'Donut'],
    cupcake: ['컵케이크', 'Cupcake'],
    'birthday-cake': ['딸기 케이크', 'Strawberry cake'],
    cookie: ['쿠키', 'Cookie'],
    sandwich: ['샌드위치', 'Sandwich'],
  }),
  ...extras(
    {
      pizza: ['피자', 'Pizza'],
      burger: ['햄버거', 'Burger'],
      candy: ['사탕', 'Candy'],
      pancakes: ['팬케이크', 'Pancakes'],
      juice: ['주스', 'Juice'],
    },
    'fluent',
  ),
  ...pictures(FOODS),
];
const garden = [
  ...extras({
    tree: ['나무', 'Tree'],
    spruce: ['작은 나무', 'Little tree'],
    flower: ['들꽃', 'Wildflower'],
    bush: ['덤불', 'Bush'],
  }),
  ...extras(
    {
      sun: ['해', 'Sun'],
      cloud: ['구름', 'Cloud'],
      butterfly: ['나비', 'Butterfly'],
      sunflower: ['해바라기', 'Sunflower'],
      tulip: ['튤립', 'Tulip'],
      'cherry-blossom': ['벚꽃', 'Blossom'],
      seedling: ['새싹', 'Sprout'],
      turtle: ['거북이', 'Turtle'],
    },
    'fluent',
  ),
];
const village = extras({
  cottage: ['오두막', 'Cottage'],
  bench: ['벤치', 'Bench'],
  fountain: ['분수', 'Fountain'],
  mail: ['우체통', 'Mailbox'],
  basket: ['바구니', 'Basket'],
  mug: ['머그잔', 'Mug'],
  plant: ['화분', 'Plant'],
  'duck-toy': ['오리 장난감', 'Toy duck'],
  radio: ['라디오', 'Radio'],
  bag: ['소풍 가방', 'Picnic bag'],
  box: ['택배 상자', 'Parcel'],
  toaster: ['토스터', 'Toaster'],
});
const fun = extras(
  {
    unicorn: ['유니콘', 'Unicorn'],
    balloon: ['풍선', 'Balloon'],
    star: ['별', 'Star'],
    'red-heart': ['하트', 'Heart'],
    gift: ['선물', 'Present'],
    ribbon: ['리본', 'Bow'],
    kite: ['연', 'Kite'],
    'soccer-ball': ['축구공', 'Ball'],
    bubbles: ['비눗방울', 'Bubbles'],
    fish: ['물고기', 'Fish'],
    octopus: ['문어', 'Octopus'],
    jellyfish: ['해파리', 'Jellyfish'],
  },
  'fluent',
);

export const collections = [
  { ko: '동물', en: 'Animals', items: animals },
  { ko: '탈것', en: 'Rides', items: vehicles },
  { ko: '음식', en: 'Food', items: snacks },
  { ko: '자연', en: 'Nature', items: garden },
  { ko: '소품', en: 'Props', items: village },
  { ko: '꾸미기', en: 'Fun', items: fun },
];
export const stickerCatalog = new Map(
  collections.flatMap((group) => group.items.map((item) => [item.id, item] as const)),
);
export const maxStickers = 60;
export const minSize = 10;
export const maxSize = 34;
const stickerId = z.string().refine((id) => stickerCatalog.has(id));
const percent = z.number().min(0).max(100);
const stickerSchema = z.object({
  id: stickerId,
  x: percent,
  y: percent,
  size: z.number().min(minSize).max(maxSize),
  angle: z.number().min(0).lt(360),
  flipped: z.boolean(),
});
export type Sticker = z.infer<typeof stickerSchema>;
export function stickerAt(id: string, x: number, y: number): Sticker {
  return { id, x, y, size: 18, angle: 0, flipped: false };
}
const theme = z.enum(themes);
export const sceneSchema = z.union([
  z.object({ theme, stickers: stickerSchema.array().max(maxStickers) }),
  // A previous save or a family backup can still contain the original 5 × 3 board.
  z.object({ theme, cells: stickerId.nullable().array().length(15) }).transform(({ theme, cells }) => ({
    theme,
    stickers: cells.flatMap((id, i) =>
      id ? [stickerAt(id, ((i % 5) + 0.5) * 20, ((Math.floor(i / 5) + 0.5) * 100) / 3)] : [],
    ),
  })),
]);
export type PlaygroundScene = z.infer<typeof sceneSchema>;
