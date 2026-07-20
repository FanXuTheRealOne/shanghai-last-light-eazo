import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);

async function source(path) {
  return readFile(file(path), "utf8");
}

test("official Eazo shell remains intact around the game", async () => {
  const [layout, home, packageSource] = await Promise.all([
    source("src/app/layout.tsx"),
    source("src/components/home/home-page.tsx"),
    source("package.json"),
  ]);
  const packageJson = JSON.parse(packageSource);

  for (const token of [
    "I18nProvider",
    "EazoProvider",
    "LocaleSyncEffect",
    "UserSyncEffect",
  ]) {
    assert.match(layout, new RegExp(`<${token}`));
  }
  assert.match(layout, /NEXT_PUBLIC_APP_TITLE/);
  assert.match(layout, /NEXT_PUBLIC_APP_DESCRIPTION/);
  assert.match(layout, /viewportFit:\s*["']cover["']/);
  assert.match(home, /<ShanghaiGame\s*\/>/);
  assert.equal(packageJson.dependencies.three, "^0.185.1");
  assert.equal(packageJson.dependencies["@modelcontextprotocol/sdk"], undefined);
  assert.equal(packageJson.dependencies.vinext, undefined);

  await access(file("src/app/api/user/profile/route.ts"));
  await access(file("src/lib/db/schema/users.ts"));
});

test("the imported product exposes only the approved interaction controls", async () => {
  const game = await source("src/components/game/shanghai-game.jsx");
  const approvedIds = [
    "global-language-toggle",
    "game-enter-world",
    "game-canvas-control",
    "game-hotbar-select",
    "game-clue-close",
    "game-map-close",
    "game-dialogue-close",
    "game-ending-continue",
    "game-ending-restart",
    "game-touch-move",
    "game-touch-look",
    "game-touch-jump",
    "game-touch-interact",
    "game-touch-use",
  ];

  for (const id of approvedIds) {
    assert.match(
      game,
      new RegExp(`data-control-id=[{]?["']${id}["']`),
      `missing mapped control ${id}`,
    );
  }
  const found = [...game.matchAll(/data-control-id=[{]?["']([^"']+)["']/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(new Set(found), new Set(approvedIds));
});

test("Eazo branding and live language switching do not replace game state", async () => {
  const game = await source("src/components/game/shanghai-game.jsx");
  assert.match(game, /Made with Eazo/);
  assert.match(game, /useTranslation/);
  assert.match(game, /changeLocale/);
  assert.match(game, /global-language-toggle/);
  assert.doesNotMatch(game, /window\.location\.reload|location\.replace/);
});

test("Chinese is the product default and English covers every narrative datum", async () => {
  const [i18nSource, preferenceSource, serverPreferenceSource, game] = await Promise.all([
    source("src/i18n/index.ts"),
    source("src/lib/i18n/preference.ts"),
    source("src/lib/i18n/server-preference.ts"),
    source("src/components/game/shanghai-game.jsx"),
  ]);
  assert.match(i18nSource, /lng:\s*["']zh-CN["']/);
  assert.match(i18nSource, /fallbackLng:\s*["']zh-CN["']/);
  assert.match(preferenceSource, /if \(!raw\) return ["']zh-CN["']/);
  assert.match(serverPreferenceSource, /return ["']zh-CN["']/);
  assert.match(game, /localizeClue/);
  assert.match(game, /localizeNpc/);
  assert.match(game, /localizeNotice/);
  assert.match(game, /aria-label=\{isEnglish/);

  const [{ CLUES, LANDMARKS, NPCS, SIGNAL_RELAYS }, localization] =
    await Promise.all([
      import("../src/components/game/game-data.mjs"),
      import("../src/components/game/game-localization.mjs"),
    ]);
  const hasHan = (value) => /\p{Script=Han}/u.test(JSON.stringify(value));

  for (const clue of CLUES) {
    assert.equal(hasHan(localization.localizeClue(clue, true)), false, clue.id);
  }
  for (const landmark of LANDMARKS) {
    assert.equal(hasHan(localization.localizeLandmark(landmark, true)), false, landmark.id);
  }
  for (const relay of SIGNAL_RELAYS) {
    assert.equal(hasHan(localization.localizeRelay(relay, true)), false, relay.id);
  }
  for (const npc of NPCS) {
    for (const line of npc.dialogue) {
      const localized = localization.localizeNpc({ ...npc, line }, true);
      assert.equal(hasHan({
        label: localized.label,
        role: localized.role,
        line: localized.line,
      }), false, `${npc.id}: ${line}`);
    }
  }
});

test("full-screen viewport honors dynamic-island and home-indicator safe areas", async () => {
  const css = await source("src/app/globals.css");
  assert.match(css, /max\(56px, env\(safe-area-inset-top, 0px\)\)/);
  assert.match(css, /max\(20px, env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(css, /min-height:\s*100dvh/);
  assert.match(css, /\.game-shell\s*\{[^}]*position:\s*fixed[^}]*inset:\s*0/s);
  assert.match(css, /\.game-canvas\s*\{[^}]*image-rendering:\s*pixelated/s);
  assert.match(css, /@media[^\{]*\(pointer:\s*coarse\)/);
});

test("the procedural game stays self-contained and keeps source fidelity", async () => {
  const [game, scene, data] = await Promise.all([
    source("src/components/game/shanghai-game.jsx"),
    source("src/components/game/scene-builders.js"),
    source("src/components/game/game-data.mjs"),
  ]);

  assert.match(game, /new THREE\.PerspectiveCamera\(70, 1, 0\.1, 260\)/);
  assert.match(game, /renderer\.toneMapping = THREE\.NoToneMapping/);
  assert.match(game, /const PIXEL_RENDER_SCALE = 0\.72/);
  assert.match(scene, /export function createShanghaiWorld/);
  assert.match(scene, /InstancedMesh/);
  assert.match(data, /export const PLAYER_START/);
  assert.doesNotMatch(game + scene + data, /GLTFLoader|TextureLoader|https?:\/\//);
});

test("disabled Eazo capabilities have no live route or direct dependency", async () => {
  const [specSource, packageSource, vercel] = await Promise.all([
    source("product-spec.json"),
    source("package.json"),
    source("vercel.json"),
  ]);
  const spec = JSON.parse(specSource);
  const packageJson = JSON.parse(packageSource);
  assert.deepEqual(spec.capabilities, {
    auth: false,
    database: false,
    ai: false,
    memory: false,
    notifications: false,
    mcp: false,
  });
  assert.equal(packageJson.dependencies["@modelcontextprotocol/sdk"], undefined);
  assert.doesNotMatch(vercel, /cron|notifications|mcp/i);
  await assert.rejects(access(file("src/app/api/mcp/route.ts")));
  await assert.rejects(access(file("src/app/api/notifications/test/route.ts")));
});
