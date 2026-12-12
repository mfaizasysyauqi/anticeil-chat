defmodule Anticeil.Features.Community.Engine.EmojisStickers.Sounds do
  alias Anticeil.Features.Community.Engine.EmojisStickers.Support

  def default_colony_sounds do
    [
      %{
        "id" => "def_airhorn",
        "name" => "Airhorn",
        "emoji" => "📢",
        "volume" => 0.8,
        "soundType" => "airhorn"
      },
      %{
        "id" => "def_quack",
        "name" => "Quack",
        "emoji" => "🦆",
        "volume" => 0.7,
        "soundType" => "quack"
      },
      %{
        "id" => "def_tada",
        "name" => "Tada 🎉",
        "emoji" => "🎉",
        "volume" => 0.8,
        "soundType" => "tada"
      },
      %{
        "id" => "def_bonk",
        "name" => "Bonk",
        "emoji" => "🔨",
        "volume" => 0.9,
        "soundType" => "bonk"
      },
      %{
        "id" => "def_ding",
        "name" => "Bell Ding",
        "emoji" => "🔔",
        "volume" => 0.7,
        "soundType" => "ding"
      }
    ]
  end

  def get_hub_sounds(hub_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    db_sounds =
      case Anticeil.Core.Db.query(
             "SELECT * FROM anticeil_community_server_sounds WHERE hub_id = $1 ORDER BY created_at ASC",
             [
               hub_id
             ]
           ) do
        {:ok, rows} when rows != [] ->
          Enum.map(rows, fn r ->
            %{
              "id" => r["id"],
              "hubId" => r["hub_id"],
              "name" => r["name"],
              "emoji" => r["emoji"] || "🔉",
              "volume" => Support.to_float(r["volume"], 1.0),
              "url" => r["sound_url"],
              "soundType" => r["sound_type"] || "synthesized",
              "createdAt" => Anticeil.Core.Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    cond do
      db_sounds ->
        db_sounds

      is_list((Anticeil.Features.Community.Runtime.State.get(:memory_sounds) || %{})[hub_id]) ->
        (Anticeil.Features.Community.Runtime.State.get(:memory_sounds) || %{})[hub_id]

      true ->
        Enum.map(default_colony_sounds(), &Map.put(&1, "hubId", hub_id))
    end
  end

  def create_hub_sound(caller_id, hub_id, body) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    case Anticeil.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]

        if name in [nil, ""] do
          {:error, 400, %{message: "Nama suara wajib diisi"}}
        else
          id = "snd_#{System.system_time(:millisecond)}_#{Support.random_suffix()}"
          emoji = body["emoji"] || "🔉"
          volume = Support.to_number(body["volume"]) || 1.0
          url = body["url"]
          sound_type = body["soundType"] || "synthesized"

          sound = %{
            "id" => id,
            "hubId" => hub_id,
            "name" => name,
            "emoji" => emoji,
            "volume" => volume,
            "url" => url || nil,
            "soundType" => sound_type,
            "createdAt" => Anticeil.Core.Time.now_iso()
          }

          Anticeil.Core.Db.query(
            "INSERT INTO anticeil_community_server_sounds (id, hub_id, name, emoji, volume, sound_url, sound_type, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())",
            [id, hub_id, name, emoji, volume, url || nil, sound_type]
          )

          Anticeil.Features.Community.Runtime.State.update(:memory_sounds, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(
              existing,
              hub_id,
              Enum.map(default_colony_sounds(), &Map.put(&1, "hubId", hub_id)) ++ [sound],
              &(&1 ++ [sound])
            )
          end)

          Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
            "sounds",
            Anticeil.Features.Community.Runtime.State.get(:memory_sounds)
          )

          Anticeil.Features.Community.Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "SOUND_CREATED",
            targetName: name,
            targetId: id,
            details: %{"emoji" => emoji}
          })

          Anticeil.Realtime.emit_global("COMMUNITY_SOUND_CREATED", %{
            "hubId" => hub_id,
            "sound" => sound
          })

          {:ok, sound}
        end
    end
  end

  def update_hub_sound(caller_id, hub_id, sound_id, body) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    case Anticeil.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        clean_name =
          if Map.has_key?(body, "name"),
            do: body["name"] |> to_string() |> String.trim() |> String.slice(0, 32),
            else: nil

        if clean_name != nil and clean_name == "" do
          {:error, 400, %{message: "Nama suara tidak boleh kosong"}}
        else
          emoji = body["emoji"]
          volume = if is_number(body["volume"]), do: body["volume"], else: nil

          Anticeil.Core.Db.query(
            """
            UPDATE anticeil_community_server_sounds
            SET name = COALESCE($1, name),
                emoji = COALESCE($2, emoji),
                volume = COALESCE($3, volume)
            WHERE id = $4
            """,
            [clean_name, emoji, volume, sound_id]
          )

          Anticeil.Features.Community.Runtime.State.update(:memory_sounds, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(
              existing,
              hub_id,
              Enum.map(default_colony_sounds(), &Map.put(&1, "hubId", hub_id)),
              fn list ->
                Enum.map(list, fn sound ->
                  if is_map(sound) and sound["id"] == sound_id do
                    sound
                    |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
                    |> then(&if(emoji, do: Map.put(&1, "emoji", emoji), else: &1))
                    |> then(&if(volume, do: Map.put(&1, "volume", volume), else: &1))
                  else
                    sound
                  end
                end)
              end
            )
          end)

          Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
            "sounds",
            Anticeil.Features.Community.Runtime.State.get(:memory_sounds)
          )

          payload =
            %{"id" => sound_id, "hubId" => hub_id}
            |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
            |> then(&if(emoji, do: Map.put(&1, "emoji", emoji), else: &1))
            |> then(&if(volume, do: Map.put(&1, "volume", volume), else: &1))

          Anticeil.Realtime.emit_global("COMMUNITY_SOUND_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_sound(caller_id, param_hub_id, sound_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    found =
      case Anticeil.Core.Db.query(
             "SELECT hub_id, name FROM anticeil_community_server_sounds WHERE id = $1 LIMIT 1",
             [
               sound_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_hub_id = param_hub_id || (found && found["hub_id"])
    sound_name = (found && found["name"]) || sound_id

    with :ok <- Support.authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Anticeil.Core.Db.query("DELETE FROM anticeil_community_server_sounds WHERE id = $1", [
        sound_id
      ])

      Anticeil.Features.Community.Runtime.State.update(:memory_sounds, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}

        Map.new(existing, fn {hub_id, list} ->
          {hub_id, Enum.reject(list, &(is_map(&1) and &1["id"] == sound_id))}
        end)
      end)

      Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
        "sounds",
        Anticeil.Features.Community.Runtime.State.get(:memory_sounds)
      )

      if resolved_hub_id do
        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "SOUND_DELETED",
          targetName: sound_name,
          targetId: sound_id
        })
      end

      Anticeil.Realtime.emit_global("COMMUNITY_SOUND_DELETED", %{"soundId" => sound_id})
      {:ok, %{success: true, id: sound_id}}
    end
  end

  def play_hub_sound(caller_id, sound_id, body, param_hub_id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      channel_id = body["channelId"]

      access_block =
        if channel_id not in [nil, ""] do
          case Anticeil.Features.Community.Moderation.Messages.verify_channel_access(
                 caller_id,
                 channel_id
               ) do
            %{ok: false} = access -> {access[:status] || 403, access[:error], access[:message]}
            _ -> nil
          end
        end

      if access_block do
        {status, error, message} = access_block
        {:error, status, %{error: error, message: message}}
      else
        payload = %{
          "hubId" => body["hubId"] || param_hub_id,
          "channelId" => channel_id || nil,
          "soundId" => sound_id,
          "name" => body["name"] || "Sound",
          "emoji" => body["emoji"] || "🔉",
          "url" => body["url"] || nil,
          "soundType" =>
            body["soundType"] ||
              if(String.starts_with?(sound_id, "def_"),
                do: String.replace_prefix(sound_id, "def_", ""),
                else: "synthesized"
              ),
          "volume" =>
            if(body["volume"] != nil, do: Support.to_number(body["volume"]) || 1.0, else: 1.0),
          "triggeredBy" => "Member",
          "timestamp" => System.system_time(:millisecond)
        }

        Anticeil.Realtime.emit_global("COMMUNITY_SOUNDBOARD_PLAYED", payload)
        {:ok, Map.put(payload, "success", true)}
      end
    end
  end
end
