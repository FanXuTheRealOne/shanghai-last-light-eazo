function positionXZ(entity) {
  const position = entity?.position;
  if (Array.isArray(position)) return { x: Number(position[0]) || 0, z: Number(position[2]) || 0 };
  return { x: Number(position?.x) || 0, z: Number(position?.z) || 0 };
}

export function selectHotbarByKey(currentIndex, code, slotCount = 9) {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code ?? "");
  if (!match) return currentIndex;
  const next = Number(match[1]) - 1;
  return next < slotCount ? next : currentIndex;
}

export function cycleHotbar(currentIndex, direction, slotCount = 9) {
  if (!Number.isInteger(slotCount) || slotCount <= 0 || !direction) return currentIndex;
  const step = direction > 0 ? 1 : -1;
  return ((currentIndex + step) % slotCount + slotCount) % slotCount;
}

export function findNearestTarget(player, targets, excludedIds = []) {
  const excluded = new Set(excludedIds);
  let nearest = null;
  for (const target of targets ?? []) {
    if (!target?.id || excluded.has(target.id)) continue;
    const point = positionXZ(target);
    const dx = point.x - player.x;
    const dz = point.z - player.z;
    const distance = Math.hypot(dx, dz);
    if (!nearest || distance < nearest.distance) {
      nearest = {
        target,
        distance,
        direction: distance > 0 ? { x: dx / distance, z: dz / distance } : { x: 0, z: 0 },
      };
    }
  }
  return nearest;
}

export function activateRelay(activeIds, relayId) {
  if (!relayId || activeIds.includes(relayId)) return activeIds;
  return [...activeIds, relayId];
}

export function hasActivatedAllRelays(activeIds, relayCount) {
  return relayCount > 0 && activeIds.length >= relayCount;
}

export function advanceNpcRoute(state, route, delta, speed) {
  if (!Array.isArray(route) || route.length === 0) return { ...state, moving: false };
  const currentIndex = Number.isInteger(state.waypointIndex) ? state.waypointIndex : 0;
  const waypoint = route[((currentIndex % route.length) + route.length) % route.length];
  const dx = waypoint[0] - state.x;
  const dz = waypoint[1] - state.z;
  const distance = Math.hypot(dx, dz);
  const travel = Math.max(0, Number(delta) || 0) * Math.max(0, Number(speed) || 0);

  if (distance <= travel + 1e-9) {
    return {
      x: waypoint[0],
      z: waypoint[1],
      waypointIndex: (currentIndex + 1) % route.length,
      moving: route.length > 1,
    };
  }

  const ratio = travel / distance;
  return {
    x: state.x + dx * ratio,
    z: state.z + dz * ratio,
    waypointIndex: currentIndex,
    moving: travel > 0,
  };
}

export function findNearbyEntity(player, entities, radius) {
  const nearest = findNearestTarget(player, entities);
  if (!nearest || nearest.distance > radius) return null;
  return { entity: nearest.target, distance: nearest.distance };
}
