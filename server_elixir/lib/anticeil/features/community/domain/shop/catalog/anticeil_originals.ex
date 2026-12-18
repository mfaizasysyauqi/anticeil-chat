defmodule Anticeil.Features.Community.Shop.Catalog.AnticeilOriginals do
  @moduledoc "Item toko Anticeil Originals."

  @items [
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
      id: "jade_bonsai",
      collection: "Anticeil Originals",
      featured: false,
      description: "Dahan bonsai giok keramik melepaskan helai daun singkat lalu kembali tenang."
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
      id: "black_cat_ears_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Telinga kucing beludru hitam dengan aksen pink lembut & kumis kucing di sisi avatar."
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
      id: "knight_helm_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Helm ksatria baja beraksen emas & jambul merah kerajaan di puncak avatar."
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
      id: "autumn_leaf_crown_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota daun maple merah, jingga, & emas dengan buah ek amber di puncak avatar."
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
      id: "summer_hibiscus_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota bunga kembang sepatu coral, daun palem tropis, & kilau matahari musim panas di puncak avatar."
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
      id: "ghost_boo_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Hantu kain mungil bercahaya dengan lentera ektoplasma & kilau bintang di puncak avatar."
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
      id: "winter_snowflake_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota kristal salju biru es dengan ranting holly berry & kilau bintang musim dingin di puncak avatar."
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
      id: "spring_blossom_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota bunga sakura, peach & lavender dengan dedaunan segar serta kupu-kupu musim semi di puncak avatar."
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
      id: "king_crown_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota kekaisaran emas berbeludru merah marun dengan permata ruby & safir di puncak avatar."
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
      id: "queen_tiara_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Tiara diadem rose-gold berukir filigri dengan permata amethyst, berlian mawar, & mutiara di puncak avatar."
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
      id: "chess_knight_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bidak kuda catur marmer gading & dua benteng obsidian di atas papan catur mini di puncak avatar."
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
      id: "farmer_hat_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Topi jerami petani berpita merah dengan tangkai gandum keemasan & bunga matahari cerah di puncak avatar."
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
      id: "idn_garuda_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Mahkota Siger emas Nusantara berhiaskan lencana Merah Putih & bunga melati putih di puncak avatar."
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
      id: "jpn_kabuto_deco",
      collection: "Anticeil Originals",
      featured: true,
      description: "Helm Shogun Kabuto besi gelap bertanduk Kuwagata emas dengan lencana Hinomaru merah & bangau origami di puncak avatar."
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
      id: "capybara_ear_deco",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Telinga capybara hangat dengan jeruk mandarin mengapung & paw kecil bergoyang di sisi avatar."
    },
    %{
      id: "capybara_pool_frame",
      collection: "Anticeil Originals",
      featured: false,
      description:
        "Bingkai profil kolam onsen capybara dengan jeruk mandarin mengapung & riak air tenang."
    },
    %{
      id: "capybara_river_plate",
      collection: "Anticeil Originals",
      featured: false,
      description:
        "Pelat sungai tanpa border berhiaskan capybara berenang, teratai, & jeruk mandarin di aliran tenang."
    },
    %{
      id: "capybara_splash_fx",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Percikan air capybara: riak, tetesan, kelopak jeruk, & aura berputar melintas singkat lalu tenang."
    },
    %{
      id: "capybara_bundle",
      collection: "Anticeil Originals",
      featured: true,
      description:
        "Paket lengkap 4 item tema Capybara Onsen: Capybara Ears, Onsen Frame, River Plate, & Splash FX."
    }
  ]

  def items, do: @items
end