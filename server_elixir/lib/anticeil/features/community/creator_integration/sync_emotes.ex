defmodule Anticeil.Features.Community.CreatorIntegration.SyncEmotes do
  alias Anticeil.Features.Community.CreatorIntegration.Channels
  alias Anticeil.Features.Community.CreatorIntegration.Live

  def sync_twitch_custom_emotes(
        hub_id,
        account_name,
        channel_url,
        explicit_emotes \\ nil,
        skip_public_lookup \\ false
      ) do
    candidates =
      if is_list(explicit_emotes),
        do:
          Enum.flat_map(explicit_emotes, fn item ->
            clean_name =
              item["name"]
              |> to_string()
              |> String.replace(~r/[^a-zA-Z0-9_]/, "")
              |> String.slice(0, 32)

            clean_url = to_string(item["url"] || "") |> String.trim()

            if clean_name != "" and valid_emote_url?(clean_url),
              do: [%{"name" => clean_name, "url" => clean_url}],
              else: []
          end),
        else: []

    candidates =
      if skip_public_lookup do
        candidates
      else
        public_meta =
          Channels.verify_creator_channel_public(
            "twitch",
            %{accountName: account_name, channelUrl: channel_url},
            %{fetchEmotes: true, skipLookup: false}
          )

        Enum.reduce(public_meta[:emotes] || [], candidates, fn emote, acc ->
          if Enum.any?(acc, &(String.downcase(&1["name"]) == String.downcase(emote.name))),
            do: acc,
            else: acc ++ [emote]
        end)
      end

    existing =
      case Anticeil.Core.Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1",
             [
               hub_id
             ]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    kv_emojis = Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", [])

    mem_emojis =
      (Anticeil.Features.Community.Runtime.State.get(:memory_emojis) || %{})[hub_id] || []

    merged_existing =
      existing ++
        if(is_list(kv_emojis), do: kv_emojis, else: []) ++
        if is_list(mem_emojis), do: mem_emojis, else: []

    {added, merged_existing} =
      Enum.reduce(candidates, {[], merged_existing}, fn candidate, {added, merged} ->
        if Enum.any?(
             merged,
             &(String.downcase(to_string(&1["name"] || "")) == String.downcase(candidate["name"]))
           ) do
          {added, merged}
        else
          record = %{
            "id" => "emj_#{System.system_time(:millisecond)}_#{Live.random_hex(2)}",
            "hubId" => hub_id,
            "name" => candidate["name"],
            "code" => ":#{candidate["name"]}:",
            "url" => candidate["url"],
            "createdAt" => Anticeil.Core.Time.now_iso()
          }

          Anticeil.Core.Db.query(
            "INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())",
            [record["id"], hub_id, record["name"], record["code"], record["url"]]
          )

          {added ++ [record], merged ++ [record]}
        end
      end)

    if added != [] do
      deduped =
        merged_existing
        |> Enum.filter(&is_map/1)
        |> Enum.map(&{String.downcase(to_string(&1["name"] || "")), &1})
        |> Map.new()
        |> Map.values()

      Anticeil.Features.Community.Runtime.State.update(:memory_emojis, fn emojis ->
        emojis = if is_map(emojis), do: emojis, else: %{}
        Map.put(emojis, hub_id, deduped)
      end)

      Anticeil.Core.Kv.set("colony_emojis_#{hub_id}", deduped)

      Anticeil.Core.Db.query(
        "UPDATE anticeil_community_hubs SET emojis = $1, updated_at = NOW() WHERE id = $2",
        [Jason.encode!(deduped), hub_id]
      )
    end

    added
  end

  defp valid_emote_url?(url) do
    String.starts_with?(url, "https://") or String.starts_with?(url, "http://") or
      String.starts_with?(url, "data:image/")
  end
end
