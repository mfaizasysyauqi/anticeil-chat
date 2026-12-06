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
  BADGE_COUNT_SM: 'min-w-[16px] h-4 px-1 text-[9px]',
  BADGE_COUNT_MD: 'min-w-[18px] h-[18px] px-1 text-[10px]',
} as const;

export const SPLIT_PANE_SIZES = {
  'md-lg': 'max-w-[620px]',
  '2xl': 'max-w-[680px]',
  wide: 'max-w-[760px]',
  '3xl': 'max-w-[880px]',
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
