import assert from "node:assert/strict";
import test from "node:test";

const rulesUrl = new URL("../src/components/game/runtime-rules.mjs", import.meta.url);

async function loadRules() {
  const rules = await import(rulesUrl).catch(() => null);
  assert.ok(rules, "runtime-rules module must exist");
  return rules;
}

const capabilityCases = [
  {
    name: "fine mouse desktop keeps pointer lock and the desktop pixel cap",
    input: {
      primaryCoarse: false,
      anyFine: true,
      hoverNone: false,
      maxTouchPoints: 0,
    },
    expected: {
      pointerLockEnabled: true,
      showTouchControls: false,
      pixelRatioCap: 1.5,
    },
  },
  {
    name: "pure coarse touch disables pointer lock and uses touch rendering",
    input: {
      primaryCoarse: true,
      anyFine: false,
      hoverNone: true,
      maxTouchPoints: 5,
    },
    expected: {
      pointerLockEnabled: false,
      showTouchControls: true,
      pixelRatioCap: 1,
    },
  },
  {
    name: "fine-primary touch hybrid keeps desktop controls",
    input: {
      primaryCoarse: false,
      anyFine: true,
      hoverNone: false,
      maxTouchPoints: 10,
    },
    expected: {
      pointerLockEnabled: true,
      showTouchControls: false,
      pixelRatioCap: 1.5,
    },
  },
  {
    name: "coarse-primary hybrid exposes touch controls and pointer lock",
    input: {
      primaryCoarse: true,
      anyFine: true,
      hoverNone: true,
      maxTouchPoints: 10,
    },
    expected: {
      pointerLockEnabled: true,
      showTouchControls: true,
      pixelRatioCap: 1,
    },
  },
];

for (const { name, input, expected } of capabilityCases) {
  test(name, async () => {
    const { getControlCapabilities } = await loadRules();
    assert.equal(typeof getControlCapabilities, "function");
    assert.deepEqual(getControlCapabilities(input), expected);
  });
}
