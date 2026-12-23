export type CategoryId =
  | 'receiver'
  | 'handguard'
  | 'barrel'
  | 'stock'
  | 'grip'
  | 'magazine'
  | 'optic'
  | 'muzzle'
  | 'foregrip'
  | 'light'
  | 'finish'

export type ColorRole = 'finish' | 'black' | 'tan' | 'silver' | 'olive' | 'carbon' | 'clear' | 'wood'

export type ScoreKey = 'accuracy' | 'stability' | 'mobility' | 'endurance'
export type Scores = Record<ScoreKey, number>

export interface FinishDef {
  id: string
  name: string
  en: string
  price: number
  note: string
  base: string
  light: string
  dark: string
  deep: string
  accent: string
  swatch: string
}

export interface PartMetrics {
  length?: number
  capacity?: number
  stockEnd?: number
}

export interface PartOption {
  id: string
  category: CategoryId
  name: string
  series: string
  price: number
  weight: number
  colorRole: ColorRole
  stats: Partial<Scores>
  tags: string[]
  description: string
  badge?: string
  spec: string
  metrics?: PartMetrics
}

export interface CategoryDef {
  id: CategoryId
  label: string
  en: string
  hint: string
  index: string
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'receiver', label: '机匣', en: 'RECEIVER', hint: '决定整枪骨架与扩展接口', index: '01' },
  { id: 'handguard', label: '护木', en: 'HANDGUARD', hint: '包裹管组，决定握持与扩展位置', index: '02' },
  { id: 'barrel', label: '枪管', en: 'BARREL', hint: '管组需比护木长至少 0.5″', index: '03' },
  { id: 'stock', label: '枪托', en: 'STOCK', hint: '平衡稳定与抵肩长度', index: '04' },
  { id: 'grip', label: '握把', en: 'GRIP', hint: '改变握持角度与手掌反馈', index: '05' },
  { id: 'magazine', label: '弹匣', en: 'MAGAZINE', hint: '决定外观比例与续航倾向', index: '06' },
  { id: 'optic', label: '瞄具', en: 'OPTIC', hint: '决定瞄准风格与上部轮廓', index: '07' },
  { id: 'muzzle', label: '枪口', en: 'MUZZLE', hint: '收束整枪前端轮廓', index: '08' },
  { id: 'foregrip', label: '前握', en: 'FOREGRIP', hint: '装配在护木下方的握持件', index: '09' },
  { id: 'light', label: '战术灯', en: 'LIGHT', hint: '加装于护木前端的照明件', index: '10' },
  { id: 'finish', label: '配色', en: 'FINISH', hint: '为整枪主色与细节色定调', index: '11' },
]

export const CATEGORY_ORDER: CategoryId[] = CATEGORIES.map((c) => c.id)
export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, CategoryDef>

export const SCORE_LABELS: Record<ScoreKey, string> = {
  accuracy: '精准',
  stability: '稳定',
  mobility: '机动',
  endurance: '续航',
}

export const BASE_SCORES: Scores = { accuracy: 62, stability: 60, mobility: 62, endurance: 64 }

export const FINISHES: FinishDef[] = [
  {
    id: 'fn-silver',
    name: '潮汐银',
    en: 'TIDAL SILVER',
    price: 0,
    note: '细喷砂银 · 青蓝细节',
    base: '#b5b9be',
    light: '#eef0f3',
    dark: '#777d85',
    deep: '#30353c',
    accent: '#6b8cff',
    swatch: 'linear-gradient(135deg,#eef0f3 0 45%,#b5b9be 45% 68%,#30353c 68%)',
  },
  {
    id: 'fn-black',
    name: '深海黑',
    en: 'ABYSS BLACK',
    price: 0,
    note: '哑光黑 · 低反光表面',
    base: '#33363b',
    light: '#5e636b',
    dark: '#1d2025',
    deep: '#080a0d',
    accent: '#86a4ff',
    swatch: 'linear-gradient(135deg,#5e636b 0 35%,#33363b 35% 68%,#080a0d 68%)',
  },
  {
    id: 'fn-sand',
    name: '沙丘',
    en: 'DUNE SAND',
    price: 0,
    note: '平光沙色 · 暖棕细节',
    base: '#baaa86',
    light: '#e2d6b7',
    dark: '#857455',
    deep: '#3d3525',
    accent: '#ff8b4a',
    swatch: 'linear-gradient(135deg,#e2d6b7 0 40%,#baaa86 40% 68%,#3d3525 68%)',
  },
  {
    id: 'fn-mint',
    name: '薄荷',
    en: 'MINT FOG',
    price: 0,
    note: '薄荷绿 · 奶白高光',
    base: '#96c5b4',
    light: '#d4eade',
    dark: '#5b8b7d',
    deep: '#253e36',
    accent: '#e7ff66',
    swatch: 'linear-gradient(135deg,#d4eade 0 40%,#96c5b4 40% 68%,#253e36 68%)',
  },
  {
    id: 'fn-orange',
    name: '信号橙',
    en: 'SIGNAL ORANGE',
    price: 99,
    note: '高可见橙 · 深灰点缀',
    base: '#e56f30',
    light: '#ffb079',
    dark: '#a24218',
    deep: '#4d200c',
    accent: '#ffe568',
    swatch: 'linear-gradient(135deg,#ffb079 0 40%,#e56f30 40% 68%,#4d200c 68%)',
  },
  {
    id: 'fn-night',
    name: '夜潜',
    en: 'NIGHT DIVE',
    price: 99,
    note: '深海军蓝 · 冰蓝细节',
    base: '#34465c',
    light: '#627c9c',
    dark: '#182535',
    deep: '#09111c',
    accent: '#8fb7ff',
    swatch: 'linear-gradient(135deg,#627c9c 0 40%,#34465c 40% 68%,#09111c 68%)',
  },
]

export const FINISH_MAP = Object.fromEntries(FINISHES.map((f) => [f.id, f])) as Record<string, FinishDef>

export const PARTS: PartOption[] = [
  // ── Receiver ──────────────────────────────────────────────────────────────
  {
    id: 'rec-std', category: 'receiver', name: 'TX-01 标准机匣', series: 'TX SERIES', price: 499, weight: 318,
    colorRole: 'finish', stats: { stability: 4 }, tags: ['均衡', '经典'], spec: '6061 铝 · 双片式',
    description: '均衡的经典轮廓，预留完整顶部导轨与侧面扩展位。', badge: '默认',
  },
  {
    id: 'rec-skeleton', category: 'receiver', name: 'TX-02 镂空机匣', series: 'TX SERIES', price: 599, weight: 262,
    colorRole: 'finish', stats: { mobility: 7, stability: -2 }, tags: ['轻量', '机能'], spec: '减重 56 g · 镂空骨架',
    description: '侧面减重窗与切削倒角，为整枪带来更轻快的机能感。', badge: '轻量',
  },
  {
    id: 'rec-comp', category: 'receiver', name: 'TX-03 竞技机匣', series: 'TX SERIES', price: 649, weight: 342,
    colorRole: 'finish', stats: { accuracy: 5, stability: 2, mobility: -3 }, tags: ['竞技', '扩展'], spec: '外扩弹匣井 · 双边操控',
    description: '更锋利的折线与外扩弹匣井，适合强调存在感的竞技风格。',
  },
  {
    id: 'rec-carbon', category: 'receiver', name: 'TX-04 碳纤机匣', series: 'TX SERIES', price: 719, weight: 236,
    colorRole: 'carbon', stats: { mobility: 9, stability: -1 }, tags: ['碳纤', '轻量'], spec: '碳纤覆层 · 236 g',
    description: '碳纤纹理覆层搭配深色骨架，轻量与质感同时在线。', badge: '新品',
  },

  // ── Handguard ─────────────────────────────────────────────────────────────
  {
    id: 'hg-orbit13', category: 'handguard', name: '星轨 13″ 护木', series: 'ORBIT', price: 329, weight: 286,
    colorRole: 'finish', stats: { stability: 6, mobility: -3 }, tags: ['M-LOK', '均衡'], spec: '13″ · 8 槽 M-LOK',
    description: '双排长槽与连续顶部导轨，是最百搭的均衡选择。', badge: '人气', metrics: { length: 13 },
  },
  {
    id: 'hg-tide10', category: 'handguard', name: '潮汐 10″ 镂空护木', series: 'TIDE', price: 269, weight: 214,
    colorRole: 'finish', stats: { mobility: 5, stability: -1 }, tags: ['轻量', '镂空'], spec: '10″ · 椭圆形散热窗',
    description: '三组椭圆镂空减轻前端重量，轮廓更灵巧。', metrics: { length: 10 },
  },
  {
    id: 'hg-reef7', category: 'handguard', name: '礁石 7″ 短护木', series: 'REEF', price: 199, weight: 178,
    colorRole: 'finish', stats: { mobility: 8, stability: -3 }, tags: ['紧凑', '轻量'], spec: '7″ · 短尺寸',
    description: '把重量与视觉重心拉回机匣附近，适合短尺寸搭配。', metrics: { length: 7 },
  },
  {
    id: 'hg-fiber12', category: 'handguard', name: '轻岚 12″ 碳纤护木', series: 'FOG', price: 459, weight: 204,
    colorRole: 'carbon', stats: { mobility: 6, accuracy: 3 }, tags: ['碳纤', '轻量'], spec: '12″ · 斜向减重槽',
    description: '碳纤斜纹与利落窄身，把机能感收敛得更精致。', badge: '人气', metrics: { length: 12 },
  },
  {
    id: 'hg-ridge14', category: 'handguard', name: '龙脊 14″ 全轨护木', series: 'RIDGE', price: 399, weight: 338,
    colorRole: 'finish', stats: { stability: 8, accuracy: 4, mobility: -5 }, tags: ['全轨', '长款'], spec: '14″ · 四向扩展',
    description: '四面扩展轨与加长包覆，为长管方案提供更完整的轮廓。', metrics: { length: 14 },
  },

  // ── Barrel ────────────────────────────────────────────────────────────────
  {
    id: 'br-std145', category: 'barrel', name: '标准 14.5″ 管组', series: 'TIDE LINE', price: 229, weight: 224,
    colorRole: 'finish', stats: { stability: 4 }, tags: ['均衡', '标准'], spec: '14.5″ · 标准锥度',
    description: '适配大多数中长护木的标准管组，比例最协调。', metrics: { length: 14.5 },
  },
  {
    id: 'br-short105', category: 'barrel', name: '短刃 10.5″ 管组', series: 'BLADE', price: 199, weight: 168,
    colorRole: 'finish', stats: { mobility: 7, accuracy: -3 }, tags: ['短款', '紧凑'], spec: '10.5″ · 短管轮廓',
    description: '把整枪前端收短，适合 10″ 以内的护木组合。', metrics: { length: 10.5 },
  },
  {
    id: 'br-heavy16', category: 'barrel', name: '重浪 16″ 精锻管组', series: 'HEAVY SWELL', price: 299, weight: 322,
    colorRole: 'finish', stats: { accuracy: 7, stability: 4, mobility: -6 }, tags: ['长款', '精准'], spec: '16″ · 加厚管壁',
    description: '更长的管组与加厚轮廓，带来沉稳的视觉和精准倾向。', badge: '进阶', metrics: { length: 16 },
  },
  {
    id: 'br-light125', category: 'barrel', name: '轻羽 12.5″ 轻量管组', series: 'FEATHER', price: 259, weight: 184,
    colorRole: 'finish', stats: { mobility: 5, accuracy: 1 }, tags: ['轻量', '均衡'], spec: '12.5″ · 细径轻量',
    description: '细径轻量轮廓，适合 12″ 及以下护木的中短搭配。', metrics: { length: 12.5 },
  },

  // ── Stock ─────────────────────────────────────────────────────────────────
  {
    id: 'st-rapid', category: 'stock', name: '湍流 伸缩托', series: 'RAPID', price: 239, weight: 268,
    colorRole: 'black', stats: { stability: 4, mobility: 2 }, tags: ['经典', '可调'], spec: '6 档伸缩 · 骨架托',
    description: '轻巧的三角骨架托身，长度可调，也是最好搭的日常选择。', badge: '默认', metrics: { stockEnd: 1220 },
  },
  {
    id: 'st-feather', category: 'stock', name: '轻羽 碳纤托', series: 'FEATHER', price: 349, weight: 182,
    colorRole: 'carbon', stats: { mobility: 8, stability: -2 }, tags: ['碳纤', '轻量'], spec: '碳纤托身 · 182 g',
    description: '纤薄碳纤托身与斜切托底，显著降低整枪重量。', badge: '轻量', metrics: { stockEnd: 1170 },
  },
  {
    id: 'st-bastion', category: 'stock', name: '堡垒 精确托', series: 'BASTION', price: 399, weight: 446,
    colorRole: 'finish', stats: { accuracy: 7, stability: 7, mobility: -8 }, tags: ['稳定', '精确'], spec: '可调贴腮 · 宽托底',
    description: '宽大的托底与贴腮位，营造扎实、偏重型的后段比例。', metrics: { stockEnd: 1248 },
  },
  {
    id: 'st-blade', category: 'stock', name: '短刃 PDW 托', series: 'BLADE', price: 269, weight: 212,
    colorRole: 'black', stats: { mobility: 7, stability: -2 }, tags: ['紧凑', '短款'], spec: '短尺寸 · 双杆导轨',
    description: '短小的双杆托身，让整枪重心更贴近握持位置。', metrics: { stockEnd: 1040 },
  },
  {
    id: 'st-bay', category: 'stock', name: '潮湾 一体托', series: 'BAY', price: 299, weight: 308,
    colorRole: 'tan', stats: { stability: 5, accuracy: 2 }, tags: ['人体工学', '沙色'], spec: '固定托 · 沙色',
    description: '一体式固定轮廓与沙色表面，为长管方案增加暖色层次。', metrics: { stockEnd: 1210 },
  },

  // ── Grip ──────────────────────────────────────────────────────────────────
  {
    id: 'gr-anchor', category: 'grip', name: '锚点 人机握把', series: 'ANCHOR', price: 89, weight: 96,
    colorRole: 'black', stats: { stability: 3 }, tags: ['防滑', '舒适'], spec: '18° 倾角 · 防滑纹',
    description: '带指槽的经典人机角度，谁能拒绝一手稳稳的握持感。', badge: '默认',
  },
  {
    id: 'gr-line', category: 'grip', name: '直线 竞速握把', series: 'LINE', price: 109, weight: 78,
    colorRole: 'finish', stats: { accuracy: 2, mobility: 2 }, tags: ['竞技', '直握'], spec: '近垂直 · 轻量',
    description: '更接近垂直的握持角度，与机匣主色呼应。',
  },
  {
    id: 'gr-frame', category: 'grip', name: '骨架 轻量握把', series: 'FRAME', price: 129, weight: 64,
    colorRole: 'black', stats: { mobility: 5, stability: -2 }, tags: ['镂空', '轻量'], spec: '镂空中段 · 64 g',
    description: '中段镂空的轻量握把，把减重进行到底。',
  },
  {
    id: 'gr-grain', category: 'grip', name: '木纹 经典握把', series: 'GRAIN', price: 119, weight: 104,
    colorRole: 'wood', stats: { stability: 2 }, tags: ['复古', '木纹'], spec: '胡桃木纹 · 经典角度',
    description: '温润的胡桃木纹与细腻防滑线，给机能风加一点复古反差。',
  },

  // ── Magazine ──────────────────────────────────────────────────────────────
  {
    id: 'mg-wave120', category: 'magazine', name: '浪涌 120 发弹匣', series: 'SWELL', price: 69, weight: 154,
    colorRole: 'black', stats: { endurance: 4 }, tags: ['标准', '120 发'], spec: '120 发 · 格纹外壳',
    description: '容量与体积最平衡的标准直弹匣，纹路细节拉满。', badge: '默认', metrics: { capacity: 120 },
  },
  {
    id: 'mg-drum200', category: 'magazine', name: '涡流 200 发弹鼓', series: 'VORTEX', price: 189, weight: 312,
    colorRole: 'black', stats: { endurance: 10, mobility: -7, stability: 1 }, tags: ['大容量', '200 发'], spec: '200 发 · 圆鼓造型',
    description: '辨识度拉满的大容量弹鼓，适合长时续航与重装风格。', badge: '续航', metrics: { capacity: 200 },
  },
  {
    id: 'mg-clear90', category: 'magazine', name: '透光 90 发快拔匣', series: 'GLASS', price: 99, weight: 118,
    colorRole: 'clear', stats: { endurance: 1, mobility: 3 }, tags: ['透视', '90 发'], spec: '90 发 · 半透外壳',
    description: '半透外壳隐约露出内部水弹，轻量又自带清凉感。', metrics: { capacity: 90 },
  },
  {
    id: 'mg-short60', category: 'magazine', name: '短匣 60 发', series: 'STUB', price: 59, weight: 102,
    colorRole: 'black', stats: { mobility: 4, endurance: -4 }, tags: ['短款', '60 发'], spec: '60 发 · 短尺寸',
    description: '短小的弹匣轮廓，给握持区域留出更多留白。', metrics: { capacity: 60 },
  },
  {
    id: 'mg-duo60', category: 'magazine', name: '双联 60+60 弹匣', series: 'TWIN', price: 139, weight: 198,
    colorRole: 'tan', stats: { endurance: 5, mobility: -2 }, tags: ['快换', '120 发'], spec: '120 发 · 双匣并联',
    description: '两只 60 发短匣并联，沙色表面与快换结构兼顾造型与续航。', metrics: { capacity: 120 },
  },

  // ── Optic ─────────────────────────────────────────────────────────────────
  {
    id: 'op-dot', category: 'optic', name: '棱镜 R-1 红点镜', series: 'PRISM', price: 299, weight: 148,
    colorRole: 'black', stats: { accuracy: 8, mobility: -1 }, tags: ['1×', '均衡'], spec: '1× · 20 mm 视窗',
    description: '利落的方形镜框与通透青蓝镜片，日常首选。', badge: '人气',
  },
  {
    id: 'op-holo', category: 'optic', name: '全景 H-2 全息镜', series: 'PANORAMA', price: 459, weight: 218,
    colorRole: 'black', stats: { accuracy: 10, stability: 2, mobility: -3 }, tags: ['宽视野', '进阶'], spec: '1× · 宽视窗全息',
    description: '宽大的装甲感镜罩，给机匣顶部更饱满的视觉重心。', badge: '人气',
  },
  {
    id: 'op-scope', category: 'optic', name: '远眺 1–6× 速瞄', series: 'FARSIGHT', price: 699, weight: 386,
    colorRole: 'finish', stats: { accuracy: 14, mobility: -7, stability: 1 }, tags: ['1–6×', '长距'], spec: '1–6× · 30 mm 镜筒',
    description: '修长镜筒与前后镜片，直接拉满远距观感。',
  },
  {
    id: 'op-micro', category: 'optic', name: '轻瞳 微型反射镜', series: 'PUPIL', price: 189, weight: 74,
    colorRole: 'black', stats: { accuracy: 6, mobility: 2 }, tags: ['微型', '轻量'], spec: '1× · 开放式镜片',
    description: '几乎不增加负担的微型反射镜，适合轻量化路线。',
  },
  {
    id: 'op-none', category: 'optic', name: '机械准星', series: 'BASELINE', price: 0, weight: 0,
    colorRole: 'finish', stats: { mobility: 2, accuracy: -3 }, tags: ['无瞄具', '极简'], spec: '前后机械瞄具',
    description: '收起额外瞄具，只保留前后机械准星，轮廓最干净。',
  },

  // ── Muzzle ────────────────────────────────────────────────────────────────
  {
    id: 'mz-brake', category: 'muzzle', name: '破浪 导流口', series: 'BREAKER', price: 129, weight: 96,
    colorRole: 'finish', stats: { stability: 4, mobility: 1 }, tags: ['竞技', '导流'], spec: '三槽侧向导流',
    description: '三槽侧向导流与前端斜切，让枪口轮廓更有力。', badge: '默认',
  },
  {
    id: 'mz-suppressor', category: 'muzzle', name: '静湾 加长罩', series: 'LAGOON', price: 239, weight: 258,
    colorRole: 'black', stats: { stability: 5, accuracy: 2, mobility: -4 }, tags: ['长款', '战术'], spec: '118 mm · 加长圆筒',
    description: '加长的圆筒轮廓压住整枪前段比例，形成更战术的观感。',
  },
  {
    id: 'mz-flash', category: 'muzzle', name: '潮芒 开槽口', series: 'FLARE', price: 149, weight: 84,
    colorRole: 'finish', stats: { accuracy: 2, mobility: 1 }, tags: ['竞技', '开槽'], spec: '五瓣开槽 · 轻量',
    description: '五瓣开槽的锐利造型，在细节处增加层次。',
  },
  {
    id: 'mz-compact', category: 'muzzle', name: '短哨 紧凑帽', series: 'PIP', price: 79, weight: 52,
    colorRole: 'black', stats: { accuracy: 1, mobility: 2 }, tags: ['紧凑', '轻量'], spec: '36 mm · 仅作装饰',
    description: '短小克制的保护帽，不抢走整枪前端的线条。',
  },

  // ── Foregrip ──────────────────────────────────────────────────────────────
  {
    id: 'fg-fin', category: 'foregrip', name: '鲨鳍 斜角阻手', series: 'FIN', price: 79, weight: 42,
    colorRole: 'black', stats: { accuracy: 3, stability: 2, mobility: 1 }, tags: ['斜角', '轻量'], spec: '21 mm 低矮阻手',
    description: '低矮的斜角阻手，让护木下缘多一段干净的线条。', badge: '默认',
  },
  {
    id: 'fg-none', category: 'foregrip', name: '无前握', series: 'CLEAN', price: 0, weight: 0,
    colorRole: 'black', stats: { mobility: 2 }, tags: ['极简', '无'], spec: '保持护木下缘整洁',
    description: '不加装前握，保留干净的护木下缘。',
  },
  {
    id: 'fg-stub', category: 'foregrip', name: '短柱 垂直前握', series: 'POST', price: 99, weight: 98,
    colorRole: 'finish', stats: { stability: 5, mobility: -1 }, tags: ['垂直', '稳定'], spec: '72 mm · 垂直圆柱',
    description: '直立的短柱轮廓并采用整枪主色，形成上下呼应。',
  },
  {
    id: 'fg-aero', category: 'foregrip', name: '气动 流线前握', series: 'AERO', price: 139, weight: 86,
    colorRole: 'finish', stats: { accuracy: 4, stability: 3 }, tags: ['流线', '竞技'], spec: '流线曲面 · 41° 前倾',
    description: '前倾的流线曲面与撞色细节点，让前段更有速度感。',
  },
  {
    id: 'fg-fold', category: 'foregrip', name: '折叠 隐藏前握', series: 'FOLD', price: 129, weight: 76,
    colorRole: 'black', stats: { stability: 3, mobility: 2 }, tags: ['可折', '便携'], spec: '折叠收纳 · 三节握杆',
    description: '可折叠的三节握杆，造型紧凑，适合灵活搭配。',
  },

  // ── Light ─────────────────────────────────────────────────────────────────
  {
    id: 'lt-beacon', category: 'light', name: '信标 L-1 紧凑灯', series: 'BEACON', price: 169, weight: 76,
    colorRole: 'black', stats: { mobility: 1 }, tags: ['1000 lm', '紧凑'], spec: '1000 lm · 弧形透镜',
    description: '紧凑的圆筒灯身与青蓝镜片，为前段补上最后的机能细节。', badge: '默认',
  },
  {
    id: 'lt-none', category: 'light', name: '无战术灯', series: 'CLEAN', price: 0, weight: 0,
    colorRole: 'black', stats: { mobility: 2 }, tags: ['极简', '无'], spec: '保持护木前端整洁',
    description: '不额外加装灯具，保持护木前端干净利落。',
  },
  {
    id: 'lt-duo', category: 'light', name: '双梁 L-2 泛光灯', series: 'TWIN BEAM', price: 259, weight: 132,
    colorRole: 'black', stats: { stability: 1, mobility: -2 }, tags: ['双光源', '泛光'], spec: '双透镜 · 2400 lm',
    description: '双透镜并排布局，造型更硬朗，适合重型方案。',
  },
  {
    id: 'lt-mini', category: 'light', name: '萤火 微型灯', series: 'EMBER', price: 109, weight: 42,
    colorRole: 'finish', stats: { mobility: 2 }, tags: ['微型', '轻量'], spec: '28 mm · 420 lm',
    description: '只有指尖大小的微型灯，外壳采用整枪主色。',
  },
]

export const PARTS_BY_CATEGORY = Object.fromEntries(
  CATEGORY_ORDER.map((category) => [category, PARTS.filter((part) => part.category === category)]),
) as Record<CategoryId, PartOption[]>

export const PART_MAP = Object.fromEntries(PARTS.map((part) => [part.id, part])) as Record<string, PartOption>

export const DEFAULT_SELECTION: Record<CategoryId, string> = {
  receiver: 'rec-std',
  handguard: 'hg-orbit13',
  barrel: 'br-std145',
  stock: 'st-rapid',
  grip: 'gr-anchor',
  magazine: 'mg-wave120',
  optic: 'op-dot',
  muzzle: 'mz-brake',
  foregrip: 'fg-fin',
  light: 'lt-beacon',
  finish: 'fn-silver',
}

export interface CuratedBuild {
  id: string
  name: string
  kicker: string
  description: string
  tags: string[]
  author: string
  likes: number
  theme: 'aqua' | 'mint' | 'sand' | 'night' | 'orange' | 'ice'
  selection: Record<CategoryId, string>
}

export const CURATED_BUILDS: CuratedBuild[] = [
  {
    id: 'tidal-cruise', name: '潮汐巡航', kicker: 'EDITOR’S PICK 01', tags: ['均衡', '机能'],
    description: '不偏科的城市机能搭法，第一次搭也能稳稳落地。', author: 'TIDEKIT 编辑部', likes: 1284, theme: 'aqua',
    selection: { ...DEFAULT_SELECTION },
  },
  {
    id: 'mint-shadow', name: '薄荷轻影', kicker: 'LIGHTWEIGHT 02', tags: ['轻量', '清新'],
    description: '碳纤与透光件的组合，把整枪重量压到 1.2 kg 出头。', author: '盐雾实验室', likes: 963, theme: 'mint',
    selection: {
      receiver: 'rec-skeleton', handguard: 'hg-tide10', barrel: 'br-light125', stock: 'st-feather',
      grip: 'gr-frame', magazine: 'mg-clear90', optic: 'op-micro', muzzle: 'mz-compact',
      foregrip: 'fg-fin', light: 'lt-mini', finish: 'fn-mint',
    },
  },
  {
    id: 'dune-ranger', name: '沙丘游侠', kicker: 'LONG RANGE 03', tags: ['沙色', '长距'],
    description: '沙色与全息瞄具的组合，长管把视觉重心稳稳压住。', author: '北岸玩家社', likes: 812, theme: 'sand',
    selection: {
      receiver: 'rec-std', handguard: 'hg-orbit13', barrel: 'br-heavy16', stock: 'st-bay',
      grip: 'gr-grain', magazine: 'mg-duo60', optic: 'op-holo', muzzle: 'mz-brake',
      foregrip: 'fg-aero', light: 'lt-duo', finish: 'fn-sand',
    },
  },
  {
    id: 'abyss-heavy', name: '深海重装', kicker: 'HEAVY DUTY 04', tags: ['重装', '续航'],
    description: '14″ 全轨与 200 发弹鼓，为长时搭配与展示而生。', author: 'TIDEKIT 编辑部', likes: 1521, theme: 'night',
    selection: {
      receiver: 'rec-comp', handguard: 'hg-ridge14', barrel: 'br-heavy16', stock: 'st-bastion',
      grip: 'gr-line', magazine: 'mg-drum200', optic: 'op-scope', muzzle: 'mz-suppressor',
      foregrip: 'fg-stub', light: 'lt-duo', finish: 'fn-night',
    },
  },
  {
    id: 'signal-blade', name: '信号短刃', kicker: 'COMPACT 05', tags: ['紧凑', '信号橙'],
    description: '7″ 短护木配 10.5″ 管组，利落的短尺寸城市风格。', author: '白浪设计所', likes: 746, theme: 'orange',
    selection: {
      receiver: 'rec-std', handguard: 'hg-reef7', barrel: 'br-short105', stock: 'st-blade',
      grip: 'gr-line', magazine: 'mg-short60', optic: 'op-micro', muzzle: 'mz-compact',
      foregrip: 'fg-none', light: 'lt-mini', finish: 'fn-orange',
    },
  },
  {
    id: 'silver-wander', name: '银鳞漫游', kicker: 'SILVER 06', tags: ['银色', '灵活'],
    description: '银黑主调配薄荷点缀，折叠前握与快拔匣都偏向灵活。', author: '浮标工作室', likes: 688, theme: 'ice',
    selection: {
      receiver: 'rec-carbon', handguard: 'hg-fiber12', barrel: 'br-std145', stock: 'st-feather',
      grip: 'gr-anchor', magazine: 'mg-clear90', optic: 'op-holo', muzzle: 'mz-flash',
      foregrip: 'fg-fold', light: 'lt-beacon', finish: 'fn-silver',
    },
  },
]

export const NAME_ADJECTIVES = ['潮汐', '盐雾', '白浪', '夜航', '礁光', '深潜', '薄荷', '北岸', '浮标', '涡流', '银鳞', '长汐']
export const NAME_NOUNS = ['巡航', '轻影', '游侠', '机能', '远岸', '低语', '脉冲', '漫游', '回响', '信号', '折光', '掠影']
