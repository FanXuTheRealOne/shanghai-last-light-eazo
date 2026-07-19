import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as THREE from "three";

import * as GAME_DATA from "../src/components/game/game-data.mjs";

const { BRIDGE, CLUES, LANDMARKS } = GAME_DATA;

const file = new URL("../src/components/game/scene-builders.js", import.meta.url);

async function loadSceneBuilders() {
  return import("../src/components/game/scene-builders.js");
}

function assertVector(vector, values) {
  assert.deepEqual(vector.toArray(), values);
}

function getLandmarkTop(landmark) {
  landmark.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(landmark).max.y;
}

function getLandmarkAncestor(object) {
  let current = object;
  while (current) {
    if (current.userData.landmark) return current;
    current = current.parent;
  }
  return null;
}

function collectResources(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material) materials.add(material);
    }
  });
  return [...geometries, ...materials];
}

test("scene builder defines the complete voxel Shanghai source contract", async () => {
  const source = await readFile(file, "utf8").catch(() => "");
  assert.match(source, /export function createShanghaiWorld/);
  assert.match(source, /export function animateShanghaiWorld/);
  for (const builder of [
    "buildOrientalPearl",
    "buildShanghaiTower",
    "buildJinMao",
    "buildBottleOpener",
    "buildBund",
    "buildCustomsHouse",
  ]) {
    assert.match(source, new RegExp(`function ${builder}`));
  }
  assert.match(source, /InstancedMesh/);
  assert.doesNotMatch(source, /GLTFLoader|TextureLoader|https?:\/\//);
});

test("scene uses crisp original 16px voxel textures and only block-built landmark geometry", async () => {
  const source = await readFile(file, "utf8");
  const { createPixelTexture, createShanghaiWorld } = await loadSceneBuilders();
  const texture = createPixelTexture("contract", [0x243018, 0x536b2d, 0x8c7044], 17);

  assert.ok(texture instanceof THREE.DataTexture);
  assert.equal(texture.image.width, 16);
  assert.equal(texture.image.height, 16);
  assert.equal(texture.magFilter, THREE.NearestFilter);
  assert.equal(texture.minFilter, THREE.NearestFilter);
  assert.equal(texture.generateMipmaps, false);
  assert.match(texture.name, /pixel-contract-16/);

  assert.doesNotMatch(
    source,
    /CylinderGeometry|SphereGeometry|CircleGeometry|OctahedronGeometry|ConeGeometry/,
    "Minecraft-style world geometry must stay cuboid or planar",
  );

  const world = createShanghaiWorld(new THREE.Scene());
  const terrain = world.root.getObjectByName("instanced-terrain-blocks");
  const roads = world.root.getObjectByName("instanced-road-blocks");
  const clouds = world.root.getObjectByName("voxel-clouds");
  const sun = world.root.getObjectByName("square-dusk-sun");
  assert.ok(terrain instanceof THREE.InstancedMesh);
  assert.ok(terrain.count >= 10_000);
  assert.ok(roads instanceof THREE.InstancedMesh);
  assert.ok(roads.count >= 1_000);
  assert.ok(clouds instanceof THREE.Group);
  assert.ok(clouds.children.length >= 8);
  assert.ok(sun instanceof THREE.Mesh);
  assert.equal(sun.geometry.type, "PlaneGeometry");
  assert.equal(sun.geometry.parameters.width, sun.geometry.parameters.height);

  const textureMaps = new Set();
  world.root.traverse((object) => {
    for (const objectMaterial of Array.isArray(object.material)
      ? object.material
      : [object.material]) {
      if (objectMaterial?.map) textureMaps.add(objectMaterial.map);
    }
  });
  assert.ok(textureMaps.size >= 12, "world should use a broad block texture palette");
  for (const map of textureMaps) {
    assert.equal(map.image.width, 16);
    assert.equal(map.image.height, 16);
    assert.equal(map.magFilter, THREE.NearestFilter);
    assert.equal(map.minFilter, THREE.NearestFilter);
    assert.equal(map.generateMipmaps, false);
  }

  const skyline = world.root.getObjectByName("skyline");
  for (const landmarkData of LANDMARKS) {
    const landmark = skyline.getObjectByName(landmarkData.id);
    landmark.traverse((object) => {
      if (object.isMesh || object.isInstancedMesh) {
        assert.equal(
          object.geometry.type,
          "BoxGeometry",
          `${landmarkData.label} must be assembled from cubic blocks`,
        );
      }
    });
  }

  texture.dispose();
  world.dispose();
});

test("scene builder constructs the required groups, landmarks, clues, and visible Bund east façade", async () => {
  const { createShanghaiWorld } = await loadSceneBuilders();
  const scene = new THREE.Scene();
  const world = createShanghaiWorld(scene);

  assert.equal(scene.children.includes(world.root), true);
  assert.deepEqual(
    world.root.children.map((group) => group.name),
    ["environment", "skyline", "props", "clues", "effects"],
  );

  const skyline = world.root.getObjectByName("skyline");
  for (const landmarkData of LANDMARKS) {
    const landmark = skyline.getObjectByName(landmarkData.id);
    assert.ok(landmark, `missing ${landmarkData.id}`);
    assert.equal(landmark.userData.landmark, landmarkData);
    assertVector(landmark.position, landmarkData.position);
    assert.ok(Math.abs(getLandmarkTop(landmark) - landmarkData.height) < 0.001);
  }

  assert.equal(world.clueObjects.length, CLUES.length);
  for (const [index, clue] of CLUES.entries()) {
    const marker = world.clueObjects[index];
    assert.equal(marker.name, `clue-${clue.id}`);
    assert.equal(marker.userData.clue, clue);
    assert.equal(marker.userData.clueId, clue.id);
    assertVector(marker.position, clue.position);
  }

  const bund = skyline.getObjectByName("bund");
  const windows = [];
  bund.traverse((object) => {
    if (object.name === "instanced-window-band") windows.push(object);
  });
  assert.equal(windows.length, 4);
  for (const band of windows) {
    assert.ok(band.geometry.parameters.width <= 0.2, "Bund window bands must be narrow on X");
    assert.ok(band.geometry.parameters.depth >= 0.5, "Bund window bands must be long on Z");
    assert.ok(
      band.geometry.parameters.depth > band.geometry.parameters.width,
      "Bund window bands must be longer on Z than X",
    );
    const matrix = new THREE.Matrix4();
    for (let index = 0; index < band.count; index += 1) {
      band.getMatrixAt(index, matrix);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix);
      assert.ok(position.x > 4, "Bund window bands must sit on the east X façade");
    }
  }

  world.dispose();
});

test("Lujiazui landmarks expose reference-specific voxel identity systems", async () => {
  const { createShanghaiWorld } = await loadSceneBuilders();
  const world = createShanghaiWorld(new THREE.Scene());
  const skyline = world.root.getObjectByName("skyline");

  const pearl = skyline.getObjectByName("oriental-pearl");
  const tripod = pearl.getObjectByName("pearl-tripod-legs");
  assert.ok(tripod instanceof THREE.Group);
  assert.equal(tripod.children.length, 3);
  for (const name of ["pearl-lower-orb", "pearl-main-orb", "pearl-upper-orb", "pearl-column-orbs"]) {
    assert.ok(pearl.getObjectByName(name), `missing ${name}`);
  }

  const tower = skyline.getObjectByName("shanghai-tower");
  const twist = tower.getObjectByName("shanghai-tower-twist-stages");
  const helix = tower.getObjectByName("shanghai-tower-helix");
  assert.ok(twist instanceof THREE.InstancedMesh);
  assert.equal(twist.count, 13);
  assert.ok(helix instanceof THREE.InstancedMesh);
  assert.ok(helix.count >= 13);

  const swfc = skyline.getObjectByName("swfc");
  const leftPylon = swfc.getObjectByName("swfc-left-pylon");
  const rightPylon = swfc.getObjectByName("swfc-right-pylon");
  const topBeam = swfc.getObjectByName("swfc-top-beam");
  assert.ok(leftPylon && rightPylon && topBeam);
  const openingWidth = rightPylon.position.x - leftPylon.position.x;
  assert.ok(openingWidth >= 4.5, "SWFC aperture must be true, wide negative space");
  assert.ok(topBeam.position.y > leftPylon.position.y);

  const jinMao = skyline.getObjectByName("jin-mao");
  const tiers = jinMao.getObjectByName("jinmao-tier-stack");
  assert.ok(tiers instanceof THREE.Group);
  assert.ok(tiers.children.length >= 8);
  assert.ok(jinMao.getObjectByName("jinmao-pointed-crown"));

  const secondary = skyline.getObjectByName("instanced-lujiazui-secondary-buildings");
  assert.ok(secondary instanceof THREE.InstancedMesh);
  assert.ok(secondary.count >= 24);
  assert.ok(world.root.getObjectByName("lujiazui-ring-road"));
  assert.ok(world.root.getObjectByName("lujiazui-podiums"));

  world.dispose();
});

test("world includes action-ready wandering NPCs and three emergency relays", async () => {
  const { createShanghaiWorld } = await loadSceneBuilders();
  const world = createShanghaiWorld(new THREE.Scene());

  assert.ok(Array.isArray(world.npcObjects));
  assert.ok(world.npcObjects.length >= 10);
  for (const npc of world.npcObjects) {
    assert.match(npc.name, /^survivor-npc-/);
    assert.ok(npc.userData.id);
    assert.ok(npc.userData.label);
    assert.ok(npc.userData.dialogue.length >= 2);
    assert.ok(npc.userData.route.length >= 3);
    for (const part of ["head", "torso", "left-arm", "right-arm", "left-leg", "right-leg"]) {
      assert.ok(npc.getObjectByName(part), `${npc.name} missing independent ${part} pivot`);
    }
  }

  assert.equal(world.relayObjects.length, 3);
  for (const relay of world.relayObjects) {
    assert.match(relay.name, /^emergency-relay-/);
    assert.ok(relay.userData.relayId);
    assert.equal(relay.userData.interactionType, "relay");
    assert.ok(relay.getObjectByName("relay-beacon"));
  }

  world.dispose();
});

test("canonical bridge-approach spawn has clear rays toward the Pudong landmark tops", async () => {
  const { BRIDGE, PLAYER_START, WORLD_BOUNDS } = GAME_DATA;
  assert.ok(PLAYER_START, "game data must define the canonical player spawn");
  assert.ok(BRIDGE, "game data must define the rendered bridge dimensions");
  assert.deepEqual(PLAYER_START.position, [-18, 1.62, -4]);
  assert.equal(PLAYER_START.yaw, Math.PI / 2);
  assert.equal(PLAYER_START.pitch, 0.14);

  const [spawnX, spawnY, spawnZ] = PLAYER_START.position;
  assert.ok(spawnX >= WORLD_BOUNDS.minX && spawnX <= WORLD_BOUNDS.maxX);
  assert.ok(spawnZ >= WORLD_BOUNDS.minZ && spawnZ <= WORLD_BOUNDS.maxZ);
  assert.ok(spawnX < BRIDGE.riverMinX, "spawn must remain on the west bank");
  assert.ok(
    spawnZ >= BRIDGE.centerZ - BRIDGE.deckDepth / 2 + BRIDGE.safeInset &&
      spawnZ <= BRIDGE.centerZ + BRIDGE.deckDepth / 2 - BRIDGE.safeInset,
    "spawn must align with the bridge approach",
  );

  const { createShanghaiWorld } = await loadSceneBuilders();
  const world = createShanghaiWorld(new THREE.Scene());
  world.root.updateWorldMatrix(true, true);
  const origin = new THREE.Vector3(spawnX, spawnY, spawnZ);

  for (const landmark of LANDMARKS.filter(({ id }) =>
    ["oriental-pearl", "shanghai-tower", "jin-mao", "swfc"].includes(id),
  )) {
    const target = new THREE.Vector3(
      landmark.position[0],
      landmark.height - 0.5,
      landmark.position[2],
    );
    const raycaster = new THREE.Raycaster(
      origin,
      target.clone().sub(origin).normalize(),
      0,
      origin.distanceTo(target) + 2,
    );
    const hits = raycaster
      .intersectObject(world.root, true)
      .filter(({ object }) => object.name !== "falling-ash");
    const firstLandmarkHit = hits
      .map(({ object }) => getLandmarkAncestor(object))
      .find(Boolean);

    assert.ok(firstLandmarkHit, `ray toward ${landmark.label} must hit the skyline`);
    assert.notEqual(
      firstLandmarkHit.name,
      "bund",
      `Bund must not occlude the opening view toward ${landmark.label}`,
    );
    assert.ok(
      hits.some(({ object }) => getLandmarkAncestor(object)?.name === landmark.id),
      `ray must reach ${landmark.label}`,
    );
  }

  world.dispose();
});

test("scene constructs the signed procedural street, riverbank, metro, storefront, and sky elements", async () => {
  const { createShanghaiWorld } = await loadSceneBuilders();
  const world = createShanghaiWorld(new THREE.Scene());
  const { root } = world;

  const gate = root.getObjectByName("nanjing-east-road-gate");
  assert.ok(gate, "南京东路入口 must be constructed");
  assert.equal(gate.userData.label, "南京东路入口");
  assert.ok(gate.position.x < BRIDGE.riverMinX, "南京东路入口 must be on the west side");
  assert.ok(gate.children.length >= 5, "南京东路入口 must read as a chunky sign structure");

  const streetlights = root.getObjectByName("streetlights");
  const poles = root.getObjectByName("instanced-streetlight-poles");
  const lamps = root.getObjectByName("instanced-streetlight-lamps");
  assert.ok(streetlights);
  assert.ok(poles instanceof THREE.InstancedMesh);
  assert.ok(lamps instanceof THREE.InstancedMesh);
  assert.ok(poles.count >= 16);
  assert.equal(lamps.count, poles.count);

  const westBank = root.getObjectByName("west-river-embankment");
  const eastBank = root.getObjectByName("east-river-embankment");
  assert.ok(westBank && eastBank, "both Huangpu embankments must be constructed");
  assert.ok(westBank.position.x < 0);
  assert.ok(eastBank.position.x > 0);

  const metroEntrance = root.getObjectByName("metro-entrance-near-clue");
  const metroClue = CLUES.find(({ id }) => id === "metro-02");
  assert.ok(metroEntrance);
  assert.ok(
    Math.hypot(
      metroEntrance.position.x - metroClue.position[0],
      metroEntrance.position.z - metroClue.position[2],
    ) <= 5,
    "metro entrance must be near the metro clue",
  );

  const storefronts = root.getObjectByName("west-storefront-row");
  assert.ok(storefronts);
  assert.ok(storefronts.position.x < BRIDGE.riverMinX);
  assert.ok(storefronts.children.length >= 6);

  const sky = root.getObjectByName("procedural-dusk-sky");
  assert.ok(sky instanceof THREE.Mesh);
  assert.ok(sky.material instanceof THREE.ShaderMaterial);
  assert.equal(sky.material.side, THREE.BackSide);
  assert.equal(sky.material.uniforms.horizonColor.value.getHex(), 0xe17842);
  assert.equal(sky.material.uniforms.zenithColor.value.getHex(), 0x24152f);
  assert.equal(sky.material.map == null, true);

  world.dispose();
});

test("scene animation remains finite and bounded after a large delta", async () => {
  const { animateShanghaiWorld, createShanghaiWorld } = await loadSceneBuilders();
  const world = createShanghaiWorld(new THREE.Scene());
  world.endingStartedAt = 1;

  animateShanghaiWorld(world, 100, 1e12);

  const positions = world.ash.geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    const offset = index * 3;
    assert.ok(Number.isFinite(positions.array[offset]));
    assert.ok(Number.isFinite(positions.array[offset + 1]));
    assert.ok(Number.isFinite(positions.array[offset + 2]));
    assert.ok(positions.array[offset] >= -92 && positions.array[offset] < 92);
    assert.ok(positions.array[offset + 1] >= 0.5 && positions.array[offset + 1] < 34.5);
  }
  for (const bird of world.birds.children) {
    assert.ok(Number.isFinite(bird.position.x));
    for (const wing of bird.children) assert.ok(Number.isFinite(wing.scale.y));
  }
  assert.ok(Number.isFinite(world.water.position.y));
  assert.ok(Number.isFinite(world.water.material.opacity));
  assert.ok(world.water.material.opacity >= 0.7 && world.water.material.opacity <= 0.82);
  const endingColor = new THREE.Color(0x8f1728);
  assert.ok(Math.abs(world.sun.material.color.r - endingColor.r) < 1e-12);
  assert.ok(Math.abs(world.sun.material.color.g - endingColor.g) < 1e-12);
  assert.ok(Math.abs(world.sun.material.color.b - endingColor.b) < 1e-12);

  world.dispose();
});

test("scene disposal is idempotent and disposes each unique resource once", async () => {
  const { createShanghaiWorld } = await loadSceneBuilders();
  const scene = new THREE.Scene();
  const world = createShanghaiWorld(scene);
  const resources = collectResources(world.root);
  const counts = new Map();

  for (const resource of resources) {
    const dispose = resource.dispose.bind(resource);
    resource.dispose = () => {
      counts.set(resource, (counts.get(resource) ?? 0) + 1);
      dispose();
    };
  }

  world.dispose();
  world.dispose();

  assert.equal(scene.children.includes(world.root), false);
  assert.equal(counts.size, resources.length);
  for (const count of counts.values()) assert.equal(count, 1);
});
