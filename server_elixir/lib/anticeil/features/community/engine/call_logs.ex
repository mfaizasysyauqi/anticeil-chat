defmodule AnticeilChatApi.Features.Community.Engine.CallLogs do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity, Users}

  def get_call_logs(caller_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      case Db.query(
             "SELECT * FROM anticeil_call_logs WHERE user_id = $1 OR peer_id = $1 ORDER BY timestamp DESC LIMIT 50",
             [caller_id]
           ) do
        {:ok, rows} ->
          {:ok, Enum.map(rows, &map_call_log/1)}

        _ ->
          kv_logs = KvParity.list_collection_kv("colony_call_logs_kv")

          {:ok,
           kv_logs
           |> Enum.filter(
             &(is_map(&1) and (&1["userId"] == caller_id or &1["peerId"] == caller_id))
           )
           |> Enum.take(50)}
      end
    end
  end

  def create_call_log(caller_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      id = "call_#{System.system_time(:millisecond)}_#{random_suffix()}"
      now = Time.now_iso()

      log = %{
        "id" => id,
        "userId" => caller_id,
        "peerId" => body["peerId"],
        "peerName" => body["peerName"],
        "peerAvatar" => body["peerAvatar"] || nil,
        "type" => body["type"] || "outgoing",
        "isVideo" => body["isVideo"] == true,
        "duration" => body["duration"],
        "timestamp" => now,
        "createdAt" => now,
        "colonyId" => body["colonyId"],
        "hubName" => body["hubName"],
        "hubIcon" => body["hubIcon"],
        "isDm" => body["isDm"] != false
      }

      Db.query(
        "INSERT INTO anticeil_call_logs (id, user_id, peer_id, peer_name, peer_avatar, type, is_video, duration, timestamp, created_at, colony_id, hub_name, hub_icon, is_dm) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)",
        [
          id,
          caller_id,
          log["peerId"],
          log["peerName"],
          log["peerAvatar"],
          log["type"],
          log["isVideo"],
          log["duration"],
          DateTime.utc_now(),
          DateTime.utc_now(),
          log["colonyId"],
          log["hubName"],
          log["hubIcon"],
          log["isDm"]
        ]
      )

      KvParity.upsert_collection_kv("colony_call_logs_kv", log)
      {:ok, %{success: true, id: id}}
    end
  end

  def delete_call_log(caller_id, log_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      Db.query("DELETE FROM anticeil_call_logs WHERE id = $1 AND user_id = $2", [
        log_id,
        caller_id
      ])

      KvParity.delete_collection_kv("colony_call_logs_kv", log_id)
      {:ok, %{success: true, id: log_id}}
    end
  end

  defp map_call_log(r) do
    avatar = r["peer_avatar"]

    avatar =
      if (avatar in [nil, ""] or String.contains?(to_string(avatar), "logo.")) and
           r["peer_id"] not in [nil, ""] do
        profile = Users.get_profile(r["peer_id"])
        peer_avatar = profile["avatar"]

        if peer_avatar && not String.contains?(peer_avatar, "logo."),
          do: peer_avatar,
          else: avatar
      else
        avatar
      end

    %{
      "id" => r["id"],
      "peerId" => r["peer_id"],
      "peerName" => r["peer_name"],
      "peerAvatar" => avatar,
      "type" => r["type"],
      "isVideo" => r["is_video"],
      "duration" => r["duration"],
      "timestamp" => Time.to_js_iso(r["timestamp"]),
      "colonyId" => r["colony_id"] || nil,
      "hubName" => r["hub_name"] || nil,
      "hubIcon" => r["hub_icon"] || nil,
      "isDm" => r["is_dm"] != false
    }
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end
end
