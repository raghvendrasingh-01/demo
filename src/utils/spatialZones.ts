export const HANDOFF_EDGE = 0.022;

export interface StageZoneBounds {
  entryEnd: number;
  exitStart: number;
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

  const flatShiftPx = Math.min(180, Math.max(40, (vh - h) * 0.5 + 140));
  const rawEntry = (vh - flatShiftPx) / span;
  const entryEnd = Math.max(0.25, Math.min(0.35, rawEntry));

  const rawExit = (h + flatShiftPx) / span;
  const minExit = Math.max(0.65, entryEnd + 0.16);
  const maxExit = disableExit ? 0.76 : 0.75;
  const exitStart = Math.max(minExit, Math.min(maxExit, rawExit));

  return { entryEnd, exitStart };
}

export function getZoneState(
  v: number,
  disableExit: boolean,
  entryEnd: number,
  exitStart: number
): ZoneState {
  if (v < entryEnd) {
    return {
      edge: clamp01((entryEnd - v) / entryEnd),
      dir: -1,
    };
  }
  if (!disableExit && v > exitStart) {
    return {
      edge: clamp01((v - exitStart) / (1 - exitStart)),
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
