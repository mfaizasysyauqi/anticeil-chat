defmodule Anticeil.Features.Community.Runtime.LiveActivity do
  alias Anticeil.Core.{Kv, Time}

  @ttl_ms 5 * 60 * 1000

  def get(user_id) when user_id in [nil, "", "default-user"], do: nil

  def get(user_id) do
    case Kv.get(key(user_id)) do
      activity when is_map(activity) -> if fresh?(activity), do: activity, else: nil
      _ -> nil
    end
  end

  def put(user_id, activity) when is_map(activity) do
    stored =
      activity
      |> Map.put("startedAt", started_at(user_id, activity))
      |> Map.put("updatedAt", Time.now_iso())

    Kv.set(key(user_id), stored)
    stored
  end

  def put(_user_id, _activity), do: nil

  def clear(user_id) when user_id in [nil, "", "default-user"], do: :ok

  def clear(user_id) do
    Kv.set(key(user_id), nil)
    :ok
  end

  def clear_if_app(user_id, app_id) do
    case get(user_id) do
      activity when is_map(activity) ->
        if activity["appId"] == app_id, do: clear(user_id), else: :ok

      _ ->
        :ok
    end
  end

  def touch(user_id) do
    case get(user_id) do
      activity when is_map(activity) ->
        stored = Map.put(activity, "updatedAt", Time.now_iso())
        Kv.set(key(user_id), stored)
        stored

      _ ->
        nil
    end
  end

  defp key(user_id), do: "community_user_activity_#{user_id}"

  defp started_at(user_id, activity) do
    case get(user_id) do
      previous when is_map(previous) ->
        if previous["appId"] == activity["appId"] and previous["title"] == activity["title"] and
             previous["startedAt"],
           do: previous["startedAt"],
           else: Time.now_iso()

      _ ->
        Time.now_iso()
    end
  end

  defp fresh?(activity) do
    timestamp = activity["updatedAt"] || activity["startedAt"]
    System.system_time(:millisecond) - Time.parse_ms(timestamp) <= @ttl_ms
  end
end
