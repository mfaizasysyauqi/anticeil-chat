export type ProfilePopupSkeletonSize = 'xs' | 'sm' | 'md' | 'lg';

interface SizeTokens {
  card: string;
  banner: string;
  topControls: string;
  topBtn: string;
  bannerRow: string;
  nameBar: string;
  nameText: string;
  handleBar: string;
  avatar: string;
  statusDot: string;
  body: string;
  badgeContainer: string;
  badgeItem: string;
  statusBar: string;
  statusIcon: string;
  statusText: string;
  sectionLabel: string;
  presenceGrid: string;
  presencePill: string;
  presenceDot: string;
  presenceText: string;
  aboutBlock: string;
  colonyChips: string;
  colonyChip: string;
  footer: string;
  cta: string;
  actionSquare: string;
  showExtendedSections: boolean;
}

export const SIZE_TOKENS: Record<ProfilePopupSkeletonSize, SizeTokens> = {
  xs: {
    card: 'w-[68px] rounded-lg',
    banner: 'h-[19px] px-1 pt-0.5 pb-1',
    topControls: 'gap-0.5',
    topBtn: 'size-[4px]',
    bannerRow: 'gap-1',
    nameBar: 'h-[3px] w-7',
    nameText: 'text-[5px] leading-none font-bold',
    handleBar: 'h-[2px] w-5 mt-[1.5px]',
    avatar: 'size-[12px] ring-[1.5px]',
    statusDot: 'size-[3.5px] -bottom-[0.5px] -right-[0.5px] ring-[1px]',
    body: 'px-1 pt-1 pb-1 space-y-[2.5px]',
    badgeContainer: 'px-0.5 py-[1.5px] gap-[2px] rounded',
    badgeItem: 'size-[3px] rounded-[1px]',
    statusBar: 'h-[6px] px-1 gap-1 rounded-[3px]',
    statusIcon: 'size-[3px]',
    statusText: 'h-[2px] w-7',
    sectionLabel: 'h-[2px] w-5',
    presenceGrid: 'gap-[2px]',
    presencePill: 'h-[6px] px-1 gap-[2px] rounded-[3px]',
    presenceDot: 'size-[2.5px]',
    presenceText: 'h-[1.5px] w-3',
    aboutBlock: 'hidden',
    colonyChips: 'gap-[2px]',
    colonyChip: 'h-[5px] w-4 rounded-[2px]',
    footer: 'pt-[1.5px] gap-[2px]',
    cta: 'h-[7px] rounded-[3px]',
    actionSquare: 'size-[7px] rounded-[3px]',
    showExtendedSections: false,
  },
  sm: {
    card: 'w-[94px] sm:w-[100px] rounded-xl',
    banner: 'h-[27px] px-1.5 pt-1 pb-1',
    topControls: 'gap-0.5',
    topBtn: 'size-[5px]',
    bannerRow: 'gap-1.5',
    nameBar: 'h-[4px] w-11',
    nameText: 'text-[7px] leading-none font-bold',
    handleBar: 'h-[2.5px] w-7 mt-[2px]',
    avatar: 'size-[17px] ring-2',
    statusDot: 'size-[4.5px] bottom-0 right-0 ring-[1.5px]',
    body: 'px-1.5 pt-1 pb-1.5 space-y-[3.5px]',
    badgeContainer: 'px-1 py-[2px] gap-[2.5px] rounded-chip',
    badgeItem: 'size-[4px] rounded-[1.5px]',
    statusBar: 'h-[7.5px] px-1.5 gap-1 rounded-chip',
    statusIcon: 'size-[3.5px]',
    statusText: 'h-[2px] w-9',
    sectionLabel: 'h-[2px] w-7',
    presenceGrid: 'gap-[2.5px]',
    presencePill: 'h-[8px] px-1 gap-1 rounded-chip',
    presenceDot: 'size-[3px]',
    presenceText: 'h-[2px] w-4',
    aboutBlock: 'space-y-[2.5px]',
    colonyChips: 'gap-[2.5px]',
    colonyChip: 'h-[6.5px] w-6 rounded-[3px]',
    footer: 'pt-[1px] gap-[3px]',
    cta: 'h-[10px] rounded-chip',
    actionSquare: 'size-[10px] rounded-chip',
    showExtendedSections: false,
  },
  md: {
    card: 'w-full max-w-[232px] rounded-2xl',
    banner: 'h-14 px-3 pt-2 pb-2',
    topControls: 'gap-1.5',
    topBtn: 'size-3.5',
    bannerRow: 'gap-2.5',
    nameBar: 'h-3 w-28',
    nameText: 'text-sm leading-tight font-black',
    handleBar: 'h-2 w-20 mt-1',
    avatar: 'size-10 ring-[3px]',
    statusDot: 'size-2.5 bottom-0 right-0 ring-2',
    body: 'px-3 pt-2 pb-3 space-y-2',
    badgeContainer: 'px-1.5 py-1 gap-1 rounded-md',
    badgeItem: 'size-2.5 rounded-[3px]',
    statusBar: 'h-6 px-2 gap-1.5 rounded-lg',
    statusIcon: 'size-2.5',
    statusText: 'h-2 w-24',
    sectionLabel: 'h-2 w-16',
    presenceGrid: 'gap-1.5',
    presencePill: 'h-6 px-2 gap-1.5 rounded-lg',
    presenceDot: 'size-1.5',
    presenceText: 'h-2 w-10',
    aboutBlock: 'space-y-1',
    colonyChips: 'gap-1.5',
    colonyChip: 'h-4 w-12 rounded-md',
    footer: 'pt-1 gap-1.5',
    cta: 'h-7 rounded-lg',
    actionSquare: 'size-7 rounded-lg',
    showExtendedSections: true,
  },
  lg: {
    card: 'w-full max-w-[280px] sm:max-w-[300px] rounded-2xl',
    banner: 'h-20 px-3.5 pt-2.5 pb-2.5',
    topControls: 'gap-1.5',
    topBtn: 'size-4.5',
    bannerRow: 'gap-3',
    nameBar: 'h-3.5 w-36',
    nameText: 'text-base leading-tight font-black',
    handleBar: 'h-2 w-24 mt-1.5',
    avatar: 'size-12 ring-[3px]',
    statusDot: 'size-3 bottom-0 right-0 ring-2',
    body: 'px-3.5 pt-2.5 pb-3.5 space-y-2.5',
    badgeContainer: 'px-2 py-1 gap-1.5 rounded-lg',
    badgeItem: 'size-3.5 rounded',
    statusBar: 'h-7 px-2.5 gap-2 rounded-lg',
    statusIcon: 'size-3',
    statusText: 'h-2 w-28',
    sectionLabel: 'h-2 w-20',
    presenceGrid: 'gap-1.5',
    presencePill: 'h-7 px-2.5 gap-2 rounded-lg',
    presenceDot: 'size-2',
    presenceText: 'h-2 w-12',
    aboutBlock: 'space-y-1.5',
    colonyChips: 'gap-2',
    colonyChip: 'h-5 w-16 rounded-md',
    footer: 'pt-1 gap-2',
    cta: 'h-8 rounded-lg',
    actionSquare: 'size-8 rounded-lg',
    showExtendedSections: true,
  },
};

