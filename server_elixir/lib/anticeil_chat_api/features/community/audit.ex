defmodule AnticeilChatApi.Features.Community.Audit do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

  def record_colony_audit_log(params) do
    hub_id = params[:hubId]
    action = params[:action]

    raw_details =
      case params[:details] do
        %{} = details when not is_struct(details) -> details
        _ -> %{}
      end

    meta_actor_id = raw_details["_actorId"] || params[:actorId] || nil
    meta_actor_avatar = raw_details["_actorAvatar"] || params[:actorAvatar] || nil
    meta_target_id = raw_details["_targetId"] || params[:targetId] || nil

    clean_details =
      raw_details
      |> Map.delete("_actorId")
      |> Map.delete("_actorAvatar")
      |> Map.delete("_targetId")

    id = "aud_#{System.system_time(:millisecond)}_#{random_hex(2)}"
    created_at = DateTime.utc_now()
    created_at_iso = Time.to_js_iso(created_at)

    entry = %{
      id: id,
      hubId: hub_id,
      action: action,
      actorId: meta_actor_id,
      actorName: params[:actorName] || "Anggota Colony",
      actorAvatar: meta_actor_avatar,
      targetId: meta_target_id,
      targetName: params[:targetName] || "",
      details: clean_details,
      createdAt: created_at_iso
    }

    insert_audit_row(
      id,
      hub_id,
      action,
      meta_actor_id,
      entry.actorName,
      meta_actor_avatar,
      meta_target_id,
      entry.targetName,
      clean_details,
      created_at
    )

    kv_key = "colony_audit_log_#{hub_id}"
    existing_kv = Kv.get(kv_key, [])
    existing_kv = if is_list(existing_kv), do: existing_kv, else: []

    next_kv =
      [entry | Enum.reject(existing_kv, &(&1["id"] == id))]
      |> Enum.take(300)

    Kv.set(kv_key, next_kv)
    entry
  end

  defp insert_audit_row(
         id,
         hub_id,
         action,
         actor_id,
         actor_name,
         actor_avatar,
         target_id,
         target_name,
         details,
         created_at
       ) do
    full_result =
      Db.query(
        """
        INSERT INTO anticeil_community_audit_log
          (id, hub_id, action, actor_id, actor_name, actor_avatar, target_id, target_name, details, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        """,
        [
          id,
          hub_id,
          action,
          actor_id,
          actor_name,
          actor_avatar,
          target_id,
          target_name,
          Jason.encode!(details),
          created_at
        ]
      )

    case full_result do
      {:ok, _} ->
        :ok

      _ ->
        Db.query(
          "INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
          [id, hub_id, action, actor_name, target_name, Jason.encode!(details), created_at]
        )
    end

    :ok
  end

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
