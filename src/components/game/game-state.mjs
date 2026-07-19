export function getMoveDelta(input, yaw, delta, speed) {
  const length = Math.hypot(input.right, input.forward) || 1;
  const right = input.right / length;
  const forward = input.forward / length;

  return {
    x: (right * Math.cos(yaw) + forward * Math.sin(yaw)) * speed * delta,
    z: (right * Math.sin(yaw) - forward * Math.cos(yaw)) * speed * delta,
  };
}

export function clampToWorld(position, bounds) {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, position.x)),
    z: Math.min(bounds.maxZ, Math.max(bounds.minZ, position.z)),
  };
}

export function findNearbyClue(position, clues, radius) {
  return (
    clues
      .map((clue) => ({
        clue,
        distance: Math.hypot(
          clue.position[0] - position.x,
          clue.position[2] - position.z,
        ),
      }))
      .filter(({ distance }) => distance <= radius)
      .sort((a, b) => a.distance - b.distance)[0]?.clue ?? null
  );
}

export const collectClue = (ids, id) =>
  ids.includes(id) ? ids : [...ids, id];

export const hasCollectedAll = (ids, total) => ids.length >= total;
