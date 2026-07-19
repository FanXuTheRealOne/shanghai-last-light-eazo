import assert from "node:assert/strict";
import test from "node:test";

const stateUrl = new URL("../src/components/game/game-state.mjs", import.meta.url);
const dataUrl = new URL("../src/components/game/game-data.mjs", import.meta.url);

async function load(url) {
  try {
    return await import(url);
  } catch {
    return null;
  }
}

test("game rules module exists", async () => {
  assert.ok(await load(stateUrl), "game-state module must exist");
});

test("game rules module exports its pure rule API", async () => {
  const game = await import(stateUrl);
  for (const name of [
    "getMoveDelta",
    "clampToWorld",
    "findNearbyClue",
    "collectClue",
    "hasCollectedAll",
  ]) {
    assert.equal(typeof game[name], "function", `${name} must be exported`);
  }
});

test("movement is normalized, yaw-aware, and speed-scaled", async () => {
  const game = await import(stateUrl);
  const delta = game.getMoveDelta({ forward: 1, right: 1 }, Math.PI / 2, 0.5, 8);
  assert.ok(Math.abs(Math.hypot(delta?.x, delta?.z) - 4) < 1e-9);
  assert.ok(delta.x > 0);
});

test("position remains inside world bounds", async () => {
  const game = await import(stateUrl);
  assert.deepEqual(
    game.clampToWorld(
      { x: 999, z: -999 },
      { minX: -80, maxX: 80, minZ: -70, maxZ: 70 },
    ),
    { x: 80, z: -70 },
  );
});

test("interaction selects the closest clue inside radius", async () => {
  const game = await import(stateUrl);
  const found = game.findNearbyClue(
    { x: 0, z: 0 },
    [
      { id: "far", position: [4, 0, 0] },
      { id: "near", position: [1, 0, 1] },
    ],
    2.5,
  );
  assert.equal(found?.id, "near");
});

test("collection is duplicate-safe and detects completion", async () => {
  const game = await import(stateUrl);
  const once = game.collectClue([], "paper-1");
  const twice = game.collectClue(once, "paper-1");
  assert.deepEqual(twice, ["paper-1"]);
  assert.equal(game.hasCollectedAll(twice, 1), true);
});

test("world data module exists", async () => {
  assert.ok(await load(dataUrl), "game-data module must exist");
});

test("world data contains the exact Shanghai landmarks and clues", async () => {
  const data = await import(dataUrl);
  assert.deepEqual(data.WORLD_BOUNDS, {
    minX: -92,
    maxX: 92,
    minZ: -82,
    maxZ: 82,
  });
  assert.deepEqual(data.LANDMARKS, [
    { id: "oriental-pearl", label: "东方明珠", position: [30, 0, -18], height: 48 },
    { id: "shanghai-tower", label: "上海中心", position: [59, 0, 9], height: 62 },
    { id: "jin-mao", label: "金茂大厦", position: [49, 0, 17], height: 45 },
    { id: "swfc", label: "上海环球金融中心", position: [50, 0, -4], height: 50 },
    { id: "bund", label: "外滩建筑群", position: [-35, 0, -8], height: 16 },
    { id: "customs-house", label: "海关大楼", position: [-48, 0, 10], height: 24 },
  ]);
  assert.deepEqual(data.CLUES, [
    {
      id: "paper-01",
      kind: "报纸",
      position: [-56, 1, -32],
      kicker: "《申城晚报》· 号外",
      title: "黄昏没有结束",
      date: "2037年10月17日 18:42",
      body: "气象台确认，太阳已在地平线上停留四小时。专家称这不是日食。市民被要求留在室内，关闭所有朝西的窗户。",
    },
    {
      id: "metro-02",
      kind: "地铁告示",
      position: [-42, 1, 28],
      kicker: "上海地铁紧急通告",
      title: "全线停止运营",
      date: "2037年10月17日 20:10",
      body: "因不明电磁干扰，所有列车已失去调度信号。请勿进入隧道。最后一班二号线列车未能抵达陆家嘴站。",
    },
    {
      id: "radio-03",
      kind: "录音带",
      position: [-20, 1, -4],
      kicker: "FM 105.7 录音",
      title: "不要回答江上的呼叫",
      date: "2037年10月17日 21:03",
      body: "江面出现了第二组灯光，它们逆流移动，却没有船体。任何听见自己名字的人都不要回应。重复，不要回应。",
    },
    {
      id: "paper-04",
      kind: "报纸",
      position: [17, 1, 36],
      kicker: "浦东观察·最终版",
      title: "城市通讯彻底中断",
      date: "2037年10月17日 22:26",
      body: "手机、卫星和有线网络同时失效。外滩钟声在没有供电的情况下连续敲响十三次，随后整座城市陷入静默。",
    },
    {
      id: "notice-05",
      kind: "疏散令",
      position: [32, 1, -26],
      kicker: "静安应急指挥部",
      title: "撤离点改至陆家嘴",
      date: "2037年10月17日 23:40",
      body: "原避难区域已经失联。幸存者请沿黄浦江向东移动，不要进入没有影子的建筑，不要跟随远处的人形。",
    },
    {
      id: "radio-06",
      kind: "录音带",
      position: [54, 1, 12],
      kicker: "东方明珠维护频道",
      title: "最后的值班员",
      date: "2037年10月18日 00:11",
      body: "塔下没有人。整座城市像在等一句话。我看见上海中心顶部亮起红灯，可供电系统两小时前就停了。",
    },
    {
      id: "signal-07",
      kind: "未知信号",
      position: [44, 1, -4],
      kicker: "来源：上海中心",
      title: "余晖协议",
      date: "时间戳损坏",
      body: "如果你听见这段广播，说明城市仍记得你。黄昏不是天象，而是一扇门。它已经借上海的灯光学会了如何打开。",
    },
  ]);
});
