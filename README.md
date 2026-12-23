# TIDEKIT 潮汐工坊 · 3D 水弹枪自由组合平台 v2.3

一个围绕**真正 3D 视口**搭建的水弹枪搭配平台。整枪由可交互的 WebGL 几何体组成：可旋转、缩放、平移，能点击枪身换件，也能把部件沿 3D 轴展开查看结构拆解。配件栏与卡片里的缩略图同样来自同一套 3D 模型，而不是平面插画。

- **v2.3 视觉刷新：主色换成暖白 / 石墨黑 / 钴蓝，移除原来的青绿色主调；大标题改为宋体展示字体，整体字号与间距上调，部件与方案缩略图按新配色重新渲染。**
- **v2.2 更新：新增本地 ERP 后台 `/admin` 与多格式模型导入**——商品库、入库单、库存流水、3D 模型上传/转码/预览/发布。详见下方「商家后台 / ERP」。
- **v2.1 更新：默认首屏已切换为「真实模型库」**——使用 3 款来自 CC0 真实素材库的 GLB 底模（M4A1、AK-47、栓动狙击步枪），原始 PBR 贴图、真实独立部件，支持点选、高亮、自动旋转与真实网格拆解。来源与许可见 [`public/models/free/CREDITS.md`](public/models/free/CREDITS.md)。旧的 45 件程序化配件搭配台保留在顶部导航，等待用真实素材重做。
- 真实模型仅作外观与结构展示，不提供功能、制造或改装数据；旧搭配台的品牌与 45 件配件为原创虚构。全站不涉及实物交易。
- 工作流参考了 [EZDRYFIRE Loadout](https://ezdryfire.com/loadout/?lang=zh) 的「顶部操作栏 + 左侧类别栏 + 配件抽屉 + 中央 3D 画布 + 详细拆解」思路；模型、材质、UI、文案与数据均为本项目独立制作。

## 在线预览

开发机当前预览地址：**http://127.0.0.1:43817/**

> 端口隔离：`dev` 使用 `43816`，`preview` 使用 `43817`，均开启 `strictPort`，不使用 4173 / 5173。

### 界面截图

当前默认首屏：CC0 真实模型库

| 真实模型库（M4A1） | 真实网格拆解 |
| --- | --- |
| ![真实模型库](screenshots/15-real-model-library.png) | ![真实模型拆解](screenshots/16-real-model-exploded.png) |

| AK-47 底模 | 手机端真实模型库 |
| --- | --- |
| ![AK-47](screenshots/17-real-model-ak47.png) | ![手机端真实模型库](screenshots/19-real-model-mobile.png) |

旧版程序化 3D 搭配台：

| 3D 搭配台 | 配件抽屉 |
| --- | --- |
| ![3D 搭配台](screenshots/01-builder-3d.png) | ![配件抽屉](screenshots/02-builder-drawer-3d.png) |

| 3D 结构拆解 | 方案图导出 |
| --- | --- |
| ![结构拆解](screenshots/03-exploded-3d.png) | ![方案图导出](screenshots/04-export-sheet.png) |

更多截图在 [`screenshots/`](screenshots/)：3D 方案库、3D 配件库、使用说明、配置清单抽屉、分享弹窗、深色模式、手机端、沉浸预览，以及 1600 × 1260 的示例 3D 配置单。

## 商家后台 / ERP（v2.2）

后台地址：**http://127.0.0.1:43817/admin**（只绑定本机，当前无登录）

| 商品库 | 商品登记抽屉 |
| --- | --- |
| ![商品库](screenshots/20-admin-products.png) | ![商品登记](screenshots/23-admin-product-form.png) |

| 入库登记 / 库存流水 | 多格式模型导入 |
| --- | --- |
| ![入库登记](screenshots/21-admin-inbound.png) | ![模型导入](screenshots/22-admin-model-import.png) |

- **商品库（SKU）**：SKU、商品名、分类、适配平台、规格、单位、采购成本、对外参考价、当前库存、低库存预警、库位、供应商、状态（在售 / 草稿 / 已归档）与关联的 3D 模型。库存不直接手改，由入库单或库存流水维护。
- **入库登记**：供应商、入库日期、备注、明细行（商品 SKU、数量、采购单价）、自动合计；确认入库后逐 SKU 增加库存、更新参考成本、生成 `IN-YYYYMMDD-NNN` 入库单并写入库存流水（期初库存也有初始流水）。
- **库存汇总**：SKU 数、在库件数、占用、可用、按最新采购成本估算的库存金额、低库存项目与最近流水。
- **模型导入**：支持 **GLB / glTF / FBX / OBJ(+MTL) / STL / DAE / 3DS / PLY / X3D / X 等**，或把模型与外部贴图、`.bin` 一起压成 **ZIP** 上传（也可一次多选模型 + 贴图）。服务端使用 Assimp(WebAssembly) 统一转换为 GLB，解析三角面、网格节点、材质/贴图与估算长边尺寸，并立刻在后台展示可旋转的 WebGL 预览。
- **导入元数据**：显示名称、完整名称、标签、作者/来源、许可、来源链接、备注；`草稿` 可预览，满足名称/作者/许可后才能发布；发布后 `/api/models` 返回，出现在前台「真实模型库」。
- **数据保存位置**：`server/storage/models.json`（导入模型元数据）、`server/storage/models/<id>/model.glb` 与 `source/`（转换结果与原始文件）、`server/storage/erp.json`（商品 / 入库单 / 流水）。全部数据在本机，无云端上传。
- **API**：`GET /api/models`、`GET /api/admin/state`、`POST /api/admin/products`、`PATCH /api/admin/products/:id`、`POST /api/admin/inbounds`、`POST /api/admin/products/:id/adjust`、`POST /api/admin/models/import`、`PATCH|DELETE /api/admin/models/:id`、`GET /api/health`、`GET /api/formats`。
- **限制说明**：这是本机后台原型，无账号/权限、无并发事务、无 SQL 数据库；JSON 文件不是生产级 ERP 存储。上传限制：单文件 80 MB、ZIP 解压后 300 MB、一次 40 个文件。`.max` / `.c4d` 等闭源工程格式不支持；有外链贴图的 FBX/OBJ 请连同贴图一起上传。未带命名网格的模型可以预览、不能发布到可拆解模型库。
- **尚未包含**：客户方案单 / 库存预占 / 出库单（老板按 BOM 备货的闭环）还没有接入；目前完成的是商品登记 + 采购入库 + 库存台账 + 模型素材导入。

## 真实模型库（v2.1 默认首屏）

- 3 款 CC0 底模：M4A1（nisu / 3DModelsCC0）、AK-47 与栓动狙击（3dmodelscc0 · Free CC0 Guns & Explosives Pack）；GLB 转换来自 BoQsc 的 CC0 镜像。
- 每把枪按源模型已有的网格节点拆成 5 组：机匣 / 枪管 / 后托 / 弹匣 / 瞄具等；点击 3D 枪身或部件列表即高亮，点「拆解部件」沿真实三维位置展开。
- 3D 模型来自原始 GLB 网格与嵌入 PBR 贴图；不修改源网格几何，只做居中、缩放、转轴、灯光、材质克隆高亮和展示用位移。
- 素材许可为 CC0 1.0，无需署名；仍保留作者、来源链接、三角面数与本地校验和，详见 [`public/models/free/CREDITS.md`](public/models/free/CREDITS.md)。

## 工作流

1. **进入 3D 搭配台**：整枪位于画布中央，顶部为方案名、搜索、随机、出图、分享、详细信息、收藏；左侧类别栏显示当前部件的 3D 缩略图。
2. **选择类别**：从左侧类别栏、3D 枪身点选、全局搜索或配置清单进入任意类别。配件抽屉从左栏旁滑出（窄屏为底部 Sheet），中央 3D 视口会随布局自动调整取景。
3. **实时换件**：点选部件后 3D 枪械、价格、全长、重量、容量和性能倾向立即联动；不兼容的选项会带锁并解释原因。
4. **转起来看**：左键拖动旋转、滚轮缩放、右键平移；左下角 D-pad 可逐步转动视角，右下角可重置视角、自动旋转或进入沉浸预览；也支持移动端触控手势。
5. **看结构**：按「详细信息」进入拆解视图，10 个部件与 1 个配色层沿 3D 位置分开，标签锚定在 3D 空间中随视角移动，点击标签即可回到配件抽屉。
6. **输出**：点击底部清单芯片或「配置清单」查看完整规格；「出图」导出包含当前 WebGL 渲染快照的 1600 × 1260 PNG；「分享方案」复制只记录选择的链接与方案码；收藏会连同紧凑的 3D 缩略图存入本机方案库。

## 功能

- **11 个搭配维度 / 51 项选择**：45 件配件 + 6 套配色，每件都有独立 3D 几何造型、PBR 材质、参考价、重量、规格、标签与性能倾向。
- **真实 3D 引擎**：Three.js + React Three Fiber + Drei；独立几何体装配、PBR 金属/清漆/碳纤/木纹/玻璃/半透材质、工作室灯光与环境反射、接触阴影。
- **完整镜头体系**：OrbitControls 带阻尼；初始 3/4 视角、侧面、俯视、正面预设；D-pad 逐步调整极角/方位角；自动旋转；按视口宽高自动计算取景距离并在布局变化时保持当前观察方向。
- **3D 拆解**：每个类别用插值动画沿独立 3D 向量移开，标签使用 `Html` 锚定在 3D 场景节点上；支持点击标签换件。
- **部件点选**：直接点击 3D 枪身任意部件打开对应类别；有位移阈值，拖动旋转不会误触；悬停显示部件标签。
- **兼容性校验**：唯一硬规则「管组长度 − 护木长度 ≥ 0.5″」；冲突卡片锁定、点击说明原因；随机搭配只生成合法组合。
- **联动数据**：总价、重量、全长、容量、四维性能（精准 / 稳定 / 机动 / 续航）实时估算；撤销 / 重做 / 还原默认 / 随机搭配。
- **方案输出**：`Canvas` 绘制 1600 × 1260 配置单，包含透明 WebGL 快照自动裁边、水环背景、规格与完整清单；共享链接 `?code=TK-…&name=…` 与方案码 `TK-<11 位索引>-<2 位校验>`。
- **搜索 `⌘K` / `Ctrl+K`**：搜索配件、类别、方案、页面与操作；粘贴方案码即可载入；键盘上下选择 / 回车 / Esc。
- **我的方案**：最多 30 套本机收藏，包含 3D JPEG 缩略图、综合分与方案码；支持载入、删除、粘贴方案码。
- **内容页**：方案库（6 套完整 3D 方案，可整套载入 / 热度排序）；3D 配件库（51 项 3D 缩略图、类别 / 搜索 / 价格排序）；使用说明（三步、长度规则图解、快捷键、FAQ）。
- **体验细节**：浅色 / 深色主题持久化、专注预览（沉浸）、响应式（≥1101 四栏工作台，≤1100 横向类别条 + 底部 Sheet，≤980 手机导航）、键盘焦点、减弱动效适配。

## 快速开始

环境：Node.js 20+（在 Node 24 验证）。

```bash
npm install
npm run build     # TypeScript 检查 + Vite 生产构建（index.html + admin.html）→ dist/
npm run preview   # Express API + 静态站点 / 后台 → http://127.0.0.1:43817/
npm run dev       # Vite 开发端口 43816；需另开一个终端运行 preview（/api 与 /uploads 代理到 43817）
```

### 测试

```bash
npm run test:logic   # 数据 / 兼容性 / 方案码 / 随机算法（1272 项检查）
npm run test:e2e     # Chrome 真实 WebGL 端到端：桌面 1440px + 手机 390px（121 项检查）
npm run test:admin   # ERP / 多格式模型导入 API + 后台 UI（37 项检查；自动备份并恢复 server/storage）
npm test             # 全部一起跑
```

E2E 默认访问 `http://127.0.0.1:43817`，未启动时会自动启动 preview；可用 `TIDEKIT_URL` / `CHROME_PATH` 覆盖。测试覆盖：真实模型库默认首屏、3 款底模切换、3D 枪身点选后托高亮、部件列表选择、拆解/合拢；旧搭配台 WebGL 上下文；拖动旋转确实改变 3D 画面且不误触换件；D-pad 转动；点击 3D 机匣打开抽屉；兼容性锁定；价格 / 撤销重做；3D 拆解 10 个标签；搜索载入方案；高清 PNG 下载并校验 PNG 头与 1600×1260 尺寸；3D 海报保存；分享链接剪贴板与跨页面还原；主题持久化；方案库 / 配件库 / 指南；手机端真实模型库、底部 Sheet 层级、菜单、出图关闭与无横向溢出。Admin E2E 覆盖 SKU 创建与重复校验、入库单编号递增、库存增加、成本与库存金额、低库存预警、STL→GLB 转换、GLB 文件可访问、贴图缺失告警、无来源禁止发布、发布后进入 `/api/models`、后台三页签与 WebGL 预览实际加载；测试前备份 `server/storage`，结束后恢复。

## 3D 实现与数据

- **模型构成**：机匣（4）、护木（5）、管组（4）、枪托（5）、握把（4）、弹匣（5）、瞄具（5）、枪口（4）、前握（5）、战术灯（4）共 45 件，加上 6 套整枪配色；每个部件是独立函数组件，使用 `ExtrudeGeometry`（带倒角与真实穿孔的轮廓）、圆柱 / 圆环 / 圆角盒与合并几何体搭建。
- **材质**：`MeshPhysicalMaterial` 金属漆清漆层、发光件、钢 / 枪灰金属、橡胶、透明与半透材质、玻璃、程序生成碳纤斜纹与木纹贴图；实例随配色重算并释放旧材质。
- **灯光与镜头**：环境由 `Lightformer` 生成（无外网 HDRI）；主方向光投射 2048 阴影；`ContactShadows` 生成接触阴影；`OrbitControls` 负责旋转、缩放、平移；`CameraRig` 在宽高或拆解模式变化时按包围盒 / FOV 自动计算取景。
- **3D 缩略图**：`capture.html` + `src/three/CaptureApp.tsx` 以同一套模型单独渲染每个部件 / 配色 / 方案，并自动按对象包围盒取景；结果经透明裁边优化后放在 `public/thumbs/…`。`npm run dev` 时可访问如 `/capture.html?kind=part&category=handguard&option=hg-orbit13` 重新生成。
- **兼容规则**：`管组长度 − 护木长度 ≥ 0.5″`。45 件配件 + 6 配色；性能以 62 / 60 / 62 / 64 为基线叠加修正并限制在 18–98。
- **方案码**：`TK-<11 位类别索引>-<2 位校验>`；每类按目录顺序编码，`finish` 使用 FINISHES 表。链接 `?code=…&name=…` 打开后自动还原并清理地址栏。
- **本地存储**：旧 3D 搭配台的 `tidekit.build.v1`（当前方案）、`tidekit.saved.v1`（≤30 套，含压缩 JPEG 3D 海报）、`tidekit.theme.v1`（主题）仍保存在浏览器；v2.2 新增的 ERP 商品 / 入库 / 模型索引保存在 `server/storage/` 的本地 JSON 文件，模型文件与源素材保存在 `server/storage/models/`。
- **导出图**：截取主 WebGL 画布（`preserveDrawingBuffer`），按高 alpha 边界裁掉透明空白后，用 Canvas 合成到 1600×1260 配置单；CDN / 网络不可用时仍可工作。

## 项目结构

```
tidekit/
├─ server/
│  ├─ index.mjs                  # Express API + 静态站点 + /admin
│  ├─ importer.mjs               # 多格式上传、ZIP、Assimp→GLB、源文件保留
│  ├─ glb.mjs                    # GLB 解析 / 三角面 / 世界包围盒 / 自动部件分组
│  ├─ erpShop.mjs                # SKU、入库单、库存流水
│  └─ storage/                   # 本地 JSON 数据库 + 导入 GLB / source
├─ src/
│  ├─ App.tsx                    # 状态、历史、持久化、延时出图、弹窗与视图路由
│  ├─ main.tsx                   # 字体、主题首屏、入口
│  ├─ styles-v2.css              # 新工作台设计系统 + 响应式 + 3D 标签样式
│  ├─ data/catalog.ts            # 11 类 / 51 项 / 6 套精选 3D 方案的数据
│  ├─ lib/build.ts               # 选择、计算、兼容、随机、方案码
│  ├─ lib/snapshot.ts            # WebGL 画布快照裁边 / 收藏海报压缩
│  ├─ lib/exportImage.ts         # 1600×1260 3D 配置单 Canvas 绘制
│  ├─ lib/clipboard.ts / thumbs.ts
│  ├─ three/
│  │  ├─ BlasterModel.tsx        # 45 件部件的程序化 3D 几何 + 拆解标签
│  │  ├─ BlasterCanvas.tsx       # R3F Canvas、灯光、环境、OrbitControls、CameraRig
│  │  ├─ materials.ts            # PBR 材质与程序碳纤 / 木纹 / 铭牌
│  │  ├─ geometry.ts             # 轮廓、圆角、挤出、轨道、合并几何
│  │  └─ CaptureApp.tsx          # 缩略图捕获路由
│  ├─ components/                # Header / Builder / PartDrawer / SummarySheet / 三弹窗 / Search / Toast…
│  ├─ pages/                     # 真实模型库 / 方案库 / 3D 配件库 / 使用说明 / AdminPage
│  ├─ admin.tsx / admin.css      # 后台入口与 ERP 控制台样式
│  ├─ three/RealModelCanvas.tsx  # CC0 真实 GLB 模型库 / 部件拆解
│  ├─ three/ModelPreviewCanvas.tsx # 后台任意 GLB 自动取景预览
├─ public/thumbs/                # 43 件配件 + 6 配色 + 6 套方案 3D 渲染 PNG
├─ public/models/free/           # 3 款 CC0 真实 GLB 底模 + CREDITS.md 来源/许可
├─ capture.html / src/capture.tsx
├─ tests/                        # logic.test.ts + e2e.cjs + fixtures
├─ screenshots/                  # 前台 / 真实模型库 / 4 张 ERP 后台截图 + 示例配置单
├─ dist/                         # 已构建产物
└─ package.json / vite.config.ts / tsconfig*.json
```

## 设计与技术说明

- **视觉**：暖灰纸面、炭黑、潮汐青与少量荧光柠檬点缀；工业制图式的水环、编号、细小等宽标签；操作控件贴着 3D 画布边缘分布，避免再出现旧版那种「营销首页 / 大色块卡片」的喧宾夺主。
- **布局**：≥1101px 时类别栏 / 配件抽屉 / 3D 舞台 / 工作台四栏并排；≤1100px 时类别栏变横向缩略图条，配件抽屉为固定在底部的 Sheet，顶栏仅保留 3D 工具；≤980px 切换手机导航。
- **性能**：纯 WebGL 单场景，部件几何缓存 / 自动释放；材质实例按配色复用；缩略图使用静态预渲染 PNG；非 3D 页面不创建额外 WebGL 上下文。
- **依赖**：React 19、TypeScript、Vite 6、Three.js、@react-three/fiber、@react-three/drei、lucide-react，自托管 Space Grotesk / JetBrains Mono 字体；运行时无外网请求。

## 许可与声明

本项目为概念演示。真实模型库中 M4A1、AK-47 与栓动狙击模型为 CC0 1.0 素材，来源与许可见 `public/models/free/CREDITS.md`；后台导入的模型保留来源字段与原始文件。其余旧搭配台配件、价格、参数与性能分均为虚构，不对应真实商品或真实性能；「参考价」与「性能倾向」仅作搭配演示。请遵守所在地关于仿真模型、水弹玩具及年龄限制的相关法律法规。
