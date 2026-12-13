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
      id: "cyber_hud_strip",
      collection: "Anticeil Originals",
      featured: false,
      description:
        "Garis pemindai cyan melintas singkat lalu menyisakan aksen titanium minimalis."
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
      id: "dewlight_halo",
      collection: "Anticeil Originals",
      featured: true,
      description: "Cincin embun bercahaya berputar pelan dengan tetes cahaya yang berdenyut."
    },
    %{
      id: "dewlight_plate",
      collection: "Anticeil Originals",
      featured: false,
      description: "Pelat kaca tipis dengan kilau embun yang menyapu lembut di balik namamu."
    },
    %{
      id: "dewlight_frame",
      collection: "Anticeil Originals",
      featured: true,
      description: "Bingkai kaca bertepi cahaya dengan kilau permata di setiap sudutnya."
    },
    %{
      id: "dewlight_bloom",
      collection: "Anticeil Originals",
      featured: false,
      description: "Kabut aurora lembut dengan bokeh embun yang melayang perlahan."
    },
    %{
      id: "dewlight_bundle",
      collection: "Anticeil Originals",
      featured: true,
      description: "Paket lengkap Dewlight: halo, plate, frame, dan bloom sekaligus - lebih hemat dari beli satu-satu."
    }
  ]

  @legacy_retired_shop_ids MapSet.new([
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
                             "solar_fireflies_fx"
                           ])

  @seed_key "community_shop_catalog_seeded_v10_dewlight_bundle"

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
  def seed_key, do: @seed_key
  def default_shop_collections, do: @default_shop_collections
end
