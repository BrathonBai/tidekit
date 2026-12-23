/**
 * Real CC0 firearm models used by the model-library prototype.
 * Everything in this file refers to genuinely free-to-use assets:
 *  - M4A1: nisu / 3DModelsCC0, CC0 1.0, mirrored on OpenGameArt.
 *  - AK-47 & Sniper: 3dmodelscc0 "Guns & Explosives Pack", CC0 1.0.
 *  - GLB conversion: BoQsc / cc0-guns-explosives-pack-glb (CC0 repository).
 * See public/models/free/CREDITS.md for the full provenance trail.
 */

export interface RealPartGroup {
  id: string
  label: string
  en: string
  /** Top-level glTF node names owned by this group. Children move with them. */
  nodes: string[]
  tri: number
  /** Exploded displacement in the original glTF coordinate space (metres). */
  offset: [number, number, number]
}

export interface RealModelDef {
  id: string
  name: string
  fullName: string
  eyebrow: string
  file: string
  lengthMm: number
  totalTris: number
  groupCount: number
  credit: string
  sourceLabel: string
  sourceUrl: string
  license: string
  licenseUrl: string
  via: string
  note: string
  parts: RealPartGroup[]
}

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
const VIA = 'BoQsc / cc0-guns-explosives-pack-glb · CC0'

export const REAL_MODELS: RealModelDef[] = [
  {
    id: 'm4a1',
    name: 'M4A1',
    fullName: 'M4A1 卡宾枪',
    eyebrow: 'US CARBINE / 5.56',
    file: '/models/free/m4a1/M4A1.glb',
    lengthMm: 859,
    totalTris: 9236,
    groupCount: 5,
    credit: 'nisu / 3DModelsCC0',
    sourceLabel: 'OpenGameArt · M4A1 Assault Rifle',
    sourceUrl: 'https://opengameart.org/content/m4a1-assault-rifle',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    via: VIA,
    note: '经典 M4A1 卡宾枪，带可拆后托、弹匣、机械瞄具、枪机与抛壳窗。源模型 13 个独立网格。',
    parts: [
      { id: 'receiver', label: '机匣与扳机组', en: 'RECEIVER GROUP', nodes: ['Base', 'Charging_Handle', 'Firemode_Selector', 'Trigger', 'Ejector'], tri: 3142, offset: [0, 0, 0] },
      { id: 'barrel', label: '枪管与导轨护木', en: 'BARREL / HANDGUARD', nodes: ['Barrel'], tri: 3542, offset: [0, 0, -0.2] },
      { id: 'stock', label: '后托', en: 'BUTTSTOCK', nodes: ['Stock'], tri: 646, offset: [0, 0, 0.2] },
      { id: 'magazine', label: '弹匣', en: 'MAGAZINE', nodes: ['Magazine'], tri: 736, offset: [0, -0.12, 0] },
      { id: 'sight', label: '机械瞄具', en: 'IRON SIGHTS', nodes: ['Sight'], tri: 1170, offset: [0, 0.11, 0] },
    ],
  },
  {
    id: 'ak47',
    name: 'AK-47',
    fullName: 'AK-47 木质枪托',
    eyebrow: 'SOVIET CLASSIC / 7.62',
    file: '/models/free/ak47/AK47.glb',
    lengthMm: 877,
    totalTris: 4801,
    groupCount: 5,
    credit: '3dmodelscc0',
    sourceLabel: 'itch.io · Free CC0 Guns & Explosives Pack',
    sourceUrl: 'https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    via: VIA,
    note: 'AK-47 木质家具版，钢制机匣、木质后托与弯曲弹匣。枪身主体作为一个焊接网格，可切换并拆出弹匣、快慢机等小件。',
    parts: [
      { id: 'body', label: '枪身主体', en: 'BODY / FURNITURE', nodes: ['AK_47'], tri: 3865, offset: [0, 0, 0] },
      { id: 'magazine', label: '弯曲弹匣', en: 'MAGAZINE', nodes: ['Magazine'], tri: 444, offset: [0, -0.115, 0] },
      { id: 'selector', label: '快慢机', en: 'SELECTOR', nodes: ['Selector_Switch'], tri: 188, offset: [0, 0.04, -0.05] },
      { id: 'ejector', label: '抛壳窗', en: 'EJECTION PORT', nodes: ['Ejection_Port'], tri: 252, offset: [0, 0.035, 0.05] },
      { id: 'trigger', label: '扳机', en: 'TRIGGER', nodes: ['Trigger'], tri: 52, offset: [0, 0.02, 0.04] },
    ],
  },
  {
    id: 'sniper',
    name: 'BOLT SNIPER',
    fullName: '栓动狙击步枪',
    eyebrow: 'BOLT ACTION / LONG RANGE',
    file: '/models/free/sniper/Sniper.glb',
    lengthMm: 1140,
    totalTris: 4808,
    groupCount: 5,
    credit: '3dmodelscc0',
    sourceLabel: 'itch.io · Free CC0 Guns & Explosives Pack',
    sourceUrl: 'https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack',
    license: 'CC0 1.0',
    licenseUrl: CC0,
    via: VIA,
    note: '橄榄绿栓动狙击步枪，瞄准镜、枪机、弹匣与后托均为独立网格。',
    parts: [
      { id: 'stock', label: '后托', en: 'STOCK', nodes: ['Stock'], tri: 1464, offset: [0, 0, 0.19] },
      { id: 'scope', label: '瞄准镜', en: 'SCOPE', nodes: ['Scope'], tri: 1116, offset: [0, 0.12, 0] },
      { id: 'magazine', label: '弹匣', en: 'MAGAZINE', nodes: ['Magazine'], tri: 288, offset: [0, -0.11, 0] },
      { id: 'barrel', label: '枪管与机械瞄具', en: 'BARREL / IRON SIGHT', nodes: ['Barrel', 'FlipFlap', 'IronSight'], tri: 1480, offset: [0, 0, -0.25] },
      { id: 'action', label: '枪机与扳机', en: 'BOLT / TRIGGER', nodes: ['Bolt', 'Trigger'], tri: 460, offset: [0, 0, 0.05] },
    ],
  },
]

export const REAL_MODEL_MAP = Object.fromEntries(REAL_MODELS.map((model) => [model.id, model])) as Record<string, RealModelDef>
