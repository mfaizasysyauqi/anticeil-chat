defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.StageActions do
  import Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.Support
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Features.Community.Moderation.Permissions

  use AnticeilWeb, :controller

  def get_stage(conn, %{"channelId" => channel_id}) do
    with_channel_user(conn, channel_id, fn _user_id, conn, _access ->
      json(conn, Kv.get("colony_stage_#{channel_id}", default_stage(channel_id)))
    end)
  end

  def stage_start(conn, %{"channelId" => channel_id} = body) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated =
        current
        |> Map.put("status", "live")
        |> Map.put("topic", body["topic"] || current["topic"] || "Stage Discussion")
        |> Map.put("speakers", body["speakers"] || current["speakers"] || [])
        |> Map.put("audience", body["audience"] || current["audience"] || [])
        |> Map.put("startedAt", Time.now_iso())

      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_end(conn, %{"channelId" => channel_id}) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated =
        current
        |> Map.put("status", "waiting")
        |> Map.put("endedAt", Time.now_iso())

      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_topic(conn, %{"channelId" => channel_id} = body) do
    with_stage_manager(conn, channel_id, fn conn ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)

      updated = Map.put(current, "topic", body["topic"] || "")
      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  def stage_hand_raise(conn, %{"channelId" => channel_id} = body) do
    with_channel_user(conn, channel_id, fn user_id, conn, _access ->
      current = Kv.get("colony_stage_#{channel_id}", default_stage(channel_id))
      current = if is_map(current), do: current, else: default_stage(channel_id)
      is_raised = body["isHandRaised"] == true

      updated_audience =
        if(is_list(current["audience"]), do: current["audience"], else: [])
        |> Enum.map(fn entry ->
          if is_map(entry) and entry["id"] == user_id,
            do: Map.put(entry, "isHandRaised", is_raised),
            else: entry
        end)

      updated = Map.put(current, "audience", updated_audience)
      Kv.set("colony_stage_#{channel_id}", updated)
      json(conn, updated)
    end)
  end

  defp with_stage_manager(conn, channel_id, fun) do
    with_channel_user(conn, channel_id, fn user_id, conn, access ->
      permitted =
        if access[:hubId] do
          case Permissions.assert_colony_moderation_permission(
                 access.hubId,
                 user_id,
                 "manage_messages"
               ) do
            {:ok, _} -> :ok
            {:error, error} -> {:error, error}
          end
        else
          :ok
        end

      case permitted do
        :ok ->
          fun.(conn)

        {:error, error} ->
          conn |> put_status(error.status) |> json(%{error: error.error, message: error.message})
      end
    end)
  end

  defp default_stage(channel_id) do
    %{
      "channelId" => channel_id,
      "status" => "waiting",
      "topic" => "",
      "speakers" => [],
      "audience" => []
    }
  end
end
