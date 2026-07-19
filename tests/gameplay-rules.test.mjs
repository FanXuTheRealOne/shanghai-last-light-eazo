import assert from "node:assert/strict";
import test from "node:test";

const rulesUrl = new URL("../src/components/game/gameplay-rules.mjs", import.meta.url);

async function loadRules() {
  return import(rulesUrl);
}

test("hotbar selection supports number keys and mouse-wheel wrapping", async () => {
  const rules = await loadRules();

  assert.equal(rules.selectHotbarByKey(4, "Digit1", 9), 0);
  assert.equal(rules.selectHotbarByKey(0, "Digit9", 9), 8);
  assert.equal(rules.selectHotbarByKey(3, "KeyW", 9), 3);
  assert.equal(rules.cycleHotbar(8, 1, 9), 0);
  assert.equal(rules.cycleHotbar(0, -1, 9), 8);
});

test("nearest-target guidance skips completed targets and reports distance", async () => {
  const rules = await loadRules();
  const targets = [
    { id: "done", position: [1, 0, 0] },
    { id: "near", position: [3, 0, 4] },
    { id: "far", position: [20, 0, 0] },
  ];

  const nearest = rules.findNearestTarget({ x: 0, z: 0 }, targets, ["done"]);
  assert.equal(nearest.target.id, "near");
  assert.equal(nearest.distance, 5);
  assert.deepEqual(nearest.direction, { x: 0.6, z: 0.8 });
  assert.equal(rules.findNearestTarget({ x: 0, z: 0 }, targets, targets.map(({ id }) => id)), null);
});

test("relay activation is duplicate-safe and completion-aware", async () => {
  const rules = await loadRules();
  const once = rules.activateRelay([], "relay-pearl");
  const twice = rules.activateRelay(once, "relay-pearl");

  assert.deepEqual(once, ["relay-pearl"]);
  assert.strictEqual(twice, once);
  assert.equal(rules.hasActivatedAllRelays(["a", "b", "c"], 3), true);
});

test("NPC route stepping reaches waypoints and loops without non-finite positions", async () => {
  const rules = await loadRules();
  const route = [[0, 0], [2, 0], [2, 2]];
  let state = { x: 0, z: 0, waypointIndex: 1 };

  state = rules.advanceNpcRoute(state, route, 1, 1);
  assert.deepEqual(state, { x: 1, z: 0, waypointIndex: 1, moving: true });
  state = rules.advanceNpcRoute(state, route, 2, 1);
  assert.equal(state.x, 2);
  assert.equal(state.z, 0);
  assert.equal(state.waypointIndex, 2);
  assert.equal(state.moving, true);
  assert.ok(Number.isFinite(state.x) && Number.isFinite(state.z));
});

test("generic nearby interaction chooses the closest clue NPC or relay", async () => {
  const rules = await loadRules();
  const found = rules.findNearbyEntity(
    { x: 0, z: 0 },
    [
      { id: "npc-far", position: [3, 0, 0], interactionType: "npc" },
      { id: "relay-near", position: [1, 0, 1], interactionType: "relay" },
    ],
    3.5,
  );

  assert.equal(found.entity.id, "relay-near");
  assert.ok(found.distance < 1.5);
});
