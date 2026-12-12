import { DISCOVERY_GAMES, type DiscoveryId } from './discovery-games';
import type { GameId } from '@/types/game';
import type { LearningCategory } from '@/types/learning';

export interface GameDifficultyConfig {
  label: string;
  pairCount?: number;
  itemCount?: number;
  questionCount?: number;
}

export interface GameConfig {
  id: GameId;
  name: string;
  description: string;
  icon: string;
  kind?: 'learning' | 'play';
  focus?: string;
  isNew?: boolean;
  categories: LearningCategory[];
  difficulties: {
    easy: GameDifficultyConfig;
    normal: GameDifficultyConfig;
    hard: GameDifficultyConfig;
  };
  unlockThreshold: number;
  rules: string[];
}

/** Which learning sections each discovery mode supports (empty = general play). */
const DISCOVERY_CATEGORIES: Record<DiscoveryId, LearningCategory[]> = {
  'vehicle-missions': [], 'little-market': ['numbers'], 'animal-families': [], 'picture-words': ['hangul', 'english'], 'pattern-garden': ['numbers'],
  'word-pictures': ['hangul', 'english'], 'first-sound': ['hangul', 'english'], 'position-words': [], 'daily-routine': [],
};

export const GAME_CONFIGS: GameConfig[] = [
  {
    id: 'block-pop', name: '블록 팡팡', description: '블록을 놓고 가로줄과 세로줄을 팡팡 없애요.',
    icon: 'blocks', kind: 'learning', focus: '도형 · 공간 감각', isNew: true, categories: ['shapes'],
    difficulties: { easy: { label: '첫 번째 줄', itemCount: 4 }, normal: { label: '가로와 세로', itemCount: 6 }, hard: { label: '나란히 연결', itemCount: 8 } },
    unlockThreshold: 0, rules: ['블록을 골라 빈칸을 누르거나 끌어 놓아요.', '빈칸 없이 한 줄을 채우면 그 줄이 사라져요.'],
  },
  ...Object.entries(DISCOVERY_GAMES).map(([id, game]): GameConfig => ({
    id: id as GameId, name: game.title, description: game.subtitle, icon: game.picture,
    kind: 'learning', focus: game.objective, isNew: true,
    categories: DISCOVERY_CATEGORIES[id as DiscoveryId],
    difficulties: { easy: { label: '처음 해요', questionCount: 6 }, normal: { label: '할 수 있어요', questionCount: 8 }, hard: { label: '자신 있어요', questionCount: 10 } },
    unlockThreshold: 0, rules: [...game.instructions],
  })),
  { id: 'juice-math', name: '또리의 주스 가게', description: '과일을 넣고 덜어 보며 덧셈과 뺄셈을 익혀요. 동물 친구 빙고도 있어요.', icon: 'strawberry', kind: 'learning', focus: '덧셈 · 뺄셈 · 수 세기', isNew: true, categories: ['numbers'], difficulties: { easy: { label: '처음 해요', questionCount: 5 }, normal: { label: '할 수 있어요', questionCount: 6 }, hard: { label: '자신 있어요', questionCount: 7 } }, unlockThreshold: 0, rules: ['주문서를 보고 과일을 하나씩 넣거나 덜어요.', '믹서 안의 과일을 세어 모두 몇 개인지 골라요.', '빙고에서는 식을 풀고 답이 적힌 칸을 눌러요.'] },
  { id: 'listen-find', name: '듣고 찾기', description: '소리를 듣고 글자나 그림을 골라요. 한글·영어 모두 연습해요.', icon: 'parrot', kind: 'learning', focus: '듣기 · 소리 · 글자', isNew: true, categories: ['hangul', 'english'], difficulties: { easy: { label: '처음 해요', questionCount: 6 }, normal: { label: '할 수 있어요', questionCount: 8 }, hard: { label: '자신 있어요', questionCount: 10 } }, unlockThreshold: 0, rules: ['스피커를 눌러 소리를 들어요.', '들은 소리와 맞는 글자나 그림을 골라요.', '다시 듣고 싶으면 스피커를 또 눌러요.'] },
  { id: 'tens-ones', name: '10개씩 묶기', description: '열 개씩 묶음과 낱개로 11부터 50까지 수를 읽고 만들어요.', icon: 'egg', kind: 'learning', focus: '자릿값 · 10 묶음', isNew: true, categories: ['numbers'], difficulties: { easy: { label: '11~20', questionCount: 6 }, normal: { label: '11~30', questionCount: 8 }, hard: { label: '11~50', questionCount: 10 } }, unlockThreshold: 0, rules: ['10개씩 묶음이 몇 개, 낱개가 몇 개인지 세어요.', '읽기에서는 묶음을 보고 수를 골라요.', '만들기에서는 묶음과 낱개를 눌러 수를 만들어요.'] },
  { id: 'number-bonds', name: '수 가르기·모으기', description: '동물 친구를 두 집으로 나누고 모으며 수의 짝을 알아봐요.', icon: 'rabbit', kind: 'learning', focus: '가르기 · 모으기 · 수 감각', isNew: true, categories: ['numbers'], difficulties: { easy: { label: '5까지', questionCount: 6 }, normal: { label: '7까지', questionCount: 8 }, hard: { label: '10까지', questionCount: 10 } }, unlockThreshold: 0, rules: ['동물을 눌러 두 집 사이로 옮겨요.', '빈칸에 들어갈 수를 골라요.', '모으기에서는 두 집을 합친 수를 찾아요.'] },
  { id: 'clock', name: '시계 보기', description: '시계 바늘을 손으로 돌려 시간을 맞추고, 몇 시인지 읽어요.', icon: 'alarm-clock', kind: 'learning', focus: '시간 · 시계 읽기', isNew: true, categories: ['numbers'], difficulties: { easy: { label: '정각', questionCount: 6 }, normal: { label: '30분', questionCount: 8 }, hard: { label: '5분 단위', questionCount: 10 } }, unlockThreshold: 0, rules: ['짧은 바늘은 시, 긴 바늘은 분이에요.', '바늘을 손가락으로 잡고 돌려 시간을 맞춰요.', '시계를 보고 몇 시인지 골라요.'] },
  { id: 'shape-explorer', name: '도형 탐험대', description: '동그라미·세모·네모를 찾고 생활 속 물건에서 도형을 발견해요.', icon: 'kite', kind: 'learning', focus: '도형 · 공간 감각', isNew: true, categories: ['shapes'], difficulties: { easy: { label: '처음 해요', questionCount: 6 }, normal: { label: '할 수 있어요', questionCount: 8 }, hard: { label: '자신 있어요', questionCount: 10 } }, unlockThreshold: 0, rules: ['이름을 듣고 맞는 도형을 골라요.', '물건이 어떤 도형과 닮았는지 찾아요.', '도형 조각으로 그림을 완성해요.'] },
  { id: 'maze', name: '미로 찾기', description: '손가락으로 길을 따라 그려 친구를 집까지 데려다줘요.', icon: 'rabbit', kind: 'play', focus: '집중 · 공간 · 소근육', isNew: true, categories: [], difficulties: { easy: { label: '작은 미로', itemCount: 5 }, normal: { label: '보통 미로', itemCount: 7 }, hard: { label: '큰 미로', itemCount: 9 } }, unlockThreshold: 0, rules: ['출발점에서 손가락을 떼지 않고 길을 따라가요.', '벽에 닿으면 처음부터 다시 그려요.', '세 개의 미로를 모두 통과해요.'] },
  { id: 'number-rain', name: '숫자 비', description: '하늘에서 떨어지는 숫자를 키패드로 눌러 없애요. 10스테이지까지 점점 빨라져요!', icon: 'umbrella', kind: 'play', focus: '숫자 · 순발력 · 집중', isNew: true, categories: [], difficulties: { easy: { label: '10스테이지' }, normal: { label: '10스테이지' }, hard: { label: '10스테이지' } }, unlockThreshold: 0, rules: ['떨어지는 숫자와 같은 숫자 키를 눌러요.', '숫자가 땅에 닿으면 하트가 하나 줄어요.', '하트 3개로 10스테이지까지 도전해요.'] },
  { id: 'daruma', name: '톡! 톡! 달마치기', description: '쉬움·보통은 색깔, 어려움은 숫자를 맞춰 블록을 톡! 세 스테이지에 도전해요.', icon: 'star', kind: 'play', focus: '색깔 · 숫자 · 집중', isNew: true, categories: [], difficulties: { easy: { label: '처음 해요', itemCount: 7 }, normal: { label: '할 수 있어요', itemCount: 9 }, hard: { label: '자신 있어요', itemCount: 11 } }, unlockThreshold: 0, rules: ['쉬움·보통은 같은 색, 어려움은 같은 숫자 버튼을 눌러요.', '랜덤으로 만나는 세 스테이지를 모두 통과해요.'] },
  { id: 'mini-festival', name: '팡팡! 미니게임 축제', description: '세 버튼으로 색깔 풍선·로켓 충전·무지개 암호에 도전!', icon: 'star', kind: 'play', focus: '순발력 · 순서 · 반응', isNew: true, categories: [], difficulties: { easy: { label: '느긋하게' }, normal: { label: '신나게' }, hard: { label: '빠르게' } }, unlockThreshold: 0, rules: ['세 버튼이나 A·S·D 키로 놀아요.', '세 가지 짧은 미션에 도전해요.'] },
  { id: 'rocket-ride', name: '반짝 우주 비행', description: '우주선을 움직여 별을 모으는 짜릿한 여행', icon: 'rocket', kind: 'play', focus: '반응 · 놀이', isNew: true, categories: [],
    difficulties: { easy: { label: '느긋하게' }, normal: { label: '신나게' }, hard: { label: '빠르게' } }, unlockThreshold: 0, rules: ['좌우 버튼이나 방향키로 이동해요.', '별을 모으고 운석을 피해요.'] },
  { id: 'tilt-race', name: '또리의 드라이브 챌린지', description: '카메라 앞에서 옆으로 움직여 차선을 바꾸고 결승선까지 달려요.', icon: 'race-car', kind: 'play', focus: '몸 움직임 · 집중 · 반응', isNew: true, categories: [],
    difficulties: { easy: { label: '3단계 코스' }, normal: { label: '3단계 코스' }, hard: { label: '3단계 코스' } }, unlockThreshold: 0,
    rules: ['카메라가 전신을 볼 수 있도록 기기를 세워 두세요.', '옆으로 한 번 움직이면 한 차선 바뀌고, 중앙으로 돌아와도 자동차는 그대로 있어요.', '차량을 피하고 별을 모아 1,800m 결승선까지 달려요.'] },
  { id: 'cookie-runner', name: '달콤한 숲 달리기', description: '몸으로 점프하고 앉으며 쿠키 친구와 사탕 숲을 완주해요.', icon: 'cookie', kind: 'play', focus: '몸 움직임 · 순발력 · 집중', isNew: true, categories: [],
    difficulties: { easy: { label: '3단계 코스' }, normal: { label: '3단계 코스' }, hard: { label: '3단계 코스' } }, unlockThreshold: 0,
    rules: ['카메라가 전신을 볼 수 있도록 기기를 고정해 주세요. 보정되면 자동으로 시작해요.', '점프해서 통나무를 넘고 앉아서 사탕 가지를 피해요.', '별을 모으며 1,200m 결승선까지 달려요. 키보드와 화면 버튼으로도 놀 수 있어요.'] },
  { id: 'animal-playground', name: '상상 마을 놀이터', description: '탈것과 동물로 도로와 공사장을 꾸며요', icon: 'excavator', kind: 'play', focus: '꾸미기 · 자유 놀이', isNew: true, categories: [],
    difficulties: { easy: { label: '자유 놀이' }, normal: { label: '자유 놀이' }, hard: { label: '자유 놀이' } }, unlockThreshold: 0, rules: ['동물을 고르고 빈자리를 눌러요.', '배경을 바꾸고 함께 춤춰요.'] },

  {
    id: 'matching',
    name: '글자-이미지 매칭',
    description: '카드를 뒤집어 같은 짝을 찾아보세요!',
    icon: 'cards',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', pairCount: 4 },
      normal: { label: '보통', pairCount: 6 },
      hard: { label: '어려움', pairCount: 8 },
    },
    unlockThreshold: 0,
    rules: [
      '카드를 터치하면 뒤집어져요',
      '같은 짝을 찾으면 카드가 사라져요',
      '모든 카드를 찾으면 성공!',
    ],
  },
  {
    id: 'sorting',
    name: '순서 맞추기',
    description: '올바른 순서로 정렬해 보세요!',
    icon: 'sort',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 3 },
      normal: { label: '보통', itemCount: 4 },
      hard: { label: '어려움', itemCount: 5 },
    },
    unlockThreshold: 0,
    rules: [
      '글자를 끌어서 올바른 위치에 놓아요',
      '맞는 자리에 놓으면 초록색으로 변해요',
      '모든 글자를 순서대로 놓으면 성공!',
    ],
  },
  {
    id: 'coloring',
    kind: 'play',
    name: '색칠하기',
    description: '컬러 도안 54종으로 나만의 작품을 만들어요!',
    icon: 'palette',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 1 },
      normal: { label: '보통', itemCount: 2 },
      hard: { label: '어려움', itemCount: 3 },
    },
    unlockThreshold: 0,
    rules: [
      '아래에서 좋아하는 색을 골라요',
      '그림이나 영역 이름을 누르면 색이 칠해져요',
      '완성한 작품을 감상해요!',
    ],
  },
{
    id: 'shadow',
    name: '그림자 맞추기',
    description: '그림에 맞는 그림자를 찾아보세요!',
    icon: 'shadow',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 5 },
      normal: { label: '보통', questionCount: 8 },
      hard: { label: '어려움', questionCount: 12 },
    },
    unlockThreshold: 0,
    rules: [
      '위에 있는 그림을 잘 살펴보세요',
      '아래 그림자 중 맞는 것에 끌어 놓아요',
      '그림의 윤곽을 자세히 살펴봐요!',
    ],
  },
  {
    id: 'word-builder',
    name: '단어 만들기',
    description: '글자를 조합해서 단어를 만들어 보세요!',
    icon: 'blocks',
    categories: ['hangul'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 3 },
      normal: { label: '보통', questionCount: 5 },
      hard: { label: '어려움', questionCount: 8 },
    },
    unlockThreshold: 0,
    rules: [
      '그림을 보고 어떤 단어인지 생각해요',
      '아래 글자 블록을 순서대로 빈칸에 놓아요',
      '완성하면 단어를 읽어줘요!',
    ],
  },
  {
    id: 'missing-char',
    name: '빠진 글자 찾기',
    description: '순서에서 빠진 글자를 찾아보세요!',
    icon: 'puzzle',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 5 },
      normal: { label: '보통', questionCount: 8 },
      hard: { label: '어려움', questionCount: 10 },
    },
    unlockThreshold: 0,
    rules: [
      '순서를 잘 살펴보세요',
      '빠진 자리에 들어갈 글자를 골라요',
      '3개 중에서 맞는 것을 찾아보세요!',
    ],
  },
  {
    id: 'size-compare',
    name: '크기 비교',
    description: '어느 쪽이 더 클까요?',
    icon: 'scale',
    categories: ['numbers'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 5 },
      normal: { label: '보통', questionCount: 8 },
      hard: { label: '어려움', questionCount: 10 },
    },
    unlockThreshold: 0,
    rules: [
      '두 숫자를 비교해요',
      '더 큰 쪽을 터치해요',
      '그림의 개수를 세어보세요!',
    ],
  },
  {
    id: 'odd-one-out',
    name: '짝이 아닌 것 찾기',
    description: '다른 하나를 찾아보세요!',
    icon: 'search',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 5 },
      normal: { label: '보통', questionCount: 8 },
      hard: { label: '어려움', questionCount: 10 },
    },
    unlockThreshold: 0,
    rules: [
      '4개 중에 하나가 달라요',
      '나머지 셋과 다른 것을 찾아요',
      '잘 보고 터치해 보세요!',
    ],
  },
{
    id: 'memory-sequence',
    name: '순서 기억하기',
    description: '순서를 기억하고 따라해 보세요!',
    icon: 'brain',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 3 },
      normal: { label: '보통', itemCount: 5 },
      hard: { label: '어려움', itemCount: 7 },
    },
    unlockThreshold: 0,
    rules: [
      '글자가 하나씩 나타나요',
      '순서를 잘 기억하세요',
      '기억한 순서대로 터치해 보세요!',
    ],
  },
  {
    id: 'free-draw',
    kind: 'play',
    name: '자유 그리기',
    description: '마음껏 그림을 그려보세요!',
    icon: 'pencil',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 1 },
      normal: { label: '보통', itemCount: 1 },
      hard: { label: '어려움', itemCount: 1 },
    },
    unlockThreshold: 0,
    rules: [
      '좋아하는 색을 골라요',
      '손가락으로 자유롭게 그려요',
      '완성하면 별을 받아요!',
    ],
  },
{
    id: 'puzzle',
    name: '퍼즐 맞추기',
    description: '조각을 맞춰 그림을 완성해보세요!',
    icon: 'grid',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 4 },
      normal: { label: '보통', itemCount: 6 },
      hard: { label: '어려움', itemCount: 9 },
    },
    unlockThreshold: 0,
    rules: [
      '퍼즐 조각을 올바른 위치에 놓아요',
      '모든 조각을 맞추면 그림이 완성돼요',
      '적은 횟수로 맞출수록 별을 많이 받아요!',
    ],
  },
  {
    id: 'connect-dots',
    name: '점 잇기',
    description: '순서대로 점을 이어 그림을 완성해보세요!',
    icon: 'link',
    categories: ['numbers', 'hangul', 'english'],
    difficulties: {
      easy: { label: '쉬움', itemCount: 5 },
      normal: { label: '보통', itemCount: 8 },
      hard: { label: '어려움', itemCount: 12 },
    },
    unlockThreshold: 0,
    rules: [
      '순서대로 점을 터치해요',
      '올바른 순서로 이으면 그림이 나타나요',
      '틀리지 않고 이으면 별을 많이 받아요!',
    ],
  },
  {
    id: 'whack-a-mole',
    name: '두더지 잡기',
    description: '넓어진 게임판에서 탈것을 잡고 폭탄을 피하며 3단계에 도전해요!',
    icon: 'target',
    categories: [],
    difficulties: {
      easy: { label: '1단계', questionCount: 4 },
      normal: { label: '2단계', questionCount: 6 },
      hard: { label: '3단계', questionCount: 8 },
    },
    unlockThreshold: 0,
    rules: [
      '구멍에서 탈것이 튀어나와요',
      '단계마다 목표만큼 탈것을 잡으면 다음 단계로 올라가요',
      '폭탄을 누르면 하트가 하나 줄어요!',
    ],
  },
{
    id: 'number-compare',
    name: '큰 수 찾기',
    description: '어느 숫자가 더 클까요?',
    icon: 'compare',
    categories: ['numbers'],
    difficulties: {
      easy: { label: '쉬움', questionCount: 8 },
      normal: { label: '보통', questionCount: 10 },
      hard: { label: '어려움', questionCount: 12 },
    },
    unlockThreshold: 0,
    rules: [
      '두 숫자를 잘 비교해요',
      '더 큰 수를 고를 때도, 작은 수를 고를 때도 있어요',
      '문제를 잘 읽어보세요!',
    ],
  },
{
    id: 'food-stack',
    name: '맛있는 음식 만들기',
    description: '피자·샌드위치·팬케이크·햄버거를 직접 만들어요!',
    kind: 'learning', focus: '순서 · 관찰 · 기억', isNew: true,
    icon: 'burger',
    categories: [],
    difficulties: {
      easy: { label: '쉬움', questionCount: 3 },
      normal: { label: '보통', questionCount: 4 },
      hard: { label: '어려움', questionCount: 5 },
    },
    unlockThreshold: 0,
    rules: [
      '예시 그림을 잘 보세요',
      '똑같은 순서로 재료를 눌러요',
      '순서가 맞으면 음식이 완성돼요!',
    ],
  },
];

export function getGameConfig(gameId: GameId): GameConfig | undefined {
  return GAME_CONFIGS.find((g) => g.id === gameId);
}

export function getAvailableGamesForCategory(category: LearningCategory): GameConfig[] {
  return GAME_CONFIGS.filter((g) => g.categories.includes(category));
}
