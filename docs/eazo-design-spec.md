# Eazo Realtime 3D Design Spec

## Request Grounding

Literal user request: 把这个游戏弄成 Eazo 适配，所有效果以及交互逻辑不能发生变化，修复灵动岛安全区，确保在 Eazo 框架正常玩，完成后直接推送到独立 public GitHub repo。

Resolved design spec:

- Product/experience: 浏览器第一人称体素末日上海探索游戏的无损 Eazo 迁移。
- Prompt fingerprint: 上海、末日黄昏、Minecraft 式原创体素语言、寂静、灰烬、第一人称、七条线索、无战斗；禁止赛博霓虹、写实模型、营销落地页和玩法重写。
- Audience and session length: 桌面与移动浏览器玩家，10–15 分钟单局。
- First-five-seconds promise: 进入页立即展示《上海·余晖》像素标题、末日设定与可开始控件；开始后从桥西岸看到浦东地标。
- Emotional arc: 寂静探索 → 发现幸存者与信号 → 拼合灾难时间线 → 余晖协议结局。
- Explicit exclusions: 新战斗、生命/饥饿惩罚、建造、账号门槛、外部图片/模型、玩法教程弹窗、视觉重设计。
- Existing repository/platform contracts: 保留当前工作树行为；目标使用官方 Eazo Next.js App Router、Bun、React、TypeScript、Tailwind、EazoProvider、locale/user sync。
- Supported inferences: 默认中文不变；英文是附加 locale；进入按钮继续启动程序化音频；branding 是静态非交互元素。

## World and Composition

- Spatial archetype and scale: 压缩比例黄浦江两岸开放世界，边界 X ±92、Z ±82。
- Hero subject and target frame occupancy: 初始帧以东方明珠、上海中心、金茂与环球金融中心为远景英雄群。
- Foreground role: 桥面、道路、灰烬、玩家手部与 HUD。
- Midground role: 外滩、公交、商铺、幸存者、中继站与线索。
- Background role: 浦东天际线、方形太阳、体素云和量化黄昏天空。
- Shape and edge language: 仅方块和平面构成世界，16×16 nearest-neighbor 程序纹理。
- Density and negative-space rule: 低处城市密集、天空与空街留出压迫性负空间。
- Inspection envelope and all-angle completion rule: 第一人称可穿行两岸，河面仅桥面可过，世界边界和所有地标维持现有碰撞/可见性。
- Desktop composition: 70° FOV，WASD/鼠标/Shift/空格/E/F/1–9/滚轮/右键。
- Mobile composition: 左移动区、右观察区、跳/互动/使用按钮，HUD 与按钮避开安全区。
- Signature visual moment: 第七条线索关闭后太阳在 12 秒内从余晖橙转为血红。

## Art Direction

- Visual era/medium/render grammar: 原创 16×16 体素生存游戏语言。
- Palette roles and value hierarchy: 炭黑底、烟紫天空、余晖橙英雄光、冷蓝玻璃、旧纸米黄线索。
- Temperature counterpoint: 暖橙地平线对冷蓝河面/玻璃。
- Hero/background separation: 高塔轮廓在量化天空与雾中保持清晰。
- Material families and observable responses: Lambert 方块纹理、Basic 发光纹理、透明河水、无 tone mapping。
- Texture/wear/detail scale: 程序化 16×16 DataTexture，重复街区 InstancedMesh。
- Motivated light sources and shadow character: 暖向光、半球环境光、方形太阳与玩家火把，BasicShadowMap。
- Atmosphere/fog/background: 指数雾、520 粒灰烬、体素云、乌鸦与远处警报。
- Tone mapping/exposure: `THREE.NoToneMapping`，保持现有曝光。
- Shader requirements and purpose: 量化天空 shader 只用于七段黄昏色带。
- Postprocessing requirements and purpose: 无后处理；CSS 暗角和颗粒保持现有值。
- Forbidden effects: bloom、赛博霓虹、写实 PBR 重塑、平滑抗锯齿、外部纹理。

## Visual Evidence Decision

- Evidence route: user-supplied existing runtime and repository design DNA.
- Why visual evidence is or is not needed: 现有运行画面与精确 CSS/场景测试已经定义目标；不生成 Image2 或 Meshy。
- Source/reference roles: 旧项目运行截图用于唯一 UI reference；现有设计 DNA 锁定色彩、材质、镜头与 HUD。
- Reference scorecard: 旧项目工作树是语义、形体、调色、材质、灯光、镜头和渲染语法的唯一通过基线。
- Must-match observations: 初始构图、像素 HUD、黄昏色带、体素轮廓、触控布局、线索卡与结局红日。
- Permitted adaptations: Eazo 静态铭牌、语言切换、safe-area 布局偏移。
- Comparison views/crops: 1440×900 desktop、390×844 portrait、844×390 landscape。

### Render Translation Ledger

| Reference observation | Runtime decision | Observable parameter/range | Validation view |
| --- | --- | --- | --- |
| 清晰低分辨率体素边缘 | 保留内部 72% 渲染与 pixelated canvas | `PIXEL_RENDER_SCALE=0.72`, antialias false | desktop default |
| 低悬橙日与紫天 | 保留天空 shader 与 NoToneMapping | `#E17842` → `#24152F`, 7 bands | intro/playing |
| HUD 紧贴屏幕但不碰系统 UI | 引入固定 fallback safe variables | top ≥56px, bottom ≥20px | mobile portrait/landscape |
| 第七线索后红日 | 保留 ending timer | 12s mix to `#8F1728` | ending |

## Asset Route

| Asset/system | Screen importance | Required views/states | Route | Image2? | Multi-view? | Meshy 6? | Materials/motion | Fallback | Validation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 上海体素世界 | hero | all gameplay states | existing procedural source | no | no | no | current DataTextures/animation | none | scene tests |
| HUD/modals | hero support | intro/play/read/map/dialogue/end | existing CSS/React | no | no | no | current stepped motion | none | DOM + screenshot |
| Eazo branding | secondary | intro/play | CSS text plaque | no | no | no | static pixel treatment | text only | control audit |

## Camera and Interaction

- Camera archetype and initial transform/FOV: first person, `[-18,1.62,-4]`, yaw π/2, pitch 0.14, FOV 70。
- Look target and horizon: bridge approach toward Pudong landmark tops。
- Controls: preserve every existing desktop and touch mapping。
- Bounds, collision, occlusion, damping: preserve world bounds, river/bridge rule, pitch clamp and jump physics。
- Idle behavior and user takeover: no camera auto motion; immediate player input。
- State-triggered shots and recovery: no camera cuts; modal close restores pointer lock。
- Mobile/touch mapping: left move, right look, jump/interact/use。
- Reduced-motion behavior: preserve interaction; suppress nonessential CSS motion。
- Interaction state machine: intro → playing ↔ reading/dialogue/map → ending → playing/restart。
- Input acknowledgment under 100 ms: hotbar highlight, prompt, pickup hiding, relay beacon, audio/notice feedback。
- Persistent world consequence: collected clue disappears, relay remains active, inventory/battery persists until restart。

## Game/Playable Loop

- Core verb: explore, choose tools, interact, collect and decode。
- Challenge and meaningful decision: route choice, tool/battery management, relay activation, clue ordering。
- Consequence: battery drain, consumables decrement, clue/relay world mutations。
- Reward/progression: seven clues, three relays, NPC dialogue and ending。
- Escalation/variation: growing information density and final red-sun state。
- Failure and recovery: no death; depleted battery recovers with inventory battery; restart resets full state。
- Replay/reset difference: exploration order and NPC dialogue order can vary。
- Onboarding: existing intro and HUD prompts only。

## Motion and Sound

- Primary motion weight: first-person movement/jump and NPC patrols。
- Secondary motion systems: ash, birds, clouds, water, clues, relay beacons, hand bob。
- Anticipation/follow-through/recovery: preserve current camera bob, beacon pulse and ending lerp。
- Event-driven effect envelopes: radio scan, flare call, relay activation, ending sun。
- Ambient/interaction/result sound roles: procedural wind, hum, metal ping, distant siren; starts after Enter gesture。
- Pause/background-tab behavior: preserve blur/visibility pause and audio resume/teardown。

## Runtime, Performance, and Reveal

- Runtime/framework and reason: official Eazo Next.js + direct Three.js; preserves tested lifecycle。
- Desktop target and frame-time budget: ~60fps, ≤16.7ms typical frame。
- Mobile target and quality tier: DPR ≤1, current touch profile。
- DPR cap: desktop existing effective ≤1, touch ≤1。
- Instancing/shared-resource plan: preserve >10k terrain instancing, shared textures/materials。
- Shadow/reflection/transparency budget: one directional shadow solution plus optional torch; no reflections/post stack。
- Texture/geometry budget: procedural 16×16 textures, BoxGeometry/PlaneGeometry world。
- Loading/error fallback: Eazo shell renders intro immediately; WebGL construction errors surface as designed status if detected。
- Shader/texture/postprocessing prewarm: synchronous procedural resources; no network assets。
- Actual-frame reveal condition: preserve direct entry because scene has no async assets; first render occurs behind intro overlay。

## Verification Matrix

- Build/type/lint commands: `bun test`, `bun run lint`, `bun run build`, Eazo `verify-app.sh`。
- Desktop states and camera views: intro, play, clue, map, dialogue, ending, restart。
- Mobile states and orientation: 390×844 portrait and 844×390 landscape。
- Cold reload captures: 0.3s, 1s, 3s and first playable frame。
- Black-artifact inspection: no black gap, stale veil, missing texture or clipping band。
- Console/network/WebGL checks: zero unhandled errors, no external asset requests。
- Interaction success/failure/recovery path: clue pickup, depleted battery message, relay activation, ending, continue, restart。
- Reference comparison when applicable: compare migrated captures to old runtime captures。
- Frame-time and renderer metrics: preserve existing counts and quality profile。
- Completion blockers: any game test drift, missing Eazo shell, unsafe mobile control, unmapped button, build/review failure。
