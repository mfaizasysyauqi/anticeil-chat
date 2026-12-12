defmodule AnticeilChatApi.Features.Community.Engine.State do
  use GenServer

  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Community.Boost.Schedule
  alias AnticeilChatApi.Realtime

  @invite_alphabet "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  @reserved_invite_codes MapSet.new(["anticeil", "knnnljffm"])
  @valid_presence MapSet.new(["online", "idle", "dnd", "invisible", "offline"])

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def reserved_invite_codes, do: @reserved_invite_codes
  def valid_presence_values, do: @valid_presence

  def get(key), do: GenServer.call(__MODULE__, {:get, key})
  def put(key, value), do: GenServer.call(__MODULE__, {:put, key, value})
  def update(key, fun), do: GenServer.call(__MODULE__, {:update, key, fun})

  def is_animated_gif_media(val) when is_binary(val) do
    clean = val |> String.trim() |> String.downcase()
    path_only = clean |> String.split("?") |> List.first() |> String.split("#") |> List.first()

    String.starts_with?(clean, "data:image/gif") or
      String.starts_with?(clean, "data:image/apng") or
      String.ends_with?(path_only, ".gif") or
      String.ends_with?(path_only, ".apng")
  end

  def is_animated_gif_media(_), do: false

  def resolve_public_presence_status(target_user_id, viewer_user_id \\ nil) do
    if target_user_id in [nil, ""] do
      "online"
    else
      presence = get(:user_presence_map)
      entry = is_map(presence) && presence[target_user_id]
      raw = if is_map(entry) and is_binary(entry["status"]), do: entry["status"], else: "online"

      if viewer_user_id && to_string(viewer_user_id) == to_string(target_user_id) do
        raw
      else
        if raw == "invisible", do: "offline", else: raw
      end
    end
  end

  def get_user_presence(target_user_id, viewer_user_id \\ nil) do
    presence = get(:user_presence_map) || %{}
    entry = is_map(presence) && presence[target_user_id]

    %{
      userId: target_user_id,
      status: resolve_public_presence_status(target_user_id, viewer_user_id),
      updatedAt: (is_map(entry) && entry["updatedAt"]) || nil
    }
  end

  def set_user_presence_status(user_id, raw_status, custom_text \\ nil) do
    if user_id in [nil, "", "default-user"] do
      nil
    else
      normalized =
        if MapSet.member?(@valid_presence, String.downcase(to_string(raw_status || ""))),
          do: String.downcase(to_string(raw_status)),
          else: "online"

      now_iso = Time.now_iso()

      entry = %{
        "status" => normalized,
        "customText" => presence_custom_text(user_id, custom_text),
        "updatedAt" => now_iso
      }

      update(:user_presence_map, fn map -> Map.put(map || %{}, user_id, entry) end)
      Kv.set("user_presence_map_kv", get(:user_presence_map))

      public_status = if normalized == "invisible", do: "offline", else: normalized

      Realtime.emit_global("COMMUNITY_USER_PRESENCE_CHANGED", %{
        "userId" => user_id,
        "status" => public_status,
        "updatedAt" => now_iso
      })

      %{userId: user_id, status: normalized, publicStatus: public_status, updatedAt: now_iso}
    end
  end

  def resolve_platform_id(principal, body, query, headers) do
    header_platform = headers["x-platform-id"] || headers["X-Platform-Id"]

    cond do
      is_map(body) and body["platformId"] not in [nil, ""] ->
        body["platformId"]

      is_map(query) and query["platformId"] not in [nil, ""] ->
        query["platformId"]

      header_platform not in [nil, ""] ->
        header_platform

      (principal && (get_in(principal, ["platform", "id"]) || principal["platformId"])) not in [
        nil,
        ""
      ] ->
        get_in(principal, ["platform", "id"]) || principal["platformId"]

      true ->
        from_db =
          case Db.query(~s|SELECT id FROM "platform" LIMIT 1|) do
            {:ok, [row | _]} ->
              row["id"]

            _ ->
              case Db.query(
                     "SELECT platform_id FROM anticeil_community_channels WHERE platform_id IS NOT NULL LIMIT 1"
                   ) do
                {:ok, [row | _]} -> row["platform_id"]
                _ -> nil
              end
          end

        from_db || "anticeil-platform"
    end
  end

  def random_invite_code(length \\ 8) do
    bytes = :crypto.strong_rand_bytes(length)
    alphabet = String.to_charlist(@invite_alphabet)
    size = length(alphabet)

    for <<byte <- bytes>>, into: "" do
      <<Enum.at(alphabet, rem(byte, size))>>
    end
  end

  def is_invite_code_taken(code, exclude_hub_id \\ nil) do
    lower = code |> to_string() |> String.trim() |> String.downcase()

    cond do
      lower == "" or MapSet.member?(@reserved_invite_codes, lower) ->
        true

      memory_hub_taken?(lower, exclude_hub_id) ->
        true

      memory_invite_taken?(lower) ->
        true

      true ->
        db_taken?(lower, exclude_hub_id)
    end
  end

  def generate_unique_invite_code(taken_extra \\ nil, length \\ 8) do
    result =
      Enum.reduce_while(1..32, nil, fn _attempt, _acc ->
        candidate = random_invite_code(length)
        lower = String.downcase(candidate)

        cond do
          taken_extra != nil and MapSet.member?(taken_extra, lower) ->
            {:cont, nil}

          is_invite_code_taken(candidate) ->
            {:cont, nil}

          true ->
            {:halt, candidate}
        end
      end)

    if result do
      result
    else
      random_invite_code(6) <>
        (System.system_time(:millisecond)
         |> Integer.to_string(36)
         |> String.slice(-2..-1//1)
         |> String.upcase())
    end
  end

  def get_colony_invite_pause_state(hub_id, hub_row \\ nil) do
    key = "colony_security_pause_#{hub_id}"

    pause_state =
      case Kv.get(key, nil) do
        %{} = kv_state -> kv_state
        _ -> get(:invite_pause_state) |> Map.get(hub_id)
      end

    if is_map(pause_state) and pause_state["isPaused"] == true do
      expires_ms = Time.parse_ms(pause_state["pausedUntil"])

      if pause_state["pausedUntil"] in [nil, ""] or expires_ms == 0 or
           System.system_time(:millisecond) < expires_ms do
        %{paused: true, reason: "Tautan undangan colony sedang dijeda sementara oleh admin."}
      else
        check_safety(hub_id, hub_row)
      end
    else
      check_safety(hub_id, hub_row)
    end
  end

  def sync_memory_hub_boosts(hub_id, now \\ DateTime.utc_now()) do
    if hub_id in [nil, ""] do
      nil
    else
      boosters = get(:memory_boosters)
      grants = (is_map(boosters) && boosters[hub_id]) || []
      evaluated = Schedule.evaluate_boost_reset(grants, now)

      update(:memory_boosters, fn map -> Map.put(map || %{}, hub_id, evaluated.activeRecords) end)

      update(:memory_hubs, fn list ->
        Enum.map(list || [], fn hub ->
          if is_map(hub) and hub["id"] == hub_id do
            hub
            |> Map.put("boostsCount", evaluated.activeBoostsCount)
            |> Map.put("boostTier", evaluated.activeBoostTier)
          else
            hub
          end
        end)
      end)

      evaluated
    end
  end

  @impl true
  def init(_opts) do
    {:ok,
     %{
       memory_channels: [],
       memory_messages: %{},
       memory_hubs: [],
       memory_boosters: %{},
       memory_hub_members: %{},
       memory_roles: %{},
       memory_invites: %{},
       memory_bans: %{},
       memory_audit_log: %{},
       memory_sounds: %{},
       memory_emojis: %{},
       memory_stickers: %{},
       active_call_rooms: %{},
       active_call_activities: %{},
       user_presence_map: %{},
       invite_pause_state: %{},
       yt_scrape_cache: %{}
     }}
  end

  @impl true
  def handle_call({:get, key}, _from, state) do
    {:reply, Map.get(state, key), state}
  end

  def handle_call({:put, key, value}, _from, state) do
    {:reply, value, Map.put(state, key, value)}
  end

  def handle_call({:update, key, fun}, _from, state) do
    value = fun.(Map.get(state, key))
    {:reply, value, Map.put(state, key, value)}
  end

  defp presence_custom_text(user_id, custom_text) do
    if is_binary(custom_text) do
      String.slice(custom_text, 0, 140)
    else
      entry = get(:user_presence_map) |> Map.get(user_id)
      (is_map(entry) && entry["customText"]) || ""
    end
  end

  defp memory_hub_taken?(lower, exclude_hub_id) do
    get(:memory_hubs)
    |> List.wrap()
    |> Enum.any?(fn hub ->
      is_map(hub) and hub["id"] not in ["anticeil", exclude_hub_id] and
        (String.downcase(to_string(hub["inviteCode"] || "")) == lower or
           String.downcase(to_string(hub["customInviteVanity"] || "")) == lower)
    end)
  end

  defp memory_invite_taken?(lower) do
    get(:memory_invites)
    |> Map.values()
    |> Enum.any?(fn list ->
      is_list(list) and
        Enum.any?(list, &(String.downcase(to_string((&1 && &1["code"]) || "")) == lower))
    end)
  end

  defp db_taken?(lower, exclude_hub_id) do
    hub_hit =
      case Db.query(
             """
             SELECT 1 FROM anticeil_community_hubs
             WHERE id != 'anticeil' AND ($2::text IS NULL OR id != $2)
               AND (LOWER(invite_code) = $1 OR LOWER(custom_invite_vanity) = $1)
             LIMIT 1
             """,
             [lower, exclude_hub_id]
           ) do
        {:ok, [_ | _]} -> true
        _ -> false
      end

    hub_hit or
      case Db.query("SELECT 1 FROM anticeil_community_invites WHERE LOWER(code) = $1 LIMIT 1", [
             lower
           ]) do
        {:ok, [_ | _]} -> true
        _ -> false
      end
  end

  defp check_safety(hub_id, hub_row) do
    safety_raw =
      (hub_row && hub_row["safety_settings"]) ||
        case Db.query(
               "SELECT safety_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
               [hub_id]
             ) do
          {:ok, [row | _]} -> row["safety_settings"]
          _ -> nil
        end

    safety =
      case safety_raw do
        value when is_binary(value) ->
          case Jason.decode(value) do
            {:ok, decoded} -> decoded
            _ -> nil
          end

        value ->
          value
      end

    if is_map(safety) and get_in(safety, ["raidProtection", "autoPauseInvites"]) == true do
      %{
        paused: true,
        reason: "Tautan undangan colony sedang dijeda karena proteksi Anti-Raid aktif."
      }
    else
      %{paused: false, reason: nil}
    end
  end
end
