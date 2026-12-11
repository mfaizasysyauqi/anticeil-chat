defmodule AnticeilChatApi.Features.Users.Identity.Holds do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Users.Identity.Tables

  @holds_kv_key "anticeil_username_holds_kv"
  @owners_kv_key "anticeil_username_owners_kv"

  def load_holds_map_kv do
    case Kv.get(@holds_kv_key, %{}) do
      raw when is_map(raw) -> raw
      _ -> %{}
    end
  end

  def save_holds_map_kv(map), do: Kv.set(@holds_kv_key, map)

  def load_owners_map_kv do
    case Kv.get(@owners_kv_key, %{}) do
      raw when is_map(raw) -> raw
      _ -> %{}
    end
  end

  def save_owners_map_kv(map), do: Kv.set(@owners_kv_key, map)

  def list_active_holds_for_owner(user_id) do
    now_ms = System.system_time(:millisecond)
    db_ready = Tables.ensure_identity_change_tables()

    db_holds =
      if db_ready do
        case Db.query(
               """
               SELECT username, owner_user_id, held_until, can_revert, created_at
               FROM anticeil_username_holds
               WHERE owner_user_id = $1 AND held_until > NOW()
               ORDER BY held_until DESC
               """,
               [user_id]
             ) do
          {:ok, rows} ->
            rows
            |> Enum.map(fn row ->
              {String.downcase(to_string(row["username"])),
               %{
                 "username" => String.downcase(to_string(row["username"])),
                 "ownerUserId" => to_string(row["owner_user_id"]),
                 "heldUntil" => Time.to_js_iso(row["held_until"]),
                 "canRevert" => truthy(row["can_revert"]),
                 "createdAt" => Time.to_js_iso(row["created_at"])
               }}
            end)
            |> Map.new()

          _ ->
            %{}
        end
      else
        %{}
      end

    kv_holds =
      load_holds_map_kv()
      |> Enum.filter(fn {_username, entry} ->
        is_map(entry) and entry["ownerUserId"] == user_id and
          Time.parse_ms(entry["heldUntil"]) > now_ms
      end)
      |> Map.new()

    Map.merge(kv_holds, db_holds)
    |> Map.values()
    |> Enum.sort_by(&Time.parse_ms(&1["heldUntil"]), :desc)
  end

  def get_active_hold_for_username(clean_username) do
    now_ms = System.system_time(:millisecond)
    db_ready = Tables.ensure_identity_change_tables()

    db_hold =
      if db_ready do
        case Db.query(
               """
               SELECT username, owner_user_id, held_until, can_revert, created_at
               FROM anticeil_username_holds
               WHERE LOWER(username) = LOWER($1) AND held_until > NOW()
               LIMIT 1
               """,
               [clean_username]
             ) do
          {:ok, [row | _]} ->
            %{
              "username" => String.downcase(to_string(row["username"])),
              "ownerUserId" => to_string(row["owner_user_id"]),
              "heldUntil" => Time.to_js_iso(row["held_until"]),
              "canRevert" => truthy(row["can_revert"]),
              "createdAt" => Time.to_js_iso(row["created_at"])
            }

          _ ->
            nil
        end
      end

    case db_hold do
      nil ->
        holds = load_holds_map_kv()

        case Map.get(holds, clean_username) do
          %{} = hit ->
            if Time.parse_ms(hit["heldUntil"]) > now_ms, do: hit, else: nil

          _ ->
            nil
        end

      hold ->
        hold
    end
  end

  def is_username_reserved_or_taken(candidate_username, exclude_user_id \\ nil) do
    clean = normalize_username_input(candidate_username)

    if clean == "" do
      %{taken: false, heldByOther: false, heldUntil: nil}
    else
      exclude = to_string(exclude_user_id || "")
      db_ready = Tables.ensure_identity_change_tables()

      taken_in_db =
        if db_ready do
          case Db.query(
                 """
                 SELECT u.id AS user_id
                 FROM "user_identity" ui
                 JOIN "user" u ON u."identityId" = ui.id
                 WHERE LOWER(ui.username) = LOWER($1)
                 LIMIT 1
                 """,
                 [clean]
               ) do
            {:ok, [row | _]} -> to_string(row["user_id"]) != exclude
            _ -> false
          end
        else
          false
        end

      owners = load_owners_map_kv()
      owner = owners[clean]
      hold = if taken_in_db or owner, do: nil, else: get_active_hold_for_username(clean)

      cond do
        taken_in_db ->
          %{taken: true, heldByOther: false, heldUntil: nil}

        owner && to_string(owner) != exclude ->
          %{taken: true, heldByOther: false, heldUntil: nil}

        hold && to_string(hold["ownerUserId"]) != exclude ->
          %{taken: false, heldByOther: true, heldUntil: hold["heldUntil"]}

        true ->
          %{taken: false, heldByOther: false, heldUntil: nil}
      end
    end
  end

  def normalize_username_input(raw) do
    raw
    |> to_string()
    |> String.trim()
    |> String.replace(~r/^@+/, "")
    |> String.downcase()
  end

  defp truthy(value), do: value in [true, 1, "1", "true", "t"]
end
