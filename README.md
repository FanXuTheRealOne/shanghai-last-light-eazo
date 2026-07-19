# 上海·余晖 · Shanghai Last Light

一款运行在 Eazo Creator 官方 Next.js 模板中的第一人称体素上海探索游戏。玩家在停滞的末日黄昏里穿行黄浦江两岸，收集 7 条线索、与幸存者交谈、启动无线电中继，并触发“余晖协议”结局。

## 技术构成

- Next.js 16 + React 19 + Bun
- Three.js 0.185，完全程序化体素场景，无外部模型或贴图依赖
- Eazo SDK Provider、设备语言同步和用户会话同步
- 键鼠、指针锁、触控双摇杆、九格快捷栏和程序化环境音
- 中英文界面与移动端安全区适配

## 本地运行

```bash
bun install --frozen-lockfile
cp .env.example .env.local
bun dev
```

本地预览至少需要设置 `EAZO_APP_ID`；Eazo Creator 导入项目后会注入真实应用 ID。不要提交 `.env`、`.env.local` 或 Eazo 私钥。

## 验证

```bash
bun run test
bun run lint
bun run build
```

测试覆盖世界数据、体素地标、相机与渲染参数、移动碰撞、触控、快捷栏、NPC、中继站、线索结局、Eazo 控件映射、品牌和安全区。

## 导入 Eazo Creator

1. 在 [creator.eazo.ai](https://creator.eazo.ai/) 创建或导入应用。
2. 选择本 GitHub 仓库和 `main` 分支。
3. 按 `.env.example` 配置 Eazo 应用 ID、私钥与平台数据库变量。
4. 构建命令使用 `bun run build`，运行命令使用 `bun start`。

产品交互契约见 `design/interaction-map.json`，Eazo 生成与验证状态见 `factory-run.json` 和 `review/verification.json`。
