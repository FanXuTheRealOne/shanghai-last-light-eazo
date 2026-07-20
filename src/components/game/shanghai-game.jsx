"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as THREE from "three";

import { changeLocale } from "@/i18n";

import {
  BRIDGE,
  CLUES,
  LANDMARKS,
  PLAYER_START,
  SIGNAL_RELAYS,
  WORLD_BOUNDS,
} from "./game-data.mjs";
import {
  clampToWorld,
  collectClue,
  findNearbyClue,
  getMoveDelta,
  hasCollectedAll,
} from "./game-state.mjs";
import {
  activateRelay,
  cycleHotbar,
  findNearbyEntity,
  findNearestTarget,
  hasActivatedAllRelays,
  selectHotbarByKey,
} from "./gameplay-rules.mjs";
import { getControlCapabilities } from "./runtime-rules.mjs";
import {
  localizeClue,
  localizeLandmark,
  localizeNotice,
  localizeNpc,
  localizeRelay,
} from "./game-localization.mjs";
import { animateShanghaiWorld, createShanghaiWorld } from "./scene-builders.js";

const EYE_HEIGHT = PLAYER_START.position[1];
const MAX_PITCH = Math.PI / 2 - 0.08;
const MOUSE_LOOK_SPEED = 0.0022;
const TOUCH_LOOK_SPEED = 0.005;
const TOUCH_MOVE_RADIUS = 52;
const INTERACTION_RADIUS = 3.4;
const WALK_SPEED = 6;
const RUN_SPEED = 10;
const JUMP_SPEED = 6.4;
const GRAVITY = 18;
const PIXEL_RENDER_SCALE = 0.72;
const MAX_FRAME_DELTA = 0.05;
const RIVER_MIN_X = BRIDGE.riverMinX;
const RIVER_MAX_X = BRIDGE.riverMaxX;
const BRIDGE_DECK_CENTER_Z = BRIDGE.centerZ;
const BRIDGE_DECK_DEPTH = BRIDGE.deckDepth;
const BRIDGE_SAFE_INSET = BRIDGE.safeInset;
const BRIDGE_CROSSING_MIN_Z =
  BRIDGE_DECK_CENTER_Z - BRIDGE_DECK_DEPTH / 2 + BRIDGE_SAFE_INSET;
const BRIDGE_CROSSING_MAX_Z =
  BRIDGE_DECK_CENTER_Z + BRIDGE_DECK_DEPTH / 2 - BRIDGE_SAFE_INSET;

const HOTBAR_SLOTS = [
  { id: "clues", label: "末日线索册", icon: "paper", hint: "查看最近拾取的线索" },
  { id: "radio", label: "短波收音机", icon: "radio", hint: "扫描线索并启动中继站" },
  { id: "torch", label: "红石火把", icon: "torch", hint: "照亮近处，持续消耗电量" },
  { id: "compass", label: "余晖指南针", icon: "compass", hint: "指向最近的未收集线索" },
  { id: "map", label: "上海城区地图", icon: "map", hint: "打开地标与任务地图" },
  { id: "flare", label: "信号弹", icon: "flare", action: "signal flare", hint: "召集附近游走的幸存者" },
  { id: "ration", label: "应急口粮", icon: "ration", hint: "恢复体力" },
  { id: "battery", label: "备用电池", icon: "battery", hint: "为火把和收音机充电" },
  { id: "empty-9", label: "空槽位", icon: "empty" },
];
const HOTBAR_KEY_CODES = new Set([
  "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9",
  "Numpad1", "Numpad2", "Numpad3", "Numpad4", "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9",
]);
const INITIAL_INVENTORY_COUNTS = Object.freeze({ flare: 2, ration: 3, battery: 2 });

const HOTBAR_ENGLISH_COPY = Object.freeze({
  clues: { label: "Doomsday Cluebook", hint: "Read the latest clue you collected" },
  radio: { label: "Shortwave Radio", hint: "Scan for clues and activate relay stations" },
  torch: { label: "Redstone Torch", hint: "Light the area nearby; continuously drains power" },
  compass: { label: "Afterglow Compass", hint: "Points to the nearest uncollected clue" },
  map: { label: "Shanghai City Map", hint: "Open the landmark and mission map" },
  flare: { label: "Signal Flare", hint: "Call nearby wandering survivors" },
  ration: { label: "Emergency Ration", hint: "Restore stamina" },
  battery: { label: "Spare Battery", hint: "Recharge the torch and radio" },
  "empty-9": { label: "Empty Slot", hint: "No item equipped" },
});

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const MOVEMENT_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);

function clampPitch(value) {
  return THREE.MathUtils.clamp(value, -MAX_PITCH, MAX_PITCH);
}

function getCompassArrow(direction, yaw) {
  const targetYaw = Math.atan2(direction.x, -direction.z);
  const relative = THREE.MathUtils.euclideanModulo(targetYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
  const arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
  const octant = Math.round(relative / (Math.PI / 4));
  return arrows[(octant + 8) % 8];
}

function createInputState() {
  return {
    forward: 0,
    right: 0,
    run: false,
    keyboardForward: 0,
    keyboardRight: 0,
    touchForward: 0,
    touchRight: 0,
  };
}

function syncMovementInput(input) {
  input.forward = THREE.MathUtils.clamp(
    input.keyboardForward + input.touchForward,
    -1,
    1,
  );
  input.right = THREE.MathUtils.clamp(
    input.keyboardRight + input.touchRight,
    -1,
    1,
  );
}

function resetInput(input) {
  input.forward = 0;
  input.right = 0;
  input.run = false;
  input.keyboardForward = 0;
  input.keyboardRight = 0;
  input.touchForward = 0;
  input.touchRight = 0;
}

function applyCameraRotation(camera, yaw, pitch) {
  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, -yaw, 0);
}

function resetCamera(camera, yawRef, pitchRef) {
  yawRef.current = PLAYER_START.yaw;
  pitchRef.current = PLAYER_START.pitch;
  if (!camera) return;
  camera.position.set(...PLAYER_START.position);
  applyCameraRotation(camera, yawRef.current, pitchRef.current);
}

function getRuntimeControlProfile() {
  return getControlCapabilities({
    primaryCoarse: Boolean(
      window.matchMedia?.("(pointer: coarse)")?.matches,
    ),
    anyFine: Boolean(window.matchMedia?.("(any-pointer: fine)")?.matches),
    hoverNone: Boolean(window.matchMedia?.("(hover: none)")?.matches),
    maxTouchPoints: window.navigator.maxTouchPoints,
  });
}

function requestPointerLock(canvas) {
  const controlProfile = getRuntimeControlProfile();
  if (
    !canvas ||
    !controlProfile.pointerLockEnabled ||
    document.pointerLockElement === canvas ||
    typeof canvas.requestPointerLock !== "function"
  ) {
    return;
  }

  try {
    const result = canvas.requestPointerLock();
    result?.catch?.(() => {});
  } catch {
    // Pointer lock can be denied by the browser without affecting touch or keyboard play.
  }
}

function setRendererPixelRatio(renderer) {
  const controlProfile = getRuntimeControlProfile();
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, controlProfile.pixelRatioCap, 1),
  );
}

function safeStop(node) {
  try {
    node.stop();
  } catch {
    // A source that has already ended is safe to ignore during teardown.
  }
}

function createAmbientAudio() {
  const AudioContextConstructor =
    window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return null;

  let context;
  try {
    context = new AudioContextConstructor();
  } catch {
    return null;
  }

  let disposed = false;
  let pingTimer = null;
  let sirenTimer = null;
  const pingNodes = new Set();
  const sirenNodes = new Set();
  const master = context.createGain();
  master.gain.value = 0.18;
  master.connect(context.destination);

  const windBuffer = context.createBuffer(
    1,
    context.sampleRate * 4,
    context.sampleRate,
  );
  const noise = windBuffer.getChannelData(0);
  let previous = 0;
  for (let index = 0; index < noise.length; index += 1) {
    const white = Math.random() * 2 - 1;
    previous = previous * 0.985 + white * 0.015;
    noise[index] = previous * 3.2;
  }

  const wind = context.createBufferSource();
  const windFilter = context.createBiquadFilter();
  const windGain = context.createGain();
  wind.buffer = windBuffer;
  wind.loop = true;
  windFilter.type = "lowpass";
  windFilter.frequency.value = 520;
  windFilter.Q.value = 0.7;
  windGain.gain.value = 0.28;
  wind.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(master);

  const hum = context.createOscillator();
  const humFilter = context.createBiquadFilter();
  const humGain = context.createGain();
  hum.type = "sine";
  hum.frequency.value = 43;
  humFilter.type = "lowpass";
  humFilter.frequency.value = 86;
  humGain.gain.value = 0.13;
  hum.connect(humFilter);
  humFilter.connect(humGain);
  humGain.connect(master);

  function schedulePing() {
    if (disposed) return;
    const delay = 5200 + Math.random() * 7800;
    pingTimer = window.setTimeout(playMetallicPing, delay);
  }

  function playMetallicPing() {
    if (disposed || context.state === "closed") return;
    if (context.state !== "running") {
      schedulePing();
      return;
    }
    const now = context.currentTime;
    const ping = context.createOscillator();
    const pingFilter = context.createBiquadFilter();
    const pingGain = context.createGain();
    ping.type = "triangle";
    ping.frequency.setValueAtTime(720 + Math.random() * 520, now);
    ping.frequency.exponentialRampToValueAtTime(410, now + 0.24);
    pingFilter.type = "highpass";
    pingFilter.frequency.value = 360;
    pingGain.gain.setValueAtTime(0.0001, now);
    pingGain.gain.exponentialRampToValueAtTime(0.16, now + 0.008);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    ping.connect(pingFilter);
    pingFilter.connect(pingGain);
    pingGain.connect(master);
    const pingNode = { oscillator: ping, filter: pingFilter, gain: pingGain };
    pingNodes.add(pingNode);
    ping.onended = () => {
      pingNodes.delete(pingNode);
      ping.disconnect();
      pingFilter.disconnect();
      pingGain.disconnect();
    };
    ping.start(now);
    ping.stop(now + 0.3);
    schedulePing();
  }

  function scheduleDistantSiren() {
    if (disposed) return;
    const delay = 18000 + Math.random() * 24000;
    sirenTimer = window.setTimeout(playDistantSiren, delay);
  }

  function playDistantSiren() {
    if (disposed || context.state === "closed") return;
    if (context.state !== "running") {
      scheduleDistantSiren();
      return;
    }
    const now = context.currentTime;
    const carrier = context.createOscillator();
    const sweep = context.createOscillator();
    const sweepDepth = context.createGain();
    const sirenFilter = context.createBiquadFilter();
    const sirenGain = context.createGain();
    carrier.type = "sine";
    carrier.frequency.value = 480;
    sweep.type = "sine";
    sweep.frequency.value = 0.18;
    sweepDepth.gain.value = 95;
    sirenFilter.type = "lowpass";
    sirenFilter.frequency.value = 780;
    sirenGain.gain.setValueAtTime(0.0001, now);
    sirenGain.gain.exponentialRampToValueAtTime(0.035, now + 1.2);
    sirenGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
    sweep.connect(sweepDepth);
    sweepDepth.connect(carrier.frequency);
    carrier.connect(sirenFilter);
    sirenFilter.connect(sirenGain);
    sirenGain.connect(master);

    const sirenNode = {
      carrier,
      sweep,
      sweepDepth,
      filter: sirenFilter,
      gain: sirenGain,
    };
    sirenNodes.add(sirenNode);
    carrier.onended = () => {
      sirenNodes.delete(sirenNode);
      carrier.disconnect();
      sweep.disconnect();
      sweepDepth.disconnect();
      sirenFilter.disconnect();
      sirenGain.disconnect();
    };
    carrier.start(now);
    sweep.start(now);
    carrier.stop(now + 5.3);
    sweep.stop(now + 5.3);
    scheduleDistantSiren();
  }

  wind.start();
  hum.start();
  schedulePing();
  scheduleDistantSiren();

  return {
    resume() {
      if (context.state === "suspended") {
        void context.resume().catch(() => {});
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (pingTimer !== null) window.clearTimeout(pingTimer);
      if (sirenTimer !== null) window.clearTimeout(sirenTimer);
      safeStop(wind);
      safeStop(hum);
      for (const ping of pingNodes) {
        ping.oscillator.onended = null;
        safeStop(ping.oscillator);
        ping.oscillator.disconnect();
        ping.filter.disconnect();
        ping.gain.disconnect();
      }
      pingNodes.clear();
      for (const siren of sirenNodes) {
        siren.carrier.onended = null;
        safeStop(siren.carrier);
        safeStop(siren.sweep);
        siren.carrier.disconnect();
        siren.sweep.disconnect();
        siren.sweepDepth.disconnect();
        siren.filter.disconnect();
        siren.gain.disconnect();
      }
      sirenNodes.clear();
      wind.disconnect();
      windFilter.disconnect();
      windGain.disconnect();
      hum.disconnect();
      humFilter.disconnect();
      humGain.disconnect();
      master.disconnect();
      if (context.state !== "closed") {
        void context.close().catch(() => {});
      }
    },
  };
}

function useModalFocus(initialFocusRef, scrollContainerRef) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const previousFocus = document.activeElement;
    const getFocusable = () =>
      Array.from(dialog.querySelectorAll(FOCUSABLE_SELECTOR));
    const focusable = getFocusable();
    const scrollContainer = scrollContainerRef?.current;
    if (scrollContainer) scrollContainer.scrollTo({ top: 0 });
    const initialTarget = initialFocusRef.current ?? focusable[0] ?? dialog;
    initialTarget.focus({ preventScroll: true });

    function trapTabKey(event) {
      if (event.key !== "Tab") return;

      const currentFocusable = getFocusable();
      if (currentFocusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (
          activeElement === first ||
          !currentFocusable.includes(activeElement)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (activeElement === last || !dialog.contains(activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", trapTabKey);
    return () => {
      document.removeEventListener("keydown", trapTabKey);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [initialFocusRef, scrollContainerRef]);

  return dialogRef;
}

function Hud({
  collected,
  nearby,
  nearbyNpc,
  nearbyRelay,
  phase,
  modalActive,
  selectedSlot,
  onSelectSlot,
  activatedRelays,
  compassTarget,
  batteryLevel,
  inventoryCounts,
  itemNotice,
  torchEnabled,
  isEnglish,
}) {
  const selectedItem = HOTBAR_SLOTS[selectedSlot];
  const selectedCopy = isEnglish
    ? HOTBAR_ENGLISH_COPY[selectedItem.id]
    : selectedItem;
  const nearbyCopy = localizeClue(nearby, isEnglish);
  const nearbyRelayCopy = localizeRelay(nearbyRelay, isEnglish);
  const nearbyNpcCopy = localizeNpc(nearbyNpc, isEnglish);
  const compassClue = localizeClue(compassTarget?.target, isEnglish);
  let prompt = isEnglish
    ? "Enter the silent zone to begin exploring."
    : "选择进入寂静区，开始探索。";
  if (phase === "playing") {
    if (nearby) {
      prompt = isEnglish
        ? `A ${nearbyCopy.kind} clue is nearby. Press E to read it.`
        : `附近发现${nearby.kind}，按 E 读取线索。`;
    }
    else if (nearbyRelay) {
      prompt = selectedItem.id === "radio"
        ? (isEnglish
          ? `${nearbyRelayCopy.label} is aligned. Press E to activate the relay.`
          : `已对准${nearbyRelay.label}，按 E 启动中继站。`)
        : (isEnglish
          ? `${nearbyRelayCopy.label} found. Switch to slot 2, the shortwave radio.`
          : `发现${nearbyRelay.label}，切到 2 号短波收音机。`);
    } else if (nearbyNpc) {
      prompt = isEnglish
        ? `${nearbyNpcCopy.label} is wandering nearby. Press E to talk.`
        : `${nearbyNpc.label}正在附近游走，按 E 交谈。`;
    } else {
      prompt = isEnglish
        ? `${selectedCopy.label}: ${selectedCopy.hint ?? "No action"} (F / right-click to use)`
        : `${selectedItem.label}：${selectedItem.hint ?? "暂无用途"}（F / 右键使用）`;
    }
  } else if (phase === "reading") {
    prompt = isEnglish ? "Reading a clue." : "正在阅读线索。";
  } else if (phase === "dialogue") {
    prompt = isEnglish ? "Talking with a survivor." : "正在与幸存者交谈。";
  } else if (phase === "map") {
    prompt = isEnglish ? "Viewing the Shanghai city map." : "正在查看上海城区地图。";
  } else if (phase === "ending") {
    prompt = isEnglish
      ? "All seven clues recovered. The Afterglow Protocol is active."
      : "七条线索已全部收集，余晖协议已经开启。";
  }

  function countForSlot(slot) {
    if (slot.id === "clues") return collected.length || null;
    if (slot.id === "radio" || slot.id === "torch") return `${Math.round(batteryLevel)}%`;
    return inventoryCounts[slot.id] ?? null;
  }

  return (
    <div
      className="game-hud"
      aria-label={isEnglish ? "Exploration status and controls" : "探索状态与操作提示"}
      aria-hidden={modalActive}
      inert={modalActive}
    >
      <div className="clue-progress" aria-label={isEnglish ? `${collected.length} of ${CLUES.length} clues collected` : `已收集 ${collected.length} 条线索，共 ${CLUES.length} 条`}>
        {isEnglish ? "CLUES" : "线索"} {collected.length} / {CLUES.length}
      </div>
      <div className="relay-progress" aria-label={isEnglish ? `${activatedRelays.length} of ${SIGNAL_RELAYS.length} relays activated` : `已启动 ${activatedRelays.length} 座中继站，共 ${SIGNAL_RELAYS.length} 座`}>
        {isEnglish ? "RELAYS" : "中继"} {activatedRelays.length} / {SIGNAL_RELAYS.length}
      </div>
      {selectedItem.id === "compass" && compassTarget && (
        <div className="compass-readout" aria-label={isEnglish ? `Nearest clue ${compassClue.title}` : `最近线索 ${compassTarget.target.title}`}>
          <span className="compass-arrow" aria-hidden="true">{compassTarget.arrow}</span>
          <span>{compassClue.title}</span>
          <strong>{Math.round(compassTarget.distance)}m</strong>
        </div>
      )}
      <div className="crosshair" aria-hidden="true">
        <span className="crosshair-horizontal" />
        <span className="crosshair-vertical" />
      </div>
      <div className="minecraft-hud" aria-label={isEnglish ? "Health, hunger and hotbar" : "生命、饥饿与快捷物品栏"}>
        <div className="vitals">
          <div className="vital-row" aria-label={isEnglish ? "Full health" : "生命值满格"}>
            {Array.from({ length: 10 }, (_, index) => (
              <span className="pixel-heart" aria-hidden="true" key={`heart-${index}`} />
            ))}
          </div>
          <div className="vital-row" aria-label={isEnglish ? "Full hunger bar" : "饥饿值满格"}>
            {Array.from({ length: 10 }, (_, index) => (
              <span className="pixel-hunger" aria-hidden="true" key={`hunger-${index}`} />
            ))}
          </div>
        </div>
        <div className="experience-bar" aria-label={`${isEnglish ? "Clue progress" : "线索进度"} ${collected.length} / ${CLUES.length}`}>
          <span style={{ width: `${(collected.length / CLUES.length) * 100}%` }} />
        </div>
        <div className="selected-item-label">
          {selectedCopy.label}
          {selectedItem.id === "torch" && torchEnabled
            ? (isEnglish ? " · LIT" : " · 已点亮")
            : ""}
        </div>
        <div className="hotbar" aria-label={isEnglish ? "Nine-slot hotbar" : "九格快捷物品栏"}>
          {HOTBAR_SLOTS.map((slot, index) => (
            <button
              data-control-id="game-hotbar-select"
              className={`hotbar-slot${index === selectedSlot ? " is-selected" : ""}`}
              aria-label={`${index + 1}: ${isEnglish ? HOTBAR_ENGLISH_COPY[slot.id].label : slot.label}`}
              aria-pressed={index === selectedSlot}
              type="button"
              onClick={() => onSelectSlot(index)}
              key={slot.id}
            >
              <span className={`hotbar-icon icon-${slot.icon}`} aria-hidden="true" />
              {countForSlot(slot) !== null && (
                <span className="hotbar-count">
                  {countForSlot(slot)}
                </span>
              )}
              <span className="hotbar-key" aria-hidden="true">{index + 1}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={`player-hand holding-${selectedItem.icon}`} aria-hidden="true">
        <span className="player-sleeve" />
        <span className="player-fist" />
      </div>
      {itemNotice && <p className="item-notice" role="status">{itemNotice}</p>}
      <p
        id="game-live-prompt"
        className="interaction-prompt"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {prompt}
      </p>
      <p className="desktop-controls" aria-label={isEnglish ? "Desktop controls" : "桌面操作说明"}>
        {isEnglish
          ? "WASD move · Space jump · Shift sprint · 1–9 / wheel items · F / right-click use · E interact"
          : "WASD 移动 · 空格跳跃 · Shift 奔跑 · 1–9 / 滚轮切道具 · F / 右键使用 · E 互动"}
      </p>
    </div>
  );
}

function Intro({ onEnter, isEnglish }) {
  const initialFocusRef = useRef(null);
  const dialogRef = useModalFocus(initialFocusRef);

  return (
    <section
      ref={dialogRef}
      className="intro-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      aria-describedby="intro-description"
      tabIndex={-1}
    >
      <p className="eyebrow">2037 · {isEnglish ? "SHANGHAI" : "上海"}</p>
      <h1 id="intro-title">{isEnglish ? "SHANGHAI · AFTERGLOW" : "上海·余晖"}</h1>
      <p id="intro-description" className="intro-copy">
        {isEnglish
          ? "Dusk refuses to end, and only the wind remains. Cross the empty riverbanks and recover seven clues from the end of the world."
          : "黄昏拒绝结束，整座城市只剩风声。穿过空荡的两岸，找回7 条末日线索。"}
      </p>
      <button
        data-control-id="game-enter-world"
        ref={initialFocusRef}
        className="primary-action"
        type="button"
        onClick={onEnter}
      >
        {isEnglish ? "ENTER THE SILENT ZONE" : "进入寂静区"}
      </button>
    </section>
  );
}

function ClueReader({ clue, onClose, isEnglish }) {
  const initialFocusRef = useRef(null);
  const paperRef = useRef(null);
  const dialogRef = useModalFocus(initialFocusRef, paperRef);
  const localizedClue = localizeClue(clue, isEnglish);

  return (
    <section
      ref={dialogRef}
      className={`clue-reader clue-kind-${clue.kind}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="clue-reader-title"
      aria-describedby="clue-reader-body"
      tabIndex={-1}
    >
      <div ref={paperRef} className="clue-paper">
        <p className="clue-kind">{isEnglish ? "CLUE" : "线索"} · {localizedClue.kind}</p>
        <p className="clue-kicker">{localizedClue.kicker}</p>
        <h2 ref={initialFocusRef} id="clue-reader-title" tabIndex={-1}>
          {localizedClue.title}
        </h2>
        <time className="clue-date">{localizedClue.date}</time>
        <p id="clue-reader-body" className="clue-body">
          {localizedClue.body}
        </p>
        <button
          data-control-id="game-clue-close"
          className="secondary-action"
          type="button"
          onClick={onClose}
        >
          {isEnglish ? "CLOSE CLUE" : "收起线索"}
        </button>
      </div>
    </section>
  );
}

function mapMarkerStyle(position) {
  const x = Array.isArray(position) ? position[0] : position.x;
  const z = Array.isArray(position) ? position[2] : position.z;
  return {
    left: `${((x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 100}%`,
    top: `${((z - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 100}%`,
  };
}

function WorldMapOverlay({ playerPosition, collected, activatedRelays, onClose, isEnglish }) {
  const initialFocusRef = useRef(null);
  const dialogRef = useModalFocus(initialFocusRef);
  return (
    <section
      ref={dialogRef}
      className="world-map-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-map-title"
      tabIndex={-1}
    >
      <div className="world-map-panel">
        <p className="eyebrow">{isEnglish ? "POST-COLLAPSE CITY SURVEY" : "末日城区勘察图"}</p>
        <h2 id="world-map-title">{isEnglish ? "SHANGHAI · BOTH BANKS OF THE HUANGPU" : "上海 · 黄浦江两岸"}</h2>
        <div className="world-map-grid" aria-label={isEnglish ? "Shanghai mission map" : "上海任务地图"}>
          <span className="world-map-river" aria-hidden="true" />
          {LANDMARKS.map((landmark) => (
            <span
              className="world-map-marker marker-landmark"
              style={mapMarkerStyle(landmark.position)}
              title={localizeLandmark(landmark, isEnglish).label}
              key={landmark.id}
            >
              {localizeLandmark(landmark, isEnglish).label}
            </span>
          ))}
          {CLUES.filter(({ id }) => !collected.includes(id)).map((clue) => (
            <span
              className="world-map-marker marker-clue"
              style={mapMarkerStyle(clue.position)}
              title={localizeClue(clue, isEnglish).title}
              key={clue.id}
            >
              ?
            </span>
          ))}
          {SIGNAL_RELAYS.map((relay) => (
            <span
              className={`world-map-marker marker-relay${activatedRelays.includes(relay.id) ? " is-active" : ""}`}
              style={mapMarkerStyle(relay.position)}
              title={localizeRelay(relay, isEnglish).label}
              key={relay.id}
            >
              R
            </span>
          ))}
          <span
            className="world-map-marker marker-player"
            style={mapMarkerStyle(playerPosition)}
            title={isEnglish ? "Your position" : "你的位置"}
          >
            {isEnglish ? "YOU" : "你"}
          </span>
        </div>
        <p className="world-map-legend">
          {isEnglish
            ? "◆ LANDMARK　? UNCOLLECTED CLUE　R RELAY　YOU CURRENT POSITION"
            : "◆ 地标　? 未收集线索　R 中继站　你 当前方位"}
        </p>
        <button data-control-id="game-map-close" ref={initialFocusRef} className="secondary-action" type="button" onClick={onClose}>
          {isEnglish ? "CLOSE MAP" : "收起地图"}
        </button>
      </div>
    </section>
  );
}

function NpcDialogue({ dialogue, onClose, isEnglish }) {
  const initialFocusRef = useRef(null);
  const dialogRef = useModalFocus(initialFocusRef);
  const localizedDialogue = localizeNpc(dialogue, isEnglish);
  return (
    <section
      ref={dialogRef}
      className="npc-dialogue"
      role="dialog"
      aria-modal="true"
      aria-labelledby="npc-dialogue-name"
      aria-describedby="npc-dialogue-copy"
      tabIndex={-1}
    >
      <p className="eyebrow">{isEnglish ? "SURVIVOR" : "幸存者"} · {localizedDialogue.role}</p>
      <h2 id="npc-dialogue-name" className="npc-dialogue-name">{localizedDialogue.label}</h2>
      <p id="npc-dialogue-copy" className="npc-dialogue-copy">“{localizedDialogue.line}”</p>
      <button data-control-id="game-dialogue-close" ref={initialFocusRef} className="secondary-action" type="button" onClick={onClose}>
        {isEnglish ? "END CONVERSATION" : "结束交谈"}
      </button>
    </section>
  );
}

function Ending({ onContinue, onRestart, isEnglish }) {
  const initialFocusRef = useRef(null);
  const dialogRef = useModalFocus(initialFocusRef);

  return (
    <section
      ref={dialogRef}
      className="ending-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
      aria-describedby="ending-description"
      tabIndex={-1}
    >
      <p className="eyebrow">{isEnglish ? "AFTERGLOW PROTOCOL · RECEIVED" : "余晖协议 · 已接收"}</p>
      <h2 id="ending-title">{isEnglish ? "THE CITY STILL REMEMBERS YOU" : "城市仍然记得你"}</h2>
      <p id="ending-description" className="ending-copy">
        {isEnglish
          ? "Shanghai's lights are learning how to open that door. The sun sinks lower, yet the river has finally fallen silent."
          : "上海的灯光正在学习如何打开那扇门。太阳沉得更低，江面却第一次恢复了寂静。"}
      </p>
      <div className="ending-actions">
        <button
          data-control-id="game-ending-continue"
          ref={initialFocusRef}
          className="primary-action"
          type="button"
          onClick={onContinue}
        >
          {isEnglish ? "KEEP EXPLORING" : "继续漫游"}
        </button>
        <button data-control-id="game-ending-restart" className="secondary-action" type="button" onClick={onRestart}>
          {isEnglish ? "START OVER" : "重新开始"}
        </button>
      </div>
    </section>
  );
}

function findTouch(touchList, identifier) {
  return Array.from(touchList).find((touch) => touch.identifier === identifier);
}

function TouchControls({
  inputRef,
  yawRef,
  pitchRef,
  onInteract,
  onJump,
  onUse,
  enabled,
  canInteract,
  modalActive,
  isEnglish,
}) {
  const moveZoneRef = useRef(null);
  const lookZoneRef = useRef(null);

  useEffect(() => {
    const moveZone = moveZoneRef.current;
    const lookZone = lookZoneRef.current;
    if (!moveZone || !lookZone) return undefined;

    let moveTouchId = null;
    let moveOriginX = 0;
    let moveOriginY = 0;
    let lookTouchId = null;
    let lookLastX = 0;
    let lookLastY = 0;
    const listenerOptions = { passive: false };

    function clearTouchMovement() {
      inputRef.current.touchForward = 0;
      inputRef.current.touchRight = 0;
      syncMovementInput(inputRef.current);
    }

    function onMoveStart(event) {
      if (!enabled || moveTouchId !== null || event.changedTouches.length === 0) return;
      event.preventDefault();
      const touch = event.changedTouches[0];
      moveTouchId = touch.identifier;
      moveOriginX = touch.clientX;
      moveOriginY = touch.clientY;
    }

    function onMove(event) {
      if (!enabled || moveTouchId === null) return;
      const touch = findTouch(event.touches, moveTouchId);
      if (!touch) return;
      event.preventDefault();
      let right = (touch.clientX - moveOriginX) / TOUCH_MOVE_RADIUS;
      let forward = (moveOriginY - touch.clientY) / TOUCH_MOVE_RADIUS;
      const length = Math.hypot(right, forward);
      if (length > 1) {
        right /= length;
        forward /= length;
      }
      inputRef.current.touchForward = forward;
      inputRef.current.touchRight = right;
      syncMovementInput(inputRef.current);
    }

    function onMoveEnd(event) {
      if (moveTouchId === null || !findTouch(event.changedTouches, moveTouchId)) return;
      event.preventDefault();
      moveTouchId = null;
      clearTouchMovement();
    }

    function onLookStart(event) {
      if (!enabled || lookTouchId !== null || event.changedTouches.length === 0) return;
      event.preventDefault();
      const touch = event.changedTouches[0];
      lookTouchId = touch.identifier;
      lookLastX = touch.clientX;
      lookLastY = touch.clientY;
    }

    function onLook(event) {
      if (!enabled || lookTouchId === null) return;
      const touch = findTouch(event.touches, lookTouchId);
      if (!touch) return;
      event.preventDefault();
      const deltaX = touch.clientX - lookLastX;
      const deltaY = touch.clientY - lookLastY;
      lookLastX = touch.clientX;
      lookLastY = touch.clientY;
      yawRef.current += deltaX * TOUCH_LOOK_SPEED;
      pitchRef.current = clampPitch(
        pitchRef.current - deltaY * TOUCH_LOOK_SPEED,
      );
    }

    function onLookEnd(event) {
      if (lookTouchId === null || !findTouch(event.changedTouches, lookTouchId)) return;
      event.preventDefault();
      lookTouchId = null;
    }

    moveZone.addEventListener("touchstart", onMoveStart, listenerOptions);
    moveZone.addEventListener("touchmove", onMove, listenerOptions);
    moveZone.addEventListener("touchend", onMoveEnd, listenerOptions);
    moveZone.addEventListener("touchcancel", onMoveEnd, listenerOptions);
    lookZone.addEventListener("touchstart", onLookStart, listenerOptions);
    lookZone.addEventListener("touchmove", onLook, listenerOptions);
    lookZone.addEventListener("touchend", onLookEnd, listenerOptions);
    lookZone.addEventListener("touchcancel", onLookEnd, listenerOptions);

    return () => {
      moveZone.removeEventListener("touchstart", onMoveStart);
      moveZone.removeEventListener("touchmove", onMove);
      moveZone.removeEventListener("touchend", onMoveEnd);
      moveZone.removeEventListener("touchcancel", onMoveEnd);
      lookZone.removeEventListener("touchstart", onLookStart);
      lookZone.removeEventListener("touchmove", onLook);
      lookZone.removeEventListener("touchend", onLookEnd);
      lookZone.removeEventListener("touchcancel", onLookEnd);
      clearTouchMovement();
    };
  }, [enabled, inputRef, pitchRef, yawRef]);

  return (
    <div
      className="touch-controls"
      aria-label={isEnglish ? "Touch exploration controls" : "触屏探索控制"}
      aria-hidden={modalActive}
      inert={modalActive}
    >
      <button
        data-control-id="game-touch-move"
        ref={moveZoneRef}
        className="touch-zone touch-move-zone"
        type="button"
        disabled={!enabled}
        onClick={() => moveZoneRef.current?.focus()}
        aria-label={isEnglish ? "Left movement touch zone" : "左侧移动触控区"}
      >
        <span className="touch-stick-base" aria-hidden="true">
          <span className="touch-stick-knob" />
        </span>
      </button>
      <button
        data-control-id="game-touch-look"
        ref={lookZoneRef}
        className="touch-zone touch-look-zone"
        type="button"
        disabled={!enabled}
        onClick={() => lookZoneRef.current?.focus()}
        aria-label={isEnglish ? "Right look touch zone" : "右侧观察触控区"}
      >
        <span className="touch-look-label" aria-hidden="true">{isEnglish ? "DRAG TO LOOK" : "拖动观察"}</span>
      </button>
      <button
        data-control-id="game-touch-jump"
        className="touch-jump"
        type="button"
        onClick={onJump}
        disabled={!enabled}
        aria-label={isEnglish ? "Jump" : "跳跃"}
      >
        {isEnglish ? "JUMP" : "跳"}
      </button>
      <button
        data-control-id="game-touch-interact"
        className="touch-interact"
        type="button"
        onClick={onInteract}
        disabled={!enabled || !canInteract}
        aria-label={isEnglish ? "Interact nearby" : "查看附近线索"}
      >
        <span aria-hidden="true">E</span>
        <span>{isEnglish ? "CHECK" : "查看"}</span>
      </button>
      <button
        data-control-id="game-touch-use"
        className="touch-use"
        type="button"
        onClick={onUse}
        disabled={!enabled}
        aria-label={isEnglish ? "Use current item" : "使用当前道具"}
      >
        {isEnglish ? "USE" : "用"}
      </button>
    </div>
  );
}

export default function ShanghaiGame() {
  const { i18n } = useTranslation();
  const isEnglish = (i18n.resolvedLanguage || i18n.language)
    .toLowerCase()
    .startsWith("en");
  const canvasRef = useRef(null);
  const cameraRef = useRef(null);
  const worldRef = useRef(null);
  const elapsedRef = useRef(0);
  const inputRef = useRef(createInputState());
  const yawRef = useRef(PLAYER_START.yaw);
  const pitchRef = useRef(PLAYER_START.pitch);
  const verticalVelocityRef = useRef(0);
  const verticalOffsetRef = useRef(0);
  const phaseRef = useRef("intro");
  const nearbyRef = useRef(null);
  const nearbyNpcRef = useRef(null);
  const nearbyRelayRef = useRef(null);
  const collectedRef = useRef([]);
  const selectedSlotRef = useRef(0);
  const activatedRelaysRef = useRef([]);
  const batteryLevelRef = useRef(100);
  const batteryDisplayRef = useRef(100);
  const torchEnabledRef = useRef(false);
  const torchLightRef = useRef(null);
  const scanUntilRef = useRef(0);
  const noticeUntilRef = useRef(0);
  const compassTargetRef = useRef(null);
  const dialogueIndexRef = useRef(new Map());
  const inventoryCountsRef = useRef({ ...INITIAL_INVENTORY_COUNTS });
  const endingPendingRef = useRef(false);
  const startAmbientRef = useRef(() => {});
  const stopAmbientRef = useRef(() => {});

  const [phase, setPhase] = useState("intro");
  const [collected, setCollected] = useState([]);
  const [nearby, setNearby] = useState(null);
  const [nearbyNpc, setNearbyNpc] = useState(null);
  const [nearbyRelay, setNearbyRelay] = useState(null);
  const [activeClue, setActiveClue] = useState(null);
  const [activeDialogue, setActiveDialogue] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [activatedRelays, setActivatedRelays] = useState([]);
  const [batteryLevel, setBatteryLevel] = useState(100);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [inventoryCounts, setInventoryCounts] = useState({ ...INITIAL_INVENTORY_COUNTS });
  const [compassTarget, setCompassTarget] = useState(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [playerPosition, setPlayerPosition] = useState({
    x: PLAYER_START.position[0],
    y: PLAYER_START.position[1],
    z: PLAYER_START.position[2],
  });
  const [itemNotice, setItemNotice] = useState(null);

  const toggleLanguage = useCallback(() => {
    void changeLocale(isEnglish ? "zh-CN" : "en-US");
  }, [isEnglish]);

  const setGamePhase = useCallback((nextPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  }, []);

  const showLocalizedNotice = useCallback((key, values, seconds = 3) => {
    setItemNotice({ key, values });
    noticeUntilRef.current = elapsedRef.current + seconds;
  }, []);

  const setSelectedItem = useCallback((index) => {
    const nextIndex = THREE.MathUtils.clamp(index, 0, HOTBAR_SLOTS.length - 1);
    selectedSlotRef.current = nextIndex;
    setSelectedSlot(nextIndex);
  }, []);

  const toggleTorch = useCallback(() => {
    if (!torchEnabledRef.current && batteryLevelRef.current <= 0) {
      showLocalizedNotice("batteryEmpty", {
        zh: "电量耗尽。使用备用电池后才能点亮火把。",
      });
      return;
    }
    torchEnabledRef.current = !torchEnabledRef.current;
    if (torchLightRef.current) torchLightRef.current.visible = torchEnabledRef.current;
    setTorchEnabled(torchEnabledRef.current);
    showLocalizedNotice(torchEnabledRef.current ? "torchOn" : "torchOff", {
      zh: torchEnabledRef.current
        ? "红石火把亮起，灰烬中出现了脚印。"
        : "火把熄灭，城市重新沉入暗处。",
    });
  }, [showLocalizedNotice]);

  const activateSelectedItem = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const selectedItem = HOTBAR_SLOTS[selectedSlotRef.current];
    const world = worldRef.current;
    const camera = cameraRef.current;
    if (!selectedItem) return;

    if (selectedItem.id === "clues") {
      const latestId = collectedRef.current.at(-1);
      const clue = CLUES.find(({ id }) => id === latestId);
      if (!clue) {
        showLocalizedNotice("cluebookEmpty", {
          zh: "线索册还是空的。先在街道和塔下寻找报纸。",
        });
        return;
      }
      setActiveClue(clue);
      setGamePhase("reading");
      resetInput(inputRef.current);
      if (document.pointerLockElement) document.exitPointerLock();
      return;
    }

    if (selectedItem.id === "radio") {
      if (batteryLevelRef.current < 8) {
        showLocalizedNotice("radioLow", {
          zh: "收音机只有沙沙声：电量不足。",
        });
        return;
      }
      batteryLevelRef.current -= 8;
      batteryDisplayRef.current = Math.round(batteryLevelRef.current);
      setBatteryLevel(batteryLevelRef.current);
      scanUntilRef.current = elapsedRef.current + 6;
      world?.setClueScan(true);
      showLocalizedNotice("radioScan", {
        zh: "短波扫描中：橙色脉冲标出了附近的线索与中继站。",
      }, 6);
      return;
    }

    if (selectedItem.id === "torch") {
      toggleTorch();
      return;
    }

    if (selectedItem.id === "compass") {
      const target = compassTargetRef.current?.target;
      showLocalizedNotice(target ? "compassTarget" : "compassComplete", {
        zh: target ? `指针正在追踪：${target.title}` : "指南针安静了：所有线索都已找到。",
        target: localizeClue(target, true)?.title,
      });
      return;
    }

    if (selectedItem.id === "map") {
      if (camera) setPlayerPosition({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
      setMapOpen(true);
      setGamePhase("map");
      resetInput(inputRef.current);
      if (document.pointerLockElement) document.exitPointerLock();
      return;
    }

    if (["flare", "ration", "battery"].includes(selectedItem.id)) {
      const count = inventoryCountsRef.current[selectedItem.id] ?? 0;
      if (count <= 0) {
        showLocalizedNotice("itemEmpty", {
          zh: `${selectedItem.label}已经用完。`,
          item: HOTBAR_ENGLISH_COPY[selectedItem.id].label,
        });
        return;
      }
      const nextCounts = { ...inventoryCountsRef.current, [selectedItem.id]: count - 1 };
      inventoryCountsRef.current = nextCounts;
      setInventoryCounts(nextCounts);
      if (selectedItem.id === "flare") {
        if (camera) world?.callNpcsTo(camera.position, 14);
        showLocalizedNotice("flare", {
          zh: "signal flare / 信号弹升空：附近幸存者正向你靠拢。",
        }, 5);
      } else if (selectedItem.id === "ration") {
        showLocalizedNotice("ration", {
          zh: "吃下应急口粮。奔跑造成的疲惫暂时消失了。",
        });
      } else {
        batteryLevelRef.current = Math.min(100, batteryLevelRef.current + 40);
        batteryDisplayRef.current = Math.round(batteryLevelRef.current);
        setBatteryLevel(batteryLevelRef.current);
        showLocalizedNotice("battery", {
          zh: "备用电池接入，火把与短波收音机恢复供电。",
        });
      }
      return;
    }

    showLocalizedNotice("emptySlot", { zh: "这个槽位是空的。" });
  }, [setGamePhase, showLocalizedNotice, toggleTorch]);

  const jump = useCallback(() => {
    if (phaseRef.current !== "playing" || verticalOffsetRef.current > 0.001) return;
    verticalVelocityRef.current = JUMP_SPEED;
  }, []);

  const interact = useCallback(() => {
    if (phaseRef.current !== "playing") return;

    if (nearbyRef.current) {
      const clue = nearbyRef.current;
      const nextCollected = collectClue(collectedRef.current, clue.id);
      if (nextCollected !== collectedRef.current) {
        collectedRef.current = nextCollected;
        setCollected(nextCollected);
        worldRef.current?.hideClue(clue.id);
        if (hasCollectedAll(nextCollected, CLUES.length)) {
          if (worldRef.current) {
            worldRef.current.endingStartedAt = elapsedRef.current;
          }
          endingPendingRef.current = true;
        }
      }
      setActiveClue(clue);
      setGamePhase("reading");
      resetInput(inputRef.current);
      if (document.pointerLockElement) document.exitPointerLock();
      return;
    }

    if (nearbyRelayRef.current) {
      const relay = nearbyRelayRef.current;
      if (HOTBAR_SLOTS[selectedSlotRef.current].id !== "radio") {
        showLocalizedNotice("relayNeedsRadio", {
          zh: "中继站需要短波握手：切换到 2 号收音机再按 E。",
        });
        return;
      }
      if (batteryLevelRef.current < 5) {
        showLocalizedNotice("relayLow", {
          zh: "收音机电量不足，无法完成中继握手。",
        });
        return;
      }
      const nextActivated = activateRelay(activatedRelaysRef.current, relay.id);
      if (nextActivated === activatedRelaysRef.current) {
        showLocalizedNotice("relayOnline", {
          zh: `${relay.label}已经在线。`,
          relay: localizeRelay(relay, true).label,
        });
        return;
      }
      activatedRelaysRef.current = nextActivated;
      setActivatedRelays(nextActivated);
      batteryLevelRef.current -= 5;
      batteryDisplayRef.current = Math.round(batteryLevelRef.current);
      setBatteryLevel(batteryLevelRef.current);
      worldRef.current?.setRelayActive(relay.id, true);
      const allRelaysActive = hasActivatedAllRelays(
        nextActivated,
        SIGNAL_RELAYS.length,
      );
      showLocalizedNotice(allRelaysActive ? "relaysComplete" : "relayActivated", {
        zh: allRelaysActive
          ? "三座中继站已联机：上海中心正在重复一段未知坐标。"
          : `${relay.label}已启动 · ${relay.frequency}`,
        relay: localizeRelay(relay, true).label,
        frequency: relay.frequency,
      }, 5);
      return;
    }

    if (nearbyNpcRef.current) {
      const npc = nearbyNpcRef.current;
      const currentIndex = dialogueIndexRef.current.get(npc.id) ?? 0;
      const line = npc.dialogue[currentIndex % npc.dialogue.length];
      dialogueIndexRef.current.set(npc.id, currentIndex + 1);
      setActiveDialogue({ ...npc, line });
      setGamePhase("dialogue");
      resetInput(inputRef.current);
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }, [setGamePhase, showLocalizedNotice]);

  const enterWorld = useCallback(() => {
    startAmbientRef.current();
    setGamePhase("playing");
    requestPointerLock(canvasRef.current);
  }, [setGamePhase]);

  const closeClue = useCallback(() => {
    setActiveClue(null);
    if (endingPendingRef.current) {
      endingPendingRef.current = false;
      setGamePhase("ending");
      return;
    }

    setGamePhase("playing");
    requestPointerLock(canvasRef.current);
  }, [setGamePhase]);

  const closeDialogue = useCallback(() => {
    setActiveDialogue(null);
    setGamePhase("playing");
    requestPointerLock(canvasRef.current);
  }, [setGamePhase]);

  const closeMap = useCallback(() => {
    setMapOpen(false);
    setGamePhase("playing");
    requestPointerLock(canvasRef.current);
  }, [setGamePhase]);

  const continueExploring = useCallback(() => {
    setActiveClue(null);
    setGamePhase("playing");
    startAmbientRef.current();
    requestPointerLock(canvasRef.current);
  }, [setGamePhase]);

  const restart = useCallback(() => {
    collectedRef.current = [];
    nearbyRef.current = null;
    nearbyNpcRef.current = null;
    nearbyRelayRef.current = null;
    activatedRelaysRef.current = [];
    selectedSlotRef.current = 0;
    batteryLevelRef.current = 100;
    batteryDisplayRef.current = 100;
    torchEnabledRef.current = false;
    inventoryCountsRef.current = { ...INITIAL_INVENTORY_COUNTS };
    scanUntilRef.current = 0;
    noticeUntilRef.current = 0;
    compassTargetRef.current = null;
    dialogueIndexRef.current.clear();
    endingPendingRef.current = false;
    setCollected([]);
    setNearby(null);
    setNearbyNpc(null);
    setNearbyRelay(null);
    setActiveClue(null);
    setActiveDialogue(null);
    setActivatedRelays([]);
    setSelectedSlot(0);
    setBatteryLevel(100);
    setTorchEnabled(false);
    setInventoryCounts(inventoryCountsRef.current);
    setCompassTarget(null);
    setMapOpen(false);
    setItemNotice(null);
    resetInput(inputRef.current);
    verticalVelocityRef.current = 0;
    verticalOffsetRef.current = 0;
    resetCamera(cameraRef.current, yawRef, pitchRef);
    if (worldRef.current) {
      worldRef.current.endingStartedAt = null;
      worldRef.current.resetClues();
      worldRef.current.resetRelays();
      worldRef.current.setClueScan(false);
    }
    if (torchLightRef.current) torchLightRef.current.visible = false;
    stopAmbientRef.current();
    setGamePhase("intro");
  }, [setGamePhase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 260);
    resetCamera(camera, yawRef, pitchRef);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.domElement.style.imageRendering = "pixelated";
    setRendererPixelRatio(renderer);

    const clock = new THREE.Clock();
    const world = createShanghaiWorld(scene);
    worldRef.current = world;
    const torch = new THREE.SpotLight(0xffb66c, 5.2, 34, 0.4, 0.28, 1.1);
    torch.name = "player-redstone-torch";
    torch.position.set(0.28, -0.18, 0.12);
    torch.castShadow = true;
    torch.shadow.mapSize.set(512, 512);
    torch.target.position.set(0, -0.1, -1);
    torch.visible = torchEnabledRef.current;
    camera.add(torch, torch.target);
    scene.add(camera);
    torchLightRef.current = torch;
    let animationFrame = 0;
    let paused = document.hidden || document.hasFocus?.() === false;
    let disposed = false;
    let ambient = null;
    const pressedKeys = new Set();

    function startAmbient() {
      if (!ambient) ambient = createAmbientAudio();
      ambient?.resume();
    }

    function stopAmbient() {
      ambient?.dispose();
      ambient = null;
    }

    startAmbientRef.current = startAmbient;
    stopAmbientRef.current = stopAmbient;

    function resize() {
      const width = Math.max(1, canvas.clientWidth || window.innerWidth);
      const height = Math.max(1, canvas.clientHeight || window.innerHeight);
      const renderWidth = Math.max(1, Math.round(width * PIXEL_RENDER_SCALE));
      const renderHeight = Math.max(1, Math.round(height * PIXEL_RENDER_SCALE));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(renderWidth, renderHeight, false);
      setRendererPixelRatio(renderer);
    }

    function refreshKeyboardInput() {
      const input = inputRef.current;
      input.keyboardForward =
        (pressedKeys.has("KeyW") || pressedKeys.has("ArrowUp") ? 1 : 0) -
        (pressedKeys.has("KeyS") || pressedKeys.has("ArrowDown") ? 1 : 0);
      input.keyboardRight =
        (pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight") ? 1 : 0) -
        (pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft") ? 1 : 0);
      input.run =
        pressedKeys.has("ShiftLeft") || pressedKeys.has("ShiftRight");
      syncMovementInput(input);
    }

    function clearKeyboardInput() {
      pressedKeys.clear();
      inputRef.current.keyboardForward = 0;
      inputRef.current.keyboardRight = 0;
      inputRef.current.run = false;
      syncMovementInput(inputRef.current);
    }

    function onKeyDown(event) {
      if (phaseRef.current !== "playing") return;
      if (HOTBAR_KEY_CODES.has(event.code) && !event.repeat) {
        event.preventDefault();
        setSelectedItem(selectHotbarByKey(selectedSlotRef.current, event.code, HOTBAR_SLOTS.length));
      } else if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        if (verticalOffsetRef.current <= 0.001) {
          verticalVelocityRef.current = JUMP_SPEED;
        }
      } else if (MOVEMENT_KEYS.has(event.code)) {
        event.preventDefault();
        pressedKeys.add(event.code);
        refreshKeyboardInput();
      } else if (event.code === "KeyE" && !event.repeat) {
        event.preventDefault();
        interact();
      } else if (event.code === "KeyF" && !event.repeat) {
        event.preventDefault();
        activateSelectedItem();
      }
    }

    function onKeyUp(event) {
      if (!MOVEMENT_KEYS.has(event.code)) return;
      pressedKeys.delete(event.code);
      refreshKeyboardInput();
    }

    function onMouseMove(event) {
      if (
        phaseRef.current !== "playing" ||
        document.pointerLockElement !== canvas
      ) {
        return;
      }
      yawRef.current += event.movementX * MOUSE_LOOK_SPEED;
      pitchRef.current = clampPitch(
        pitchRef.current - event.movementY * MOUSE_LOOK_SPEED,
      );
    }

    function onPointerLockChange() {
      if (document.pointerLockElement !== canvas) clearKeyboardInput();
    }

    function onContextMenu(event) {
      event.preventDefault();
      activateSelectedItem();
    }

    function onWheel(event) {
      if (phaseRef.current !== "playing" || event.deltaY === 0) return;
      event.preventDefault();
      setSelectedItem(cycleHotbar(selectedSlotRef.current, event.deltaY, HOTBAR_SLOTS.length));
    }

    function pauseRuntime() {
      paused = true;
      if (clock.running) clock.stop();
      clearKeyboardInput();
    }

    function resumeRuntime() {
      if (document.hidden || document.hasFocus?.() === false) return;
      paused = false;
      clock.start();
      ambient?.resume();
    }

    function onVisibilityChange() {
      if (document.hidden) pauseRuntime();
      else resumeRuntime();
    }

    function isRiverBlocked(position) {
      const insideRiver =
        position.x >= RIVER_MIN_X && position.x <= RIVER_MAX_X;
      const insideBridge =
        position.z >= BRIDGE_CROSSING_MIN_Z &&
        position.z <= BRIDGE_CROSSING_MAX_Z;
      return insideRiver && !insideBridge;
    }

    function updateNearbyClue() {
      const availableClues = CLUES.filter(
        (clue) => !collectedRef.current.includes(clue.id),
      );
      const nextNearby = findNearbyClue(
        { x: camera.position.x, z: camera.position.z },
        availableClues,
        INTERACTION_RADIUS,
      );
      if (nextNearby?.id !== nearbyRef.current?.id) {
        nearbyRef.current = nextNearby;
        setNearby(nextNearby);
      }

      const nextNpcResult = findNearbyEntity(
        { x: camera.position.x, z: camera.position.z },
        world.npcObjects.map((npc) => ({
          id: npc.userData.id,
          position: npc.position,
          label: npc.userData.label,
          role: npc.userData.role,
          dialogue: npc.userData.dialogue,
          interactionType: "npc",
        })),
        INTERACTION_RADIUS,
      );
      const nextNpc = nextNpcResult?.entity ?? null;
      if (nextNpc?.id !== nearbyNpcRef.current?.id) {
        nearbyNpcRef.current = nextNpc;
        setNearbyNpc(nextNpc);
      }

      const nextRelayResult = findNearbyEntity(
        { x: camera.position.x, z: camera.position.z },
        world.relayObjects.map((relay) => ({
          id: relay.userData.relayId,
          position: relay.position,
          label: relay.userData.label,
          frequency: relay.userData.frequency,
          interactionType: "relay",
        })),
        INTERACTION_RADIUS + 0.8,
      );
      const nextRelay = nextRelayResult?.entity ?? null;
      if (nextRelay?.id !== nearbyRelayRef.current?.id) {
        nearbyRelayRef.current = nextRelay;
        setNearbyRelay(nextRelay);
      }
    }

    function frame() {
      if (disposed) return;
      animationFrame = window.requestAnimationFrame(frame);
      const rawDelta = paused ? 0 : clock.getDelta();
      const delta = Number.isFinite(rawDelta)
        ? Math.min(Math.max(rawDelta, 0), MAX_FRAME_DELTA)
        : 0;
      if (paused) return;
      elapsedRef.current += delta;

      if (scanUntilRef.current > 0 && elapsedRef.current >= scanUntilRef.current) {
        scanUntilRef.current = 0;
        world.setClueScan(false);
      }
      if (noticeUntilRef.current > 0 && elapsedRef.current >= noticeUntilRef.current) {
        noticeUntilRef.current = 0;
        setItemNotice(null);
      }

      if (torchEnabledRef.current && delta > 0) {
        batteryLevelRef.current = Math.max(0, batteryLevelRef.current - delta * 1.15);
        const roundedBattery = Math.round(batteryLevelRef.current);
        if (roundedBattery !== batteryDisplayRef.current) {
          batteryDisplayRef.current = roundedBattery;
          setBatteryLevel(batteryLevelRef.current);
        }
        if (batteryLevelRef.current <= 0) {
          torchEnabledRef.current = false;
          torch.visible = false;
          setTorchEnabled(false);
          showLocalizedNotice("torchDepleted", {
            zh: "火把闪了两下，备用电量已经耗尽。",
          });
        }
      }

      if (phaseRef.current === "playing" && delta > 0) {
        const input = inputRef.current;
        const move = getMoveDelta(
          input,
          yawRef.current,
          delta,
          input.run ? RUN_SPEED : WALK_SPEED,
        );
        const candidate = clampToWorld(
          {
            x: camera.position.x + move.x,
            z: camera.position.z + move.z,
          },
          WORLD_BOUNDS,
        );
        if (!isRiverBlocked(candidate)) {
          camera.position.x = candidate.x;
          camera.position.z = candidate.z;
        }
        verticalVelocityRef.current -= GRAVITY * delta;
        verticalOffsetRef.current += verticalVelocityRef.current * delta;
        if (verticalOffsetRef.current <= 0) {
          verticalOffsetRef.current = 0;
          verticalVelocityRef.current = 0;
        }
        const moving = Math.abs(input.forward) + Math.abs(input.right) > 0.02;
        const walkBob = moving && verticalOffsetRef.current === 0
          ? Math.sin(elapsedRef.current * (input.run ? 13 : 9)) * 0.045
          : 0;
        camera.position.y = EYE_HEIGHT + verticalOffsetRef.current + walkBob;
      }

      applyCameraRotation(camera, yawRef.current, pitchRef.current);
      updateNearbyClue();
      if (selectedSlotRef.current === 3) {
        const nearest = findNearestTarget(
          { x: camera.position.x, z: camera.position.z },
          CLUES,
          collectedRef.current,
        );
        const nextCompass = nearest
          ? { ...nearest, arrow: getCompassArrow(nearest.direction, yawRef.current) }
          : null;
        const currentCompass = compassTargetRef.current;
        if (
          nextCompass?.target.id !== currentCompass?.target.id ||
          nextCompass?.arrow !== currentCompass?.arrow ||
          Math.round(nextCompass?.distance ?? -1) !== Math.round(currentCompass?.distance ?? -1)
        ) {
          compassTargetRef.current = nextCompass;
          setCompassTarget(nextCompass);
        }
      }
      animateShanghaiWorld(world, elapsedRef.current, delta);
      renderer.render(scene, camera);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("blur", pauseRuntime);
    window.addEventListener("focus", resumeRuntime);
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("pointerlockchange", onPointerLockChange);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    resize();
    frame();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("blur", pauseRuntime);
      window.removeEventListener("focus", resumeRuntime);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      if (clock.running) clock.stop();
      clearKeyboardInput();
      stopAmbient();
      startAmbientRef.current = () => {};
      stopAmbientRef.current = () => {};
      cameraRef.current = null;
      torchLightRef.current = null;
      if (worldRef.current === world) worldRef.current = null;
      world.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [activateSelectedItem, interact, setSelectedItem, showLocalizedNotice]);

  const modalActive = phase !== "playing";

  return (
    <main className={`game-shell phase-${phase}`}>
      <div className="eazo-global-chrome">
        <span className="eazo-branding">Made with Eazo</span>
        <button
          data-control-id="global-language-toggle"
          className="language-toggle"
          type="button"
          onClick={toggleLanguage}
          aria-label={isEnglish ? "切换至中文" : "Switch to English"}
        >
          {isEnglish ? "中文" : "EN"}
        </button>
      </div>
      <canvas
        data-control-id="game-canvas-control"
        ref={canvasRef}
        className="game-canvas"
        role="button"
        onClick={() => {
          if (phase !== "playing") return;
          startAmbientRef.current();
          requestPointerLock(canvasRef.current);
        }}
        onKeyDown={(event) => {
          if (phase !== "playing" || !["Enter", " "].includes(event.key)) return;
          event.preventDefault();
          startAmbientRef.current();
          requestPointerLock(canvasRef.current);
        }}
        aria-label={isEnglish
          ? "First-person voxel exploration of Shanghai at the end of dusk"
          : "末日黄昏中的像素上海第一人称探索场景"}
        aria-describedby="game-live-prompt"
        aria-hidden={modalActive}
        inert={modalActive}
        tabIndex={modalActive ? -1 : 0}
      />
      <div className="vignette" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <Hud
        collected={collected}
        nearby={nearby}
        nearbyNpc={nearbyNpc}
        nearbyRelay={nearbyRelay}
        phase={phase}
        modalActive={modalActive}
        selectedSlot={selectedSlot}
        onSelectSlot={setSelectedItem}
        activatedRelays={activatedRelays}
        compassTarget={compassTarget}
        batteryLevel={batteryLevel}
        inventoryCounts={inventoryCounts}
        itemNotice={itemNotice
          ? localizeNotice(itemNotice.key, itemNotice.values, isEnglish)
          : ""}
        torchEnabled={torchEnabled}
        isEnglish={isEnglish}
      />
      {phase === "intro" && <Intro onEnter={enterWorld} isEnglish={isEnglish} />}
      {activeClue && <ClueReader clue={activeClue} onClose={closeClue} isEnglish={isEnglish} />}
      {activeDialogue && <NpcDialogue dialogue={activeDialogue} onClose={closeDialogue} isEnglish={isEnglish} />}
      {mapOpen && (
        <WorldMapOverlay
          playerPosition={playerPosition}
          collected={collected}
          activatedRelays={activatedRelays}
          onClose={closeMap}
          isEnglish={isEnglish}
        />
      )}
      {phase === "ending" && (
        <Ending onContinue={continueExploring} onRestart={restart} isEnglish={isEnglish} />
      )}
      <TouchControls
        inputRef={inputRef}
        yawRef={yawRef}
        pitchRef={pitchRef}
        onInteract={interact}
        onJump={jump}
        onUse={activateSelectedItem}
        enabled={phase === "playing"}
        canInteract={Boolean(nearby || nearbyNpc || nearbyRelay)}
        modalActive={modalActive}
        isEnglish={isEnglish}
      />
    </main>
  );
}
