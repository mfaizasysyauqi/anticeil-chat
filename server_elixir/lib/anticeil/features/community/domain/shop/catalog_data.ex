defmodule Anticeil.Features.Community.Shop.CatalogData do
  @builtin_shop_descriptions [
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
      id: "froggy_lily",
      collection: "Anticeil Originals",
      featured: true,
      description: "Daun teratai keramik dengan tetes embun menetes lembut lalu kembali tenang."
    },
    %{
      id: "cherry_breeze",
      collection: "Anticeil Originals",
      featured: false,
      description: "Ranting sakura porselen melepaskan kelopak singkat sebelum kembali sunyi."
    },
    %{
      id: "midnight_cat_walk",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Jejak kaki kucing melintas singkat lalu menyisakan siluet kucing di bulan sabit."
    },
    %{
      id: "koi_serenity",
      collection: "Anticeil Originals",
      featured: false,
      description: "Ikan koi meluncur singkat dengan riak air halus sebelum kembali tenang."
    },
    %{
      id: "gilded_botanical_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: false,
      description: "Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu."
    },
    %{
      id: "starlight_curtain",
      collection: "Anticeil Originals",
      featured: true,
      description: "Komet & kilau bintang tipis menyapu sejenak saat kartu profil dibuka."
    },
    %{
      id: "golden_petals_fx",
      collection: "Anticeil Originals",
      featured: false,
      description: "Hembusan daun ginkgo gugur sebentar menyisakan daun tenang di sudut bawah."
    },
    %{
      id: "crimson_kitsune",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Telinga kitsune porselen dengan lonceng emas berayun sejenak & bara roh lembut."
    },
    %{
      id: "jade_bonsai",
      collection: "Anticeil Originals",
      featured: false,
      description: "Dahan bonsai giok keramik melepaskan helai daun singkat lalu kembali tenang."
    },
    %{
      id: "aurora_tiara",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Mahkota kristal es perak dengan kilau prisma bintang singkat di puncak avatar."
    },
    %{
      id: "sunset_torii",
      collection: "Anticeil Originals",
      featured: true,
      description: "Gerbang Torii senja dengan pijar lentera melayang sebentar sebelum kembali hening."
    },
    %{
      id: "moss_terrarium",
      collection: "Anticeil Originals",
      featured: false,
      description: "Terarium lumut dengan jamur bercahaya & spora mint lembut yang muncul sesaat."
    },
    %{
      id: "obsidian_katana_frame",
      collection: "Anticeil Originals",
      featured: false,
      description: "Bingkai obsidian membulat dengan aksen prisma cyan yang berkilau sesaat di sudut."
    },
    %{
      id: "crimson_lantern_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai merah pernis berbalut manik emas dengan pijar lentera hangat sesaat."
    },
    %{
      id: "jade_fireflies_fx",
      collection: "Anticeil Originals",
      featured: false,
      description: "Kunang-kunang giok & emas melintas pelan sesaat lalu menyisakan pijar sudut tenang."
    },
    %{
      id: "void_horns",
      collection: "Anticeil Originals",
      featured: true,
      description: "Tanduk obsidian tebal beraksen kristal ungu neon yang menyala singkat lalu kembali hening."
    },
    %{
      id: "lava_forge_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat besi tempa gelap bertepi tebal dengan balok lava pijar yang berdenyut sebentar."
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
      id: "amber_stag_frame",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bingkai perunggu hutan dengan tanduk rusa emas & jimat kristal amber di sisi luar kartu."
    },
    %{
      id: "cyber_glitch_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Distorsi kubus neon cyan & magenta melintas singkat lalu menghilang bersih tanpa jejak."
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
      id: "neon_arcade_plate",
      collection: "Anticeil Originals",
      featured: true,
      description: "Pelat arcade retro gelap dengan bingkai neon cyan & permata pink berkilau sesaat."
    },
    %{
      id: "skeleton_crown_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota tengkorak gading 3D & tulang bersilang dengan mata roh cyan di puncak avatar."
    },
    %{
      id: "skeleton_ribcage_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai tulang gading dengan crest tengkorak bertanduk & duri rusuk menonjol di luar tepi kartu."
    },
    %{
      id: "skeleton_crypt_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat kripta gelap tanpa border berhiaskan tengkorak & tulang bersilang gading di sisi kanan."
    },
    %{
      id: "skeleton_soul_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Roh tengkorak cyan melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "skeleton_reaper_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Skeleton: Bone Crown, Ossuary Frame, Crypt Bone Plate, & Soul Wisp."
    },
    %{
      id: "black_cat_ears_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Telinga kucing beludru hitam dengan aksen pink lembut & kumis kucing di sisi avatar."
    },
    %{
      id: "black_cat_prowl_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kucing hitam dengan telinga menonjol di atas, ekor melingkar di sudut, & tapak amber."
    },
    %{
      id: "black_cat_moon_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat malam tanpa border dengan siluet kucing hitam bermata amber & bulan purnama emas."
    },
    %{
      id: "black_cat_paws_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Jejak tapak kucing emas menyala melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "black_cat_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Black Cat: Velvet Cat Ears, Midnight Cat Frame, Moonlit Cat Plate, & Phantom Paws."
    },
    %{
      id: "knight_helm_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Helm ksatria baja beraksen emas & jambul merah kerajaan di puncak avatar."
    },
    %{
      id: "knight_bastion_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai baja ksatria dengan perisai heraldik & pedang bersilang menonjol di luar tepi kartu."
    },
    %{
      id: "knight_herald_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat biru-baja tanpa border berhiaskan perisai kerajaan & pedang ksatria di sisi kanan."
    },
    %{
      id: "knight_slash_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Tebasan pedang emas & azure menyapu singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "knight_vanguard_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Knight: Paladin Crest Helm, Bastion Shield Frame, Vanguard Shield Plate, & Valor Slash."
    },
    %{
      id: "autumn_leaf_crown_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota daun maple merah, jingga, & emas dengan buah ek amber di puncak avatar."
    },
    %{
      id: "autumn_wood_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kayu ek hangat beraksen emas amber dengan daun maple & buah ek menonjol di sudut kartu."
    },
    %{
      id: "autumn_maple_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat musim gugur tanpa border berhiaskan gugusan daun maple merah, jingga, & emas di sisi kanan."
    },
    %{
      id: "autumn_gust_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Pusaran daun maple musim gugur melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "autumn_harvest_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Autumn: Maple Crown, Amberwood Frame, Crimson Maple Plate, & Maple Gust."
    },
    %{
      id: "summer_hibiscus_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota bunga kembang sepatu coral, daun palem tropis, & kilau matahari musim panas di puncak avatar."
    },
    %{
      id: "summer_coast_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai ombak turquoise beraksen emas matahari dengan bunga kembang sepatu & bintang laut di sudut kartu."
    },
    %{
      id: "summer_sunset_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat pantai tropis tanpa border berhiaskan matahari senja, pohon palem, ombak turquoise, & bunga kembang sepatu."
    },
    %{
      id: "summer_sunburst_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Cipratan ombak turquoise & kelopak bunga kembang sepatu melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "summer_sunlit_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Summer: Sunlit Hibiscus, Coral Wave Frame, Tropical Sunset Plate, & Sunburst Splash."
    },
    %{
      id: "ghost_boo_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Hantu kain mungil bercahaya dengan lentera ektoplasma & kilau bintang di puncak avatar."
    },
    %{
      id: "ghost_haunt_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai besi tempa beraksen ektoplasma mint dengan hantu Boo & lentera spektral di sudut kartu."
    },
    %{
      id: "ghost_boo_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat malam berhantu tanpa border berhiaskan bulan ungu, hantu Boo melayang, & lentera ektoplasma."
    },
    %{
      id: "ghost_haunt_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Kawanan hantu spektral & portal ektoplasma melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "ghost_phantom_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Ghost: Floating Boo, Ectoplasm Frame, Haunted Manor Plate, & Phantom Boo!."
    },
    %{
      id: "winter_snowflake_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota kristal salju biru es dengan ranting holly berry & kilau bintang musim dingin di puncak avatar."
    },
    %{
      id: "winter_glacier_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai perak gletser beraksen aurora cyan dengan kristal es & kepingan salju di sudut kartu."
    },
    %{
      id: "winter_aurora_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat malam arktik tanpa border berhiaskan pita aurora cyan, pohon pinus bersalju, & kepingan salju."
    },
    %{
      id: "winter_blizzard_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Hujan kepingan salju & bintang embun es melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "winter_frost_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Winter: Frostfall Crown, Glacial Crystal Frame, Aurora Snow Plate, & Snowfall Flurry."
    },
    %{
      id: "spring_blossom_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota bunga sakura, peach & lavender dengan dedaunan segar serta kupu-kupu musim semi di puncak avatar."
    },
    %{
      id: "spring_vine_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai sulur hijau zamrud beraksen emas hangat dengan bunga sakura & kupu-kupu mengepak di sudut kartu."
    },
    %{
      id: "spring_meadow_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat padang rumput tanpa border berhiaskan pita sakura, bunga bermekaran, & kupu-kupu musim semi."
    },
    %{
      id: "spring_petal_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Hembusan kelopak sakura & kupu-kupu pastel melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "spring_bloom_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Spring: Sakura Meadow Crown, Verdant Vine Frame, Spring Meadow Plate, & Petal Breeze."
    },
    %{
      id: "king_crown_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota kekaisaran emas berbeludru merah marun dengan permata ruby & safir di puncak avatar."
    },
    %{
      id: "king_throne_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai emas beraksen beludru merah kerajaan dengan mahkota agung, permata ruby, & bintang safir di sudut kartu."
    },
    %{
      id: "king_royal_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat beludru merah marun tanpa border berhiaskan pita emas, tongkat kerajaan bersafir, & mahkota agung."
    },
    %{
      id: "king_scepter_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota mini, permata ruby & safir, serta kilau bintang emas melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "king_sovereign_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema King: Sovereign Imperial Crown, Sovereign Gilded Frame, Imperial Velvet Plate, & Royal Decree."
    },
    %{
      id: "queen_tiara_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Tiara diadem rose-gold berukir filigri dengan permata amethyst, berlian mawar, & mutiara di puncak avatar."
    },
    %{
      id: "queen_regalia_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai rose-gold beraksen plum kerajaan dengan tiara diadem, permata amethyst, & bintang mawar di sudut kartu."
    },
    %{
      id: "queen_velvet_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat beludru ungu plum tanpa border berhiaskan pita filigri rose-gold, tongkat scepter, & tiara ratu."
    },
    %{
      id: "queen_radiance_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Tiara mini, permata amethyst & berlian mawar, serta kilau bintang melintas singkat lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "queen_empress_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Queen: Empress Diadem Tiara, Empress Filigree Frame, Empress Amethyst Plate, & Empress Radiance."
    },
    %{
      id: "chess_knight_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bidak kuda catur marmer gading & dua benteng obsidian di atas papan catur mini di puncak avatar."
    },
    %{
      id: "chess_board_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai obsidian beraksen emas grandmaster dengan bidak Raja di puncak serta Benteng & Kuda di sudut kartu."
    },
    %{
      id: "chess_checkmate_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat obsidian tanpa border berhiaskan papan catur marmer gading, bidak Kuda, & Benteng grandmaster."
    },
    %{
      id: "chess_gambit_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bidak Kuda, Benteng, Raja, & ubin catur melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "chess_grandmaster_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Chess: Grandmaster Knight Crest, Grandmaster Gambit Frame, Checkmate Gambit Plate, & Checkmate Gambit."
    },
    %{
      id: "farmer_hat_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Topi jerami petani berpita merah dengan tangkai gandum keemasan & bunga matahari cerah di puncak avatar."
    },
    %{
      id: "farmer_barn_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai kayu ek beraksen merah lumbung dengan lumbung mini di puncak serta bunga matahari, gandum, labu, & wortel di sudut kartu."
    },
    %{
      id: "farmer_meadow_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat padang hijau tanpa border berhiaskan pita ladang gandum, lumbung merah mini, bunga matahari, & labu panen."
    },
    %{
      id: "farmer_harvest_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bunga matahari, tangkai gandum, & wortel panen melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "farmer_harvest_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Farmer: Straw Sunhat & Wheat, Homestead Barn Frame, Sunlit Homestead Plate, & Harvest Bounty."
    },
    %{
      id: "idn_garuda_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota Siger emas Nusantara berhiaskan lencana Merah Putih & bunga melati putih di puncak avatar."
    },
    %{
      id: "idn_batik_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai emas beraksen merah Nusantara dengan mahkota Siger di puncak, keris pusaka berluk, & bunga melati di sudut kartu."
    },
    %{
      id: "idn_nusantara_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat marun sogan tanpa border berhiaskan pita emas, keris pusaka berluk, & mahkota Siger Merah Putih."
    },
    %{
      id: "idn_pusaka_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota Siger, keris pusaka, & bunga melati Nusantara melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "idn_nusantara_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Indonesia: Nusantara Siger Crown, Nusantara Pusaka Frame, Garuda Batik Plate, & Nusantara Pusaka."
    },
    %{
      id: "jpn_kabuto_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Helm Shogun Kabuto besi gelap bertanduk Kuwagata emas dengan lencana Hinomaru merah & bangau origami di puncak avatar."
    },
    %{
      id: "jpn_torii_frame",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Bingkai merah vermilion beraksen emas dengan gerbang Torii di puncak, lentera Chochin di sudut atas, & bangau origami di bawah."
    },
    %{
      id: "jpn_origami_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat tinta sumi tanpa border berhiaskan matahari Hinomaru, gerbang Torii, lentera Chochin, & bangau origami."
    },
    %{
      id: "jpn_lantern_fx",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bangau origami, lentera Chochin bercahaya, & bintang emas melintas singkat menyapu kartu lalu menghilang bersih tanpa jejak."
    },
    %{
      id: "jpn_shogun_bundle",
      collection: "Nectar Exclusive",
      badge: "Nectar",
      featured: true,
      description: "Paket lengkap 4 item tema Jepang: Shogun Kabuto Crest, Crimson Torii Frame, Hinomaru Torii Plate, & Origami & Lanterns."
    }
  ]

  @legacy_retired_shop_ids MapSet.new([
                             "dew_orbit",
                             "paper_charm",
                             "dewlight_halo",
                             "dewlight_plate",
                             "dewlight_frame",
                             "dewlight_bloom",
                             "dewlight_bundle",
                             "cozy_cat_frame",
                             "cyber_headset",
                             "cyber_hud",
                             "toxic_skull",
                             "sakura",
                             "flame_aura",
                             "angel_wings",
                             "ghost_smoke",
                             "electric_ring",
                             "galaxy_vortex",
                             "rage_veins",
                             "mystic_fire",
                             "silver_blade",
                             "manga_eyes",
                             "cosmic_blue",
                             "purple_singularity",
                             "shadow_hands",
                             "cyber_grid",
                             "golden_hive",
                             "crimson_neon",
                             "teal_sparkles",
                             "fireflies",
                             "aurora_glow",
                             "teal_ring",
                             "cyber_matrix",
                             "sakura_blossom",
                             "dark_void",
                             "dew_apprentice_badge",
                             "orbs_apprentice_badge",
                             "chrono_visor_3d",
                             "celestial_halo_3d",
                             "plasma_vortex_3d",
                             "sakura_prism_3d",
                             "azure_circuit_plate",
                             "nebula_crystal_plate",
                             "hive_prism_plate",
                             "gold_bee",
                             "obsidian_cyber_frame",
                             "azure_shards_fx",
                             "solar_fireflies_fx",
                             "dragon_emerald_frame",
                             "neon_synth_frame",
                             "thunder_bolt_fx",
                             "sakura_crystal_fx",
                             "cyber_hud_strip",
                             "solar_crown"
                           ])

  @seed_key "community_shop_catalog_seeded_v21_autumn_harvest"

  @default_shop_collections [
    %{
      "id" => "anticeil_originals",
      "name" => "Anticeil Originals Collection",
      "tagline" => "KOLEKSI EKSKLUSIF ANTICEIL",
      "subtitle" =>
        "Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.",
      "actionLabel" => "Lihat Koleksi",
      "items" => []
    }
  ]

  def builtin_shop_descriptions, do: @builtin_shop_descriptions
  def legacy_retired_shop_ids, do: @legacy_retired_shop_ids
  def seed_key, do: "#{@seed_key}_#{Anticeil.Features.Billing.Shop.cosmetic_asset_version()}"
  def default_shop_collections, do: @default_shop_collections
end
