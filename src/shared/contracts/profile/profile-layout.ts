const PROFILE_CARD_ASPECT_WIDTH = 5;
const PROFILE_CARD_ASPECT_HEIGHT = 7;
const PROFILE_CARD_WIDTH_PX = 340;
const PROFILE_FRAME_OVERSCAN_RATIO = 1.2;
const PROFILE_TEMPLATE_WIDTH_PX = 300;
const PROFILE_PREVIEW_WIDTH_PX = 300;
const PROFILE_PREVIEW_PANE_PADDING_PX = 32;
const NAMEPLATE_ASPECT_WIDTH = 5;
const NAMEPLATE_ASPECT_HEIGHT = 1;
const NAMEPLATE_PREVIEW_WIDTH_PX = 300;
const NAMEPLATE_CHAT_PREVIEW_PANEL_PADDING_PX = 16;
const NAMEPLATE_CHAT_ROW_HEIGHT_PX = 56;
const NAMEPLATE_PREVIEW_AVATAR_PX = 40;
const NAMEPLATE_CARD_AVATAR_PX = 28;
const NAMEPLATE_COMPACT_AVATAR_PX = 28;
const NAMEPLATE_MEDIA_OVERSCAN_CLASS =
  'absolute -inset-x-[1.6%] -inset-y-[5%] w-[103.2%] h-[110%] object-fill opacity-95 pointer-events-none select-none z-0';
const NAMEPLATE_CHAT_ROW_CLASS = 'flex h-14 items-center justify-start gap-2.5 px-2.5';
const NAMEPLATE_PREVIEW_NAME_CLASS = 'text-sm font-bold leading-none';
const NAMEPLATE_PREVIEW_SKELETON_CLASS = 'w-28 sm:w-36 h-4 sm:h-4.5';
const AVATAR_DECORATION_CANVAS_PX = 320;
const AVATAR_DECORATION_CIRCLE_PX = 240;
const AVATAR_DECORATION_SCALE =
  AVATAR_DECORATION_CANVAS_PX / AVATAR_DECORATION_CIRCLE_PX;

export const PROFILE_CARD_LAYOUT = {
  ASPECT_WIDTH: PROFILE_CARD_ASPECT_WIDTH,
  ASPECT_HEIGHT: PROFILE_CARD_ASPECT_HEIGHT,
  ASPECT_STYLE: { aspectRatio: `${PROFILE_CARD_ASPECT_WIDTH} / ${PROFILE_CARD_ASPECT_HEIGHT}` },
  WIDTH_PX: PROFILE_CARD_WIDTH_PX,
  WIDTH_STYLE: { width: '100%', maxWidth: `${PROFILE_CARD_WIDTH_PX}px` },
  POPUP_WIDTH_STYLE: {
    width: `min(calc((100vw - 1rem) / ${PROFILE_FRAME_OVERSCAN_RATIO}), ${PROFILE_CARD_WIDTH_PX}px)`,
  },
  BANNER_HEIGHT_CLASS: 'h-28 sm:h-32',
  AVATAR_SIZE_PX: 72,
  PREVIEW_WIDTH_PX: PROFILE_PREVIEW_WIDTH_PX,
  PREVIEW_WIDTH_STYLE: { width: '100%', maxWidth: `${PROFILE_PREVIEW_WIDTH_PX}px` },
  PREVIEW_PANE_WIDTH_PX: PROFILE_PREVIEW_WIDTH_PX + PROFILE_PREVIEW_PANE_PADDING_PX,
  TEMPLATE_WIDTH_PX: PROFILE_TEMPLATE_WIDTH_PX,
  TEMPLATE_HEIGHT_PX:
    (PROFILE_TEMPLATE_WIDTH_PX * PROFILE_CARD_ASPECT_HEIGHT) / PROFILE_CARD_ASPECT_WIDTH,
  TEMPLATE_WIDTHS_PX: {
    xs: 68,
    sm: 100,
    md: 232,
    lg: PROFILE_TEMPLATE_WIDTH_PX,
  },
} as const;

export const NAMEPLATE_LAYOUT = {
  ASPECT_WIDTH: NAMEPLATE_ASPECT_WIDTH,
  ASPECT_HEIGHT: NAMEPLATE_ASPECT_HEIGHT,
  ASPECT_STYLE: { aspectRatio: `${NAMEPLATE_ASPECT_WIDTH} / ${NAMEPLATE_ASPECT_HEIGHT}` },
  MEDIA_OVERSCAN_CLASS: NAMEPLATE_MEDIA_OVERSCAN_CLASS,
  PREVIEW_WIDTH_PX: NAMEPLATE_PREVIEW_WIDTH_PX,
  PREVIEW_WIDTH_STYLE: { width: '100%', maxWidth: `${NAMEPLATE_PREVIEW_WIDTH_PX}px` },
  PREVIEW_PANE_WIDTH_PX:
    NAMEPLATE_PREVIEW_WIDTH_PX +
    PROFILE_PREVIEW_PANE_PADDING_PX +
    NAMEPLATE_CHAT_PREVIEW_PANEL_PADDING_PX,
  CHAT_ROW_HEIGHT_PX: NAMEPLATE_CHAT_ROW_HEIGHT_PX,
  CHAT_ROW_CLASS: NAMEPLATE_CHAT_ROW_CLASS,
  SIZES: {
    preview: {
      containerClass: 'w-full rounded-xl',
      paddingClass: 'px-3',
      gapClass: 'gap-2.5',
      avatarMannequinSize: 'md',
      avatarPx: NAMEPLATE_PREVIEW_AVATAR_PX,
      avatarBoxClass: 'size-10',
      nameClass: NAMEPLATE_PREVIEW_NAME_CLASS,
      skeletonClass: NAMEPLATE_PREVIEW_SKELETON_CLASS,
    },
    card: {
      containerClass: 'w-full max-w-[300px] rounded-xl',
      paddingClass: 'p-2',
      gapClass: 'gap-2.5',
      avatarMannequinSize: 'sm',
      avatarPx: NAMEPLATE_CARD_AVATAR_PX,
      nameClass: NAMEPLATE_PREVIEW_NAME_CLASS,
      skeletonClass: 'w-24 h-3.5',
    },
    strip: {
      containerClass: 'w-full rounded-xl',
      paddingClass: 'px-3',
      gapClass: 'gap-2.5',
      avatarMannequinSize: 'md',
      avatarPx: NAMEPLATE_PREVIEW_AVATAR_PX,
      nameClass: NAMEPLATE_PREVIEW_NAME_CLASS,
      skeletonClass: NAMEPLATE_PREVIEW_SKELETON_CLASS,
      labelClass:
        'text-3xs font-bold label-caps px-1.5 py-0.5 rounded bg-background/70 text-foreground/80 border border-border/60',
    },
    compact: {
      avatarPx: NAMEPLATE_COMPACT_AVATAR_PX,
      nameClass: 'text-xs font-bold leading-none',
    },
    catalog: {
      containerClass: 'w-full max-w-[300px] rounded-xl mx-auto',
      thumbClass: 'w-full rounded-lg',
      gridThumbWidthClass: 'w-28',
    },
    thumbnail: {
      containerClass: 'w-20 shrink-0 rounded',
    },
  },
} as const;

export const AVATAR_DECORATION_LAYOUT = {
  CANVAS_PX: AVATAR_DECORATION_CANVAS_PX,
  CIRCLE_PX: AVATAR_DECORATION_CIRCLE_PX,
  SCALE_PERCENT: AVATAR_DECORATION_SCALE * 100,
  INSET_PERCENT: -((AVATAR_DECORATION_SCALE - 1) / 2) * 100,
} as const;

export type ProfileTemplateSize = keyof typeof PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX;

export type NameplateSize = keyof typeof NAMEPLATE_LAYOUT.SIZES;
