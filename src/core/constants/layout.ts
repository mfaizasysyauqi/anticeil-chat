/**
 * Responsive Breakpoints and Layout Dimensions Configuration
 * Clean Architecture Constants for Anticeil Chat
 */

export const BREAKPOINTS = {
  SM: 640,
  MD: 768,
  LG: 1024,
  XL: 1280,
  '2XL': 1536,
  MOBILE: 768,   // < 768px: Mobile phones
  TABLET: 1024,  // 768px - 1023px: Tablets & small laptops
  DESKTOP: 1280, // >= 1024px desktop navigation threshold at TABLET, widescreen at 1280px
} as const;

export const MEDIA_QUERIES = {
  MOBILE: `(max-width: ${BREAKPOINTS.MOBILE - 1}px)`,
  TABLET: `(min-width: ${BREAKPOINTS.MOBILE}px) and (max-width: ${BREAKPOINTS.TABLET - 1}px)`,
  DESKTOP: `(min-width: ${BREAKPOINTS.TABLET}px)`,
  SMALL_SCREEN: `(max-width: ${BREAKPOINTS.TABLET - 1}px)`,
} as const;

export type DeviceMode = 'mobile' | 'tablet' | 'desktop';

export const LAYOUT_SIZES = {
  // Mini Hub / Server Rail (Discord-style left rail)
  RAIL_WIDTH: 'w-14',
  RAIL_WIDTH_PX: 56,

  // Channels & DMs Sidebar
  SIDEBAR_WIDTH_DESKTOP: 'w-60',
  SIDEBAR_WIDTH_DESKTOP_PX: 240,
  SIDEBAR_WIDTH_TABLET: 'w-72',
  SIDEBAR_WIDTH_TABLET_PX: 288,

  // Mobile & Tablet Drawer Widths
  DRAWER_WIDTH: 'w-[310px] sm:w-[340px]',
  DRAWER_THREAD: 'w-[calc(100vw-1rem)] max-w-[92vw] sm:w-[460px] sm:max-w-[460px]',
  MEMBERS_DRAWER_WIDTH: 'w-72 sm:w-80',

  // Overlay HUD Widget Dimensions
  OVERLAY_WIDGET_MIN_WIDTH_PX: 280,
  OVERLAY_CARD_SM: 'w-[264px] max-w-[calc(100vw-1rem)]',
  OVERLAY_CARD_MD: 'w-[316px] max-w-[calc(100vw-1rem)]',

  // Top App Bar Header
  HEADER_HEIGHT: 'h-12',
  HEADER_HEIGHT_PX: 48,
  APP_BAR_PADDING: 'px-3.5 sm:px-4 md:px-5 lg:px-6',

  // User Footer Dock
  USER_DOCK_HEIGHT_PX: 52,
  USER_DOCK_OVERLAY_WIDTH: 'w-[280px]',
  USER_DOCK_SCRIM_WIDTH: '298px',

  // Popovers & Notification Count Pills
  POPOVER_INBOX: 'w-[420px] sm:w-[480px] max-w-[95vw] h-[520px] max-h-[85vh]',
  BADGE_COUNT_SM: 'min-w-[16px] h-4 px-1 text-3xs',
  BADGE_COUNT_MD: 'min-w-[18px] h-[18px] px-1 text-xss',
} as const;

export const SPLIT_PANE_SIZES = {
  'md-lg': 'max-w-[620px]',
  '2xl': 'max-w-[680px]',
  wide: 'max-w-[760px]',
  '3xl': 'max-w-[880px]',
  large: 'max-w-[1200px]',
} as const;

/**
 * Utility helper to determine device mode from window width
 */
export function getDeviceMode(width: number): DeviceMode {
  if (width < BREAKPOINTS.MOBILE) return 'mobile';
  if (width < BREAKPOINTS.TABLET) return 'tablet';
  return 'desktop';
}

export function isDesktopViewport(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= BREAKPOINTS.TABLET;
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < BREAKPOINTS.MOBILE;
}

/**
 * Colony Capacity & WebRTC / SFU Limits
 */
export const COLONY_LIMITS = {
  MAX_CHANNELS: 500,
  MAX_ROLES: 250,
  MAX_VOICE_USERS: 25,
  MAX_STAGE_LISTENERS: 100,
} as const;

export const GAP_SIZE_FOR_STEP_SETTINGS = 'gap-3';
export const DASHBOARD_CONTENT_PADDING_X = 'px-4';

/**
 * Shared layout constants for application body containers across all breakpoints
 * - Mobile (< 768px): 0 margin/padding horizontally and vertically (full-bleed edge-to-edge)
 * - Tablet (768px - 1023px): 0 margin/padding, accessible via burger menu drawer
 * - Desktop (1024px+): margin 1 on all sides (lg:m-1 = 4px margin top, right, bottom, left)
 * - Consistent border color and thickness matching border-sidebar-border (1px solid)
 */
export const LAYOUT_BODY_CONTAINER = {
  /** Outer spacing: 0 on mobile & tablet; lg: margin 1 on all 4 sides (lg:m-1) on desktop */
  OUTER_PADDING: 'p-0 m-0 lg:m-1',
  /** Base classes for dashboard-content-container (consistent 1px border matching border-sidebar-border) */
  CONTENT_CONTAINER:
    'relative flex flex-col h-full flex-1 min-h-0 w-full max-w-full min-w-0 bg-background overflow-hidden rounded-none border-0 lg:rounded-xl lg:border lg:border-sidebar-border shadow-xs',
} as const;

/**
 * Global Page and App Bar Spacing Tokens
 * Ensures 100% horizontal symmetry and consistent vertical rhythm across:
 * - App Bar header
 * - Main content body / feed / grid
 * - Bottom action bar / input dock
 */
export const LAYOUT_PAGE_SPACING = {
  /**
   * Symmetrical Horizontal Padding for all page App Bars:
   * Aligned with mini rail horizontal padding (px-2 = 8px)
   */
  HORIZONTAL: 'px-2',

  /**
   * Symmetrical Horizontal Padding for all page scrollable bodies:
   * 100% matched with App Bar HORIZONTAL (px-2 = 8px).
   * Combined with true overlay scrollbars (0px layout width), this guarantees
   * 100% pixel-perfect horizontal symmetry between the App Bar header and content body.
   */
  BODY_HORIZONTAL: 'px-2',

  /**
   * Vertical padding for page body scrolling content:
   * Aligned with App Bar vertical padding rhythm (py-2 = 8px)
   */
  VERTICAL: 'py-2',

  /**
   * Universal scrollable body classes:
   * Uses max-lg:scrollbar-none on mobile/tablet and custom-scrollbar on desktop,
   * guaranteeing 100% horizontal symmetry with the App Bar header above.
   */
  BODY_SCROLL:
    'flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar px-2',

  /**
   * Combined page content scroll container classes
   */
  BODY_PADDING:
    'px-2 py-2 flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar',

  /**
   * Symmetrical Sidebar & Bottom Dock Padding:
   * Aligned with mini rail horizontal and vertical rhythm (px-2 py-2 = 8px)
   */
  SIDEBAR_PADDING: 'px-2 py-2',

  /**
   * Universal App Bar header height (48px)
   */
  APP_BAR_HEIGHT: 'h-12',

  /**
   * Symmetrical bottom dock / input bar padding:
   * Aligns the top edge of chat & prompt input forms (min-h-[52px]) with
   * the border-top of the sidebar user bottom dock (h-14 = 56px):
   * 52px + 4px (pb-1) = 56px.
   */
  INPUT_DOCK_PADDING: 'pb-1 pb-[max(0.25rem,env(safe-area-inset-bottom,0px))] pt-1',

  /**
   * Standard section vertical spacing inside scrollable page bodies
   * Keeps sections harmonious and prevents excessive gaps
   */
  SECTION_SPACING: 'space-y-3.5',

  /**
   * Standard grid gap for cards and item collections
   */
  CONTENT_GRID_GAP: 'gap-2.5 sm:gap-3',

  /**
   * Standard single-line App Bar container
   */
  APP_BAR_CONTAINER:
    'sticky top-0 z-20 h-12 border-b border-sidebar-border px-2 flex items-center justify-between shrink-0 bg-background overflow-hidden',
} as const;

/**
 * Global reusable scrollbar classes
 */
export const APP_SCROLLBAR = 'custom-scrollbar';

/**
 * Global horizontal padding for channel views (Text Channel, Voice Channel, Forum Channel, and Sidebar Header)
 * Used across app bar, body/feed, and bottom bar/input dock to ensure perfect horizontal symmetry and consistency.
 */
export const CHANNEL_HORIZONTAL_PADDING = LAYOUT_PAGE_SPACING.HORIZONTAL;
export const CHANNEL_HORIZONTAL_BODY = LAYOUT_PAGE_SPACING.BODY_HORIZONTAL;
export const CHANNEL_VERTICAL_PADDING = LAYOUT_PAGE_SPACING.VERTICAL;
export const CHANNEL_BODY_PADDING = LAYOUT_PAGE_SPACING.BODY_PADDING;

const DIALOG_PANE_PX = 'px-3.5 sm:px-4 md:px-5 lg:px-6';
const DIALOG_PANE_PY = 'py-3.5 sm:py-4 md:py-5 lg:py-6';
const DIALOG_PANE_P = 'p-3.5 sm:p-4 md:p-5 lg:p-6';

/**
 * Dialog & Modal Layout Tokens
 * Proportional responsive dimensions and symmetrical internal padding across Mobile, Tablet, and Desktop.
 */
export const LAYOUT_DIALOG_SPACING = {
  /**
   * Two-pane settings modal (Colony Settings, User Settings, Channel Settings, Edit Profile):
   * Proportional 90% viewport size with 5% outer padding on all sides, matching Edit Profile dialog.
   * - Mobile (<768px): w-[94vw] max-w-[94vw] h-[94dvh] max-h-[94dvh] rounded-2xl
   * - Tablet & Desktop (>=768px): w-[90vw] max-w-[90vw] h-[90vh] max-h-[90vh] rounded-2xl
   */
  TWO_PANE_CONTAINER:
    'p-0 w-full h-full max-w-full max-h-full sm:w-[96vw] sm:h-[94dvh] sm:max-w-[96vw] sm:max-h-[94dvh] md:w-[94vw] md:max-w-[94vw] md:h-[92vh] md:max-h-[860px] lg:w-[92vw] lg:max-w-6xl xl:w-[90vw] xl:max-w-7xl xl:h-[90vh] xl:max-h-[900px] overflow-hidden bg-background border-0 sm:border border-border flex flex-col md:flex-row rounded-none sm:rounded-2xl shadow-2xl gap-0 select-none',

  /**
   * Single-pane large modal (Dialog Besar: Send a Gift, Full Showcase, etc.):
   * Same proportional 90% viewport size with 5% outer padding, vertical layout (flex-col across all breakpoints).
   */
  LARGE_CONTAINER:
    'p-0 w-full h-full max-w-full max-h-full sm:w-[96vw] sm:h-[94dvh] sm:max-w-[96vw] sm:max-h-[94dvh] md:w-[94vw] md:max-w-5xl md:h-[92vh] md:max-h-[860px] lg:w-[92vw] lg:max-w-6xl xl:w-[90vw] xl:max-w-7xl xl:h-[90vh] xl:max-h-[900px] overflow-hidden bg-background border-0 sm:border border-border flex flex-col md:flex-col rounded-none sm:rounded-2xl shadow-2xl gap-0 select-none',

  /**
   * Single-pane dialog standard container (Dialog Sedang: e.g. Colony Komunitas, Create Channel, Schedule, etc.)
   * Symmetrical padding (p-5 sm:p-6 -> vertical matches horizontal) and max-w-md
   */
  STANDARD_CONTAINER:
    'w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-md max-h-[calc(100svh-2.5rem)] p-5 sm:p-6 rounded-2xl',

  /** Symmetrical horizontal padding for dialog headers & body content: 14px -> 16px -> 20px -> 24px */
  PANE_HORIZONTAL: DIALOG_PANE_PX,

  /** Negative horizontal margin counterpart for sticky edge-to-edge subheaders inside dialog bodies */
  PANE_NEGATIVE_HORIZONTAL: '-mx-3.5 sm:-mx-4 md:-mx-5 lg:-mx-6',

  /** Symmetrical vertical padding matching PANE_HORIZONTAL 1:1 (pt === pb === px) */
  PANE_VERTICAL: DIALOG_PANE_PY,

  /** Unified 4-side symmetric padding token (pt === pr === pb === pl) for dialog panes */
  PANE_PADDING: DIALOG_PANE_P,

  /** Compact 4-side symmetric padding token for narrower side/preview panes (Edit Profile Col 1 & 2) */
  COMPACT_PANE_PADDING: 'p-4 sm:p-5',

  /** Compact 4-side symmetric body padding matching MediumDialog horizontal padding (px === py) */
  MODAL_BODY_PADDING: 'p-4 sm:p-4.5',

  /** Dialog detail pane header with symmetrical horizontal padding matching Body */
  HEADER_HEIGHT: 'h-14',
  HEADER_CONTAINER:
    `h-14 border-b border-border/60 bg-background/95 backdrop-blur-xs flex items-center justify-between ${DIALOG_PANE_PX} z-10 shrink-0 select-none`,

  /** Dialog detail pane scrollable body with exact symmetrical horizontal & vertical padding (py === px) */
  BODY_PADDING:
    `flex-1 min-h-0 overflow-y-auto overflow-x-hidden ${DIALOG_PANE_P} max-md:scrollbar-none custom-scrollbar w-full min-w-0`,

  /** Sidebar in two-pane settings */
  SIDEBAR_WIDTH: 'w-full md:w-56 lg:w-60',

  /** Symmetrical 4-side padding for sidebar container (pt === pr === pb === pl) */
  SIDEBAR_PADDING: 'p-3 sm:p-3.5 md:p-4',
} as const;
