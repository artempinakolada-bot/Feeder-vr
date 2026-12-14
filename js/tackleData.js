export const SHOP_CATALOG = [
  {
    id: 'hook_16',
    category: 'hook',
    name: 'Крючки Owner №16 (10 шт)',
    desc: 'Под мотыля, плотву, уклейку и густеру',
    hookSize: 16,
    price: 260
  },
  {
    id: 'hook_12',
    category: 'hook',
    name: 'Крючки Gamakatsu №12 (10 шт)',
    desc: 'Универсальные под пучок опарыша и леща',
    hookSize: 12,
    price: 310
  },
  {
    id: 'hook_6',
    category: 'hook',
    name: 'Крючки Karp Pro №6 (10 шт)',
    desc: 'Крупные под кукурузу, карпа и трофейного леща',
    hookSize: 6,
    price: 290
  },
  {
    id: 'bait_bream',
    category: 'bait',
    name: 'Прикормка «Лещ Чёрный» (1 кг)',
    desc: 'Тяжёлая речная смесь, держит крупную рыбу',
    baitType: 'bream_black',
    price: 280
  },
  {
    id: 'bait_roach',
    category: 'bait',
    name: 'Прикормка «Плотва Пылящая» (1 кг)',
    desc: 'Создаёт активный столб мути в толще воды',
    baitType: 'roach_cloud',
    price: 250
  },
  {
    id: 'sonar_mayak',
    category: 'sonar',
    name: 'Эхолот «Практик Маяк 8»',
    desc: 'Беспроводной поплавок с базовым лучом',
    sonarTier: 1,
    price: 11900
  },
  {
    id: 'sonar_chirp',
    category: 'sonar',
    name: 'Эхолот «Deeper CHIRP+ 2»',
    desc: 'Узкий луч высокой чёткости, разделение у дна',
    sonarTier: 2,
    price: 24500
  },
  {
    id: 'rod_dralka',
    category: 'rod',
    name: 'Фидер «ДРАЛКА МАСТЕР» 200г',
    desc: 'Строй Fast, 3+3 секции, кольца SiC',
    price: 12900
  }
];

export const FISH_SPECIES_RR4 = [
  {
    id: 'bream',
    name: 'Лещ',
    minWeight: 0.35,
    trophyWeight: 4.5,
    maxWeight: 6.2,
    preferredBottom: ['shell', 'stones'],
    preferredHooks:,
    preferredBait: 'bream_black',
    biteStyle: 'dropback', // Классический отстрел и подъём квивертипа
    color: 0x8b7e66,
    bodyScale: [1.0, 1.45, 0.45]
  },
  {
    id: 'roach',
    name: 'Плотва',
    minWeight: 0.08,
    trophyWeight: 0.8,
    maxWeight: 1.4,
    preferredBottom: ['sand', 'shell'],
    preferredHooks:,
    preferredBait: 'roach_cloud',
    biteStyle: 'tremor', // Резкая дробная дрожь вершинки
    color: 0x9aa6b2,
    bodyScale: [1.0, 1.0, 0.55]
  },
  {
    id: 'carp',
    name: 'Карп чешуйчатый',
    minWeight: 1.2,
    trophyWeight: 15.0,
    maxWeight: 26.0,
    preferredBottom: ['silt', 'shell'],
    preferredHooks:,
    preferredBait: 'bream_black',
    biteStyle: 'slam', // Мощная потяжка «отдай фидер»
    color: 0x7c6334,
    bodyScale: [1.15, 1.15, 0.7]
  },
  {
    id: 'crucian',
    name: 'Карась золотой',
    minWeight: 0.15,
    trophyWeight: 1.8,
    maxWeight: 3.1,
    preferredBottom: ['silt', 'sand'],
    preferredHooks:,
    preferredBait: 'roach_cloud',
    biteStyle: 'lift',
    color: 0xb58938,
    bodyScale: [1.05, 1.35, 0.55]
  }
];
