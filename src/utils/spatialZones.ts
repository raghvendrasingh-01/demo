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

export interface StageSnapTarget {
  id: string;
  y: number;
  minFlatY: number;
  maxFlatY: number;
}

export function computeStageFlatZone(
  docTop: number,
  stageHeight: number,
  viewportH: number,
  disableExit = false
): { targetY: number; minFlatY: number; maxFlatY: number } {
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
      : docTop - 96;

  if (maxFlatY < minFlatY) {
    const mid = (minFlatY + maxFlatY) * 0.5;
    return { targetY: mid, minFlatY: mid, maxFlatY: mid };
  }
  return {
    targetY: Math.min(maxFlatY, Math.max(minFlatY, idealY)),
    minFlatY,
    maxFlatY,
  };
}

export function computeStageFlatTargetY(
  docTop: number,
  stageHeight: number,
  viewportH: number,
  disableExit = false
): number {
  return computeStageFlatZone(docTop, stageHeight, viewportH, disableExit)
    .targetY;
}

const SNAP_STAGE_IDS = [
  "hero",
  "about",
  "tech",
  "projects",
  "arena",
  "contact",
  "singularity",
] as const;

export function getStageSnapTargets(): StageSnapTarget[] {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return [];
  }
  const vh = window.innerHeight;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  const targets: StageSnapTarget[] = [];

  for (const id of SNAP_STAGE_IDS) {
    if (id === "hero") {
      targets.push({ id, y: 0, minFlatY: 0, maxFlatY: 0 });
      continue;
    }
    if (id === "singularity") {
      targets.push({
        id,
        y: maxScroll,
        minFlatY: Math.max(0, maxScroll - 120),
        maxFlatY: maxScroll,
      });
      continue;
    }
    const el = document.getElementById(id);
    if (!el) continue;
    const wrapper =
      el.closest<HTMLElement>("[data-spatial-wrapper]") ?? el;
    const rect = wrapper.getBoundingClientRect();
    const docTop = rect.top + window.scrollY;
    const height = wrapper.offsetHeight || rect.height;
    const disableExit = wrapper.dataset.spatialDisableExit === "true";
    const zone = computeStageFlatZone(docTop, height, vh, disableExit);
    targets.push({
      id,
      y: Math.min(maxScroll, Math.max(0, Math.round(zone.targetY))),
      minFlatY: Math.min(maxScroll, Math.max(0, Math.round(zone.minFlatY))),
      maxFlatY: Math.min(maxScroll, Math.max(0, Math.round(zone.maxFlatY))),
    });
  }

  return targets;
}
