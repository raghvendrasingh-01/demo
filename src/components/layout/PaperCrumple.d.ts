import type { CSSProperties, FC } from "react";

export type PaperCrumpleState = "holding" | "flat" | "crumpled" | "creased";

export interface PaperCrumpleProps {
  /** Image URL rendered on the front face of the paper. */
  src: string;
  /** Accessible image description. */
  alt?: string;
  /** Optional image printed on the reverse side. */
  backSrc?: string;
  /** Unfolded paper width in px. */
  width?: number;
  /** Unfolded paper height in px. */
  height?: number;
  /** Height of the interactive stage container in px. */
  sceneHeight?: number;
  /** Texture fit mode. */
  imageFit?: "cover" | "contain";
  /** Behavior when pointer/key hold ends. */
  releaseBehavior?: "stay" | "restore" | "creased";
  /** Maximum fold amount while held [0..1]. */
  crumpleAmount?: number;
  /** Approximate settling time while held, in seconds. */
  crumpleDuration?: number;
  /** Approximate unfolding time when released, in seconds. */
  releaseDuration?: number;
  /** Number of crease guides in the paper solver (3..16). */
  foldCount?: number;
  /** Blend from rounded wrinkles (0) to angular creases (1). */
  foldSharpness?: number;
  /** Compression depth (0..2). */
  wrinkleDepth?: number;
  /** Residual crease relief [0..1] for creased release mode. */
  creaseStrength?: number;
  /** Color of the unprinted back of the sheet. */
  paperColor?: string;
  /** Material roughness [0..1]. */
  roughness?: number;
  /** Fine paper-grain bump strength [0..1]. */
  paperTexture?: number;
  /** Directional key light intensity. */
  lightIntensity?: number;
  /** Key light angle in degrees. */
  lightAngle?: number;
  /** Enable self-shadowing and soft drop shadow. */
  shadow?: boolean;
  /** Shadow opacity [0..1]. */
  shadowOpacity?: number;
  /** Allow dragging while held. */
  draggable?: boolean;
  /** Maximum tilt in degrees while dragging. */
  dragRotation?: number;
  /** Maximum resting offset on each axis in px. */
  dragRadius?: number;
  /** Return to center in restore/creased modes. */
  returnToOrigin?: boolean;
  /** Initial sheet rotation in degrees. */
  rotation?: number;
  /** Seed for folds and paper grain. */
  seed?: number;
  /** Mesh simulation detail (32..96). */
  detail?: number;
  /** Disable pointer and keyboard interaction. */
  disabled?: boolean;
  /** Change to reset position, crumple, and creases immediately. */
  resetKey?: number | string;
  /** Callback when state transitions. */
  onStateChange?: (state: PaperCrumpleState) => void;
  /** Callback on WebGL or image load error. */
  onError?: (error: Error) => void;
  /** Additional CSS class for the stage. */
  className?: string;
  /** Inline styles for the stage. */
  style?: CSSProperties;
}

declare const PaperCrumple: FC<PaperCrumpleProps>;

export default PaperCrumple;
