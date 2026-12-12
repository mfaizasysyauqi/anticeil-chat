defmodule AnticeilChatApi.Features.Community.Gifs do
  @catalog [
    %{
      "id" => "g1",
      "title" => "Happy Dance Celebration",
      "url" => "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/200w.gif",
      "category" => "dance"
    },
    %{
      "id" => "g2",
      "title" => "Celebration Birthday",
      "url" => "https://media.giphy.com/media/10hO3rDNqqg2Xe/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/10hO3rDNqqg2Xe/200w.gif",
      "category" => "happy-birthday"
    },
    %{
      "id" => "g3",
      "title" => "Cute Cat Laugh LOL",
      "url" => "https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/MDJ9IbxxvDUQM/200w.gif",
      "category" => "lol"
    },
    %{
      "id" => "g4",
      "title" => "Laughing Dog LOL",
      "url" => "https://media.giphy.com/media/10yXFkBJ0MwGQg/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/10yXFkBJ0MwGQg/200w.gif",
      "category" => "lol"
    },
    %{
      "id" => "g5",
      "title" => "Bear Wave Hello",
      "url" => "https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/200w.gif",
      "category" => "hello"
    },
    %{
      "id" => "g6",
      "title" => "Tom Hanks Wave Hello",
      "url" => "https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/200w.gif",
      "category" => "hello"
    },
    %{
      "id" => "g7",
      "title" => "Warm Hug Love",
      "url" => "https://media.giphy.com/media/KztT2c4uNxKKBosTht/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/KztT2c4uNxKKBosTht/200w.gif",
      "category" => "love"
    },
    %{
      "id" => "g8",
      "title" => "Gamer Rage Smash",
      "url" => "https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/200w.gif",
      "category" => "gaming"
    },
    %{
      "id" => "g9",
      "title" => "Mind Blown Reaction",
      "url" => "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif",
      "category" => "reaction"
    },
    %{
      "id" => "g10",
      "title" => "Applause Great Job",
      "url" => "https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/200w.gif",
      "category" => "clap"
    },
    %{
      "id" => "g11",
      "title" => "Thumbs Up Cool",
      "url" => "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/111ebonMs90YLu/200w.gif",
      "category" => "reaction"
    },
    %{
      "id" => "g12",
      "title" => "Victory Groove Dance",
      "url" => "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif",
      "category" => "dance"
    },
    %{
      "id" => "g13",
      "title" => "Gaming Victory Royale",
      "url" => "https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/200w.gif",
      "category" => "gaming"
    },
    %{
      "id" => "g14",
      "title" => "Thank You Heart Love",
      "url" => "https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif",
      "previewUrl" => "https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/200w.gif",
      "category" => "love"
    }
  ]

  def catalog, do: @catalog

  def search_gifs(raw_query, raw_limit \\ nil) do
    query = raw_query |> to_string() |> String.trim()

    limit =
      case Integer.parse(to_string(raw_limit || "20")) do
        {value, _} -> value |> max(1) |> min(50)
        :error -> 20
      end

    giphy_key = System.get_env("GIPHY_API_KEY") || ""
    tenor_key = System.get_env("TENOR_API_KEY") || ""

    from_giphy =
      if giphy_key != "" do
        endpoint =
          if query != "" do
            "https://api.giphy.com/v1/gifs/search?api_key=#{URI.encode_www_form(giphy_key)}&q=#{URI.encode_www_form(query)}&limit=#{limit}&rating=pg-13"
          else
            "https://api.giphy.com/v1/gifs/trending?api_key=#{URI.encode_www_form(giphy_key)}&limit=#{limit}&rating=pg-13"
          end

        case Req.get(endpoint, retry: false, receive_timeout: 10_000) do
          {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
            if is_list(data["data"]) do
              data["data"]
              |> Enum.map(fn g ->
                %{
                  "id" => g["id"],
                  "title" => g["title"] || "GIF",
                  "url" =>
                    get_in(g, ["images", "original", "url"]) ||
                      get_in(g, ["images", "downsized", "url"]),
                  "previewUrl" =>
                    get_in(g, ["images", "fixed_width_small", "url"]) ||
                      get_in(g, ["images", "fixed_width", "url"]),
                  "category" => if(query == "", do: "trending", else: query)
                }
              end)
              |> Enum.filter(& &1["url"])
            end

          _ ->
            nil
        end
      end

    from_tenor =
      if is_nil(from_giphy) and tenor_key != "" do
        endpoint =
          if query != "" do
            "https://tenor.googleapis.com/v2/search?key=#{URI.encode_www_form(tenor_key)}&q=#{URI.encode_www_form(query)}&limit=#{limit}&media_filter=gif,tinygif"
          else
            "https://tenor.googleapis.com/v2/featured?key=#{URI.encode_www_form(tenor_key)}&limit=#{limit}&media_filter=gif,tinygif"
          end

        case Req.get(endpoint, retry: false, receive_timeout: 10_000) do
          {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
            if is_list(data["results"]) do
              data["results"]
              |> Enum.map(fn g ->
                %{
                  "id" => g["id"],
                  "title" => g["content_description"] || "GIF",
                  "url" =>
                    get_in(g, ["media_formats", "gif", "url"]) ||
                      get_in(g, ["media_formats", "mediumgif", "url"]),
                  "previewUrl" =>
                    get_in(g, ["media_formats", "tinygif", "url"]) ||
                      get_in(g, ["media_formats", "nanogif", "url"]),
                  "category" => if(query == "", do: "trending", else: query)
                }
              end)
              |> Enum.filter(& &1["url"])
            end

          _ ->
            nil
        end
      end

    cond do
      is_list(from_giphy) ->
        from_giphy

      is_list(from_tenor) ->
        from_tenor

      query == "" ->
        Enum.take(@catalog, limit)

      true ->
        lower = String.downcase(query)

        @catalog
        |> Enum.filter(fn g ->
          String.contains?(String.downcase(g["title"]), lower) or
            String.contains?(String.downcase(g["category"]), lower)
        end)
        |> Enum.take(limit)
    end
  end
end
