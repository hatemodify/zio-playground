/** The printed story, recorded instruction and counters share these quantities.
 * A signed change distinguishes joining from taking away. The group never exceeds ten. */
export const paths = [
  { key: 'more', ko: '하나 더', en: 'One more', max: 5 },
  { key: 'less', ko: '하나 빼기', en: 'One less', max: 5 },
  { key: 'five', ko: '5까지', en: 'Up to 5', max: 5 },
  { key: 'ten', ko: '10까지', en: 'Up to 10', max: 10 },
] as const;
const foods = {
  apple: ['사과', 'apple'],
  strawberry: ['딸기', 'strawberry'],
  cookie: ['쿠키', 'cookie'],
  carrot: ['당근', 'carrot'],
  donut: ['도넛', 'donut'],
  cupcake: ['컵케이크', 'cupcake'],
} as const;
export type Food = keyof typeof foods;
export type PathKey = (typeof paths)[number]['key'];
export type Story = {
  path: PathKey;
  food: Food;
  start: number;
  change: number;
};
export const stories: Story[] = [
  { path: 'more', food: 'apple', start: 2, change: 1 },
  { path: 'more', food: 'cookie', start: 3, change: 1 },
  { path: 'more', food: 'carrot', start: 4, change: 1 },
  { path: 'less', food: 'strawberry', start: 3, change: -1 },
  { path: 'less', food: 'donut', start: 5, change: -1 },
  { path: 'less', food: 'cupcake', start: 1, change: -1 },
  { path: 'five', food: 'apple', start: 3, change: 2 },
  { path: 'five', food: 'apple', start: 5, change: -2 },
  { path: 'five', food: 'cookie', start: 4, change: -3 },
  { path: 'ten', food: 'strawberry', start: 5, change: 3 },
  { path: 'ten', food: 'carrot', start: 7, change: -3 },
  { path: 'ten', food: 'donut', start: 6, change: 4 },
];
export const storyId = (s: Story) =>
  [s.path, s.food, s.start, s.change > 0 ? 'add' : 'take', Math.abs(s.change)].join('-');
export const firstUnfinished = (completed: string[], path?: PathKey) =>
  stories.findIndex((s) => (!path || s.path === path) && !completed.includes(storyId(s)));

const koCount = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
function itemText(id: Food, n: number, en: boolean, spoken: boolean) {
  const [ko, word] = foods[id];
  if (!en) return ko + ' ' + (spoken ? koCount[n] : n) + '개';
  return n + ' ' + (n === 1 ? word : word === 'strawberry' ? 'strawberries' : word + 's');
}
export function storyText(s: Story, en: boolean, spoken = false) {
  const first = itemText(s.food, s.start, en, spoken);
  const next = itemText(s.food, Math.abs(s.change), en, spoken);
  const more = s.change > 0;
  return {
    first: en ? `You have ${first}.` : `쟁반에 ${first}가 있어요.`,
    action: en
      ? more
        ? `Bunny brings ${next}.`
        : `Bunny eats ${next}.`
      : more
        ? `토끼가 ${next}를 더 가져왔어요.`
        : `토끼가 ${next}를 먹었어요.`,
    result: en
      ? more
        ? 'How many in all?'
        : 'How many are left?'
      : more
        ? '모두 몇 개일까요?'
        : '몇 개가 남았을까요?',
    food: foods[s.food][en ? 1 : 0],
  };
}

// Read the equation using numbers (이 더하기 일), separately from counting objects (사과 두 개).
const koNumerals = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십'];
export function equationText(start: number, change: number, en: boolean) {
  const end = start + change;
  const delta = Math.abs(change);
  if (en) return `${start} ${change > 0 ? 'plus' : 'minus'} ${delta} equals ${end}.`;
  return `${koNumerals[start]} ${change > 0 ? '더하기' : '빼기'} ${koNumerals[delta]}, ${koNumerals[end]}.`;
}

export const narration = {
  brings: ['토끼가 가져오면 더 많아져요.', 'Bunny brings more. The group gets bigger.'],
  eats: ['토끼가 먹으면 더 적어져요.', 'Bunny eats some. The group gets smaller.'],
  count: ['쟁반 위의 간식을 하나씩 눌러 세어 보세요.', 'Tap each snack on the tray to count.'],
  add: ['토끼 옆의 간식을 눌러 쟁반에 더 담아 보세요.', 'Tap the snack by Bunny to add it to the tray.'],
  take: ['쟁반 위의 간식을 눌러 토끼에게 주세요.', 'Tap the snack on the tray to give it to Bunny.'],
  choose: ['쟁반에 더 담을까요? 꺼낼까요?', 'Do we put more on the tray or take some away?'],
  total: ['모두 몇 개일까요?', 'How many in all?'],
  left: ['몇 개가 남았을까요?', 'How many are left?'],
  retry: ['쟁반에 있는 것만 하나씩 다시 세어 보세요.', 'Count just the snacks on the tray again.'],
  none: ['하나도 없을 때는 영이라고 해요.', 'If there are none left, we call that zero.'],
  reverse: ['반대로 하면 처음 수로 돌아와요.', 'Undo the change to get back to the starting number.'],
  equal: ['왼쪽과 오른쪽의 수가 같아요.', 'The two sides are equal.'],
} as const;

export function answerOptions(answer: number, max: number) {
  const start = Math.max(0, Math.min(max - 2, answer - 1));
  return [start, start + 1, start + 2];
}
