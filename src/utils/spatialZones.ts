export const HANDOFF_EDGE = 0.022;

export interface StageZoneBounds {
  entryStart: number;
  entryEnd: number;
  exitStart: number;
  exitEnd: number;
}

export interface ZoneState {
  edge: number;
  dir: -1 | 0 | 1;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function computeStageZones(
  stageHeight: number,
  viewportH: number,
  disableExit = false
): StageZoneBounds {
  const h = Math.max(1, stageHeight);
  const vh = Math.max(1, viewportH);
  const span = vh + h;

  const entryStart = Math.max(0.02, Math.min(0.2, (0.2 * vh) / span));
  const exitEnd = Math.max(0.76, Math.min(0.98, 1 - (0.28 * vh) / span));

  const flatShiftPx = Math.min(180, Math.max(40, (vh - h) * 0.5 + 120));
  const rawEntry = (vh - flatShiftPx) / span;
  const entryEnd = Math.max(entryStart + 0.14, Math.min(0.4, rawEntry));

  const rawExit = (h + flatShiftPx * 0.7) / span;
  const minExit = Math.max(entryEnd + 0.12, 0.56);
  const maxExit = disableExit
    ? Math.max(minExit, exitEnd - 0.08)
    : Math.max(minExit, exitEnd - 0.15);
  const exitStart = Math.max(minExit, Math.min(maxExit, rawExit));

  return { entryStart, entryEnd, exitStart, exitEnd };
}

export function getZoneState(
  v: number,
  disableExit: boolean,
  entryEnd: number,
  exitStart: number,
  entryStart = 0,
  exitEnd = 1
): ZoneState {
  if (v < entryEnd) {
    return {
      edge: clamp01((entryEnd - v) / Math.max(0.01, entryEnd - entryStart)),
      dir: -1,
    };
  }
  if (!disableExit && v > exitStart) {
    return {
      edge: clamp01((v - exitStart) / Math.max(0.01, exitEnd - exitStart)),
      dir: 1,
    };
  }
  return { edge: 0, dir: 0 };
}

export function computeStageFlatTargetY(
  docTop: number,
  stageHeight: number,
  viewportH: number,
  disableExit = false
): number {
  const { entryEnd, exitStart } = computeStageZones(
    stageHeight,
    viewportH,
    disableExit
  );
  const span = viewportH + stageHeight;
  const minFlatY = docTop - viewportH + (entryEnd + 0.025) * span;
  const maxFlatY = disableExit
    ? docTop - viewportH + 0.72 * span
    : docTop - viewportH + (exitStart - 0.025) * span;
  const idealY =
    stageHeight < viewportH
      ? docTop - (viewportH - stageHeight) * 0.5
      : docTop - 16;

  if (maxFlatY < minFlatY) {
    return (minFlatY + maxFlatY) * 0.5;
  }
  return Math.min(maxFlatY, Math.max(minFlatY, idealY));
}
