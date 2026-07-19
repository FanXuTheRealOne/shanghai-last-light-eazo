export function getControlCapabilities({
  primaryCoarse = false,
  anyFine = false,
  hoverNone = false,
  maxTouchPoints = 0,
}) {
  const hasTouch = Number.isFinite(maxTouchPoints) && maxTouchPoints > 0;
  const touchPrimary = Boolean(
    primaryCoarse || (hoverNone && hasTouch && !anyFine),
  );

  return {
    pointerLockEnabled: Boolean(anyFine || !touchPrimary),
    showTouchControls: touchPrimary,
    pixelRatioCap: touchPrimary ? 1 : 1.5,
  };
}
