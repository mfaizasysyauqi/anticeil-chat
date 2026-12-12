defmodule AnticeilChatApi.Features.Community.Engine.AiSessions do
  alias AnticeilChatApi.Core.Kv

  def get_sessions(user_id) do
    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      {:ok, list_for(user_id)}
    end
  end

  def create_session(user_id, body) do
    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      key = "ai_sessions_#{user_id}"
      sessions = list_for(user_id)
      updated = [body | Enum.reject(sessions, &(is_map(&1) and &1["id"] == body["id"]))]
      Kv.set(key, updated)
      {:ok, body}
    end
  end

  def update_session(user_id, session_id, body) do
    with_sessions(user_id, fn key, sessions ->
      updated =
        Enum.map(sessions, fn s ->
          if is_map(s) and s["id"] == session_id, do: Map.merge(s, body), else: s
        end)

      Kv.set(key, updated)
      {:ok, %{success: true, id: session_id}}
    end)
  end

  def update_session_messages(user_id, session_id, body) do
    with_sessions(user_id, fn key, sessions ->
      next_title =
        if is_binary(body["title"]) and String.trim(body["title"]) != "",
          do: String.trim(body["title"]),
          else: nil

      updated =
        Enum.map(sessions, fn s ->
          if is_map(s) and s["id"] == session_id do
            s
            |> Map.put("messages", body["messages"] || [])
            |> then(&if(next_title, do: Map.put(&1, "title", next_title), else: &1))
          else
            s
          end
        end)

      Kv.set(key, updated)
      {:ok, %{success: true, id: session_id}}
    end)
  end

  def pin_session(user_id, session_id, body) do
    with_sessions(user_id, fn key, sessions ->
      updated =
        Enum.map(sessions, fn s ->
          if is_map(s) and s["id"] == session_id,
            do: Map.put(s, "isPinned", body["isPinned"]),
            else: s
        end)

      Kv.set(key, updated)
      {:ok, %{success: true, id: session_id}}
    end)
  end

  def delete_session(user_id, session_id) do
    with_sessions(user_id, fn key, sessions ->
      Kv.set(key, Enum.reject(sessions, &(is_map(&1) and &1["id"] == session_id)))
      {:ok, %{success: true, id: session_id}}
    end)
  end

  def delete_session_messages(user_id, session_id) do
    with_sessions(user_id, fn key, sessions ->
      updated =
        Enum.map(sessions, fn s ->
          if is_map(s) and s["id"] == session_id, do: Map.put(s, "messages", []), else: s
        end)

      Kv.set(key, updated)
      {:ok, %{success: true, id: session_id}}
    end)
  end

  defp with_sessions(user_id, fun) do
    if user_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      key = "ai_sessions_#{user_id}"
      fun.(key, list_for(user_id))
    end
  end

  defp list_for(user_id) do
    case Kv.get("ai_sessions_#{user_id}", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end
end
