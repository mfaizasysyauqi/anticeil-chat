defmodule Anticeil.Features.Community.Shop.Catalog.NectarExclusive do
  @moduledoc "Item toko eksklusif Nectar."

  @items [
    %{
      id: "sleepy_kitty",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Kucing tidur mungil menguap sebentar lalu menyisakan kuping & ekor tenang."
    },
    %{
      id: "stellar_monocle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Busur astrolabe emas & bintang kutub berbinar sejenak di sisi avatar."
    },
    %{
      id: "gilded_botanical_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: false,
      description: "Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu."
    },
    %{
      id: "crimson_kitsune",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Telinga kitsune porselen dengan lonceng emas berayun sejenak & bara roh lembut."
    },
    %{
      id: "aurora_tiara",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Mahkota kristal es perak dengan kilau prisma bintang singkat di puncak avatar."
    },
    %{
      id: "crimson_lantern_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai merah pernis berbalut manik emas dengan pijar lentera hangat sesaat."
    },
    %{
      id: "prism_wave_plate",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Pelat kobalt gelap dengan bilah prisma cyan & magenta tebal yang berkilau sesaat."
    },
    %{
      id: "crystal_seraph_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai perak es dengan sayap malaikat kristal & halo emas melayang di luar tepi kartu."
    },
    %{
      id: "meteor_shower_fx",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Hujan komet emas & biru melesat diagonal sesaat lalu memudar bersih tanpa jejak."
    },
    %{
      id: "witch_hat_deco",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Topi penyihir ungu beludru beraksen gesper emas & bintang melayang di puncak avatar."
    },
    %{
      id: "skeleton_ribcage_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai tulang gading dengan crest tengkorak bertanduk & duri rusuk menonjol di luar tepi kartu."
    },
    %{
      id: "skeleton_reaper_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Skeleton: Bone Crown, Ossuary Frame, Crypt Bone Plate, & Soul Wisp."
    },
    %{
      id: "black_cat_prowl_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kucing hitam dengan telinga menonjol di atas, ekor melingkar di sudut, & tapak amber."
    },
    %{
      id: "black_cat_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Black Cat: Velvet Cat Ears, Midnight Cat Frame, Moonlit Cat Plate, & Phantom Paws."
    },
    %{
      id: "knight_bastion_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai baja ksatria dengan perisai heraldik & pedang bersilang menonjol di luar tepi kartu."
    },
    %{
      id: "knight_vanguard_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Knight: Paladin Crest Helm, Bastion Shield Frame, Vanguard Shield Plate, & Valor Slash."
    },
    %{
      id: "autumn_wood_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kayu ek hangat beraksen emas amber dengan daun maple & buah ek menonjol di sudut kartu."
    },
    %{
      id: "autumn_harvest_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Autumn: Maple Crown, Amberwood Frame, Crimson Maple Plate, & Maple Gust."
    },
    %{
      id: "summer_coast_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai ombak turquoise beraksen emas matahari dengan bunga kembang sepatu & bintang laut di sudut kartu."
    },
    %{
      id: "summer_sunlit_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Summer: Sunlit Hibiscus, Coral Wave Frame, Tropical Sunset Plate, & Sunburst Splash."
    },
    %{
      id: "ghost_haunt_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai besi tempa beraksen ektoplasma mint dengan hantu Boo & lentera spektral di sudut kartu."
    },
    %{
      id: "ghost_phantom_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Ghost: Floating Boo, Ectoplasm Frame, Haunted Manor Plate, & Phantom Boo!."
    },
    %{
      id: "winter_glacier_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai perak gletser beraksen aurora cyan dengan kristal es & kepingan salju di sudut kartu."
    },
    %{
      id: "winter_frost_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Winter: Frostfall Crown, Glacial Crystal Frame, Aurora Snow Plate, & Snowfall Flurry."
    },
    %{
      id: "spring_vine_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai sulur hijau zamrud beraksen emas hangat dengan bunga sakura & kupu-kupu mengepak di sudut kartu."
    },
    %{
      id: "spring_bloom_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Spring: Sakura Meadow Crown, Verdant Vine Frame, Spring Meadow Plate, & Petal Breeze."
    },
    %{
      id: "king_throne_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai emas beraksen beludru merah kerajaan dengan mahkota agung, permata ruby, & bintang safir di sudut kartu."
    },
    %{
      id: "king_sovereign_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema King: Sovereign Imperial Crown, Sovereign Gilded Frame, Imperial Velvet Plate, & Royal Decree."
    },
    %{
      id: "queen_regalia_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai rose-gold beraksen plum kerajaan dengan tiara diadem, permata amethyst, & bintang mawar di sudut kartu."
    },
    %{
      id: "queen_empress_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Queen: Empress Diadem Tiara, Empress Filigree Frame, Empress Amethyst Plate, & Empress Radiance."
    },
    %{
      id: "chess_board_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai obsidian beraksen emas grandmaster dengan bidak Raja di puncak serta Benteng & Kuda di sudut kartu."
    },
    %{
      id: "chess_grandmaster_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Chess: Grandmaster Knight Crest, Grandmaster Gambit Frame, Checkmate Gambit Plate, & Checkmate Gambit."
    },
    %{
      id: "farmer_barn_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kayu ek beraksen merah lumbung dengan lumbung mini di puncak serta bunga matahari, gandum, labu, & wortel di sudut kartu."
    },
    %{
      id: "farmer_harvest_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Farmer: Straw Sunhat & Wheat, Homestead Barn Frame, Sunlit Homestead Plate, & Harvest Bounty."
    },
    %{
      id: "idn_batik_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai emas beraksen merah Nusantara dengan mahkota Siger di puncak, keris pusaka berluk, & bunga melati di sudut kartu."
    },
    %{
      id: "idn_nusantara_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Indonesia: Nusantara Siger Crown, Nusantara Pusaka Frame, Garuda Batik Plate, & Nusantara Pusaka."
    },
    %{
      id: "jpn_torii_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai merah vermilion beraksen emas dengan gerbang Torii di puncak, lentera Chochin di sudut atas, & bangau origami di bawah."
    },
    %{
      id: "jpn_shogun_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Jepang: Shogun Kabuto Crest, Crimson Torii Frame, Hinomaru Torii Plate, & Origami & Lanterns."
    }
  ]

  def items, do: @items
end