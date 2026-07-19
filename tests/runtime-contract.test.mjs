import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(
  new URL("../src/components/game/shanghai-game.jsx", import.meta.url),
  "utf8",
).catch(() => "");

function between(start, end) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.notEqual(startIndex, -1, `missing source section: ${start}`);
  assert.notEqual(endIndex, -1, `missing source section: ${end}`);
  return source.slice(startIndex, endIndex);
}

test("runtime supports desktop, touch, interaction, and teardown", async () => {
  for (const token of [
    "requestPointerLock",
    "pointerlockchange",
    "keydown",
    "KeyW",
    "ShiftLeft",
    "KeyE",
    "touchstart",
    "touchmove",
    "touchend",
    "cancelAnimationFrame",
    "dispose",
  ]) {
    assert.match(source, new RegExp(token));
  }
  assert.match(source, /AudioContext|webkitAudioContext/);
  assert.match(source, /进入寂静区/);
  assert.match(source, /线索/);
});

test("runtime supports selectable and usable hotbar tools", () => {
  for (const token of [
    "selectedSlot",
    "setSelectedSlot",
    "Digit1",
    "Digit9",
    'addEventListener("wheel"',
    'addEventListener("contextmenu"',
    "activateSelectedItem",
    "toggleTorch",
    "THREE.SpotLight",
    "mapOpen",
    "compassTarget",
    "signal flare",
  ]) {
    assert.match(source, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(source, /className=\{`hotbar-slot\$\{index === selectedSlot \? " is-selected" : ""\}`\}/);
  assert.match(source, /onClick=\{\(\) => onSelectSlot\(index\)\}/);
});

test("interaction arbitration supports clues NPC dialogue and radio relays", () => {
  for (const token of [
    "nearbyNpc",
    "activeDialogue",
    "nearbyRelay",
    "activatedRelays",
    "activateRelay",
    "npc-dialogue",
    "relay-progress",
  ]) {
    assert.match(source, new RegExp(token));
  }
});

test("gesture-started ambience includes a subtle sparsely scheduled distant siren", () => {
  const ambient = between("function createAmbientAudio", "function useModalFocus");

  assert.match(ambient, /function scheduleDistantSiren\(\)/);
  assert.match(ambient, /function playDistantSiren\(\)/);
  assert.match(ambient, /const delay = 18000 \+ Math\.random\(\) \* 24000;/);
  assert.match(ambient, /sirenGain\.gain\.exponentialRampToValueAtTime\(0\.035,/);
  assert.match(ambient, /scheduleDistantSiren\(\);/);
  assert.match(ambient, /sirenTimer/);
  assert.doesNotMatch(ambient, /new Audio\(|window\.Audio\(|decodeAudioData|fetch\(|https?:\/\//);
});

test("runtime derives pointer lock and render density from the shared control profile", () => {
  assert.match(
    source,
    /import \{ getControlCapabilities \} from ["']\.\/runtime-rules\.mjs["'];/,
  );
  assert.match(source, /window\.matchMedia\?\.\("\(pointer: coarse\)"\)\?\.matches/);
  assert.match(source, /window\.matchMedia\?\.\("\(any-pointer: fine\)"\)\?\.matches/);
  assert.match(source, /window\.matchMedia\?\.\("\(hover: none\)"\)\?\.matches/);
  assert.match(source, /window\.navigator\.maxTouchPoints/);
  assert.match(source, /getControlCapabilities\(\{/);
  assert.match(source, /controlProfile\.pointerLockEnabled/);
  assert.match(source, /controlProfile\.pixelRatioCap/);
  assert.match(source, /const PIXEL_RENDER_SCALE = 0\.72;/);
  assert.match(source, /renderer\.setSize\(renderWidth, renderHeight, false\)/);
  assert.match(source, /renderer\.domElement\.style\.imageRendering = "pixelated"/);
  assert.doesNotMatch(source, /maxTouchPoints\s*>\s*0\s*\)\s*;/);
});

test("first-person setup matches a block-game camera and supports jumping", () => {
  const frame = between("function frame()", "window.addEventListener");
  const keyboard = between("function onKeyDown", "function onKeyUp");

  assert.match(source, /new THREE\.PerspectiveCamera\(70, 1, 0\.1, 260\)/);
  assert.match(source, /renderer\.toneMapping = THREE\.NoToneMapping/);
  assert.match(source, /const JUMP_SPEED = 6\.4;/);
  assert.match(source, /const GRAVITY = 18;/);
  assert.match(source, /const verticalVelocityRef = useRef\(0\);/);
  assert.match(source, /const verticalOffsetRef = useRef\(0\);/);
  assert.match(keyboard, /event\.code === "Space"/);
  assert.match(keyboard, /verticalVelocityRef\.current = JUMP_SPEED/);
  assert.match(frame, /verticalVelocityRef\.current -= GRAVITY \* delta/);
  assert.match(frame, /camera\.position\.y = EYE_HEIGHT \+ verticalOffsetRef\.current \+ walkBob/);
});

test("initial setup and restart consume the canonical data-module spawn", () => {
  assert.match(
    source,
    /import \{[\s\S]*?BRIDGE,[\s\S]*?CLUES,[\s\S]*?PLAYER_START,[\s\S]*?WORLD_BOUNDS,[\s\S]*?\} from ["']\.\/game-data\.mjs["'];/,
  );
  assert.match(source, /yawRef\.current = PLAYER_START\.yaw;/);
  assert.match(source, /pitchRef\.current = PLAYER_START\.pitch;/);
  assert.match(source, /camera\.position\.set\(\.\.\.PLAYER_START\.position\);/);
  assert.match(source, /const yawRef = useRef\(PLAYER_START\.yaw\);/);
  assert.match(source, /const pitchRef = useRef\(PLAYER_START\.pitch\);/);
  assert.match(source, /resetCamera\(camera, yawRef, pitchRef\);/);
  assert.doesNotMatch(source, /const START_(?:POSITION|YAW)/);
});

test("only closing a newly collected seventh clue starts the ending", () => {
  const interact = between("const interact = useCallback", "const enterWorld = useCallback");
  const closeClue = between("const closeClue = useCallback", "const continueExploring = useCallback");
  const continueExploring = between("const continueExploring = useCallback", "const restart = useCallback");
  const restart = between("const restart = useCallback", "useEffect(() => {");

  assert.match(source, /const endingPendingRef = useRef\(false\);/);
  assert.match(
    interact,
    /nextCollected !== collectedRef\.current[\s\S]*hasCollectedAll\(nextCollected, CLUES\.length\)[\s\S]*endingStartedAt = elapsedRef\.current;[\s\S]*endingPendingRef\.current = true;/,
  );
  assert.match(
    closeClue,
    /if \(endingPendingRef\.current\)[\s\S]*endingPendingRef\.current = false;[\s\S]*setGamePhase\("ending"\)/,
  );
  assert.doesNotMatch(closeClue, /hasCollectedAll/);
  assert.doesNotMatch(continueExploring, /setGamePhase\("ending"\)/);
  assert.match(restart, /endingPendingRef\.current = false;/);
  assert.match(restart, /endingStartedAt = null;/);
});

test("elapsed animation time accumulates capped deltas without rewinding", () => {
  const frame = between("function frame()", "window.addEventListener");
  const resumeRuntime = between("function resumeRuntime()", "function onVisibilityChange()");

  assert.match(source, /const MAX_FRAME_DELTA = 0\.05;/);
  assert.match(frame, /const rawDelta = paused \? 0 : clock\.getDelta\(\);/);
  assert.match(
    frame,
    /Number\.isFinite\(rawDelta\)[\s\S]*Math\.min\(Math\.max\(rawDelta, 0\), MAX_FRAME_DELTA\)/,
  );
  assert.match(frame, /elapsedRef\.current \+= delta;/);
  assert.doesNotMatch(frame, /clock\.elapsedTime/);
  assert.doesNotMatch(source, /elapsedRef\.current\s*=\s*clock\.elapsedTime/);
  assert.match(resumeRuntime, /clock\.start\(\)/);
  assert.doesNotMatch(resumeRuntime, /elapsedRef\.current\s*=/);
});

test("blurred or hidden runtime skips rendering and suspended audio creates no transient nodes", () => {
  const ambient = between("function createAmbientAudio", "function useModalFocus");
  const ping = ambient.slice(
    ambient.indexOf("function playMetallicPing()"),
    ambient.indexOf("function scheduleDistantSiren()"),
  );
  const siren = ambient.slice(
    ambient.indexOf("function playDistantSiren()"),
    ambient.indexOf("wind.start()"),
  );
  const frame = between("function frame()", "window.addEventListener");
  const pauseRuntime = between("function pauseRuntime()", "function resumeRuntime()");
  const resumeRuntime = between("function resumeRuntime()", "function onVisibilityChange()");

  assert.match(ping, /context\.state !== "running"/);
  assert.match(ping, /schedulePing\(\);\s*return;/);
  assert.ok(
    ping.indexOf('context.state !== "running"') < ping.indexOf("context.createOscillator()"),
  );
  assert.match(siren, /context\.state !== "running"/);
  assert.match(siren, /scheduleDistantSiren\(\);\s*return;/);
  assert.ok(
    siren.indexOf('context.state !== "running"') < siren.indexOf("context.createOscillator()"),
  );

  assert.match(pauseRuntime, /paused = true;/);
  assert.match(pauseRuntime, /clock\.stop\(\)/);
  assert.match(resumeRuntime, /document\.hidden/);
  assert.match(resumeRuntime, /document\.hasFocus\?\.\(\) === false/);
  assert.match(resumeRuntime, /clock\.start\(\)/);
  assert.match(resumeRuntime, /ambient\?\.resume\(\)/);
  assert.match(frame, /if \(paused\) return;/);
  assert.ok(frame.indexOf("if (paused) return;") < frame.indexOf("elapsedRef.current += delta;"));
  assert.ok(frame.indexOf("if (paused) return;") < frame.indexOf("renderer.render(scene, camera);"));
});

test("river crossing is limited to the rendered bridge deck", () => {
  const collision = between("function isRiverBlocked", "function updateNearbyClue");

  assert.match(source, /const RIVER_MIN_X = BRIDGE\.riverMinX;/);
  assert.match(source, /const RIVER_MAX_X = BRIDGE\.riverMaxX;/);
  assert.match(source, /const BRIDGE_DECK_CENTER_Z = BRIDGE\.centerZ;/);
  assert.match(source, /const BRIDGE_DECK_DEPTH = BRIDGE\.deckDepth;/);
  assert.match(source, /const BRIDGE_SAFE_INSET = BRIDGE\.safeInset;/);
  assert.match(
    source,
    /const BRIDGE_CROSSING_MIN_Z =\s*BRIDGE_DECK_CENTER_Z - BRIDGE_DECK_DEPTH \/ 2 \+ BRIDGE_SAFE_INSET;/,
  );
  assert.match(
    source,
    /const BRIDGE_CROSSING_MAX_Z =\s*BRIDGE_DECK_CENTER_Z \+ BRIDGE_DECK_DEPTH \/ 2 - BRIDGE_SAFE_INSET;/,
  );
  assert.match(collision, /position\.z >= BRIDGE_CROSSING_MIN_Z/);
  assert.match(collision, /position\.z <= BRIDGE_CROSSING_MAX_Z/);
  assert.doesNotMatch(collision, /position\.z >= -9|position\.z <= 1/);
});

test("collected clue pickups no longer create invisible nearby prompts", () => {
  const nearby = between("function updateNearbyClue", "function frame()");

  assert.match(
    nearby,
    /const availableClues = CLUES\.filter\(\s*\(clue\) => !collectedRef\.current\.includes\(clue\.id\),?\s*\);/,
  );
  assert.match(nearby, /findNearbyClue\([\s\S]*availableClues/);
  assert.doesNotMatch(nearby, /findNearbyClue\([\s\S]*CLUES,/);
});

test("all modal overlays focus, trap tabs, restore focus, and isolate controls", () => {
  const modalHook = between("function useModalFocus", "function Hud");
  const clueReader = between("function ClueReader", "function Ending");
  const modalHookUses =
    source.match(/const dialogRef = useModalFocus\(initialFocusRef\)/g) ?? [];
  const dialogRefs = source.match(/ref=\{dialogRef\}/g) ?? [];
  const initialFocusRefs = source.match(/ref=\{initialFocusRef\}/g) ?? [];

  assert.match(source, /const FOCUSABLE_SELECTOR =/);
  assert.match(modalHook, /document\.activeElement/);
  assert.match(modalHook, /initialFocusRef\.current \?\? focusable\[0\] \?\? dialog/);
  assert.match(modalHook, /scrollContainerRef\?\.current/);
  assert.match(modalHook, /scrollContainer\.scrollTo\(\{ top: 0 \}\)/);
  assert.match(modalHook, /initialTarget\.focus\(\{ preventScroll: true \}\)/);
  assert.match(modalHook, /event\.key !== "Tab"/);
  assert.match(modalHook, /event\.shiftKey/);
  assert.match(modalHook, /currentFocusable\.includes\(activeElement\)/);
  assert.match(modalHook, /first\.focus\(\)/);
  assert.match(modalHook, /last\.focus\(\)/);
  assert.match(modalHook, /document\.addEventListener\("keydown", trapTabKey\)/);
  assert.match(modalHook, /document\.removeEventListener\("keydown", trapTabKey\)/);
  assert.match(modalHook, /previousFocus\?\.isConnected/);
  assert.match(modalHook, /previousFocus\.focus\(\)/);
  assert.equal(modalHookUses.length, 4);
  assert.equal(dialogRefs.length, 5);
  assert.equal(initialFocusRefs.length, 5);
  assert.match(clueReader, /const paperRef = useRef\(null\);/);
  assert.match(clueReader, /<div ref=\{paperRef\} className="clue-paper">/);
  assert.match(
    clueReader,
    /<h2 ref=\{initialFocusRef\} id="clue-reader-title" tabIndex=\{-1\}>/,
  );
  assert.match(clueReader, /useModalFocus\(initialFocusRef, paperRef\)/);
  assert.match(source, /const modalActive = phase !== "playing";/);
  assert.match(source, /inert=\{modalActive\}/);
  assert.match(source, /tabIndex=\{modalActive \? -1 : 0\}/);
});
