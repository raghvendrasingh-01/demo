import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { SectionWrapper } from "../../hoc";
import { ARENA_CONFIG } from "../../constants";
import type {
  TArenaCodeforcesRatingPoint,
  TArenaConfig,
  TArenaGitHubLanguage,
  TArenaLeetCodeRatingPoint,
  TArenaPlatformId,
} from "../../types";
import { useExperienceControls } from "../../context/ExperienceContext";
import { playClickChime, playHoverTick } from "../../utils/sound";
import { DecryptedText } from "../atoms/DecryptedText";
import { RollingCounter } from "../atoms/RollingCounter";

interface CfUserInfoResponse {
  status?: string;
  result?: Array<{
    rating?: number;
    maxRating?: number;
    rank?: string;
  }>;
}

interface CfRatingResponse {
  status?: string;
  result?: Array<{
    contestName?: string;
    newRating?: number;
    ratingUpdateTimeSeconds?: number;
  }>;
}

interface CfStatusResponse {
  status?: string;
  result?: Array<{
    creationTimeSeconds?: number;
    verdict?: string;
    problem?: {
      contestId?: number;
      index?: string;
      rating?: number;
    };
  }>;
}

interface GitHubUserResponse {
  public_repos?: number;
  followers?: number;
}

interface GitHubRepoItem {
  fork?: boolean;
  stargazers_count?: number;
  language?: string | null;
}

interface GitHubContribResponse {
  total?: {
    lastYear?: number;
  };
  contributions?: Array<{
    date?: string;
    count?: number;
  }>;
}

interface SegmentSpec {
  key: string;
  label: string;
  count: number;
  bg: string;
  textColor: string;
}

interface RatingPoint {
  label: string;
  rating: number;
  timestamp: number;
}

interface HeatmapCell {
  date: string;
  count: number;
  col: number;
  row: number;
  isFuture: boolean;
}

function formatRankTitle(rank?: string): string {
  if (!rank) return "Unrated";
  return rank
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function computeSegmentWidths(
  segments: SegmentSpec[]
): Array<SegmentSpec & { widthPct: number }> {
  const nonZero = segments.filter((s) => s.count > 0);
  if (nonZero.length === 0) return [];
  const total = nonZero.reduce((sum, s) => sum + s.count, 0);
  const floorPct =
    nonZero.length >= 4
      ? 14
      : nonZero.length === 3
      ? 18
      : nonZero.length === 2
      ? 22
      : 100;
  const floored = nonZero.map((s) =>
    Math.max(floorPct, (s.count / total) * 100)
  );
  const flooredSum = floored.reduce((sum, v) => sum + v, 0);
  return nonZero.map((s, idx) => ({
    ...s,
    widthPct: (floored[idx] / flooredSum) * 100,
  }));
}

function getHeatmapColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return "#141210";
  const ratio = count / maxCount;
  if (ratio <= 0.25) return "#3D1E12";
  if (ratio <= 0.5) return "#7C3216";
  if (ratio <= 0.75) return "#D95B16";
  return "#FF7A1A";
}

function buildHeatmapGrid(
  calendar: Record<string, number>,
  weeks: number
): { cells: HeatmapCell[]; maxCount: number; totalInRange: number } {
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);

  const keys = Object.keys(calendar).sort();
  let anchorTime = todayUtc.getTime();
  if (keys.length > 0) {
    const latestMs = Date.parse(`${keys[keys.length - 1]}T00:00:00Z`);
    if (!Number.isNaN(latestMs) && latestMs > anchorTime) {
      anchorTime = latestMs;
    }
  }

  const anchorDate = new Date(anchorTime);
  const dayOfWeek = anchorDate.getUTCDay();
  const endSundayOffset = 6 - dayOfWeek;
  const gridEnd = new Date(anchorTime + endSundayOffset * 86400000);
  const totalDays = weeks * 7;
  const gridStart = new Date(gridEnd.getTime() - (totalDays - 1) * 86400000);

  const cells: HeatmapCell[] = [];
  let maxCount = 0;
  let totalInRange = 0;

  for (let i = 0; i < totalDays; i++) {
    const cellDate = new Date(gridStart.getTime() + i * 86400000);
    const iso = cellDate.toISOString().slice(0, 10);
    const isFuture = cellDate.getTime() > anchorTime;
    const count = isFuture ? 0 : Math.max(0, Number(calendar[iso]) || 0);
    if (count > maxCount) maxCount = count;
    totalInRange += count;
    cells.push({
      date: iso,
      count,
      col: Math.floor(i / 7),
      row: i % 7,
      isFuture,
    });
  }

  return { cells, maxCount, totalInRange };
}

const ActivityHeatmap = ({
  calendar,
  unitLabel,
  title,
}: {
  calendar: Record<string, number>;
  unitLabel: string;
  title: string;
}) => {
  const [hovered, setHovered] = useState<{ date: string; count: number } | null>(
    null
  );

  const desktopGrid = useMemo(() => buildHeatmapGrid(calendar, 52), [calendar]);
  const mobileGrid = useMemo(() => buildHeatmapGrid(calendar, 26), [calendar]);

  const cellSize = 11;
  const gap = 3;
  const step = cellSize + gap;

  const renderSvg = (
    grid: { cells: HeatmapCell[]; maxCount: number },
    weeks: number
  ) => {
    const width = weeks * step - gap;
    const height = 7 * step - gap;
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={title}
      >
        {grid.cells.map((cell) =>
          cell.isFuture ? null : (
            <rect
              key={cell.date}
              x={cell.col * step}
              y={cell.row * step}
              width={cellSize}
              height={cellSize}
              rx={1}
              fill={getHeatmapColor(cell.count, grid.maxCount)}
              stroke={
                hovered?.date === cell.date
                  ? "#F5F0E6"
                  : "rgba(232, 184, 109, 0.1)"
              }
              strokeWidth={hovered?.date === cell.date ? 1.2 : 0.75}
              tabIndex={0}
              onMouseEnter={() =>
                setHovered({ date: cell.date, count: cell.count })
              }
              onFocus={() =>
                setHovered({ date: cell.date, count: cell.count })
              }
              onMouseLeave={() => setHovered(null)}
              onBlur={() => setHovered(null)}
              className="cursor-pointer outline-none transition-opacity"
            />
          )
        )}
      </svg>
    );
  };

  return (
    <div className="border border-[#E8B86D]/15 bg-[#0E0D0C]/80 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E8B86D]">
          {title}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B8B0A4]">
          {hovered
            ? `${hovered.date} · ${hovered.count} ${unitLabel}`
            : `${desktopGrid.totalInRange} ${unitLabel} (52W)`}
        </span>
      </div>

      <div className="hidden md:block">{renderSvg(desktopGrid, 52)}</div>
      <div className="md:hidden">{renderSvg(mobileGrid, 26)}</div>

      <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#B8B0A4]">
        <span>LESS</span>
        <div className="flex items-center gap-1">
          {["#141210", "#3D1E12", "#7C3216", "#D95B16", "#FF7A1A"].map((bg) => (
            <span
              key={bg}
              className="h-2.5 w-2.5 border border-[#E8B86D]/15"
              style={{ backgroundColor: bg }}
            />
          ))}
        </div>
        <span>MORE</span>
      </div>
    </div>
  );
};

const RatingCurve = ({
  points,
  title,
}: {
  points: RatingPoint[];
  title: string;
}) => {
  const gradId = useId();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const width = 560;
    const height = 196;
    const padL = 44;
    const padR = 18;
    const padT = 22;
    const padB = 26;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const ratings = points.map((p) => p.rating);
    const rawMin = Math.min(...ratings);
    const rawMax = Math.max(...ratings);
    const span = Math.max(40, rawMax - rawMin);
    const minY = Math.floor((rawMin - span * 0.18) / 10) * 10;
    const maxY = Math.ceil((rawMax + span * 0.18) / 10) * 10;
    const ySpan = Math.max(1, maxY - minY);

    let peakIdx = 0;
    const coords = points.map((p, idx) => {
      if (p.rating > points[peakIdx].rating) peakIdx = idx;
      const x =
        points.length === 1
          ? padL + innerW * 0.5
          : padL + (idx / (points.length - 1)) * innerW;
      const y = padT + (1 - (p.rating - minY) / ySpan) * innerH;
      return { ...p, x, y, idx };
    });

    const linePath = coords
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");
    const baseY = padT + innerH;
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`
        : "";

    return {
      width,
      height,
      padL,
      padR,
      padT,
      innerW,
      innerH,
      minY,
      maxY,
      coords,
      peakIdx,
      linePath,
      areaPath,
    };
  }, [points]);

  const focusedPoint =
    activeIdx !== null && chart.coords[activeIdx]
      ? chart.coords[activeIdx]
      : chart.coords[chart.peakIdx];

  return (
    <div className="border border-[#E8B86D]/15 bg-[#0E0D0C]/80 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E8B86D]">
          {title}
        </span>
        {focusedPoint && (
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5F0E6]">
            {focusedPoint.label} ·{" "}
            <span className="text-[#FF7A1A]">{focusedPoint.rating}</span>
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        className="block h-auto w-full overflow-visible"
        role="img"
        aria-label={title}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7A1A" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FF7A1A" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((t) => {
          const y = chart.padT + t * chart.innerH;
          const labelVal = Math.round(
            chart.maxY - t * (chart.maxY - chart.minY)
          );
          return (
            <g key={t}>
              <line
                x1={chart.padL}
                y1={y}
                x2={chart.width - chart.padR}
                y2={y}
                stroke="rgba(232, 184, 109, 0.1)"
                strokeWidth="1"
              />
              <text
                x={chart.padL - 8}
                y={y + 3}
                textAnchor="end"
                fill="#B8B0A4"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {chart.areaPath && <path d={chart.areaPath} fill={`url(#${gradId})`} />}
        {chart.linePath && (
          <path
            d={chart.linePath}
            fill="none"
            stroke="#FF7A1A"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {chart.coords.map((pt) => {
          const isPeak = pt.idx === chart.peakIdx;
          const isHovered = activeIdx === pt.idx;
          return (
            <g key={`${pt.label}-${pt.idx}`}>
              {isPeak && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="6.5"
                  fill="none"
                  stroke="#E8B86D"
                  strokeWidth="1.2"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5 : isPeak ? 4 : 3.2}
                fill={isPeak ? "#E8B86D" : "#FF7A1A"}
                stroke="#09090B"
                strokeWidth="1.5"
                tabIndex={0}
                onMouseEnter={() => setActiveIdx(pt.idx)}
                onFocus={() => setActiveIdx(pt.idx)}
                onMouseLeave={() => setActiveIdx(null)}
                onBlur={() => setActiveIdx(null)}
                className="cursor-pointer outline-none"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const Arena = () => {
  const { classicView, prefersReducedMotion } = useExperienceControls();
  const disableMotion = classicView || prefersReducedMotion;

  const [activePlatform, setActivePlatform] =
    useState<TArenaPlatformId>("leetcode");
  const [arenaData, setArenaData] = useState<TArenaConfig>(ARENA_CONFIG);
  const [snapshotLoaded, setSnapshotLoaded] = useState(false);
  const [liveSynced, setLiveSynced] = useState<{
    leetcode: boolean;
    codeforces: boolean;
    github: boolean;
  }>({
    leetcode: false,
    codeforces: false,
    github: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    const loadSnapshot = async () => {
      try {
        const res = await fetch("/data/arena-stats.json", {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as Partial<TArenaConfig>;
        if (!mounted || !json) return;

        setArenaData((prev) => ({
          updatedAt: json.updatedAt ?? prev.updatedAt,
          leetcode: {
            ...prev.leetcode,
            ...(json.leetcode ?? {}),
            ratingHistory: Array.isArray(json.leetcode?.ratingHistory)
              ? json.leetcode.ratingHistory
              : prev.leetcode.ratingHistory,
            calendar:
              json.leetcode?.calendar &&
              typeof json.leetcode.calendar === "object"
                ? json.leetcode.calendar
                : prev.leetcode.calendar,
          },
          codeforces: {
            ...prev.codeforces,
            ...(json.codeforces ?? {}),
            difficultyBuckets: {
              ...prev.codeforces.difficultyBuckets,
              ...(json.codeforces?.difficultyBuckets ?? {}),
            },
            ratingHistory: Array.isArray(json.codeforces?.ratingHistory)
              ? json.codeforces.ratingHistory
              : prev.codeforces.ratingHistory,
            calendar:
              json.codeforces?.calendar &&
              typeof json.codeforces.calendar === "object"
                ? json.codeforces.calendar
                : prev.codeforces.calendar,
          },
          github: {
            ...prev.github,
            ...(json.github ?? {}),
            topLanguages: Array.isArray(json.github?.topLanguages)
              ? json.github.topLanguages
              : prev.github.topLanguages,
            calendar:
              json.github?.calendar && typeof json.github.calendar === "object"
                ? json.github.calendar
                : prev.github.calendar,
          },
        }));
        setSnapshotLoaded(true);
      } catch {
      }
    };

    const syncCodeforces = async () => {
      try {
        const handle = ARENA_CONFIG.codeforces.handle;
        const [infoRes, ratingRes, statusRes] = await Promise.all([
          fetch(`https://codeforces.com/api/user.info?handles=${handle}`, {
            signal: controller.signal,
          }),
          fetch(`https://codeforces.com/api/user.rating?handle=${handle}`, {
            signal: controller.signal,
          }),
          fetch(`https://codeforces.com/api/user.status?handle=${handle}`, {
            signal: controller.signal,
          }),
        ]);

        if (!infoRes.ok || !ratingRes.ok || !statusRes.ok) return;

        const [infoJson, ratingJson, statusJson] = (await Promise.all([
          infoRes.json(),
          ratingRes.json(),
          statusRes.json(),
        ])) as [CfUserInfoResponse, CfRatingResponse, CfStatusResponse];

        if (
          !mounted ||
          infoJson.status !== "OK" ||
          !Array.isArray(infoJson.result) ||
          infoJson.result.length === 0
        ) {
          return;
        }

        const profile = infoJson.result[0];
        const ratingList =
          ratingJson.status === "OK" && Array.isArray(ratingJson.result)
            ? ratingJson.result
            : [];
        const nextHistory: TArenaCodeforcesRatingPoint[] = ratingList.map(
          (item) => ({
            contestName: item.contestName ?? "Codeforces Round",
            rating: Number(item.newRating) || 0,
            timestamp: Number(item.ratingUpdateTimeSeconds) || 0,
          })
        );

        const solvedMap = new Map<string, number | undefined>();
        const cal: Record<string, number> = {};
        if (statusJson.status === "OK" && Array.isArray(statusJson.result)) {
          for (const sub of statusJson.result) {
            if (typeof sub.creationTimeSeconds === "number") {
              const day = new Date(sub.creationTimeSeconds * 1000)
                .toISOString()
                .slice(0, 10);
              cal[day] = (cal[day] || 0) + 1;
            }
            if (sub.verdict === "OK" && sub.problem) {
              const key = `${sub.problem.contestId ?? ""}-${sub.problem.index ?? ""}`;
              if (!solvedMap.has(key)) {
                solvedMap.set(key, sub.problem.rating);
              }
            }
          }
        }

        let low = 0;
        let mid = 0;
        let high = 0;
        solvedMap.forEach((rating) => {
          if (typeof rating !== "number" || rating <= 1200) {
            low += 1;
          } else if (rating <= 1600) {
            mid += 1;
          } else {
            high += 1;
          }
        });

        setArenaData((prev) => ({
          ...prev,
          codeforces: {
            ...prev.codeforces,
            rankTitle: formatRankTitle(profile.rank),
            rating:
              typeof profile.rating === "number"
                ? profile.rating
                : prev.codeforces.rating,
            maxRating:
              typeof profile.maxRating === "number"
                ? profile.maxRating
                : prev.codeforces.maxRating,
            totalSolved:
              solvedMap.size > 0 ? solvedMap.size : prev.codeforces.totalSolved,
            contests:
              ratingList.length > 0
                ? ratingList.length
                : prev.codeforces.contests,
            difficultyBuckets:
              solvedMap.size > 0
                ? { low, mid, high }
                : prev.codeforces.difficultyBuckets,
            ratingHistory:
              nextHistory.length > 0
                ? nextHistory
                : prev.codeforces.ratingHistory,
            calendar:
              Object.keys(cal).length > 0 ? cal : prev.codeforces.calendar,
          },
        }));
        setLiveSynced((prev) => ({ ...prev, codeforces: true }));
      } catch {
      }
    };

    const syncGitHub = async () => {
      try {
        const handle = ARENA_CONFIG.github.handle;
        const [userRes, reposRes, contribRes] = await Promise.all([
          fetch(`https://api.github.com/users/${handle}`, {
            signal: controller.signal,
          }),
          fetch(
            `https://api.github.com/users/${handle}/repos?per_page=100&type=owner`,
            { signal: controller.signal }
          ),
          fetch(
            `https://github-contributions-api.jogruber.de/v4/${handle}?y=last`,
            { signal: controller.signal }
          ).catch(() => null),
        ]);

        if (!mounted || !userRes.ok || !reposRes.ok) return;

        const [userJson, reposJson] = (await Promise.all([
          userRes.json(),
          reposRes.json(),
        ])) as [GitHubUserResponse, GitHubRepoItem[]];

        const ownerRepos = Array.isArray(reposJson)
          ? reposJson.filter((r) => !r.fork)
          : [];
        const totalStars = ownerRepos.reduce(
          (sum, r) => sum + (Number(r.stargazers_count) || 0),
          0
        );
        const langCounts = new Map<string, number>();
        for (const repo of ownerRepos) {
          if (repo.language) {
            langCounts.set(
              repo.language,
              (langCounts.get(repo.language) || 0) + 1
            );
          }
        }
        const langTotal =
          Array.from(langCounts.values()).reduce((sum, n) => sum + n, 0) || 1;
        const topLanguages: TArenaGitHubLanguage[] = Array.from(
          langCounts.entries()
        )
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4)
          .map(([name, count]) => ({
            name,
            count,
            percentage: Math.round((count / langTotal) * 100),
          }));

        let nextCal: Record<string, number> | null = null;
        let nextTotalContrib: number | null = null;
        if (contribRes && contribRes.ok) {
          const contribJson =
            (await contribRes.json()) as GitHubContribResponse;
          const calMap: Record<string, number> = {};
          for (const item of contribJson.contributions ?? []) {
            if (item.date && Number(item.count) > 0) {
              calMap[item.date] = Number(item.count);
            }
          }
          if (Object.keys(calMap).length > 0) {
            nextCal = calMap;
          }
          if (typeof contribJson.total?.lastYear === "number") {
            nextTotalContrib = contribJson.total.lastYear;
          }
        }

        if (!mounted) return;
        setArenaData((prev) => ({
          ...prev,
          github: {
            ...prev.github,
            totalContributions:
              nextTotalContrib ?? prev.github.totalContributions,
            publicRepos:
              typeof userJson.public_repos === "number"
                ? userJson.public_repos
                : prev.github.publicRepos,
            totalStars: ownerRepos.length > 0 ? totalStars : prev.github.totalStars,
            followers:
              typeof userJson.followers === "number"
                ? userJson.followers
                : prev.github.followers,
            topLanguages:
              topLanguages.length > 0
                ? topLanguages
                : prev.github.topLanguages,
            calendar: nextCal ?? prev.github.calendar,
          },
        }));
        setLiveSynced((prev) => ({ ...prev, github: true }));
      } catch {
      }
    };

    void loadSnapshot().then(() => {
      if (!mounted) return;
      void syncCodeforces();
      void syncGitHub();
    });

    return () => {
      mounted = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const timerId = window.setTimeout(
      () => {
        window.dispatchEvent(
          new CustomEvent("raghav:invalidate-stage", {
            detail: { stageId: "arena" },
          })
        );
      },
      disableMotion ? 20 : 280
    );
    return () => window.clearTimeout(timerId);
  }, [
    activePlatform,
    snapshotLoaded,
    liveSynced.codeforces,
    liveSynced.github,
    disableMotion,
  ]);

  const combinedSolved =
    arenaData.leetcode.totalSolved + arenaData.codeforces.totalSolved;
  const combinedContests =
    arenaData.leetcode.contests + arenaData.codeforces.contests;

  const isLeetCode = activePlatform === "leetcode";
  const isCodeforces = activePlatform === "codeforces";
  const isGitHub = activePlatform === "github";

  const isPlatformSynced = isLeetCode
    ? snapshotLoaded || liveSynced.leetcode
    : isCodeforces
    ? liveSynced.codeforces || snapshotLoaded
    : liveSynced.github || snapshotLoaded;

  const headlineText = isLeetCode
    ? arenaData.leetcode.rankTitle
    : isCodeforces
    ? arenaData.codeforces.rankTitle
    : `${arenaData.github.totalContributions}+`;

  const subCaption = isLeetCode
    ? `LEETCODE · ${arenaData.leetcode.rankTitle.toUpperCase()} · ${arenaData.leetcode.totalSolved} PROBLEMS SOLVED`
    : isCodeforces
    ? `CODEFORCES · ${arenaData.codeforces.rankTitle.toUpperCase()} · MAX ${arenaData.codeforces.maxRating}`
    : `GITHUB · @${arenaData.github.handle.toUpperCase()} · ${arenaData.github.publicRepos} PUBLIC REPOS`;

  const statCells = useMemo(() => {
    if (isLeetCode) {
      return [
        { label: "PROBLEMS SOLVED", value: arenaData.leetcode.totalSolved },
        { label: "EASY", value: arenaData.leetcode.easy },
        { label: "MEDIUM", value: arenaData.leetcode.medium },
        { label: "HARD", value: arenaData.leetcode.hard },
      ];
    }
    if (isCodeforces) {
      return [
        { label: "CURRENT RATING", value: arenaData.codeforces.rating },
        { label: "MAX RATING", value: arenaData.codeforces.maxRating },
        { label: "PROBLEMS SOLVED", value: arenaData.codeforces.totalSolved },
        { label: "CONTESTS", value: arenaData.codeforces.contests },
      ];
    }
    return [
      {
        label: "CONTRIBUTIONS (1Y)",
        value: arenaData.github.totalContributions,
      },
      { label: "PUBLIC REPOS", value: arenaData.github.publicRepos },
      { label: "TOTAL STARS", value: arenaData.github.totalStars },
      { label: "FOLLOWERS", value: arenaData.github.followers },
    ];
  }, [isLeetCode, isCodeforces, arenaData]);

  const rawSegments: SegmentSpec[] = useMemo(() => {
    if (isLeetCode) {
      return [
        {
          key: "easy",
          label: `${arenaData.leetcode.easy} EASY`,
          count: arenaData.leetcode.easy,
          bg: "#2B1911",
          textColor: "#F5F0E6",
        },
        {
          key: "medium",
          label: `${arenaData.leetcode.medium} MEDIUM`,
          count: arenaData.leetcode.medium,
          bg: "#7C3216",
          textColor: "#F5F0E6",
        },
        {
          key: "hard",
          label: `${arenaData.leetcode.hard} HARD`,
          count: arenaData.leetcode.hard,
          bg: "#FF7A1A",
          textColor: "#09090B",
        },
      ];
    }
    if (isCodeforces) {
      return [
        {
          key: "low",
          label: `${arenaData.codeforces.difficultyBuckets.low} <=1200`,
          count: arenaData.codeforces.difficultyBuckets.low,
          bg: "#2B1911",
          textColor: "#F5F0E6",
        },
        {
          key: "mid",
          label: `${arenaData.codeforces.difficultyBuckets.mid} 1300-1600`,
          count: arenaData.codeforces.difficultyBuckets.mid,
          bg: "#7C3216",
          textColor: "#F5F0E6",
        },
        {
          key: "high",
          label: `${arenaData.codeforces.difficultyBuckets.high} 1700+`,
          count: arenaData.codeforces.difficultyBuckets.high,
          bg: "#FF7A1A",
          textColor: "#09090B",
        },
      ];
    }
    const ghTones = [
      { bg: "#FF7A1A", textColor: "#09090B" },
      { bg: "#D95B16", textColor: "#09090B" },
      { bg: "#7C3216", textColor: "#F5F0E6" },
      { bg: "#2B1911", textColor: "#F5F0E6" },
    ];
    return arenaData.github.topLanguages.slice(0, 4).map((lang, idx) => ({
      key: lang.name,
      label: `${lang.name.toUpperCase()} ${lang.percentage}%`,
      count: lang.count,
      bg: ghTones[idx % ghTones.length].bg,
      textColor: ghTones[idx % ghTones.length].textColor,
    }));
  }, [isLeetCode, isCodeforces, arenaData]);

  const visibleSegments = useMemo(
    () => computeSegmentWidths(rawSegments),
    [rawSegments]
  );

  const barHeaderLeft = isLeetCode
    ? `LeetCode — ${arenaData.leetcode.totalSolved} solved`
    : isCodeforces
    ? `Codeforces — ${arenaData.codeforces.totalSolved} solved`
    : `GitHub — ${arenaData.github.totalContributions} contributions (1y)`;

  const barHeaderRight = isLeetCode
    ? `${arenaData.leetcode.easy}E · ${arenaData.leetcode.medium}M · ${arenaData.leetcode.hard}H`
    : isCodeforces
    ? `${arenaData.codeforces.difficultyBuckets.low} <=1200 · ${arenaData.codeforces.difficultyBuckets.mid} 1300-1600 · ${arenaData.codeforces.difficultyBuckets.high} 1700+`
    : arenaData.github.topLanguages
        .slice(0, 4)
        .map((l) => `${l.name} ${l.percentage}%`)
        .join(" · ");

  const activeCalendar = isLeetCode
    ? arenaData.leetcode.calendar
    : isCodeforces
    ? arenaData.codeforces.calendar
    : arenaData.github.calendar;

  const hasCalendar = Object.keys(activeCalendar).length > 0;

  const activeRatingPoints: RatingPoint[] = useMemo(() => {
    if (isLeetCode) {
      return arenaData.leetcode.ratingHistory.map(
        (pt: TArenaLeetCodeRatingPoint) => ({
          label: pt.title,
          rating: pt.rating,
          timestamp: pt.timestamp,
        })
      );
    }
    if (isCodeforces) {
      return arenaData.codeforces.ratingHistory.map(
        (pt: TArenaCodeforcesRatingPoint) => ({
          label: pt.contestName,
          rating: pt.rating,
          timestamp: pt.timestamp,
        })
      );
    }
    return [];
  }, [isLeetCode, isCodeforces, arenaData]);

  const showRatingCurve = !isGitHub && activeRatingPoints.length >= 2;

  return (
    <div className="w-full min-w-0">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#FF7A1A]">
            <DecryptedText text="STAGE 04 • THE ARENA" accentColor="#E8B86D" />
          </p>
          <h2 className="font-display mt-2 text-[32px] font-black leading-[1.04] tracking-[-0.02em] text-[#F5F0E6] xs:text-[38px] sm:text-[48px] lg:text-[56px]">
            Numbers from the late-night arena.
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-3 self-start lg:self-end lg:pb-1">
          <span className="h-[1px] w-8 bg-[#FF7A1A]" />
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8B0A4]">
            {combinedSolved}+ PROBLEMS · {combinedContests} CONTESTS
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Competitive Programming and Engineering Platforms"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { id: "leetcode", label: "LEETCODE" },
              { id: "codeforces", label: "CODEFORCES" },
              { id: "github", label: "GITHUB" },
            ] as const
          ).map((tab) => {
            const active = activePlatform === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-cursor-label={tab.label}
                onMouseEnter={() => playHoverTick()}
                onClick={() => {
                  if (activePlatform !== tab.id) {
                    playClickChime();
                    setActivePlatform(tab.id);
                  }
                }}
                className={`cursor-target border px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.2em] transition-colors ${
                  active
                    ? "border-[#FF7A1A] bg-[#FF7A1A] text-[#09090B]"
                    : "border-[#E8B86D]/25 bg-[#121110] text-[#B8B0A4] hover:border-[#FF7A1A]/60 hover:text-[#F5F0E6]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-2 border border-[#E8B86D]/20 bg-[#121110] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#B8B0A4]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isPlatformSynced ? "bg-[#00CEA8]" : "bg-[#E8B86D]"
            }`}
          />
          <span>{isPlatformSynced ? "LIVE SYNC" : "CACHED"}</span>
        </div>
      </div>

      <div className="mt-6 border-y border-[#E8B86D]/15 py-8 lg:py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePlatform}
            initial={disableMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={disableMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: disableMotion ? 0 : 0.2, ease: "easeOut" }}
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10"
          >
            <div className="min-w-0 lg:col-span-7">
              <div
                className="font-display italic font-black leading-[0.94] tracking-[-0.03em] text-[#F5F0E6] break-words"
                style={{
                  fontSize:
                    headlineText.length > 10
                      ? "clamp(2.8rem, 7vw, 6.25rem)"
                      : "clamp(3.75rem, 10vw, 8.5rem)",
                }}
              >
                {headlineText}
              </div>
              <p className="mt-4 font-mono text-xs uppercase tracking-[0.2em] text-[#E8B86D]">
                {subCaption}
              </p>
            </div>

            <div className="lg:col-span-5">
              <div className="grid grid-cols-2 border border-[#E8B86D]/15 bg-[#0E0D0C]/80">
                {statCells.map((cell, idx) => (
                  <div
                    key={cell.label}
                    className={`p-5 sm:p-6 ${
                      idx % 2 === 0 ? "border-r border-[#E8B86D]/15" : ""
                    } ${idx < 2 ? "border-b border-[#E8B86D]/15" : ""}`}
                  >
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#B8B0A4]">
                      {cell.label}
                    </div>
                    <div className="font-display mt-2 text-3xl font-bold tabular-nums text-[#F5F0E6] sm:text-4xl">
                      <RollingCounter value={cell.value} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="font-semibold text-[#F5F0E6]">{barHeaderLeft}</span>
          <span className="tracking-[0.12em] text-[#B8B0A4]">
            {barHeaderRight}
          </span>
        </div>

        <div className="mt-3 flex h-9 w-full overflow-hidden border border-[#E8B86D]/20 bg-[#121110]">
          {visibleSegments.map((seg) => (
            <div
              key={seg.key}
              style={{
                width: `${seg.widthPct}%`,
                backgroundColor: seg.bg,
                color: seg.textColor,
              }}
              className="flex h-full items-center justify-center overflow-hidden px-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-[width] duration-300"
            >
              <span className="truncate whitespace-nowrap">{seg.label}</span>
            </div>
          ))}
        </div>
      </div>

      {(hasCalendar || showRatingCurve) && (
        <div
          className={`mt-6 grid grid-cols-1 gap-5 ${
            hasCalendar && showRatingCurve ? "lg:grid-cols-12" : ""
          }`}
        >
          {hasCalendar && (
            <div className={showRatingCurve ? "lg:col-span-7" : "w-full"}>
              <ActivityHeatmap
                calendar={activeCalendar}
                unitLabel={isGitHub ? "CONTRIBUTIONS" : "SUBMISSIONS"}
                title={
                  isLeetCode
                    ? "LEETCODE SUBMISSION HEATMAP"
                    : isCodeforces
                    ? "CODEFORCES SUBMISSION HEATMAP"
                    : "GITHUB CONTRIBUTION HEATMAP"
                }
              />
            </div>
          )}

          {showRatingCurve && (
            <div className={hasCalendar ? "lg:col-span-5" : "w-full"}>
              <RatingCurve
                points={activeRatingPoints}
                title={
                  isLeetCode
                    ? "LEETCODE CONTEST RATING"
                    : "CODEFORCES CONTEST RATING"
                }
              />
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8B86D]/15 pt-5">
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={arenaData.leetcode.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="LeetCode"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className="cursor-target inline-flex items-center gap-2 border border-[#E8B86D]/25 bg-[#121110] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:text-[#FF7A1A]"
          >
            <span>LEETCODE</span>
            <span aria-hidden="true">↗</span>
          </a>
          <a
            href={arenaData.codeforces.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="Codeforces"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className="cursor-target inline-flex items-center gap-2 border border-[#E8B86D]/25 bg-[#121110] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:text-[#FF7A1A]"
          >
            <span>CODEFORCES</span>
            <span aria-hidden="true">↗</span>
          </a>
          <a
            href={arenaData.github.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor-label="GitHub"
            onMouseEnter={() => playHoverTick()}
            onClick={() => playClickChime()}
            className="cursor-target inline-flex items-center gap-2 border border-[#E8B86D]/25 bg-[#121110] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#F5F0E6] transition hover:border-[#FF7A1A] hover:text-[#FF7A1A]"
          >
            <span>GITHUB</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#B8B0A4]">
          @{arenaData.leetcode.handle} / @{arenaData.codeforces.handle}
        </span>
      </div>
    </div>
  );
};

export default SectionWrapper(Arena, "arena");
