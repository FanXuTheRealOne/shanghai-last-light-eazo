# 《上海·余晖》Eazo 迁移设计

## 目标与不可变约束

把 `/Users/xufan/Desktop/Eazo_work/app-09-shanghai-last-light` 当前工作树中的完整游戏迁移到官方 `EazoAI/eazo-creator-nextjs-template`，生成独立仓库 `shanghai-last-light`。默认中文体验、Three.js 场景、第一人称相机、碰撞、七条线索、NPC、中继站、九格物品栏、环境音、结局、键鼠和触屏输入全部保持不变。旧仓库及其未提交修改不被改写。

## 方案选择

采用“官方模板外壳 + 原样游戏运行层”。不选择直接把 Vinext 改造成模板，因为旧仓库处于脏工作树且平台依赖较多；不选择 iframe，因为它无法正确继承 EazoProvider、语言状态、移动安全区和 SDK 生命周期。新项目由官方模板生成，再移植游戏模块、测试与样式。

## 架构

- `src/app/layout.tsx` 保留官方 EazoProvider、locale 与 user sync。
- `src/components/game/shanghai-game.jsx` 承载现有 React + Three.js 生命周期，不把逐帧状态放入 Eazo shell。
- `src/features/game/*` 原样承载纯规则、世界数据和场景构建器。
- `src/components/home/home-page.tsx` 只挂载游戏，不增加营销首页。
- `src/i18n/locales/*` 提供 Eazo 外壳文案；游戏默认中文，英文由显式语言开关触发。
- 所有现有交互元素添加稳定的 `data-control-id`，不改变事件处理函数。

## Eazo Branding 与语言

Eazo branding 使用静态像素铭牌 `Made with Eazo`，不伪装成按钮，不遮挡准星、进度、地图或触摸区。语言开关是唯一新增产品控件，默认中文；切换仅改变文案，不改变游戏状态、位置、线索收集、音频或渲染循环。进入按钮仍是唯一启动环境音的用户手势。

## Mobile 安全区

全屏外壳使用 `100dvh`，并定义：

```css
--safe-top: max(56px, env(safe-area-inset-top, 0px));
--safe-right: max(12px, env(safe-area-inset-right, 0px));
--safe-bottom: max(20px, env(safe-area-inset-bottom, 0px));
--safe-left: max(12px, env(safe-area-inset-left, 0px));
```

左上进度、右上语言/branding、叙事 modal 顶部使用 `--safe-top`；九格栏、提示和触控按钮使用 `--safe-bottom`。安全区只改变 DOM HUD 布局，不改变 canvas 尺寸、镜头、触控手势半径或游戏数值。

## 测试与发布

先建立迁移契约测试并观察失败，再移植代码。原有规则、场景与运行时契约测试全部进入新仓库；另加 EazoProvider、literal control IDs、branding、语言和安全区测试。最终通过 Bun 测试、ESLint、Next.js build、Eazo verifier、本地浏览器桌面/移动检查和独立 review。通过后提交 `main`，创建新的 GitHub public repo 并反查远端 SHA。
