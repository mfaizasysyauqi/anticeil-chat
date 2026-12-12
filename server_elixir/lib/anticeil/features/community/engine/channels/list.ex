defmodule Anticeil.Features.Community.Engine.Channels.List do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Engine.Channels.{Format, Ids}

  def get_channels(hub_id \\ nil) do
    Bootstrap.ensure_tables()
    platform_id = State.resolve_platform_id(nil, %{}, %{}, %{})

    db_rows =
      case Db.query(
             if(hub_id,
               do:
                 "SELECT * FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC",
               else: "SELECT * FROM anticeil_community_channels ORDER BY created_at ASC"
             ),
             if(hub_id, do: [hub_id], else: [])
           ) do
        {:ok, rows} ->
          rows
          |> dedupe_channels()
          |> maybe_seed_default_channels(hub_id, platform_id)

        _ ->
          nil
      end

    case db_rows do
      nil -> memory_channels(hub_id)
      rows -> Enum.map(rows, &Format.format_channel_row/1)
    end
  end

  defp dedupe_channels(rows) do
    {deduped, _seen} =
      Enum.reduce(rows, {[], MapSet.new()}, fn r, {acc, seen} ->
        hub_id = r["hub_id"] || "anticeil"
        resolved_type = Format.resolve_type(r)
        key = "#{hub_id}:#{resolved_type}:#{String.downcase(String.trim(r["name"] || ""))}"

        if MapSet.member?(seen, key) do
          {acc, seen}
        else
          {acc ++ [Map.put(r, "type", resolved_type)], MapSet.put(seen, key)}
        end
      end)

    deduped
  end

  defp maybe_seed_default_channels(rows, hub_id, platform_id) do
    if hub_id not in [nil, "", "anticeil"] do
      server_rows = Enum.filter(rows, &((&1["hub_id"] || "anticeil") == hub_id))

      if server_rows == [] do
        text_channel = %{
          "id" => "ch-#{hub_id}-general",
          "name" => "general",
          "description" => "Saluran obrolan umum",
          "category" => "CHANNELS",
          "hub_id" => hub_id,
          "is_direct_message" => false,
          "platform_id" => platform_id,
          "type" => "text",
          "is_private" => false
        }

        voice_channel = %{
          "id" => "ch-#{hub_id}-voice",
          "name" => "General",
          "description" => "Saluran suara dan video",
          "category" => "CHANNELS",
          "hub_id" => hub_id,
          "is_direct_message" => false,
          "platform_id" => platform_id,
          "type" => "voice",
          "is_private" => false
        }

        Enum.each([text_channel, voice_channel], fn channel ->
          Db.query(
            "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
            [
              channel["id"],
              channel["name"],
              channel["description"],
              channel["category"],
              channel["hub_id"],
              false,
              platform_id,
              channel["type"],
              false
            ]
          )
        end)

        [text_channel | rows] ++ [voice_channel]
      else
        rows
      end
    else
      rows
    end
  end

  defp memory_channels(hub_id) do
    filtered =
      State.get(:memory_channels)
      |> List.wrap()
      |> Enum.filter(fn c ->
        hub_id in [nil, ""] or c["hubId"] == hub_id or c["colonyId"] == hub_id
      end)

    if hub_id not in [nil, "", "anticeil"] do
      types = Enum.map(filtered, &(&1["type"] || "text"))

      {filtered, _} =
        if filtered == [] do
          general = %{
            "id" => "ch-#{Ids.base36_now()}-general",
            "name" => "general",
            "description" => "Saluran obrolan umum",
            "category" => "CHANNELS",
            "hubId" => hub_id,
            "colonyId" => hub_id,
            "type" => "text",
            "isPrivate" => false,
            "isDirectMessage" => false
          }

          State.update(:memory_channels, &(&1 ++ [general]))
          {filtered ++ [general], types}
        else
          {filtered, types}
        end

      filtered =
        if "voice" not in types do
          voice = %{
            "id" => "ch-#{Ids.base36_now()}-voice-#{Ids.random_suffix()}",
            "name" => "General Voice",
            "description" => "Saluran suara dan video",
            "category" => "CHANNELS",
            "hubId" => hub_id,
            "colonyId" => hub_id,
            "type" => "voice",
            "isPrivate" => false,
            "isDirectMessage" => false
          }

          State.update(:memory_channels, &(&1 ++ [voice]))
          filtered ++ [voice]
        else
          filtered
        end

      if "forum" not in types do
        forum = %{
          "id" => "ch-#{Ids.base36_now()}-forum-#{Ids.random_suffix()}",
          "name" => "forum-diskusi",
          "description" => "Ruang diskusi terorganisir",
          "category" => "CHANNELS",
          "hubId" => hub_id,
          "colonyId" => hub_id,
          "type" => "forum",
          "isPrivate" => false,
          "isDirectMessage" => false
        }

        State.update(:memory_channels, &(&1 ++ [forum]))
        filtered ++ [forum]
      else
        filtered
      end
    else
      filtered
    end
  end
end
