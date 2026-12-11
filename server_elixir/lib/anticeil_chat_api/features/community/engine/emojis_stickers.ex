defmodule AnticeilChatApi.Features.Community.Engine.EmojisStickers do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Billing.Plans
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity, State}
  alias AnticeilChatApi.Features.Community.Moderation.Permissions
  alias AnticeilChatApi.Realtime

  def get_hub_emojis(hub_id) do
    Bootstrap.ensure_tables()

    db_emojis =
      case Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1 ORDER BY created_at DESC",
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
              "code" => r["code"],
              "url" => r["url"],
              "createdAt" => Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    if db_emojis do
      db_emojis
    else
      kv_emojis = Kv.get("colony_emojis_#{hub_id}", [])
      mem = (State.get(:memory_emojis) || %{})[hub_id] || []

      (mem ++ if(is_list(kv_emojis), do: kv_emojis, else: []))
      |> Enum.filter(&is_map/1)
      |> Enum.map(&{&1["id"] || &1["name"], &1})
      |> Map.new()
      |> Map.values()
    end
  end

  def get_usable_emojis(user_id) do
    Bootstrap.ensure_tables()
    plan = Plans.get_effective_user_plan(user_id)
    cross_colony_unlocked = plan != "free"

    hub_rows =
      case Db.query(
             """
             SELECT DISTINCT h.id, h.name
             FROM anticeil_community_hubs h
             LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
             WHERE h.owner_id = $1 OR m.user_id = $1 OR h.id = 'anticeil'
             """,
             [user_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    hub_ids = Enum.map(hub_rows, & &1["id"])
    hub_name_map = Map.new(hub_rows, &{&1["id"], &1["name"]})

    {results, _seen} =
      Enum.reduce(hub_ids, {[], MapSet.new()}, fn hub_id, {results, seen} ->
        kv_list = Kv.get("colony_emojis_#{hub_id}", [])
        mem_list = (State.get(:memory_emojis) || %{})[hub_id] || []

        (mem_list ++ if(is_list(kv_list), do: kv_list, else: []))
        |> Enum.reduce({results, seen}, fn item, {results, seen} ->
          if is_map(item) and (item["id"] || item["name"]) do
            key = item["id"] || "#{item["hubId"]}:#{item["name"]}"

            if MapSet.member?(seen, key) do
              {results, seen}
            else
              entry =
                item
                |> Map.put("hubId", item["hubId"] || hub_id)
                |> Map.put("hubName", hub_name_map[hub_id] || "Colony")

              {results ++ [entry], MapSet.put(seen, key)}
            end
          else
            {results, seen}
          end
        end)
      end)

    db_results =
      case Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = ANY($1) ORDER BY created_at DESC",
             [hub_ids]
           ) do
        {:ok, _rows} -> results
        _ -> results
      end

    %{crossColonyUnlocked: cross_colony_unlocked, plan: plan, emojis: db_results}
  end

  def create_hub_emoji(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        code = body["code"] || if(name, do: ":#{name}:", else: nil)
        url = body["url"]
        id = "emj_#{System.system_time(:millisecond)}_#{random_suffix()}"

        if name && url do
          Db.query(
            "INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())",
            [id, hub_id, name, code, url]
          )
        end

        emoji = %{
          "id" => id,
          "hubId" => hub_id,
          "name" => name,
          "code" => code,
          "url" => url,
          "createdAt" => Time.now_iso()
        }

        if name && url do
          State.update(:memory_emojis, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [emoji], &[emoji | &1])
          end)

          kv_list = Kv.get("colony_emojis_#{hub_id}", [])
          Kv.set("colony_emojis_#{hub_id}", [emoji | if(is_list(kv_list), do: kv_list, else: [])])
        end

        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "EMOJI_CREATED",
          targetName: name || code,
          targetId: id,
          details: %{"code" => code}
        })

        {:ok, Map.put(emoji, "success", true)}
    end
  end

  def get_hub_stickers(hub_id) do
    Bootstrap.ensure_tables()

    db_stickers =
      case Db.query(
             "SELECT * FROM anticeil_community_server_stickers WHERE hub_id = $1 ORDER BY created_at DESC",
             [
               hub_id
             ]
           ) do
        {:ok, rows} ->
          mapped =
            Enum.map(rows, fn r ->
              %{
                "id" => r["id"],
                "hubId" => r["hub_id"],
                "name" => r["name"],
                "url" => r["url"],
                "tags" => parse_json(r["tags"], []),
                "createdAt" => Time.to_js_iso(r["created_at"])
              }
            end)

          if mapped != [], do: mapped, else: nil

        _ ->
          nil
      end

    db_stickers || (State.get(:memory_stickers) || %{})[hub_id] || []
  end

  def create_hub_sticker(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        url = body["url"]

        tags =
          if is_list(body["tags"]),
            do: body["tags"],
            else: if(is_list(body[:tags]), do: body[:tags], else: [])

        id = "stk_#{System.system_time(:millisecond)}_#{random_suffix()}"

        if name && url do
          Db.query(
            "INSERT INTO anticeil_community_server_stickers (id, hub_id, name, url, tags, created_at) VALUES ($1, $2, $3, $4, $5, NOW())",
            [id, hub_id, name, url, Jason.encode!(tags)]
          )
        end

        sticker = %{
          "id" => id,
          "hubId" => hub_id,
          "name" => name,
          "url" => url,
          "tags" => tags,
          "createdAt" => Time.now_iso()
        }

        if hub_id not in [nil, ""] and name not in [nil, ""] do
          State.update(:memory_stickers, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [sticker], &[sticker | &1])
          end)

          KvParity.persist_core_store_kv("stickers", State.get(:memory_stickers))

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "STICKER_CREATED",
            targetName: name,
            targetId: id
          })
        end

        {:ok, Map.put(sticker, "success", true)}
    end
  end

  def update_hub_sticker(caller_id, hub_id, sticker_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        clean_name =
          if Map.has_key?(body, "name"),
            do: body["name"] |> to_string() |> String.trim() |> String.slice(0, 32),
            else: nil

        if clean_name != nil and clean_name == "" do
          {:error, 400, %{message: "Nama stiker tidak boleh kosong"}}
        else
          tags = if is_list(body["tags"]), do: body["tags"], else: nil

          Db.query(
            """
            UPDATE anticeil_community_server_stickers
            SET name = COALESCE($1, name),
                tags = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE tags END
            WHERE id = $3
            """,
            [clean_name, if(tags, do: Jason.encode!(tags), else: nil), sticker_id]
          )

          State.update(:memory_stickers, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(existing, hub_id, [], fn list ->
              Enum.map(list, fn sticker ->
                if is_map(sticker) and sticker["id"] == sticker_id do
                  sticker
                  |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
                  |> then(&if(tags, do: Map.put(&1, "tags", tags), else: &1))
                else
                  sticker
                end
              end)
            end)
          end)

          KvParity.persist_core_store_kv("stickers", State.get(:memory_stickers))

          payload =
            %{"id" => sticker_id, "hubId" => hub_id}
            |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
            |> then(&if(tags, do: Map.put(&1, "tags", tags), else: &1))

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "STICKER_UPDATED",
            targetName: clean_name || sticker_id,
            targetId: sticker_id
          })

          Realtime.emit_global("COMMUNITY_STICKER_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_sticker(caller_id, param_hub_id, sticker_id) do
    Bootstrap.ensure_tables()

    found =
      case Db.query(
             "SELECT hub_id, name FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1",
             [
               sticker_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_hub_id = param_hub_id || (found && found["hub_id"])
    sticker_name = (found && found["name"]) || sticker_id

    with :ok <- authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Db.query("DELETE FROM anticeil_community_server_stickers WHERE id = $1", [sticker_id])

      State.update(:memory_stickers, fn existing ->
        Map.new(existing || %{}, fn {hid, list} ->
          {hid, Enum.reject(list, &(is_map(&1) and &1["id"] == sticker_id))}
        end)
      end)

      KvParity.persist_core_store_kv("stickers", State.get(:memory_stickers))

      if resolved_hub_id do
        Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "STICKER_DELETED",
          targetName: sticker_name,
          targetId: sticker_id
        })
      end

      Realtime.emit_global("COMMUNITY_STICKER_DELETED", %{"stickerId" => sticker_id})
      {:ok, %{success: true, id: sticker_id}}
    end
  end

  def update_hub_emoji(caller_id, hub_id, emoji_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        clean_name =
          body["name"]
          |> to_string()
          |> String.downcase()
          |> String.replace(~r/[^a-z0-9_]/, "")
          |> String.slice(0, 32)

        if clean_name == "" do
          {:error, 400, %{message: "Nama emoji tidak valid"}}
        else
          code = ":#{clean_name}:"

          Db.query(
            "UPDATE anticeil_community_server_emojis SET name = $1, code = $2 WHERE id = $3",
            [
              clean_name,
              code,
              emoji_id
            ]
          )

          State.update(:memory_emojis, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(existing, hub_id, [], fn list ->
              Enum.map(list, fn emoji ->
                if is_map(emoji) and emoji["id"] == emoji_id,
                  do: emoji |> Map.put("name", clean_name) |> Map.put("code", code),
                  else: emoji
              end)
            end)
          end)

          kv_emojis = Kv.get("colony_emojis_#{hub_id}", [])

          if is_list(kv_emojis) and kv_emojis != [] do
            Kv.set(
              "colony_emojis_#{hub_id}",
              Enum.map(kv_emojis, fn emoji ->
                if is_map(emoji) and emoji["id"] == emoji_id,
                  do: emoji |> Map.put("name", clean_name) |> Map.put("code", code),
                  else: emoji
              end)
            )
          end

          payload = %{"id" => emoji_id, "hubId" => hub_id, "name" => clean_name, "code" => code}

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "EMOJI_UPDATED",
            targetName: clean_name,
            targetId: emoji_id,
            details: %{"code" => code}
          })

          Realtime.emit_global("COMMUNITY_EMOJI_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_emoji(caller_id, param_hub_id, emoji_id) do
    Bootstrap.ensure_tables()

    found =
      case Db.query(
             "SELECT hub_id, name FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1",
             [
               emoji_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_hub_id = param_hub_id || (found && found["hub_id"])
    emoji_name = (found && found["name"]) || emoji_id

    with :ok <- authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Db.query("DELETE FROM anticeil_community_server_emojis WHERE id = $1", [emoji_id])

      State.update(:memory_emojis, fn existing ->
        Map.new(existing || %{}, fn {hid, list} ->
          {hid, Enum.reject(list, &(is_map(&1) and &1["id"] == emoji_id))}
        end)
      end)

      if resolved_hub_id do
        kv_emojis = Kv.get("colony_emojis_#{resolved_hub_id}", [])

        if is_list(kv_emojis) do
          Kv.set(
            "colony_emojis_#{resolved_hub_id}",
            Enum.reject(kv_emojis, &(is_map(&1) and &1["id"] == emoji_id))
          )
        end

        Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "EMOJI_DELETED",
          targetName: emoji_name,
          targetId: emoji_id
        })
      end

      Realtime.emit_global("COMMUNITY_EMOJI_DELETED", %{"emojiId" => emoji_id})
      {:ok, %{success: true, id: emoji_id}}
    end
  end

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
    Bootstrap.ensure_tables()

    db_sounds =
      case Db.query(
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
              "volume" => to_float(r["volume"], 1.0),
              "url" => r["sound_url"],
              "soundType" => r["sound_type"] || "synthesized",
              "createdAt" => Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    cond do
      db_sounds ->
        db_sounds

      is_list((State.get(:memory_sounds) || %{})[hub_id]) ->
        (State.get(:memory_sounds) || %{})[hub_id]

      true ->
        Enum.map(default_colony_sounds(), &Map.put(&1, "hubId", hub_id))
    end
  end

  def create_hub_sound(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]

        if name in [nil, ""] do
          {:error, 400, %{message: "Nama suara wajib diisi"}}
        else
          id = "snd_#{System.system_time(:millisecond)}_#{random_suffix()}"
          emoji = body["emoji"] || "🔉"
          volume = to_number(body["volume"]) || 1.0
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
            "createdAt" => Time.now_iso()
          }

          Db.query(
            "INSERT INTO anticeil_community_server_sounds (id, hub_id, name, emoji, volume, sound_url, sound_type, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())",
            [id, hub_id, name, emoji, volume, url || nil, sound_type]
          )

          State.update(:memory_sounds, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(
              existing,
              hub_id,
              Enum.map(default_colony_sounds(), &Map.put(&1, "hubId", hub_id)) ++ [sound],
              &(&1 ++ [sound])
            )
          end)

          KvParity.persist_core_store_kv("sounds", State.get(:memory_sounds))

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "SOUND_CREATED",
            targetName: name,
            targetId: id,
            details: %{"emoji" => emoji}
          })

          Realtime.emit_global("COMMUNITY_SOUND_CREATED", %{"hubId" => hub_id, "sound" => sound})
          {:ok, sound}
        end
    end
  end

  def update_hub_sound(caller_id, hub_id, sound_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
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

          Db.query(
            """
            UPDATE anticeil_community_server_sounds
            SET name = COALESCE($1, name),
                emoji = COALESCE($2, emoji),
                volume = COALESCE($3, volume)
            WHERE id = $4
            """,
            [clean_name, emoji, volume, sound_id]
          )

          State.update(:memory_sounds, fn existing ->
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

          KvParity.persist_core_store_kv("sounds", State.get(:memory_sounds))

          payload =
            %{"id" => sound_id, "hubId" => hub_id}
            |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
            |> then(&if(emoji, do: Map.put(&1, "emoji", emoji), else: &1))
            |> then(&if(volume, do: Map.put(&1, "volume", volume), else: &1))

          Realtime.emit_global("COMMUNITY_SOUND_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_sound(caller_id, param_hub_id, sound_id) do
    Bootstrap.ensure_tables()

    found =
      case Db.query(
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

    with :ok <- authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Db.query("DELETE FROM anticeil_community_server_sounds WHERE id = $1", [sound_id])

      State.update(:memory_sounds, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}

        Map.new(existing, fn {hub_id, list} ->
          {hub_id, Enum.reject(list, &(is_map(&1) and &1["id"] == sound_id))}
        end)
      end)

      KvParity.persist_core_store_kv("sounds", State.get(:memory_sounds))

      if resolved_hub_id do
        Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "SOUND_DELETED",
          targetName: sound_name,
          targetId: sound_id
        })
      end

      Realtime.emit_global("COMMUNITY_SOUND_DELETED", %{"soundId" => sound_id})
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
          case AnticeilChatApi.Features.Community.Moderation.Messages.verify_channel_access(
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
          "volume" => if(body["volume"] != nil, do: to_number(body["volume"]) || 1.0, else: 1.0),
          "triggeredBy" => "Member",
          "timestamp" => System.system_time(:millisecond)
        }

        Realtime.emit_global("COMMUNITY_SOUNDBOARD_PLAYED", payload)
        {:ok, Map.put(payload, "success", true)}
      end
    end
  end

  defp authorize_hub_or_auth(caller_id, nil) do
    if caller_id in [nil, ""], do: {:error, 401, %{error: "UNAUTHORIZED"}}, else: :ok
  end

  defp authorize_hub_or_auth(caller_id, hub_id) do
    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:ok, _} -> :ok
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil

  defp to_float(value, default) do
    case to_number(value) do
      nil -> default
      number -> number
    end
  end

  defp parse_json(nil, fallback), do: fallback

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback), do: value

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
