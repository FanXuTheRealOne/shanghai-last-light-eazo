# Shanghai Last Light Eazo Production Contract

You are the realtime 3D migration owner. In the generated official Eazo Next.js project, migrate the current working tree of `/Users/xufan/Desktop/Eazo_work/app-09-shanghai-last-light` without changing its game behavior or authored visual system.

## Literal request

把这个游戏弄成 Eazo 适配，所有效果以及交互逻辑都不能发生变化；加 Eazo branding；使用 `max(56px, env(safe-area-inset-top, 0px))` 避开手机灵动岛；确保在 Eazo 框架正常玩；完成后推送独立 public GitHub repo。

## Product and visual contract

The first five seconds retain the Chinese `上海·余晖` intro, endless dusk setup and `进入寂静区` action. Starting the game reveals the bridge-approach first-person view toward Pudong. Preserve the orange-purple seven-band sky, square sun, fog, 520 ash points, voxel clouds, birds, river, all Shanghai landmarks, survivors, relays, clues, pixel HUD, hand, hotbar, parchment modal, CSS vignette and grain. Do not add neon, bloom, smoothing, external textures, models, Image2 or Meshy assets.

Default locale remains Chinese. Add an explicit Eazo language toggle that changes copy without resetting any game state. Add `Made with Eazo` as a static hard-edged pixel plaque, never as a button. The source runtime and design DNA are the only visual references; the final reference board is a captured source-game mobile frame.

## Camera, state and gameplay

Keep `PerspectiveCamera(70, 1, 0.1, 260)`, canonical spawn `[-18, 1.62, -4]`, yaw `Math.PI / 2`, pitch `0.14`, `NoToneMapping`, antialias false, 72% internal render scale, current DPR profile, movement speeds, jump/gravity, pitch clamp, river/bridge crossing and world bounds. Keep the exact state machine: intro → playing ↔ reading/dialogue/map → ending → continue or restart. Preserve pointer lock, WASD/arrows, Shift, Space, E, F, 1–9, wheel, right-click, left touch movement, right touch look and touch jump/interact/use.

The loop remains exploration, tool choice, clue/NPC/relay interaction, seven-clue completion and the Afterglow Protocol ending. Preserve duplicate-safe collection and relay activation, battery/consumable consequences, NPC patrol/dialogue progression, radio scan, torch, compass, map, flare, ration and battery behavior. The seventh newly collected clue starts the ending only after its reader closes. Restart resets every ref, world mutation, inventory, camera and audio state.

## Motion, sound and lifecycle

Preserve first-person bob and jump, NPC patrol limbs, ash fall, bird flap, cloud drift, clue float, relay pulse, river motion and the 12-second orange-to-red ending sun. Preserve procedural wind, low hum, metallic ping and sparse distant siren. Audio begins only from the existing Enter action. Pause renderer updates on blur/hidden tabs, resume safely, and dispose timers, audio, scene resources, renderer lists and WebGL context exactly once.

## Eazo and responsive shell

Keep the official template architecture, Bun scripts, `EazoProvider`, locale shell and user synchronization. Render the game directly as the product route, not inside a marketing page or iframe. Put every interactive DOM element directly in `design/interaction-map.json` and add its stable literal `data-control-id` to the actual canvas/button/touch zone. Add no decorative controls.

Use `100dvh` and these fallback-safe variables: top `max(56px, env(safe-area-inset-top, 0px))`, right `max(12px, env(safe-area-inset-right, 0px))`, bottom `max(20px, env(safe-area-inset-bottom, 0px))`, left `max(12px, env(safe-area-inset-left, 0px))`. Shift DOM HUD and modal padding only; do not change canvas dimensions, camera, gesture radius or game constants. Ensure portrait and landscape controls never overlap the dynamic island or home indicator. Respect reduced motion for nonessential CSS without disabling gameplay feedback.

## Performance and reveal

Keep instanced terrain/roads/buildings and shared 16×16 DataTextures/materials. Preserve desktop and touch quality tiers, one motivated shadow solution and no post stack. The world has no async assets, so construct and render it behind the existing opaque intro overlay; never expose an uninitialized black canvas or placeholder plane. Keep renderer state finite across huge deltas and clean on teardown.

## Acceptance and repair

Run all migrated pure-rule, scene, runtime and rendered-shell tests, then lint, Next.js production build and official Eazo verification. Exercise intro, play, clue, map, dialogue, relay, tools, ending, continue, restart, pointer interruption, blur/visibility and touch. Inspect 1440×900 desktop, 390×844 portrait and 844×390 landscape; check cold load, console/network/WebGL errors, safe areas, clipping and black artifacts. Compare migrated captures to source-runtime captures for composition, palette, HUD, material response and controls. Repair in this order: broken load/input, gameplay drift, camera/composition, mobile safe areas, material/UI mismatch, performance, secondary polish. An independent Eazo review must pass before GitHub release.
