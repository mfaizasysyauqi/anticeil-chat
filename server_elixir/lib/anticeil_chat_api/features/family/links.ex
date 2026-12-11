defmodule AnticeilChatApi.Features.Family.Links do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Family.{Profile, Types}

  def map_db_link_row(row) do
    parse_json = fn value ->
      if is_binary(value) do
        case Jason.decode(value) do
          {:ok, decoded} -> decoded
          _ -> nil
        end
      else
        value
      end
    end

    %{
      id: row["id"],
      guardianId: row["guardian_id"],
      teenId: row["teen_id"],
      initiatedBy: row["initiated_by"],
      status: row["status"],
      screenTime: Types.normalize_screen_time(parse_json.(row["screen_time_json"])),
      spendingCap: Types.normalize_spending_cap(parse_json.(row["spending_cap_json"])),
      safeguards: Types.normalize_safeguards(parse_json.(row["safeguards_json"])),
      pairedAt: row["paired_at"] && Time.to_js_iso(row["paired_at"]),
      createdAt: (row["created_at"] && Time.to_js_iso(row["created_at"])) || Time.now_iso(),
      updatedAt: (row["updated_at"] && Time.to_js_iso(row["updated_at"])) || Time.now_iso()
    }
  end

  def normalize_link(map) do
    fetch = fn key, default ->
      cond do
        Map.has_key?(map, key) -> map[key]
        Map.has_key?(map, to_string(key)) -> map[to_string(key)]
        true -> default
      end
    end

    %{
      id: fetch.(:id, ""),
      guardianId: fetch.(:guardianId, ""),
      teenId: fetch.(:teenId, ""),
      initiatedBy: fetch.(:initiatedBy, ""),
      status: fetch.(:status, "pending"),
      screenTime: Types.normalize_screen_time(fetch.(:screenTime, %{})),
      spendingCap: Types.normalize_spending_cap(fetch.(:spendingCap, %{})),
      safeguards: Types.normalize_safeguards(fetch.(:safeguards, %{})),
      pairedAt: fetch.(:pairedAt, nil),
      createdAt: fetch.(:createdAt, Time.now_iso()),
      updatedAt: fetch.(:updatedAt, Time.now_iso())
    }
  end

  def list_family_links_for_user(user_id) do
    db_ready = Profile.ensure_family_tables()

    db_links =
      if db_ready do
        case Db.query(
               """
               SELECT * FROM anticeil_family_links
               WHERE (guardian_id = $1 OR teen_id = $1) AND status IN ('pending', 'active')
               ORDER BY COALESCE(paired_at, created_at) DESC
               """,
               [user_id]
             ) do
          {:ok, rows} -> Enum.map(rows, &map_db_link_row/1)
          _ -> nil
        end
      end

    if db_links do
      db_links
    else
      all_kv = Kv.get("family_links_kv", [])
      all_kv = if is_list(all_kv), do: all_kv, else: []

      all_kv
      |> Enum.map(&normalize_link/1)
      |> Enum.filter(
        &((&1.guardianId == user_id or &1.teenId == user_id) and
            &1.status in ["pending", "active"])
      )
    end
  end

  def save_family_link_record(link) do
    db_ready = Profile.ensure_family_tables()

    db_result =
      if db_ready do
        Db.query(
          """
          INSERT INTO anticeil_family_links
            (id, guardian_id, teen_id, initiated_by, status, screen_time_json, spending_cap_json, safeguards_json, paired_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, NOW())
          ON CONFLICT (guardian_id, teen_id) DO UPDATE SET
            id = EXCLUDED.id,
            initiated_by = EXCLUDED.initiated_by,
            status = EXCLUDED.status,
            screen_time_json = EXCLUDED.screen_time_json,
            spending_cap_json = EXCLUDED.spending_cap_json,
            safeguards_json = EXCLUDED.safeguards_json,
            paired_at = EXCLUDED.paired_at,
            updated_at = NOW()
          """,
          [
            link.id,
            link.guardianId,
            link.teenId,
            link.initiatedBy,
            link.status,
            Jason.encode!(link.screenTime),
            Jason.encode!(link.spendingCap),
            Jason.encode!(link.safeguards),
            to_db_time(link.pairedAt)
          ]
        )
      end

    case db_result do
      {:ok, _} ->
        :ok

      _ ->
        all_kv = Kv.get("family_links_kv", [])
        all_kv = if is_list(all_kv), do: Enum.map(all_kv, &normalize_link/1), else: []

        filtered =
          Enum.reject(all_kv, fn l ->
            l.id == link.id or (l.guardianId == link.guardianId and l.teenId == link.teenId)
          end)

        Kv.set("family_links_kv", [link | filtered])
    end
  end

  def delete_or_cancel_family_link(link_id, user_id) do
    links = list_family_links_for_user(user_id)
    found = Enum.find(links, &(&1.id == link_id))

    if found do
      db_ready = Profile.ensure_family_tables()

      if db_ready do
        Db.query(
          "UPDATE anticeil_family_links SET status = 'removed', updated_at = NOW() WHERE id = $1 AND (guardian_id = $2 OR teen_id = $2)",
          [link_id, user_id]
        )
      end

      all_kv = Kv.get("family_links_kv", [])
      all_kv = if is_list(all_kv), do: Enum.map(all_kv, &normalize_link/1), else: []

      next_kv =
        Enum.map(all_kv, fn l ->
          if l.id == link_id,
            do: %{l | status: "removed", updatedAt: Time.now_iso()},
            else: l
        end)

      Kv.set("family_links_kv", next_kv)
      found
    else
      nil
    end
  end

  defp to_db_time(nil), do: nil

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end
end
