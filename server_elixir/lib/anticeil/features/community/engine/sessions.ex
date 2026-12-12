defmodule AnticeilChatApi.Features.Community.Engine.Sessions do
  alias AnticeilChatApi.Core.{Kv, Time}

  def get_user_sessions(caller_id, headers) do
    if caller_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      key = "user_sessions_#{caller_id}"

      list =
        case Kv.get(key, []) do
          items when is_list(items) -> items
          _ -> []
        end

      meta = parse_client_session_meta(headers)
      now_iso = Time.now_iso()
      current_index = Enum.find_index(list, &(is_map(&1) and &1["isCurrent"] == true))
      current_entry_old = if current_index != nil, do: Enum.at(list, current_index), else: nil

      current_entry =
        %{
          "id" => (current_entry_old && current_entry_old["id"]) || "sess_#{random_hex(6)}",
          "deviceName" => meta.deviceName,
          "deviceType" => meta.deviceType,
          "platform" => meta.platform,
          "browser" => meta.browser,
          "os" => meta.os,
          "ipAddress" => meta.ipAddress,
          "location" =>
            if(meta.ipAddress in ["127.0.0.1", "::1"],
              do: "Local Network",
              else: "IP #{meta.ipAddress}"
            ),
          "lastActive" => "Aktif Sekarang",
          "isCurrent" => true,
          "createdAt" => (current_entry_old && current_entry_old["createdAt"]) || now_iso,
          "updatedAt" => now_iso
        }

      others =
        list
        |> Enum.with_index()
        |> Enum.reject(fn {_item, index} -> index == current_index end)
        |> Enum.map(fn {item, _index} ->
          if is_map(item), do: Map.put(item, "isCurrent", false), else: item
        end)

      updated = [current_entry | others]
      Kv.set(key, updated)
      {:ok, updated}
    end
  end

  def parse_client_session_meta(headers) do
    ua = headers["user-agent"] || ""

    os =
      cond do
        Regex.match?(~r/Windows/i, ua) -> "Windows"
        Regex.match?(~r/Macintosh|Mac OS/i, ua) -> "macOS"
        Regex.match?(~r/iPhone|iPad/i, ua) -> "iOS"
        Regex.match?(~r/Android/i, ua) -> "Android"
        Regex.match?(~r/Linux/i, ua) -> "Linux"
        true -> "Web Client"
      end

    browser =
      cond do
        Regex.match?(~r/Edg\//i, ua) -> "Microsoft Edge"
        Regex.match?(~r/Firefox\//i, ua) -> "Firefox"
        Regex.match?(~r/Safari\//i, ua) and not Regex.match?(~r/Chrome\//i, ua) -> "Safari"
        Regex.match?(~r/Chrome\//i, ua) -> "Chrome"
        true -> "Anticeil Client"
      end

    forwarded =
      (headers["x-forwarded-for"] || "")
      |> String.split(",")
      |> List.first()
      |> to_string()
      |> String.trim()

    ip_address =
      if forwarded == "", do: headers["remote-ip"] || "127.0.0.1", else: forwarded

    os_lower = String.downcase(os)

    platform =
      cond do
        String.contains?(os_lower, "win") -> "windows"
        String.contains?(os_lower, "mac") -> "macos"
        String.contains?(os_lower, "ios") -> "ios"
        String.contains?(os_lower, "android") -> "android"
        String.contains?(os_lower, "linux") -> "linux"
        true -> "browser"
      end

    %{
      deviceName: "#{browser} on #{os}",
      deviceType:
        if(Regex.match?(~r/iPhone|iPad|Android|Mobile/i, ua), do: "mobile", else: "desktop"),
      platform: platform,
      browser: browser,
      os: os,
      ipAddress: ip_address
    }
  end

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)

  def delete_session(caller_id, session_id) do
    if caller_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      key = "user_sessions_#{caller_id}"

      current =
        case Kv.get(key, []) do
          list when is_list(list) -> list
          _ -> []
        end

      filtered = Enum.reject(current, &(is_map(&1) and &1["id"] == session_id))
      Kv.set(key, filtered)
      {:ok, %{success: true}}
    end
  end

  def revoke_other_sessions(caller_id) do
    if caller_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      key = "user_sessions_#{caller_id}"

      current =
        case Kv.get(key, []) do
          list when is_list(list) -> list
          _ -> []
        end

      Kv.set(key, Enum.filter(current, &(is_map(&1) and &1["isCurrent"] == true)))
      {:ok, %{success: true}}
    end
  end
end
