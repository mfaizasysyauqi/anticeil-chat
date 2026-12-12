defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.ReportActions do
  import AnticeilWeb.Helpers
  import Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.Support

  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Core.Users
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Moderation.Safety

  use AnticeilWeb, :controller

  def report(conn, %{"messageId" => message_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, reporter_id, conn} ->
        reason =
          String.slice(
            to_string(body["reason"] || "Pelanggaran pedoman komunitas / Trust & Safety"),
            0,
            500
          )

        channel_id = to_string_or_empty(body["channelId"])
        hub_id = to_string_or_empty(body["colonyId"] || body["hubId"])
        sender_id = to_string_or_empty(body["senderId"])
        sender_name = to_string_or_empty(body["senderName"])
        content_snapshot = to_string_or_empty(body["content"])

        {channel_id, sender_id, sender_name, content_snapshot} =
          case Db.query(
                 "SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1 LIMIT 1",
                 [message_id]
               ) do
            {:ok, [row | _]} ->
              {
                if(channel_id == "", do: to_string(row["channel_id"]), else: channel_id),
                if(sender_id == "", do: to_string(row["sender_id"]), else: sender_id),
                if(sender_name == "", do: to_string(row["sender_name"]), else: sender_name),
                if(content_snapshot == "", do: to_string(row["content"]), else: content_snapshot)
              }

            _ ->
              {channel_id, sender_id, sender_name, content_snapshot}
          end

        hub_id =
          if hub_id == "" and channel_id != "" do
            case Safety.load_colony_safety_context(nil, channel_id) do
              %{hubId: resolved} -> resolved || ""
            end
          else
            hub_id
          end

        reporter_profile = Users.get_db_user_profile(reporter_id)
        principal = conn.assigns[:principal] || %{}

        reporter_name =
          (reporter_profile && reporter_profile.name) || principal["name"] || body["reporterName"] ||
            reporter_id

        report_item = %{
          id: "rep_#{System.system_time(:millisecond)}_#{random_suffix()}",
          messageId: message_id,
          channelId: channel_id,
          hubId: if(hub_id == "", do: "dm", else: hub_id),
          reporterId: reporter_id,
          reporterName: reporter_name,
          senderId: sender_id,
          senderName:
            if(sender_name == "",
              do: if(sender_id == "", do: "Pengirim", else: sender_id),
              else: sender_name
            ),
          reason: reason,
          contentSnapshot: String.slice(content_snapshot, 0, 1000),
          status: "open",
          createdAt: Time.now_iso()
        }

        existing = Kv.get("trust_safety_reports", [])
        existing = if is_list(existing), do: existing, else: []
        Kv.set("trust_safety_reports", Enum.take([report_item | existing], 500))

        if hub_id not in ["", "dm", "anticeil"] do
          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "MESSAGE_REPORTED",
            actorId: reporter_id,
            actorName: reporter_name,
            targetId: message_id,
            targetName: if(sender_name == "", do: message_id, else: sender_name),
            details: %{
              "channelId" => channel_id,
              "senderId" => sender_id,
              "reason" => reason,
              "contentPreview" => String.slice(content_snapshot, 0, 200)
            }
          })
        end

        json(conn, %{success: true, report: report_item})
    end
  end

  def list_reports(conn, %{"hubId" => hub_id}) do
    with_permission(conn, hub_id, "manage_messages", [require_2fa: false], fn _caller_id, conn ->
      reports = Kv.get("trust_safety_reports", [])
      reports = if is_list(reports), do: reports, else: []
      json(conn, Enum.filter(reports, &(is_map(&1) and get_field(&1, :hubId) == hub_id)))
    end)
  end

  def resolve_report(conn, %{"hubId" => hub_id, "reportId" => report_id} = body) do
    with_permission(conn, hub_id, "manage_messages", [require_2fa: true], fn caller_id, conn ->
      next_status = if body["status"] == "dismissed", do: "dismissed", else: "resolved"
      should_delete = body["deleteMessage"] == true
      reports = Kv.get("trust_safety_reports", [])
      reports = if is_list(reports), do: reports, else: []

      index =
        Enum.find_index(
          reports,
          &(is_map(&1) and get_field(&1, :id) == report_id and get_field(&1, :hubId) == hub_id)
        )

      if is_nil(index) do
        conn
        |> put_status(404)
        |> json(%{error: "REPORT_NOT_FOUND", message: "Laporan tidak ditemukan."})
      else
        target = Enum.at(reports, index)
        message_id = get_field(target, :messageId)
        channel_id = get_field(target, :channelId)

        if should_delete and message_id not in [nil, ""] do
          Db.query("DELETE FROM anticeil_community_messages WHERE id = $1", [message_id])

          if channel_id not in [nil, ""] do
            key = "colony_messages_#{channel_id}"

            case Kv.get(key, []) do
              msgs when is_list(msgs) ->
                Kv.set(key, Enum.reject(msgs, &(is_map(&1) and &1["id"] == message_id)))

              _ ->
                :ok
            end
          end
        end

        actor_profile = Users.get_db_user_profile(caller_id)
        principal = conn.assigns[:principal] || %{}
        actor_name = (actor_profile && actor_profile.name) || principal["name"] || caller_id

        updated =
          target
          |> Map.put("status", next_status)
          |> Map.put("resolvedBy", caller_id)
          |> Map.put("resolvedByName", actor_name)
          |> Map.put("resolvedAt", Time.now_iso())
          |> Map.put("deletedMessage", should_delete)

        next_reports = List.replace_at(reports, index, updated)
        Kv.set("trust_safety_reports", next_reports)

        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "REPORT_RESOLVED",
          actorId: caller_id,
          actorName: actor_name,
          targetId: message_id,
          targetName: get_field(target, :senderName) || message_id,
          details: %{
            "reportId" => report_id,
            "status" => next_status,
            "deletedMessage" => should_delete
          }
        })

        json(conn, %{success: true, report: updated})
      end
    end)
  end
end
