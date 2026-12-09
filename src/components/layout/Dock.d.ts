import type { CSSProperties, FC, ReactNode } from "react";

export type DockMenuItem =
  | {
      separator: true;
    }
  | {
      separator?: false;
      label: ReactNode;
      onClick?: () => void;
      icon?: ReactNode;
      checked?: boolean;
      disabled?: boolean;
      shortcut?: ReactNode;
      items?: DockMenuItem[];
    };

export type DockItemData =
  | {
      separator: true;
    }
  | {
      separator?: false;
      icon: ReactNode;
      label: string;
      onClick?: () => void;
      className?: string;
      active?: boolean;
      badge?: number | string | boolean;
      menu?: DockMenuItem[];
    };

export interface DockSpring {
  mass?: number;
  stiffness?: number;
  damping?: number;
}

export interface DockProps {
  /** The apps in the dock, or { separator: true } dividers. */
  items?: DockItemData[];
  /** Edge of the nearest positioned parent the dock sits on. */
  position?: "bottom" | "top" | "left" | "right";
  /** Visual color theme of the panel, tiles, labels, and menus. */
  theme?: "dark" | "light";
  /** Size of each icon at rest, in px. */
  baseItemSize?: number;
  /** Size of the icon directly under the pointer, in px. */
  magnification?: number;
  /** Pointer distance over which icons magnify, in px. */
  distance?: number;
  /** Thickness of the dock bar, in px. */
  panelHeight?: number;
  /** Space between dock icons, in px. */
  gap?: number;
  /** Corner rounding of the tiles and bar, from 0 to 1. */
  roundness?: number;
  /** Spring parameters for icon magnification. */
  spring?: DockSpring;
  /** Whether icons hop when clicked. */
  bounce?: boolean;
  /** Auto-hide the dock off its edge until pointer approaches. */
  autoHide?: boolean;
  /** Draw a rounded tile behind each icon. */
  tiles?: boolean;
  /** Show tooltip labels on hover or keyboard focus. */
  showLabels?: boolean;
  /** Show an indicator dot next to active items. */
  showIndicators?: boolean;
  /** Show notification badges on items. */
  showBadges?: boolean;
  /** Fill color of notification badges. */
  badgeColor?: string;
  /** Highlight color for menus and keyboard focus rings. */
  accentColor?: string;
  /** Extra class names for the dock panel. */
  className?: string;
  /** Inline styles for the dock panel (including CSS token overrides). */
  style?: CSSProperties;
}

declare const Dock: FC<DockProps>;

export default Dock;
