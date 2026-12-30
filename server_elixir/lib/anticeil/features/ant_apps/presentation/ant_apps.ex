defmodule Anticeil.Features.AntApps.Presentation.AntApps do
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.AntApps.Domain.Registry
  alias Anticeil.Features.AntApps.Presentation.OgHtml
  alias Anticeil.Features.Community.Engine.Users

  @catalog_key "community_ant_apps_catalog"
  @legacy_catalog_key "community_activities_catalog"

  @builtin_catalog_items [
    %{
      "id" => "anticeil-studio",
      "title" => "Clip Studio",
      "tagline" => "Template otomasi konten kreator.",
      "description" =>
        "Buat dan jalankan template otomasi: transkrip video, pilih momen klip, subtitle, dan render klip pendek.",
      "developer" => "Anticeil Official",
      "category" => "productivity",
      "badge" => "OFFICIAL",
      "bannerImage" => "/images/apps/clip-studio-banner.png",
      "serverCount" => "Official Core"
    }
  ]

  @builtin_antapp_meta %{
    "anticeil-flow" => %{
      title: "Flow Builder – Visual Workflow & AI Automation",
      description: "Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.",
      svg: "/images/apps/anticeil-flow-banner.png",
      png: "/images/apps/anticeil-flow-banner.png"
    },
    "watch-together" => %{
      title: "Watch Together – Anticeil Chat",
      description: "Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.",
      svg: "/images/apps/watch-together-banner.png",
      png: "/images/apps/watch-together-banner.png"
    },
    "gilded-chess" => %{
      title: "Gilded Chess – Anticeil Chat",
      description: "Main catur taktis di papan kayu klasik beraksen emas melawan Bot atau 2 pemain.",
      svg: "/images/apps/gilded-chess-banner.png",
      png: "/images/apps/gilded-chess-banner.png"
    },
    "color-cards" => %{
      title: "Color Cards – Anticeil Chat",
      description: "Habiskan seluruh kartu Anda lebih dulu melawan 3 semut AI di meja kayu kenari.",
      svg: "/images/apps/color-cards-banner.png",
      png: "/images/apps/color-cards-banner.png"
    },
    "orb-feast" => %{
      title: "Orb Feast – Anticeil Chat",
      description: "Arena pertarungan orb: makan pelet & orb lebih kecil, belah diri untuk mengejar lawan.",
      svg: "/images/apps/orb-feast-banner.png",
      png: "/images/apps/orb-feast-banner.png"
    },
    "ludo-portal" => %{
      title: "Ludo Portal – Anticeil Chat",
      description: "Game papan Ludo 3D di meja kayu dengan kotak misteri dan pintu rahasia.",
      svg: "/images/apps/ludo-portal-banner.png",
      png: "/images/apps/ludo-portal-banner.png"
    },
    "worm-coil" => %{
      title: "Worm Coil – Anticeil Chat",
      description: "Kendalikan cacing neon di arena gelap, kumpulkan orb energi, dan jebak lawan.",
      svg: "/images/apps/worm-coil-banner.png",
      png: "/images/apps/worm-coil-banner.png"
    },
    "jolly-tycoon" => %{
      title: "Jolly Tycoon – Anticeil Chat",
      description: "Game papan taipan properti 3D: beli tanah, bangun hotel, dan menangkan Pelelangan Kilat.",
      svg: "/images/apps/jolly-tycoon-banner.png",
      png: "/images/apps/jolly-tycoon-banner.png"
    },
    "wonder-ladders" => %{
      title: "Wonder Ladders – Anticeil Chat",
      description: "Game papan ular tangga 3D interaktif menuju petak 100 dengan Kejutan Ajaib.",
      svg: "/images/apps/wonder-ladders-banner.png",
      png: "/images/apps/wonder-ladders-banner.png"
    },
    "arcane-hockey" => %{
      title: "Arcane Hockey – Anticeil Chat",
      description: "Duel hoki meja 3D berkecepatan tinggi dengan rintangan tiang tengah.",
      svg: "/images/apps/arcane-hockey-banner.png",
      png: "/images/apps/arcane-hockey-banner.png"
    },
    "monarch-billiards" => %{
      title: "Monarch Billiards – Anticeil Chat",
      description: "Game biliar meja klasik dengan mode Lawan Bot bertingkat level dan PvP Lokal 2P.",
      svg: "/images/apps/monarch-billiards-banner.png",
      png: "/images/apps/monarch-billiards-banner.png"
    },
    "lawn-barrage" => %{
      title: "Lawn Barrage – Anticeil Chat",
      description: "Duel artileri tim semut Merah vs Hitam di halaman rumput.",
      svg: "/images/apps/lawn-barrage-banner.png",
      png: "/images/apps/lawn-barrage-banner.png"
    },
    "piece-harmony" => %{
      title: "Piece Harmony – Anticeil Chat",
      description: "Susun kepingan puzzle 3D di atas meja diorama hidup dengan musik yang menenangkan.",
      svg: "/images/apps/piece-harmony-banner.png",
      png: "/images/apps/piece-harmony-banner.png"
    },
    "wild-putt" => %{
      title: "Wild Putt – Anticeil Chat",
      description: "Game mini-golf 3D bergaya clay/diorama dengan rintangan dapur yang seru.",
      svg: "/images/apps/wild-putt-banner.png",
      png: "/images/apps/wild-putt-banner.png"
    },
    "whiteboard" => %{
      title: "Jamspace Whiteboard – Anticeil Chat",
      description: "Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.",
      svg: "/images/apps/jamspace-whiteboard-banner.png",
      png: "/images/apps/jamspace-whiteboard-banner.png"
    },
    "screenshare" => %{
      title: "Share Screen – Anticeil Chat",
      description: "Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.",
      svg: "/images/apps/share-screen-banner.png",
      png: "/images/apps/share-screen-banner.png"
    },
    "interview-copilot" => %{
      title: "Interview Copilot – Anticeil Chat",
      description:
        "Asisten wawancara AI dengan ringkasan CV, poin jawaban, dan mode Warm-up, Interview, serta Full Assist.",
      svg: "/images/apps/interview-copilot-banner.png",
      png: "/images/apps/interview-copilot-banner.png"
    },
    "live-dub" => %{
      title: "Live Dub – Anticeil Chat",
      description:
        "Dubbing suara real-time ke bahasa target saat panggilan, dengan transkripsi dan TTS Kokoro.",
      svg: "/images/apps/live-dub-banner.png",
      png: "/images/apps/live-dub-banner.png"
    },
    "notetaker" => %{
      title: "Notetaker – Anticeil Chat",
      description:
        "Rekam audio rapat atau panggilan suara, transkripsikan secara otomatis, dan susun ringkasan serta action items dengan AI.",
      svg: "/images/apps/notetaker-banner.png",
      png: "/images/apps/notetaker-banner.png"
    },
    "pdf-toolkit" => %{
      title: "PDF Toolkit – Anticeil Chat",
      description:
        "Gabungkan, pisahkan, kompres, dan kelola dokumen PDF langsung di browser dengan cepat dan privat.",
      svg: "/images/apps/pdf-toolkit-banner.png",
      png: "/images/apps/pdf-toolkit-banner.png"
    }
  }

  @og_cache_key {__MODULE__, :og_template_cache}

  def builtin_antapp_meta, do: @builtin_antapp_meta

  def to_og_raster_url(raw_url, origin \\ "") do
    if not is_binary(raw_url) or String.trim(raw_url) == "" do
      nil
    else
      trimmed = String.trim(raw_url)
      lower_no_query = trimmed |> String.split("?") |> List.first() |> String.downcase()

      if String.starts_with?(lower_no_query, "data:") do
        nil
      else
        normalized =
          if String.ends_with?(lower_no_query, "-banner.svg") do
            Regex.replace(~r/-banner\.svg(\?.*)?$/i, trimmed, "-banner.png\\1")
          else
            trimmed
          end

        if String.ends_with?(
             normalized |> String.split("?") |> List.first() |> String.downcase(),
             ".svg"
           ) do
          nil
        else
          cond do
            Regex.match?(~r/^https?:\/\//i, normalized) ->
              normalized

            origin == "" ->
              if String.starts_with?(normalized, "/"), do: normalized, else: "/#{normalized}"

            true ->
              "#{origin}#{if String.starts_with?(normalized, "/"), do: "", else: "/"}#{normalized}"
          end
        end
      end
    end
  end

  def normalize_activity_catalog_item(nil, _count), do: nil

  def normalize_activity_catalog_item(item, count) do
    developer =
      if item["developer"] == "Anticeil Native", do: "Anticeil Official", else: item["developer"]

    builtin = @builtin_antapp_meta[Registry.normalize_id(item["id"])]

    raw_banner = to_string(item["bannerImage"] || "")

    banner_image =
      if builtin != nil and
           (raw_banner == "" or
              String.contains?(raw_banner, "unsplash.com") or
              String.ends_with?(raw_banner, "-banner.svg") or
              (String.ends_with?(raw_banner, "-logo.png") and
                 not String.ends_with?(builtin.svg, "-logo.png"))) do
        builtin.svg
      else
        item["bannerImage"]
      end

    og_image =
      to_og_raster_url(banner_image || item["logoUrl"] || (builtin && builtin.png)) || nil

    item
    |> Map.put("developer", developer)
    |> Map.put("bannerImage", banner_image)
    |> Map.put("ogImage", og_image)
    |> Map.put("colonyCount", count)
    |> Map.put("serverCount", "#{count} Colony")
  end

  def get_catalog do
    list = catalog() |> ensure_builtin_items()
    colonies = Kv.get("community_colonies", [])
    list = if is_list(list), do: list, else: []
    colonies = if is_list(colonies), do: colonies, else: []

    Enum.map(list, fn item ->
      count =
        Enum.count(colonies, fn colony ->
          apps =
            if is_map(colony),
              do: colony["installedAntApps"] || colony["installedApps"] || [],
              else: []

          is_list(apps) and Enum.any?(apps, &(is_map(&1) and &1["id"] == item["id"]))
        end)

      normalize_activity_catalog_item(item, count)
    end)
  end

  def get_catalog_by_id(id) do
    item = Enum.find(get_catalog(), &(is_map(&1) and &1["id"] == id))
    count = Anticeil.Features.Community.Engine.ShopAdmin.count_app_colonies_from_kv(id)

    if item do
      normalize_activity_catalog_item(item, count)
    else
      builtin = @builtin_antapp_meta[Registry.normalize_id(id)]

      %{
        "id" => id,
        "bannerImage" => if(builtin != nil, do: builtin.svg, else: nil),
        "ogImage" => if(builtin != nil, do: builtin.png, else: nil),
        "colonyCount" => count,
        "serverCount" => "#{count} Colony"
      }
    end
  end

  def create_catalog_item(caller_id, body) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      clean_body = Map.drop(body, ["serverCount", "colonyCount"])
      profile = Users.get_profile(caller_id)
      creator_name = profile["name"] || profile["email"] || "Pengembang Anticeil"

      new_app =
        clean_body
        |> Map.put("id", clean_body["id"] || "app_#{System.system_time(:millisecond)}")
        |> Map.put("developer", creator_name)
        |> Map.put("creatorId", caller_id)
        |> Map.put("creatorEmail", profile["email"] || "")
        |> Map.put("createdAt", Time.now_iso())

      list = catalog()
      list = if is_list(list), do: list, else: []
      existing = Enum.find(list, &(is_map(&1) and &1["id"] == new_app["id"]))
      is_admin = Anticeil.Core.Users.is_official_platform_admin?(caller_id)

      is_creator =
        existing != nil and existing["creatorId"] not in [nil, ""] and
          to_string(existing["creatorId"]) == caller_id

      if existing != nil and not is_admin and not is_creator do
        {:error, 409,
         %{
           error: "APP_ID_TAKEN",
           message: "ID aplikasi sudah dipakai aplikasi lain."
         }}
      else
        updated = [new_app | Enum.reject(list, &(is_map(&1) and &1["id"] == new_app["id"]))]
        Kv.set("community_ant_apps_catalog", updated)

        count =
          Anticeil.Features.Community.Engine.ShopAdmin.count_app_colonies_from_kv(new_app["id"])

        {:ok,
         new_app |> Map.put("colonyCount", count) |> Map.put("serverCount", "#{count} Colony")}
      end
    end
  end

  def update_catalog_item(caller_id, id, body) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      list = catalog()
      list = if is_list(list), do: list, else: []
      index = Enum.find_index(list, &(is_map(&1) and &1["id"] == id))
      existing = if index, do: Enum.at(list, index), else: nil

      is_admin = Anticeil.Core.Users.is_official_platform_admin?(caller_id)

      is_creator =
        existing != nil and existing["creatorId"] not in [nil, ""] and
          to_string(existing["creatorId"]) == caller_id

      if not is_admin and not is_creator do
        {:error, 403,
         %{
           error:
             "Akses ditolak: Hanya pemilik aplikasi atau akun resmi yang diizinkan mengedit metadata aplikasi."
         }}
      else
        clean =
          Map.drop(body, [
            "userEmail",
            "creatorId",
            "creatorEmail",
            "developer",
            "serverCount",
            "colonyCount"
          ])

        count = Anticeil.Features.Community.Engine.ShopAdmin.count_app_colonies_from_kv(id)

        if index == nil do
          new_app =
            clean
            |> Map.put("id", id)
            |> Map.put("creatorId", caller_id)
            |> Map.put("developer", (existing && existing["developer"]) || "Pengembang Anticeil")

          Kv.set("community_ant_apps_catalog", [new_app | list])

          {:ok,
           new_app |> Map.put("colonyCount", count) |> Map.put("serverCount", "#{count} Colony")}
        else
          updated = Map.merge(Enum.at(list, index), clean) |> Map.put("id", id)
          Kv.set("community_ant_apps_catalog", List.replace_at(list, index, updated))

          {:ok,
           updated |> Map.put("colonyCount", count) |> Map.put("serverCount", "#{count} Colony")}
        end
      end
    end
  end

  def delete_catalog_item(caller_id, id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      list = catalog()
      list = if is_list(list), do: list, else: []
      existing = Enum.find(list, &(is_map(&1) and &1["id"] == id))
      is_admin = Anticeil.Core.Users.is_official_platform_admin?(caller_id)

      is_creator =
        existing != nil and existing["creatorId"] not in [nil, ""] and
          to_string(existing["creatorId"]) == caller_id

      if not is_admin and not is_creator do
        {:error, 403, %{error: "FORBIDDEN", message: "Akses ditolak."}}
      else
        Kv.set(
          "community_ant_apps_catalog",
          Enum.reject(list, &(is_map(&1) and &1["id"] == id))
        )

        {:ok, %{success: true, id: id}}
      end
    end
  end

  def render_og_page(origin, path_and_query, app_id) do
    html_template = load_frontend_index_html(origin)
    meta = if app_id not in [nil, ""], do: resolve_og_app_meta(app_id, origin)
    canonical_url = "#{origin}#{path_and_query}"
    inject_og_meta_into_html(html_template, meta, canonical_url)
  end

  defp load_frontend_index_html(origin) do
    now = System.system_time(:millisecond)
    cached = :persistent_term.get(@og_cache_key, nil)

    case cached do
      %{html: html, at: at} when now - at < 30_000 ->
        html

      _ ->
        disk_candidates = [
          Path.expand("dist/index.html", File.cwd!()),
          Path.expand("../dist/index.html", File.cwd!())
        ]

        from_disk =
          Enum.find_value(disk_candidates, fn path ->
            case File.read(path) do
              {:ok, html} ->
                if String.contains?(html, "<html") and String.contains?(html, "<title"), do: html

              _ ->
                nil
            end
          end)

        case from_disk do
          nil ->
            OgHtml.build_fallback(origin)

          html ->
            :persistent_term.put(@og_cache_key, %{html: html, at: now})
            html
        end
    end
  end

  defp resolve_og_app_meta(app_id, origin) do
    clean_id = app_id |> to_string() |> String.trim()
    builtin = @builtin_antapp_meta[Registry.normalize_id(clean_id)]
    list = catalog()
    item = if is_list(list), do: Enum.find(list, &(is_map(&1) and &1["id"] == clean_id))

    cond do
      is_map(item) and item["title"] not in [nil, ""] ->
        raw_image = item["ogImage"] || item["bannerImage"] || item["logoUrl"]

        image =
          to_og_raster_url(raw_image, origin) ||
            if(builtin, do: "#{origin}#{builtin.png}", else: "#{origin}/og-image.png?v=20261202")

        raw_title = String.trim(item["title"])

        title =
          if clean_id == "anticeil-flow" and raw_title == "Anticeil Flow" do
            builtin.title
          else
            if String.contains?(raw_title, "–"),
              do: raw_title,
              else: "#{raw_title} – Anticeil Chat"
          end

        description =
          (item["tagline"] || item["description"] || (builtin && builtin.description) ||
             "Jalankan aplikasi ini langsung di Anticeil Chat.")
          |> to_string()
          |> String.trim()

        %{title: title, description: description, image: image, alt: title}

      builtin != nil ->
        %{
          title: builtin.title,
          description: builtin.description,
          image: "#{origin}#{builtin.png}",
          alt: builtin.title
        }

      true ->
        nil
    end
  end

  defp inject_og_meta_into_html(html, nil, _canonical_url), do: html

  defp inject_og_meta_into_html(html, meta, canonical_url) do
    html
    |> then(
      &Regex.replace(
        ~r/<title>[\s\S]*?<\/title>/i,
        &1,
        "<title>#{escape_html_attr(meta.title)}</title>"
      )
    )
    |> replace_meta_tag("name", "description", meta.description)
    |> replace_meta_tag("property", "og:url", canonical_url)
    |> replace_meta_tag("property", "og:title", meta.title)
    |> replace_meta_tag("property", "og:description", meta.description)
    |> replace_meta_tag("property", "og:image", meta.image)
    |> replace_meta_tag("property", "og:image:alt", meta[:alt] || meta.title)
    |> replace_meta_tag("name", "twitter:title", meta.title)
    |> replace_meta_tag("name", "twitter:description", meta.description)
    |> replace_meta_tag("name", "twitter:image", meta.image)
  end

  defp replace_meta_tag(html, attr, key, value) do
    safe_val = escape_html_attr(value)
    key_re = Regex.escape(key)
    attr_re = Regex.escape(attr)

    re_a =
      Regex.compile!(
        "(<meta\\b[^>]*\\b#{attr_re}=[\"']#{key_re}[\"'][^>]*\\bcontent=)([\"'])[^\"']*\\2([^>]*>)",
        "i"
      )

    if Regex.match?(re_a, html) do
      Regex.replace(
        re_a,
        html,
        fn _, prefix, _quote, suffix -> "#{prefix}\"#{safe_val}\"#{suffix}" end,
        global: false
      )
    else
      re_b =
        Regex.compile!(
          "(<meta\\b[^>]*\\bcontent=)([\"'])[^\"']*\\2([^>]*\\b#{attr_re}=[\"']#{key_re}[\"'][^>]*>)",
          "i"
        )

      if Regex.match?(re_b, html) do
        Regex.replace(
          re_b,
          html,
          fn _, prefix, _quote, suffix -> "#{prefix}\"#{safe_val}\"#{suffix}" end,
          global: false
        )
      else
        Regex.replace(
          ~r/<\/head>/i,
          html,
          "    <meta #{attr}=\"#{key}\" content=\"#{safe_val}\" />\n</head>",
          global: false
        )
      end
    end
  end

  defp escape_html_attr(str) do
    (str || "")
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
    |> String.replace("'", "&#39;")
  end

  defp catalog do
    case Kv.get(@catalog_key, nil) do
      nil -> Kv.get(@legacy_catalog_key, [])
      list -> list
    end
  end

  defp ensure_builtin_items(list) do
    list = if is_list(list), do: list, else: []

    Enum.reduce(@builtin_catalog_items, list, fn item, acc ->
      case Enum.find_index(acc, &(is_map(&1) and &1["id"] == item["id"])) do
        nil -> [item | acc]
        index -> List.replace_at(acc, index, Map.merge(Enum.at(acc, index), item))
      end
    end)
  end
end
