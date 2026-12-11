export const BOOST_PACKS = [
  {
    count: 1,
    name: '1x Colony Boost',
    price: 35000,
    priceFormatted: 'Rp 35.000 / bln',
    desc: 'Tingkatkan 1 slot boost ke colony pilihan Anda.',
    badge: 'Standard',
  },
  {
    count: 3,
    name: '3x Colony Boost Pack',
    price: 99000,
    priceFormatted: 'Rp 99.000 / bln',
    desc: 'Buka Level 2 Colony langsung bersama komunitas.',
    badge: 'Hemat 6%',
    popular: true,
  },
  {
    count: 5,
    name: '5x Colony Clan Pack',
    price: 150000,
    priceFormatted: 'Rp 150.000 / bln',
    desc: 'Buka kapasitas streaming 1080p dan 250 slot emoji kustom.',
    badge: 'Hemat 14%',
  },
];

export type BoostPack = (typeof BOOST_PACKS)[number];
