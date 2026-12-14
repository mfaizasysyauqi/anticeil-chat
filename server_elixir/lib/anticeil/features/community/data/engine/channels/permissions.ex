defmodule Anticeil.Features.Community.Engine.Channels.Permissions do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Engine.Channels.Meta
  alias Anticeil.Features.Community.Moderation.Permissions, as: ModerationPermissions
  alias Anticeil.Features.Community.Moderation.Messages

  def get_channel_permissions(caller_id, channel_id) do
    Bootstrap.ensure_tables()

    case Messages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        db_permissions =
          case Db.query(
                 "SELECT permission_overwrites FROM anticeil_community_channels WHERE id = $1",
                 [
                   channel_id
                 ]
               ) do
            {:ok, [%{"permission_overwrites" => raw} | _]} when not is_nil(raw) ->
              parsed =
                if is_binary(raw) do
                  case Jason.decode(raw) do
                    {:ok, decoded} -> decoded
                    _ -> nil
                  end
                else
                  raw
                end

              if is_list(parsed), do: parsed, else: nil

            _ ->
              nil
          end

        case db_permissions do
          nil ->
            memory = State.get(:memory_channels) || []

            case Enum.find(memory, &(is_map(&1) and &1["id"] == channel_id)) do
              nil -> {:ok, []}
              channel -> {:ok, channel["permissionOverwrites"] || []}
            end

          list ->
            {:ok, list}
        end
    end
  end

  def update_channel_permission(caller_id, channel_id, target_id, body) do
    Bootstrap.ensure_tables()
    meta = Meta.resolve_channel_meta(channel_id)
    type = body["type"] || "role"
    name = body["name"] || target_id
    allow = if is_list(body["allow"]), do: body["allow"], else: []
    deny = if is_list(body["deny"]), do: body["deny"], else: []

    with :ok <- authorize_channel_management(caller_id, meta) do
      overwrite_item = %{
        "id" => target_id,
        "type" => type,
        "name" => name,
        "allow" => allow,
        "deny" => deny
      }

      {hub_id, channel_name} =
        case Db.query(
               "SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1",
               [
                 channel_id
               ]
             ) do
          {:ok, [row | _]} ->
            current_overwrites =
              case row["permission_overwrites"] do
                raw when is_binary(raw) ->
                  case Jason.decode(raw) do
                    {:ok, decoded} when is_list(decoded) -> decoded
                    _ -> []
                  end

                raw when is_list(raw) ->
                  raw

                _ ->
                  []
              end

            next_overwrites =
              current_overwrites
              |> Enum.reject(&(is_map(&1) and &1["id"] == target_id))
              |> Kernel.++([overwrite_item])

            Db.query(
              "UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2",
              [Jason.encode!(next_overwrites), channel_id]
            )

            {row["hub_id"] || "anticeil", row["name"] || channel_id}

          _ ->
            {"anticeil", channel_id}
        end

      {hub_id, channel_name} =
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            {hub_id, channel_name}

          channel ->
            current =
              if is_list(channel["permissionOverwrites"]),
                do: channel["permissionOverwrites"],
                else: []

            next =
              current
              |> Enum.reject(&(is_map(&1) and &1["id"] == target_id))
              |> Kernel.++([overwrite_item])

            State.update(:memory_channels, fn list ->
              Enum.map(
                list,
                &if(is_map(&1) and &1["id"] == channel_id,
                  do: Map.put(&1, "permissionOverwrites", next),
                  else: &1
                )
              )
            end)

            {channel["hubId"] || hub_id, channel["name"] || channel_name}
        end

      Audit.record_colony_audit_log(%{
        hubId: hub_id,
        action: "CHANNEL_PERMISSION_UPDATE",
        targetName: "##{channel_name}",
        targetId: target_id,
        details: %{
          "targetId" => target_id,
          "type" => type,
          "allowCount" => length(allow),
          "denyCount" => length(deny)
        }
      })

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_PERMISSIONS_UPDATED", %{
        channelId: channel_id,
        overwrite: overwrite_item
      })

      {:ok, overwrite_item}
    end
  end

  def delete_channel_permission(caller_id, channel_id, target_id) do
    Bootstrap.ensure_tables()
    meta = Meta.resolve_channel_meta(channel_id)

    with :ok <- authorize_channel_management(caller_id, meta) do
      {hub_id, channel_name} =
        case Db.query(
               "SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1",
               [
                 channel_id
               ]
             ) do
          {:ok, [row | _]} ->
            current =
              case row["permission_overwrites"] do
                raw when is_binary(raw) ->
                  case Jason.decode(raw) do
                    {:ok, decoded} when is_list(decoded) -> decoded
                    _ -> []
                  end

                raw when is_list(raw) ->
                  raw

                _ ->
                  []
              end

            next = Enum.reject(current, &(is_map(&1) and &1["id"] == target_id))

            Db.query(
              "UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2",
              [Jason.encode!(next), channel_id]
            )

            {row["hub_id"] || "anticeil", row["name"] || channel_id}

          _ ->
            {"anticeil", channel_id}
        end

      {hub_id, channel_name} =
        case Enum.find(
               State.get(:memory_channels) || [],
               &(is_map(&1) and &1["id"] == channel_id)
             ) do
          nil ->
            {hub_id, channel_name}

          channel ->
            current =
              if is_list(channel["permissionOverwrites"]),
                do: channel["permissionOverwrites"],
                else: []

            next = Enum.reject(current, &(is_map(&1) and &1["id"] == target_id))

            State.update(:memory_channels, fn list ->
              Enum.map(list, fn item ->
                if is_map(item) and item["id"] == channel_id,
                  do: Map.put(item, "permissionOverwrites", next),
                  else: item
              end)
            end)

            {channel["hubId"] || hub_id, channel["name"] || channel_name}
        end

      Audit.record_colony_audit_log(%{
        hubId: hub_id,
        action: "CHANNEL_PERMISSION_DELETE",
        targetName: "##{channel_name}",
        targetId: target_id,
        details: %{"targetId" => target_id}
      })

      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_PERMISSIONS_UPDATED", %{
        channelId: channel_id,
        deletedTargetId: target_id
      })

      {:ok, %{success: true, channelId: channel_id, targetId: target_id}}
    end
  end

  def authorize_channel_management(caller_id, %{row: row} = meta) do
    if dm_channel_row?(row) do
      authorize_dm_member(caller_id, row)
    else
      authorize_colony_channel_management(caller_id, meta)
    end
  end

  def authorize_channel_management(caller_id, %{hubId: hub_id}) when hub_id not in [nil, ""] do
    authorize_colony_channel_management(caller_id, %{hubId: hub_id})
  end

  def authorize_channel_management(caller_id, _meta) do
    if caller_id in [nil, "", "default-user"] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      :ok
    end
  end

  defp authorize_colony_channel_management(caller_id, %{hubId: hub_id}) do
    case ModerationPermissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:ok, _} -> :ok
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
    end
  end

  defp dm_channel_row?(row) when is_map(row) do
    channel_id = to_string(row["id"] || "")

    row["is_direct_message"] == true or row["category"] == "DIRECT MESSAGES" or
      String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "gdm-")
  end

  defp dm_channel_row?(_), do: false

  defp authorize_dm_member(caller_id, row) do
    caller_id = to_string(caller_id || "")
    member_ids = Anticeil.Features.Community.Engine.DmMembers.parse(row["dm_user_ids"])

    cond do
      caller_id in ["", "default-user", "me"] ->
        {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}

      member_ids == [] ->
        :ok

      caller_id in member_ids ->
        :ok

      true ->
        {:error, 403, %{error: "FORBIDDEN", message: "Anda bukan anggota percakapan ini."}}
    end
  end
end
