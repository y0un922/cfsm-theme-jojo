export const PALETTES = [
  {
    id: 'vento',
    nameZh: '黄金之风·夜幕',
    nameEn: 'Vento Aureo Dark',
    subtitle: 'Part V · Passione',
    swatches: ['#0E0918', '#E8C15A', '#E6007E'],
    mode: 'dark'
  },
  {
    id: 'gallery',
    nameZh: '黄金之风·白昼',
    nameEn: 'Vento Champagne',
    subtitle: 'Part V · Official Light',
    swatches: ['#F6F1E4', '#C5A650', '#E6007E'],
    mode: 'light'
  },
  {
    id: 'theworld',
    nameZh: '世界',
    nameEn: 'The World',
    subtitle: 'Part III · DIO',
    swatches: ['#0B120D', '#F4CB4E', '#2EE682'],
    mode: 'dark'
  },
  {
    id: 'morioh',
    nameZh: '杜王町',
    nameEn: 'Morioh',
    subtitle: 'Part IV · Diamond',
    swatches: ['#101938', '#FFE44D', '#FF3898'],
    mode: 'dark'
  },
  {
    id: 'stoneocean',
    nameZh: '石之海',
    nameEn: 'Stone Ocean',
    subtitle: 'Part VI · Green Dolphin',
    swatches: ['#081524', '#BEF74D', '#FF2E8C'],
    mode: 'dark'
  },
  {
    id: 'crimson',
    nameZh: '绯红之王',
    nameEn: 'King Crimson',
    subtitle: 'Part V · Epitaph',
    swatches: ['#18060C', '#F5C962', '#FF264E'],
    mode: 'dark'
  }
]

export const PALETTE_IDS = new Set(PALETTES.map((p) => p.id))
