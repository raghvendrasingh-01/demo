import type { CSSProperties, FC, RefObject } from "react";

export interface TargetCursorProps {
  /** CSS selector for the elements the brackets lock onto. */
  targetSelector?: string;
  /** Color of the brackets and dot. */
  cursorColor?: string;
  /** Color the cursor blends to while locked onto a target. */
  cursorColorOnTarget?: string;
  /** Seconds per turn while the cursor roams. 0 stops the spin. */
  spinDuration?: number;
  /** How long the brackets take to snap onto a target, in seconds. */
  hoverDuration?: number;
  /** Lets the locked brackets lean slightly toward the cursor. */
  parallaxOn?: boolean;
  /** Hides the system cursor while this cursor is shown. */
  hideDefaultCursor?: boolean;
  /** Size of the reticle while roaming, in px. */
  size?: number;
  /** Length of each bracket arm, in px. */
  cornerSize?: number;
  /** Stroke width of the brackets, in px. */
  thickness?: number;
  /** Gap between a locked target and the brackets, in px. */
  padding?: number;
  /** Rounds the brackets to follow the target's corner radius. */
  matchRadius?: boolean;
  /** Size of the center dot, in px. 0 hides it. */
  dotSize?: number;
  /** CSS blend mode of the cursor. */
  blendMode?: CSSProperties["mixBlendMode"];
  /** Shows the data-cursor-label text of a locked target above the brackets. */
  showLabel?: boolean;
  /** Squeezes the brackets and dot while the mouse button is held. */
  clickEffect?: boolean;
  disabled?: boolean;
  /** Limits the cursor to one element. */
  container?: RefObject<HTMLElement | null> | HTMLElement | null;
}

declare const TargetCursor: FC<TargetCursorProps>;

export default TargetCursor;
