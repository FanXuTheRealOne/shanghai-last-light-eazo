import * as THREE from "three";

import {
  BRIDGE,
  CLUES,
  LANDMARKS,
  NPCS,
  PLAYER_START,
  SIGNAL_RELAYS,
  WORLD_BOUNDS,
} from "./game-data.mjs";
import { advanceNpcRoute } from "./gameplay-rules.mjs";

const TEXTURE_SIZE = 16;
const DUSK_SUN_COLOR = new THREE.Color(0xf47d37);
const ENDING_SUN_COLOR = new THREE.Color(0x8f1728);

function channel(hex, shift) {
  return (hex >> shift) & 0xff;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function selectPixelColor(name, palette, x, y, random) {
  if (name.includes("brick")) {
    const mortar = y % 5 === 0 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 0;
    return mortar ? palette.at(-1) : palette[(x + y + Math.floor(random() * 2)) % Math.max(1, palette.length - 1)];
  }
  if (name.includes("glass") || name.includes("window")) {
    const lit = (x + y * 3) % 11 === 0 || (x % 5 === 1 && y % 6 === 2);
    return lit ? palette.at(-1) : palette[(x + Math.floor(y / 3)) % Math.max(1, palette.length - 1)];
  }
  if (name.includes("water")) {
    const stripe = (y + Math.floor(x / 4)) % 5 === 0;
    return palette[stripe ? Math.min(1, palette.length - 1) : Math.floor(random() * palette.length)];
  }
  if (name.includes("road")) {
    const aggregate = (x * 7 + y * 11) % 17 === 0;
    return palette[aggregate ? palette.length - 1 : Math.floor(random() * Math.max(1, palette.length - 1))];
  }
  if (name.includes("wood")) {
    const grain = (x + Math.floor(Math.sin(y) * 2)) % 5 === 0;
    return palette[grain ? palette.length - 1 : Math.floor(random() * Math.max(1, palette.length - 1))];
  }
  if (name.includes("paper")) {
    const ink = y > 4 && y < 13 && x > 2 && x < 13 && (y + x * 2) % 4 === 0;
    return ink ? palette.at(-1) : palette[Math.floor(random() * Math.max(1, palette.length - 1))];
  }
  if (name.includes("cobble")) {
    const seam = x % 5 === 0 || y % 5 === 0 || (x + y) % 13 === 0;
    return seam ? palette[0] : palette[1 + Math.floor(random() * Math.max(1, palette.length - 1))];
  }
  return palette[Math.floor(random() * palette.length)];
}

export function createPixelTexture(name, palette, seed = 1) {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  const random = seededRandom(seed);

  for (let y = 0; y < TEXTURE_SIZE; y += 1) {
    for (let x = 0; x < TEXTURE_SIZE; x += 1) {
      const color = selectPixelColor(name, palette, x, y, random);
      const offset = (y * TEXTURE_SIZE + x) * 4;
      data[offset] = channel(color, 16);
      data[offset + 1] = channel(color, 8);
      data[offset + 2] = channel(color, 0);
      data[offset + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(
    data,
    TEXTURE_SIZE,
    TEXTURE_SIZE,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  texture.name = `pixel-${name}-16`;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function blockMaterial(name, palette, seed, options = {}) {
  const map = createPixelTexture(name, palette, seed);
  const MaterialClass = options.unlit ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  const parameters = {
    map,
    color: options.color ?? 0xffffff,
    fog: options.fog ?? true,
    opacity: options.opacity ?? 1,
    transparent: options.transparent ?? false,
  };
  if (!options.unlit) parameters.flatShading = true;
  const material = new MaterialClass(parameters);
  material.name = `block-${name}`;
  return material;
}

function createSurfaces() {
  return {
    grass: blockMaterial("dry-grass", [0x4c542b, 0x68713a, 0x7c7841, 0x30361f], 4),
    dirt: blockMaterial("dirt", [0x5a3e2b, 0x704d32, 0x825a39, 0x3d2c22], 5),
    road: blockMaterial("road-asphalt", [0x25262a, 0x303136, 0x3c3b3d, 0x17181b], 6),
    roadLine: blockMaterial("road-line", [0xa68a45, 0xc5a95d, 0x806b38], 7),
    cobble: blockMaterial("cobble", [0x3c3a39, 0x6d6862, 0x817970, 0x514e4a], 8),
    stone: blockMaterial("stone", [0x696560, 0x7c756d, 0x8c8377, 0x504d4a], 9),
    darkStone: blockMaterial("dark-stone", [0x343337, 0x424146, 0x535057], 10),
    concrete: blockMaterial("concrete", [0x77736c, 0x8c867b, 0x625f5a, 0x9a8e7e], 11),
    brick: blockMaterial("brick", [0x5c322d, 0x794039, 0x914b3e, 0x342827], 12),
    pearl: blockMaterial("pearl-red", [0x7a2937, 0xa23c4c, 0x5d2530, 0xc05a58], 13),
    towerGlass: blockMaterial("tower-glass", [0x263f47, 0x315661, 0x436d73, 0xc17a43], 14),
    darkGlass: blockMaterial("dark-glass", [0x1d2b31, 0x28383d, 0x34464a, 0x9f6339], 15),
    warmWindow: blockMaterial("warm-window", [0x5f392a, 0x885033, 0xba6b37, 0xe39a4c], 16, { unlit: true }),
    metal: blockMaterial("rust-metal", [0x41474a, 0x555b5c, 0x70473a, 0x2a2d2f], 17),
    rust: blockMaterial("rust", [0x6c3527, 0x8d4930, 0xa85a35, 0x402821], 18),
    wood: blockMaterial("dead-wood", [0x30251f, 0x49342a, 0x5d3f2f, 0x201b19], 19),
    bus: blockMaterial("bus-rust", [0x70402d, 0x8f5536, 0x513126, 0xac6c3d], 20),
    tire: blockMaterial("tire", [0x111216, 0x1b1c20, 0x27272b], 21),
    sign: blockMaterial("warning-sign", [0x833620, 0xb04b28, 0xd37b39, 0x4b2923], 22, { unlit: true }),
    paper: blockMaterial("paper-clue", [0xd4be86, 0xe4cf98, 0xb19a69, 0x372b26], 23, { unlit: true }),
    radio: blockMaterial("radio", [0x24252a, 0x3c3c3f, 0x555156, 0xd17636], 24),
    clueGlow: blockMaterial("clue-glow", [0xc5662e, 0xe49345, 0xffbd61], 25, { unlit: true }),
    water: blockMaterial("river-water", [0x122a34, 0x173844, 0x24505a, 0x8b583e], 26, { opacity: 0.86, transparent: true }),
    cloud: blockMaterial("ash-cloud", [0x453b42, 0x55454a, 0x665158], 27, { unlit: true, fog: false }),
    sun: blockMaterial("square-sun", [0xf47d37, 0xff9b45, 0xe35d31, 0xffb04f], 28, { unlit: true, fog: false }),
    npcSkin: blockMaterial("npc-skin", [0x8f5c43, 0xb97854, 0xd69a70, 0x644033], 29),
    npcHair: blockMaterial("npc-hair", [0x17151a, 0x2d2426, 0x4a3430], 30),
    npcBlue: blockMaterial("npc-blue-cloth", [0x25384b, 0x35516a, 0x56718a, 0x1b2735], 31),
    npcOchre: blockMaterial("npc-ochre-cloth", [0x735331, 0x987044, 0xb68a53, 0x493722], 32),
    npcGreen: blockMaterial("npc-green-cloth", [0x324637, 0x48634c, 0x67815d, 0x233127], 33),
    npcRed: blockMaterial("npc-red-cloth", [0x6d2d30, 0x93413f, 0xb45b4c, 0x442226], 34),
    relay: blockMaterial("relay-housing", [0x2b3033, 0x464e50, 0x686f6c, 0x8c4b32], 35),
    relayActive: blockMaterial("relay-active", [0xc6442f, 0xf06e3d, 0xffa04c], 36, { unlit: true }),
    flare: blockMaterial("signal-flare", [0xd33a2d, 0xff6b3f, 0xffc06b], 37, { unlit: true }),
  };
}

function box(parent, size, position, surface, options = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), surface);
  mesh.position.set(...position);
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.name) mesh.name = options.name;
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

function instancedBoxes(parent, name, transforms, surface, baseSize = [1, 1, 1]) {
  const geometry = new THREE.BoxGeometry(...baseSize);
  const mesh = new THREE.InstancedMesh(geometry, surface, transforms.length);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);

  transforms.forEach((transform, index) => {
    const [x, y, z, sx = 1, sy = 1, sz = 1, rotation = 0] = transform;
    position.set(x, y, z);
    scale.set(sx, sy, sz);
    quaternion.setFromAxisAngle(yAxis, rotation);
    matrix.compose(position, quaternion, scale);
    mesh.setMatrixAt(index, matrix);
  });
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.needsUpdate = true;
  parent.add(mesh);
  return mesh;
}

function landmarkGroup(landmark) {
  const group = new THREE.Group();
  group.name = landmark.id;
  group.position.set(...landmark.position);
  group.userData.landmark = landmark;
  group.userData.height = landmark.height;
  return group;
}

function voxelPearl(parent, name, y, radius, surface) {
  const pearl = new THREE.Group();
  pearl.name = name;
  const layerHeight = Math.max(0.72, radius * 0.3);
  const widths = [radius * 1.2, radius * 1.72, radius * 2, radius * 1.72, radius * 1.2];
  widths.forEach((width, index) => {
    box(
      pearl,
      [width, layerHeight, width],
      [0, (index - 2) * layerHeight, 0],
      surface,
      { name: `${name}-layer-${index + 1}` },
    );
  });
  pearl.position.y = y;
  parent.add(pearl);
  return pearl;
}

function buildPearlTripod(group, surfaces) {
  const tripod = new THREE.Group();
  tripod.name = "pearl-tripod-legs";
  const feet = [
    [-3.5, -2.5],
    [-3.5, 2.5],
    [3.5, 0],
  ];
  feet.forEach(([footX, footZ], legIndex) => {
    const leg = new THREE.Group();
    leg.name = `pearl-tripod-foot-${legIndex + 1}`;
    for (let step = 0; step < 4; step += 1) {
      const t = step / 3;
      box(
        leg,
        [1.05, 2.35, 1.05],
        [THREE.MathUtils.lerp(footX, 0, t), 1.15 + step * 2.05, THREE.MathUtils.lerp(footZ, 0, t)],
        surfaces.concrete,
        { name: `pearl-leg-block-${legIndex + 1}-${step + 1}` },
      );
    }
    tripod.add(leg);
  });
  group.add(tripod);
  return tripod;
}

function buildOrientalPearl(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const height = landmark.height;
  buildPearlTripod(group, surfaces);
  box(group, [8.8, 1.1, 8.8], [0, 8.35, 0], surfaces.metal, { name: "pearl-lower-deck" });
  box(group, [1.35, 35, 1.35], [0, 25.5, 0], surfaces.concrete, { name: "pearl-central-column" });
  voxelPearl(group, "pearl-lower-orb", 10.4, 3.15, surfaces.pearl);
  voxelPearl(group, "pearl-main-orb", 23, 4.8, surfaces.pearl);
  const columnOrbs = new THREE.Group();
  columnOrbs.name = "pearl-column-orbs";
  for (const y of [29.6, 32.2, 34.7]) {
    voxelPearl(columnOrbs, `pearl-column-orb-${y}`, y, 1.05, surfaces.pearl);
  }
  group.add(columnOrbs);
  voxelPearl(group, "pearl-upper-orb", 38, 2.55, surfaces.pearl);
  box(group, [1.5, 3.2, 1.5], [0, 42.2, 0], surfaces.pearl, { name: "pearl-upper-cabin" });
  box(group, [0.82, 4.2, 0.82], [0, 45.1, 0], surfaces.metal, { name: "pearl-antenna-lower" });
  box(group, [0.42, 1.6, 0.42], [0, height - 0.8, 0], surfaces.relayActive, { name: "pearl-antenna-beacon" });
  return group;
}

function buildShanghaiTower(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const levelHeight = landmark.height / 13;
  const stages = [];
  const helix = [];
  for (let index = 0; index < 13; index += 1) {
    const progress = index / 12;
    const width = THREE.MathUtils.lerp(10.2, 4.25, progress);
    const angle = index * 0.105;
    const offset = progress * 0.72;
    stages.push([
      Math.cos(angle) * offset,
      index * levelHeight + levelHeight / 2,
      Math.sin(angle) * offset,
      width,
      levelHeight,
      width * 0.84,
      angle,
    ]);
    for (let band = 0; band < 2; band += 1) {
      const helixProgress = (index * 2 + band) / 25;
      const helixAngle = helixProgress * Math.PI * 3.25 + 0.35;
      const helixRadius = THREE.MathUtils.lerp(5.25, 2.1, helixProgress);
      helix.push([
        Math.cos(helixAngle) * helixRadius,
        helixProgress * (landmark.height - 1.2) + 0.6,
        Math.sin(helixAngle) * helixRadius,
        0.75,
        0.42,
        0.75,
        helixAngle,
      ]);
    }
  }
  instancedBoxes(group, "shanghai-tower-twist-stages", stages, surfaces.towerGlass);
  const ribbon = instancedBoxes(group, "shanghai-tower-helix", helix, surfaces.warmWindow);
  ribbon.castShadow = false;
  box(group, [2.5, 1.2, 2.5], [0, landmark.height - 0.6, 0], surfaces.darkGlass, { name: "shanghai-tower-crown" });
  return group;
}

function buildJinMao(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const tierStack = new THREE.Group();
  tierStack.name = "jinmao-tier-stack";
  const tierTop = landmark.height * 0.78;
  const tierHeight = tierTop / 8;
  for (let index = 0; index < 8; index += 1) {
    const width = 8.8 - index * 0.58;
    const tier = box(
      tierStack,
      [width, tierHeight, width],
      [0, index * tierHeight + tierHeight / 2, 0],
      index % 2 === 0 ? surfaces.darkGlass : surfaces.metal,
      { name: `jinmao-tier-${index + 1}` },
    );
    tier.userData.tier = index + 1;
  }
  group.add(tierStack);

  const crown = new THREE.Group();
  crown.name = "jinmao-pointed-crown";
  let baseY = tierTop;
  const crownBlocks = [[4.1, 3], [3.35, 2.4], [2.55, 1.8], [1.7, 1.2], [0.72, 1.5]];
  crownBlocks.forEach(([width, blockHeight], index) => {
    box(crown, [width, blockHeight, width], [0, baseY + blockHeight / 2, 0], surfaces.metal, { name: `jinmao-crown-step-${index + 1}` });
    baseY += blockHeight;
  });
  group.add(crown);
  return group;
}

function buildBottleOpener(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const height = landmark.height;
  const bodyTop = height * 0.8;
  const levelHeight = bodyTop / 10;
  for (let index = 0; index < 10; index += 1) {
    box(
      group,
      [9.2 - index * 0.25, levelHeight, 6.2 - index * 0.12],
      [0, index * levelHeight + levelHeight / 2, 0],
      index % 3 === 2 ? surfaces.darkGlass : surfaces.towerGlass,
      { name: `swfc-body-stage-${index + 1}` },
    );
  }
  const pylonHeight = height - bodyTop - 1.5;
  const pylonY = bodyTop + pylonHeight / 2;
  box(group, [1.65, pylonHeight, 5.1], [-2.8, pylonY, 0], surfaces.towerGlass, { name: "swfc-left-pylon" });
  box(group, [1.65, pylonHeight, 5.1], [2.8, pylonY, 0], surfaces.towerGlass, { name: "swfc-right-pylon" });
  box(group, [7.25, 1.5, 5.1], [0, height - 0.75, 0], surfaces.metal, { name: "swfc-top-beam" });
  return group;
}

function windowBand(parent, count, width, y, z, surface, inset = 0) {
  const transforms = [];
  const spacing = count > 1 ? (width * 0.78) / (count - 1) : 0;
  for (let index = 0; index < count; index += 1) {
    transforms.push([inset, y, z + (index - (count - 1) / 2) * spacing]);
  }
  return instancedBoxes(parent, "instanced-window-band", transforms, surface, [0.12, 0.48, width]);
}

function buildBund(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const height = landmark.height;
  box(group, [8, height * 0.7, 27], [0, height * 0.35, 0], surfaces.stone);
  box(group, [8.8, height * 0.08, 27.8], [0, height * 0.74, 0], surfaces.darkStone);
  box(group, [7.5, height * 0.14, 26.2], [0, height * 0.85, 0], surfaces.brick);
  box(group, [8.4, height * 0.08, 27.2], [0, height * 0.96, 0], surfaces.darkStone);
  const columns = Array.from({ length: 12 }, (_, index) => [4.15, height * 0.4, -12.2 + index * 2.22]);
  instancedBoxes(group, "bund-colonnade", columns, surfaces.concrete, [0.55, height * 0.46, 0.55]);
  for (const z of [-9, -3, 3, 9]) windowBand(group, 3, 0.62, height * 0.57, z, surfaces.warmWindow, 4.07);
  return group;
}

function buildCustomsHouse(landmark, surfaces) {
  const group = landmarkGroup(landmark);
  const height = landmark.height;
  box(group, [10, height * 0.36, 12], [0, height * 0.18, 0], surfaces.stone);
  box(group, [10.8, height * 0.05, 12.8], [0, height * 0.385, 0], surfaces.darkStone);
  box(group, [6.2, height * 0.25, 6.2], [0, height * 0.535, 0], surfaces.brick);
  box(group, [6.8, height * 0.045, 6.8], [0, height * 0.6825, 0], surfaces.darkStone);
  box(group, [4.6, height * 0.23, 4.6], [0, height * 0.8175, 0], surfaces.stone);
  box(group, [2.8, height * 0.08, 2.8], [0, height * 0.96, 0], surfaces.darkStone);
  for (const [x, z] of [[0, 2.33], [2.33, 0]]) {
    box(group, [x === 0 ? 1.9 : 0.12, 1.9, x === 0 ? 0.12 : 1.9], [x, height * 0.82, z], surfaces.paper);
  }
  return group;
}

function makeInstancedBuildings(parent, footprints, surface, name) {
  const transforms = footprints.map(([x, z, width, depth, height, rotation = 0]) => [x, height / 2, z, width, height, depth, rotation]);
  return instancedBoxes(parent, name, transforms, surface);
}

function addLujiazuiDistrict(skyline, surfaces) {
  const secondaryFootprints = [
    [20, -48, 8, 8, 17], [31, -45, 7, 9, 21], [43, -43, 9, 8, 25],
    [57, -43, 8, 8, 19], [70, -42, 9, 10, 23], [78, -29, 8, 9, 18],
    [18, -34, 7, 8, 14], [39, -31, 6, 7, 20], [51, -31, 7, 8, 16],
    [64, -29, 8, 8, 27], [76, -17, 7, 7, 21], [18, -13, 6, 9, 15],
    [42, -16, 7, 7, 18], [62, -12, 6, 8, 24], [73, -4, 9, 8, 17],
    [18, 2, 7, 8, 20], [35, 8, 8, 7, 16], [69, 10, 8, 9, 22],
    [78, 17, 7, 8, 18], [18, 19, 8, 8, 14], [31, 22, 7, 7, 19],
    [40, 31, 9, 8, 24], [54, 34, 7, 7, 18], [67, 31, 9, 10, 26],
    [79, 37, 8, 8, 16], [21, 42, 9, 9, 17], [34, 48, 7, 8, 22],
    [50, 48, 10, 8, 19], [64, 48, 8, 9, 23], [78, 53, 9, 9, 15],
  ];
  const secondary = makeInstancedBuildings(
    skyline,
    secondaryFootprints,
    surfaces.darkGlass,
    "instanced-lujiazui-secondary-buildings",
  );
  secondary.userData.district = "lujiazui";

  const podiums = new THREE.Group();
  podiums.name = "lujiazui-podiums";
  const podiumFootprints = [
    [21, -22, 7, 11, 4], [32, -9, 9, 8, 5], [39, 18, 8, 7, 4],
    [57, 22, 9, 8, 5], [69, -20, 8, 9, 4], [73, 26, 10, 8, 5],
    [26, 35, 8, 7, 4], [57, -35, 10, 7, 5], [45, -24, 7, 6, 4],
    [64, 2, 6, 9, 5], [29, 6, 7, 8, 4], [44, 42, 10, 7, 4],
  ];
  makeInstancedBuildings(podiums, podiumFootprints, surfaces.stone, "instanced-lujiazui-podium-blocks");
  skyline.add(podiums);

  const ringRoad = new THREE.Group();
  ringRoad.name = "lujiazui-ring-road";
  box(ringRoad, [53, 0.18, 4.2], [49.5, 0.1, -38], surfaces.road, { name: "ring-road-north", castShadow: false });
  box(ringRoad, [53, 0.18, 4.2], [49.5, 0.1, 38], surfaces.road, { name: "ring-road-south", castShadow: false });
  box(ringRoad, [4.2, 0.18, 72], [23, 0.1, 0], surfaces.road, { name: "ring-road-west", castShadow: false });
  box(ringRoad, [4.2, 0.18, 72], [76, 0.1, 0], surfaces.road, { name: "ring-road-east", castShadow: false });
  const laneMarks = [];
  for (let x = 27; x <= 72; x += 5) {
    laneMarks.push([x, 0.21, -38, 2.3, 0.06, 0.24]);
    laneMarks.push([x, 0.21, 38, 2.3, 0.06, 0.24]);
  }
  for (let z = -33; z <= 33; z += 5) {
    laneMarks.push([23, 0.21, z, 0.24, 0.06, 2.3]);
    laneMarks.push([76, 0.21, z, 0.24, 0.06, 2.3]);
  }
  instancedBoxes(ringRoad, "instanced-lujiazui-ring-road-marks", laneMarks, surfaces.roadLine);
  skyline.add(ringRoad);

  const promenade = new THREE.Group();
  promenade.name = "lujiazui-riverfront-promenade";
  box(promenade, [6.2, 0.28, 124], [15.2, 0.14, 0], surfaces.cobble, { name: "promenade-deck", castShadow: false });
  const lampBlocks = [];
  const treeBlocks = [];
  for (let z = -56; z <= 56; z += 8) {
    lampBlocks.push([17.4, 2.1, z]);
    treeBlocks.push([14.2, 1.1, z + 3.5]);
  }
  instancedBoxes(promenade, "instanced-pudong-promenade-lamps", lampBlocks, surfaces.metal, [0.22, 4.2, 0.22]);
  instancedBoxes(promenade, "instanced-pudong-park-trees", treeBlocks, surfaces.wood, [0.65, 2.2, 0.65]);
  skyline.add(promenade);
}

function addTerrain(environment, surfaces) {
  const terrainBlocks = [];
  const roadBlocks = [];
  const riverMin = Math.floor(BRIDGE.riverMinX);
  const riverMax = Math.ceil(BRIDGE.riverMaxX);

  for (let x = WORLD_BOUNDS.minX; x <= WORLD_BOUNDS.maxX; x += 1) {
    for (let z = WORLD_BOUNDS.minZ; z <= WORLD_BOUNDS.maxZ; z += 1) {
      if (x >= riverMin && x <= riverMax) continue;
      const road = Math.abs(x + 24) <= 5 || Math.abs(x - 24) <= 5;
      (road ? roadBlocks : terrainBlocks).push([x, -0.5, z]);
    }
  }

  const terrain = instancedBoxes(environment, "instanced-terrain-blocks", terrainBlocks, surfaces.grass);
  const roads = instancedBoxes(environment, "instanced-road-blocks", roadBlocks, surfaces.road);
  terrain.castShadow = false;
  roads.castShadow = false;

  const stripeTransforms = [];
  for (const x of [-24, 24]) {
    for (let z = WORLD_BOUNDS.minZ; z <= WORLD_BOUNDS.maxZ; z += 4) {
      stripeTransforms.push([x, 0.035, z, 0.18, 0.06, 2]);
    }
  }
  instancedBoxes(environment, "instanced-road-lines", stripeTransforms, surfaces.roadLine).castShadow = false;

  const water = box(
    environment,
    [BRIDGE.riverMaxX - BRIDGE.riverMinX, 0.32, 166],
    [0, -0.28, 0],
    surfaces.water,
    { name: "huangpu-river", castShadow: false },
  );
  water.userData.baseY = water.position.y;

  box(environment, [1, 1.2, 164], [BRIDGE.riverMinX + 0.5, 0.1, 0], surfaces.cobble, { name: "west-river-embankment" });
  box(environment, [1, 1.2, 164], [BRIDGE.riverMaxX - 0.5, 0.1, 0], surfaces.cobble, { name: "east-river-embankment" });

  const bridge = new THREE.Group();
  bridge.name = "damaged-walkable-bridge";
  bridge.position.z = BRIDGE.centerZ;
  const bridgeWidth = BRIDGE.riverMaxX - BRIDGE.riverMinX + 2;
  box(bridge, [bridgeWidth, 0.7, BRIDGE.deckDepth], [0, -0.35, 0], surfaces.cobble);
  const deckBlocks = [];
  for (let x = -12; x <= 12; x += 2) deckBlocks.push([x, 0.04, 0, 1.6, 0.08, 4.8]);
  instancedBoxes(bridge, "bridge-deck-blocks", deckBlocks, surfaces.road);
  for (const x of [-11.5, -7.5, 7.5, 11.5]) {
    box(bridge, [0.35, 1.6, 0.35], [x, 0.8, -2.45], surfaces.metal);
  }
  box(bridge, [7.5, 0.3, 0.3], [-7.5, 1.5, -2.45], surfaces.metal, { rotation: [0, 0, 0.07] });
  box(bridge, [5.5, 0.3, 0.3], [9, 1.45, -2.45], surfaces.metal, { rotation: [0, 0, -0.09] });
  environment.add(bridge);
  return water;
}

function addSkyline(skyline, surfaces) {
  makeInstancedBuildings(
    skyline,
    [
      [-72, -49, 12, 11, 15], [-57, -56, 9, 10, 22], [-40, -48, 11, 9, 18],
      [-68, -16, 10, 13, 12], [-53, -13, 8, 9, 17], [-70, 20, 12, 10, 19],
      [-54, 36, 10, 9, 14], [-37, 43, 8, 12, 21], [-75, 58, 11, 10, 13],
    ],
    surfaces.brick,
    "instanced-west-buildings",
  );
  addLujiazuiDistrict(skyline, surfaces);

  const builders = new Map([
    ["oriental-pearl", buildOrientalPearl],
    ["shanghai-tower", buildShanghaiTower],
    ["jin-mao", buildJinMao],
    ["swfc", buildBottleOpener],
    ["bund", buildBund],
    ["customs-house", buildCustomsHouse],
  ]);
  for (const landmark of LANDMARKS) skyline.add(builders.get(landmark.id)(landmark, surfaces));
}

function addBus(parent, position, rotation, surfaces) {
  const bus = new THREE.Group();
  bus.position.set(...position);
  bus.rotation.y = rotation;
  bus.name = "abandoned-bus";
  box(bus, [3.4, 2.2, 8.4], [0, 1.2, 0], surfaces.bus);
  box(bus, [3.48, 0.8, 6.8], [0, 1.75, 0], surfaces.darkGlass);
  for (const x of [-1.55, 1.55]) {
    for (const z of [-2.6, 2.6]) box(bus, [0.45, 0.9, 0.9], [x, 0.45, z], surfaces.tire);
  }
  parent.add(bus);
}

function addDeadTree(parent, position, scale, surfaces) {
  const tree = new THREE.Group();
  tree.position.set(...position);
  tree.scale.setScalar(scale);
  tree.name = "dead-tree";
  box(tree, [0.7, 4.8, 0.7], [0, 2.4, 0], surfaces.wood);
  for (const [y, side, angle] of [[3.1, -1, -0.65], [3.8, 1, 0.62], [4.35, -1, -0.45]]) {
    box(tree, [0.45, 2.7, 0.45], [side * 0.8, y + 0.65, 0], surfaces.wood, { rotation: [0, 0, side * angle] });
  }
  parent.add(tree);
}

function addNanjingRoadGate(props, surfaces) {
  const gate = new THREE.Group();
  gate.name = "nanjing-east-road-gate";
  gate.position.set(-55, 0, -4);
  gate.userData.label = "南京东路入口";
  for (const z of [-4.3, 4.3]) {
    box(gate, [2.2, 5.8, 2.2], [0, 2.9, z], surfaces.brick);
    box(gate, [2.8, 0.5, 2.8], [0, 5.8, z], surfaces.darkStone);
  }
  box(gate, [2.3, 1.7, 10.8], [0, 5.15, 0], surfaces.stone);
  box(gate, [0.3, 1.1, 7.8], [1.3, 5.15, 0], surfaces.sign);
  box(gate, [2.9, 0.45, 11.4], [0, 6.15, 0], surfaces.darkStone);
  props.add(gate);
}

function addStreetlights(props, surfaces) {
  const streetlights = new THREE.Group();
  streetlights.name = "streetlights";
  const positions = [];
  for (const x of [-31, -17, 17, 31]) {
    for (const z of [-60, -30, 0, 30, 60]) positions.push([x, z]);
  }
  const poles = instancedBoxes(
    streetlights,
    "instanced-streetlight-poles",
    positions.map(([x, z]) => [x, 2.4, z]),
    surfaces.metal,
    [0.24, 4.8, 0.24],
  );
  const lamps = instancedBoxes(
    streetlights,
    "instanced-streetlight-lamps",
    positions.map(([x, z]) => [x + (x < 0 ? 0.35 : -0.35), 4.85, z]),
    surfaces.warmWindow,
    [0.8, 0.35, 0.55],
  );
  poles.castShadow = false;
  lamps.castShadow = false;
  props.add(streetlights);
}

function addMetroEntrance(props, surfaces) {
  const entrance = new THREE.Group();
  entrance.name = "metro-entrance-near-clue";
  entrance.position.set(-46, 0, 28);
  entrance.userData.clueId = "metro-02";
  box(entrance, [5.2, 0.4, 6.2], [0, 0.2, 0], surfaces.darkStone);
  box(entrance, [0.5, 2.5, 6.2], [-2.35, 1.25, 0], surfaces.concrete);
  box(entrance, [0.5, 2.5, 6.2], [2.35, 1.25, 0], surfaces.concrete);
  box(entrance, [5.2, 2.5, 0.5], [0, 1.25, 2.85], surfaces.concrete);
  box(entrance, [5.7, 0.35, 3.1], [0, 2.65, 1.45], surfaces.metal);
  box(entrance, [4.1, 1.9, 0.25], [0, 0.95, -2.82], surfaces.darkGlass);
  box(entrance, [4.4, 0.68, 0.3], [0, 2.1, -2.98], surfaces.sign);
  for (let index = 0; index < 4; index += 1) {
    box(entrance, [3.8, 0.18, 0.7], [0, 0.22 + index * 0.16, -1.9 + index * 0.72], surfaces.stone);
  }
  props.add(entrance);
}

function addStorefrontRow(props, surfaces) {
  const storefronts = new THREE.Group();
  storefronts.name = "west-storefront-row";
  storefronts.position.set(-68, 0, -18);
  for (let index = 0; index < 4; index += 1) {
    const z = index * 6;
    box(storefronts, [5.5, 4.2, 5.4], [0, 2.1, z], surfaces.brick);
    box(storefronts, [0.18, 2.15, 3.8], [2.84, 1.45, z], surfaces.darkGlass);
    box(storefronts, [0.25, 0.72, 4.3], [2.95, 3.45, z], surfaces.sign);
  }
  props.add(storefronts);
}

function addStreetProps(props, surfaces) {
  addBus(props, [-25, 0, -26], 0.08, surfaces);
  addBus(props, [24, 0, 23], -0.16, surfaces);
  addBus(props, [-57, 0, 49], Math.PI / 2 + 0.12, surfaces);
  for (const [x, z, scale] of [[-17, -45, 1], [-38, 12, 0.85], [-71, 32, 1.15], [18, -36, 0.9], [37, 30, 1.05], [68, -2, 0.95]]) {
    addDeadTree(props, [x, 0, z], scale, surfaces);
  }
  const barriers = [];
  for (let index = 0; index < 10; index += 1) {
    const side = index < 5 ? -1 : 1;
    const localIndex = index % 5;
    barriers.push([side * (20 + localIndex * 2.4), 0.48, 10 + localIndex * 0.7, 1, 1, 1, side * 0.22]);
  }
  instancedBoxes(props, "instanced-road-barriers", barriers, surfaces.rust, [3.2, 0.7, 0.5]);
  addNanjingRoadGate(props, surfaces);
  addStreetlights(props, surfaces);
  addMetroEntrance(props, surfaces);
  addStorefrontRow(props, surfaces);
}

function pivotPart(parent, name, size, pivotPosition, meshOffset, surface) {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(...pivotPosition);
  pivot.userData.animationPivot = true;
  box(pivot, size, meshOffset, surface, { name: `${name}-mesh` });
  parent.add(pivot);
  return pivot;
}

function npcClothSurface(surfaces, skin, index) {
  if (skin === "green") return surfaces.npcGreen;
  if (skin === "red" || skin === "purple") return surfaces.npcRed;
  if (skin === "ochre" || skin === "orange" || skin === "brown") return surfaces.npcOchre;
  return index % 3 === 0 ? surfaces.npcBlue : index % 3 === 1 ? surfaces.npcGreen : surfaces.npcOchre;
}

function buildNpc(spec, index, surfaces) {
  const npc = new THREE.Group();
  npc.name = `survivor-npc-${spec.id}`;
  npc.position.set(spec.route[0][0], 0, spec.route[0][1]);
  npc.userData.id = spec.id;
  npc.userData.label = spec.label;
  npc.userData.role = spec.role;
  npc.userData.dialogue = spec.dialogue;
  npc.userData.route = spec.route;
  npc.userData.waypointIndex = 1;
  npc.userData.speed = 0.7 + (index % 4) * 0.08;
  npc.userData.phase = index * 0.73;
  npc.userData.interactionType = "npc";
  const cloth = npcClothSurface(surfaces, spec.skin, index);

  pivotPart(npc, "torso", [0.66, 0.78, 0.34], [0, 1.05, 0], [0, 0, 0], cloth);
  const head = pivotPart(npc, "head", [0.54, 0.54, 0.54], [0, 1.7, 0], [0, 0, 0], surfaces.npcSkin);
  box(head, [0.56, 0.18, 0.56], [0, 0.19, 0], surfaces.npcHair, { name: "hair" });
  box(head, [0.08, 0.08, 0.04], [-0.14, 0.02, -0.29], surfaces.darkStone, { name: "left-eye" });
  box(head, [0.08, 0.08, 0.04], [0.14, 0.02, -0.29], surfaces.darkStone, { name: "right-eye" });
  pivotPart(npc, "left-arm", [0.22, 0.76, 0.24], [-0.46, 1.35, 0], [0, -0.34, 0], cloth);
  pivotPart(npc, "right-arm", [0.22, 0.76, 0.24], [0.46, 1.35, 0], [0, -0.34, 0], cloth);
  pivotPart(npc, "left-leg", [0.27, 0.8, 0.29], [-0.2, 0.76, 0], [0, -0.36, 0], surfaces.darkStone);
  pivotPart(npc, "right-leg", [0.27, 0.8, 0.29], [0.2, 0.76, 0], [0, -0.36, 0], surfaces.darkStone);
  return npc;
}

function addNpcs(props, surfaces) {
  const npcGroup = new THREE.Group();
  npcGroup.name = "wandering-survivors";
  const npcObjects = NPCS.map((spec, index) => {
    const npc = buildNpc(spec, index, surfaces);
    npcGroup.add(npc);
    return npc;
  });
  props.add(npcGroup);
  return npcObjects;
}

function buildRelay(spec, index, surfaces) {
  const relay = new THREE.Group();
  relay.name = `emergency-relay-${spec.id}`;
  relay.position.set(...spec.position);
  relay.userData.relayId = spec.id;
  relay.userData.id = spec.id;
  relay.userData.label = spec.label;
  relay.userData.frequency = spec.frequency;
  relay.userData.interactionType = "relay";
  relay.userData.active = false;
  relay.userData.phase = index * 1.7;
  relay.userData.inactiveMaterial = surfaces.sign;
  relay.userData.activeMaterial = surfaces.relayActive;
  box(relay, [2.2, 0.45, 2.2], [0, 0.225, 0], surfaces.darkStone, { name: "relay-base" });
  box(relay, [1.45, 1.4, 1.05], [0, 1.08, 0], surfaces.relay, { name: "relay-console" });
  box(relay, [0.18, 2.8, 0.18], [0, 2.85, 0], surfaces.metal, { name: "relay-aerial" });
  box(relay, [1.65, 0.18, 0.18], [0, 3.65, 0], surfaces.metal, { name: "relay-crossbar" });
  const beacon = box(relay, [0.48, 0.48, 0.48], [0, 4.05, 0], surfaces.sign, { name: "relay-beacon", castShadow: false });
  beacon.userData.baseScale = 0.72;
  return relay;
}

function addSignalRelays(props, surfaces) {
  const relayGroup = new THREE.Group();
  relayGroup.name = "emergency-relay-network";
  const relayObjects = SIGNAL_RELAYS.map((spec, index) => {
    const relay = buildRelay(spec, index, surfaces);
    relayGroup.add(relay);
    return relay;
  });
  props.add(relayGroup);
  return relayObjects;
}

function addClues(cluesGroup, surfaces) {
  return CLUES.map((clue, index) => {
    const marker = new THREE.Group();
    marker.name = `clue-${clue.id}`;
    marker.position.set(...clue.position);
    marker.userData.baseY = clue.position[1];
    marker.userData.phase = index * 0.9;
    marker.userData.clueId = clue.id;
    marker.userData.clue = clue;
    const isPaper = clue.kind.includes("报纸") || clue.kind.includes("告示") || clue.kind.includes("疏散");
    if (isPaper) {
      box(marker, [1.05, 0.1, 0.78], [0, 0.16, 0], surfaces.paper, { rotation: [0.08, 0.3, -0.05], name: "clue-item" });
    } else {
      box(marker, [0.9, 0.65, 0.45], [0, 0.38, 0], surfaces.radio, { name: "clue-item" });
      box(marker, [0.45, 0.08, 0.08], [0, 0.76, 0], surfaces.metal);
    }
    const signal = box(marker, [0.18, 0.18, 0.18], [0, 1.1, 0], surfaces.clueGlow, { name: "clue-signal", castShadow: false });
    signal.rotation.y = Math.PI / 4;
    cluesGroup.add(marker);
    return marker;
  });
}

function addAsh(effects) {
  const random = seededRandom(20371017);
  const count = 520;
  const positions = new Float32Array(count * 3);
  const fallSpeeds = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    positions[offset] = random() * 184 - 92;
    positions[offset + 1] = random() * 34 + 0.5;
    positions[offset + 2] = random() * 164 - 82;
    fallSpeeds[index] = 0.55 + random() * 1.35;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const ash = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xc8b8a0, opacity: 0.58, size: 0.13, sizeAttenuation: false, transparent: true }),
  );
  ash.name = "falling-ash";
  ash.userData.fallSpeeds = fallSpeeds;
  effects.add(ash);
  return ash;
}

function addBirds(effects, surfaces) {
  const birds = new THREE.Group();
  birds.name = "distant-birds";
  for (const [index, position] of [[0, [-31, 29, -57]], [1, [38, 34, -65]]]) {
    const bird = new THREE.Group();
    bird.name = `bird-${index + 1}`;
    bird.position.set(...position);
    bird.userData.baseX = position[0];
    bird.userData.phase = index * 1.7;
    box(bird, [2.8, 0.16, 0.18], [-1.35, 0, 0], surfaces.darkStone, { name: "left-wing", rotation: [0, 0, -0.08], castShadow: false });
    box(bird, [2.8, 0.16, 0.18], [1.35, 0, 0], surfaces.darkStone, { name: "right-wing", rotation: [0, 0, 0.08], castShadow: false });
    birds.add(bird);
  }
  effects.add(birds);
  return birds;
}

function addProceduralSky(effects) {
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizonColor: { value: new THREE.Color(0xe17842) },
      zenithColor: { value: new THREE.Color(0x24152f) },
    },
    vertexShader: `
      varying float vSkyHeight;
      void main() {
        vSkyHeight = normalize(position).y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizonColor;
      uniform vec3 zenithColor;
      varying float vSkyHeight;
      void main() {
        float band = floor(clamp(vSkyHeight * 5.0 + 3.0, 0.0, 6.0)) / 6.0;
        gl_FragColor = vec4(mix(horizonColor, zenithColor, band), 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.BoxGeometry(420, 420, 420), skyMaterial);
  sky.name = "procedural-dusk-sky";
  sky.renderOrder = -1000;
  sky.frustumCulled = false;
  effects.add(sky);
  return sky;
}

function addSunAndClouds(effects, surfaces) {
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), surfaces.sun);
  sun.name = "square-dusk-sun";
  sun.position.set(-88, 28, -72);
  sun.lookAt(...PLAYER_START.position);
  sun.renderOrder = -1;
  effects.add(sun);

  const clouds = new THREE.Group();
  clouds.name = "voxel-clouds";
  const cloudBlocks = [
    [-72, 31, -58, 15, 2, 4], [-60, 31, -58, 10, 2, 4], [-66, 33, -58, 9, 2, 4],
    [-12, 38, -75, 18, 2, 5], [3, 38, -75, 12, 2, 5], [-4, 40, -75, 8, 2, 5],
    [48, 34, -63, 16, 2, 4], [61, 34, -63, 10, 2, 4], [54, 36, -63, 8, 2, 4],
    [-48, 44, -94, 14, 2, 5], [76, 45, -98, 20, 2, 5], [88, 47, -98, 8, 2, 5],
  ];
  for (const [x, y, z, width, height, depth] of cloudBlocks) {
    box(clouds, [width, height, depth], [x, y, z], surfaces.cloud, { castShadow: false, receiveShadow: false });
  }
  effects.add(clouds);
  return { sun, clouds };
}

export function createShanghaiWorld(scene) {
  const previousFog = scene.fog;
  const previousBackground = scene.background;
  const root = new THREE.Group();
  root.name = "shanghai-world";
  const environment = new THREE.Group();
  const skyline = new THREE.Group();
  const props = new THREE.Group();
  const clues = new THREE.Group();
  const effects = new THREE.Group();
  environment.name = "environment";
  skyline.name = "skyline";
  props.name = "props";
  clues.name = "clues";
  effects.name = "effects";
  root.add(environment, skyline, props, clues, effects);

  scene.fog = new THREE.Fog(0x4b3037, 36, 160);
  scene.background = new THREE.Color(0x4b3037);
  root.userData.fog = scene.fog;
  root.userData.background = scene.background;

  const surfaces = createSurfaces();
  const water = addTerrain(environment, surfaces);
  addSkyline(skyline, surfaces);
  addStreetProps(props, surfaces);
  const npcObjects = addNpcs(props, surfaces);
  const relayObjects = addSignalRelays(props, surfaces);
  const clueObjects = addClues(clues, surfaces);
  const ash = addAsh(effects);
  const birds = addBirds(effects, surfaces);
  const sky = addProceduralSky(effects);
  const { sun, clouds } = addSunAndClouds(effects, surfaces);

  const hemisphere = new THREE.HemisphereLight(0xffa15f, 0x25202b, 1.18);
  hemisphere.name = "dusk-hemisphere-light";
  const sunset = new THREE.DirectionalLight(0xff9a5a, 1.7);
  sunset.name = "low-warm-sunlight";
  sunset.position.set(-65, 48, -42);
  sunset.castShadow = true;
  sunset.shadow.mapSize.set(1024, 1024);
  sunset.shadow.camera.left = -90;
  sunset.shadow.camera.right = 90;
  sunset.shadow.camera.top = 90;
  sunset.shadow.camera.bottom = -90;
  effects.add(hemisphere, sunset);
  scene.add(root);

  function hideClue(clueId) {
    const clueObject = clueObjects.find((object) => object.userData.clueId === clueId);
    if (clueObject) clueObject.visible = false;
  }

  function resetClues() {
    for (const clueObject of clueObjects) clueObject.visible = true;
  }

  function setClueScan(active) {
    for (const clueObject of clueObjects) {
      const signal = clueObject.getObjectByName("clue-signal");
      if (signal) signal.scale.setScalar(active ? 2.3 : 1);
    }
  }

  function setRelayActive(relayId, active = true) {
    const relay = relayObjects.find((object) => object.userData.relayId === relayId);
    if (!relay) return false;
    relay.userData.active = active;
    const beacon = relay.getObjectByName("relay-beacon");
    if (beacon) beacon.material = active ? relay.userData.activeMaterial : relay.userData.inactiveMaterial;
    return true;
  }

  function resetRelays() {
    for (const relay of relayObjects) setRelayActive(relay.userData.relayId, false);
  }

  function callNpcsTo(position, duration = 12) {
    for (const npc of npcObjects) {
      npc.userData.flareTarget = [position.x, position.z];
      npc.userData.flareTimeRemaining = duration;
    }
  }

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    root.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      for (const objectMaterial of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!objectMaterial) continue;
        materials.add(objectMaterial);
        if (objectMaterial.map) textures.add(objectMaterial.map);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const objectMaterial of materials) objectMaterial.dispose();
    for (const texture of textures) texture.dispose();
    root.removeFromParent();
    if (scene.fog === root.userData.fog) scene.fog = previousFog;
    if (scene.background === root.userData.background) scene.background = previousBackground;
  }

  return {
    root,
    clueObjects,
    npcObjects,
    relayObjects,
    ash,
    birds,
    water,
    sky,
    sun,
    clouds,
    hideClue,
    resetClues,
    setClueScan,
    setRelayActive,
    resetRelays,
    callNpcsTo,
    endingStartedAt: null,
    dispose,
  };
}

export function animateShanghaiWorld(world, elapsed, delta) {
  const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
  const safeDelta = Math.min(Math.max(Number.isFinite(delta) ? delta : 0, 0), 0.25);
  const positions = world.ash.geometry.getAttribute("position");
  const fallSpeeds = world.ash.userData.fallSpeeds;
  for (let index = 0; index < positions.count; index += 1) {
    const offset = index * 3;
    positions.array[offset] = THREE.MathUtils.euclideanModulo(positions.array[offset] - safeDelta * 0.22 + 92, 184) - 92;
    positions.array[offset + 1] = THREE.MathUtils.euclideanModulo(positions.array[offset + 1] - safeDelta * fallSpeeds[index] - 0.5, 34) + 0.5;
  }
  positions.needsUpdate = true;

  for (const bird of world.birds.children) {
    const flap = 0.35 + Math.abs(Math.sin(safeElapsed * 2.1 + bird.userData.phase)) * 0.95;
    for (const wing of bird.children) wing.scale.y = flap;
    bird.position.x = bird.userData.baseX + Math.sin(safeElapsed * 0.08 + bird.userData.phase) * 1.4;
  }
  for (const clue of world.clueObjects) {
    clue.position.y = clue.userData.baseY + Math.sin(safeElapsed * 1.6 + clue.userData.phase) * 0.08;
    const signal = clue.getObjectByName("clue-signal");
    if (signal) signal.rotation.y = safeElapsed * 1.8;
  }

  for (const npc of world.npcObjects) {
    let route = npc.userData.route;
    let waypointIndex = npc.userData.waypointIndex;
    if (npc.userData.flareTimeRemaining > 0 && npc.userData.flareTarget) {
      npc.userData.flareTimeRemaining = Math.max(0, npc.userData.flareTimeRemaining - safeDelta);
      route = [npc.userData.flareTarget];
      waypointIndex = 0;
    }
    const beforeX = npc.position.x;
    const beforeZ = npc.position.z;
    const next = advanceNpcRoute(
      { x: beforeX, z: beforeZ, waypointIndex },
      route,
      safeDelta,
      npc.userData.speed,
    );
    npc.position.x = next.x;
    npc.position.z = next.z;
    if (route === npc.userData.route) npc.userData.waypointIndex = next.waypointIndex;
    const dx = next.x - beforeX;
    const dz = next.z - beforeZ;
    const motion = Math.hypot(dx, dz);
    if (motion > 1e-6) npc.rotation.y = Math.atan2(dx, dz);
    const swing = next.moving ? Math.sin(safeElapsed * 6 + npc.userData.phase) * 0.55 : 0;
    npc.getObjectByName("left-leg").rotation.x = swing;
    npc.getObjectByName("right-leg").rotation.x = -swing;
    npc.getObjectByName("left-arm").rotation.x = -swing * 0.72;
    npc.getObjectByName("right-arm").rotation.x = swing * 0.72;
  }

  for (const relay of world.relayObjects) {
    const beacon = relay.getObjectByName("relay-beacon");
    const baseScale = relay.userData.active ? 1 : beacon.userData.baseScale;
    const pulse = relay.userData.active ? 1 + Math.sin(safeElapsed * 5 + relay.userData.phase) * 0.24 : 1;
    beacon.scale.setScalar(baseScale * pulse);
    beacon.rotation.y = safeElapsed * (relay.userData.active ? 2.4 : 0.35);
  }

  world.clouds.position.x = THREE.MathUtils.euclideanModulo(safeElapsed * 0.14 + 18, 36) - 18;
  world.water.position.y = world.water.userData.baseY + Math.sin(safeElapsed * 0.55) * 0.025;
  world.water.material.opacity = 0.76 + Math.sin(safeElapsed * 0.72) * 0.06;
  const endingElapsed = world.endingStartedAt == null ? 0 : Math.max(0, safeElapsed - world.endingStartedAt);
  const endingMix = THREE.MathUtils.clamp(endingElapsed / 12, 0, 1);
  world.sun.material.color.copy(DUSK_SUN_COLOR).lerp(ENDING_SUN_COLOR, endingMix);
}
