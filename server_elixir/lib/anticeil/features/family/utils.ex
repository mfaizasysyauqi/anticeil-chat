defmodule AnticeilChatApi.Features.Family.Utils do
  alias AnticeilChatApi.Core.{Db, Kv, Time, Users}
  alias AnticeilChatApi.Features.Family.Types

  @timezone_offsets %{
    "Asia/Jakarta" => 7,
    "Asia/Pontianak" => 7,
    "Asia/Makassar" => 8,
    "Asia/Jayapura" => 9,
    "Asia/Singapore" => 8,
    "Asia/Kuala_Lumpur" => 8,
    "Asia/Tokyo" => 9,
    "Asia/Seoul" => 9,
    "Asia/Dubai" => 4,
    "Asia/Kolkata" => 5,
    "Europe/London" => 0,
    "Europe/Berlin" => 1,
    "Europe/Paris" => 1,
    "America/New_York" => -5,
    "America/Los_Angeles" => -8,
    "Australia/Sydney" => 10,
    "UTC" => 0
  }

  @id_months ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

  def get_date_parts_in_timezone(date, timezone) do
    dt = to_datetime(date)
    offset = Map.get(@timezone_offsets, timezone || "Asia/Jakarta", 7)
    shifted = DateTime.add(dt, offset * 3600, :second)

    %{
      dayKey: "#{shifted.year}-#{pad2(shifted.month)}-#{pad2(shifted.day)}",
      weekday:
        Date.day_of_week(%Date{year: shifted.year, month: shifted.month, day: shifted.day})
        |> rem(7),
      hhmm: "#{pad2(shifted.hour)}:#{pad2(shifted.minute)}"
    }
  end

  def is_time_in_bedtime_window(hhmm, start_time, end_time) do
    cond do
      start_time == end_time -> false
      start_time < end_time -> hhmm >= start_time and hhmm < end_time
      true -> hhmm >= start_time or hhmm < end_time
    end
  end

  def parse_duration_to_seconds(raw) do
    if is_binary(raw) do
      s = raw |> String.trim() |> String.downcase()

      cond do
        s == "" ->
          0

        Regex.match?(~r/^\d{1,2}:\d{2}(:\d{2})?$/, s) ->
          case s |> String.split(":") |> Enum.map(&String.to_integer/1) do
            [minutes, seconds] -> minutes * 60 + seconds
            [hours, minutes, seconds] -> hours * 3600 + minutes * 60 + seconds
            _ -> 0
          end

        true ->
          total =
            extract_unit(s, ~r/(\d+)\s*(h|hr|hrs|jam)/) * 3600 +
              extract_unit(s, ~r/(\d+)\s*(m|min|mins|menit)/) * 60 +
              extract_unit(s, ~r/(\d+)\s*(s|sec|secs|detik)/)

          if total > 0 do
            total
          else
            plain = s |> String.replace(~r/[^0-9.]/, "")

            case Float.parse(plain) do
              {number, _} when number > 0 -> round(number * 60)
              _ -> 0
            end
          end
      end
    else
      0
    end
  end

  def resolve_user_summary_by_id(user_id) do
    if user_id in [nil, "", "default-user"] do
      %{id: user_id, name: "Anticeil User", username: "user", avatarUrl: nil, email: nil}
    else
      sql = """
      SELECT u.id, u.username, ui.username AS ui_username, ui."firstName", ui."lastName", ui.email, ui."imageUrl", up.avatar_url
      FROM "user" u
      LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
      LEFT JOIN anticeil_user_profiles up ON up.user_id = u.id
      WHERE u.id = $1 OR ui.id = $1
      ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
      LIMIT 1
      """

      fallback_sql = """
      SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl"
      FROM "user" u
      LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
      WHERE u.id = $1 OR ui.id = $1
      LIMIT 1
      """

      rows =
        case Db.query(sql, [user_id]) do
          {:ok, rows} ->
            rows

          _ ->
            case Db.query(fallback_sql, [user_id]) do
              {:ok, rows} -> rows
              _ -> []
            end
        end

      case rows do
        [r | _] ->
          full_name =
            [r["firstName"], r["lastName"]]
            |> Enum.reject(&(&1 in [nil, ""]))
            |> Enum.join(" ")
            |> String.trim()

          raw_username =
            (r["ui_username"] || r["username"] ||
               (r["email"] && r["email"] |> to_string() |> String.split("@") |> List.first()) ||
               user_id)
            |> to_string()
            |> String.trim()

          %{
            id: r["id"],
            name: if(full_name == "", do: "@#{raw_username}", else: full_name),
            username: String.replace_prefix(raw_username, "@", ""),
            avatarUrl: r["avatar_url"] || r["imageUrl"] || nil,
            email: r["email"] || nil
          }

        [] ->
          prof = Users.get_db_user_profile(user_id)

          %{
            id: user_id,
            name: (prof && prof.name) || user_id,
            username: String.replace_prefix(to_string(user_id), "@", ""),
            avatarUrl: nil,
            email: (prof && prof.email) || nil
          }
      end
    end
  end

  def resolve_user_by_identifier(opts) do
    clean_code = opts[:inviteCode] |> to_string() |> String.trim() |> String.upcase()

    clean_handle =
      opts[:username]
      |> to_string()
      |> String.trim()
      |> String.replace_prefix("@", "")
      |> String.downcase()

    from_code =
      if clean_code != "" do
        db_result =
          case Db.query(
                 "SELECT user_id FROM anticeil_family_profiles WHERE UPPER(invite_code) = $1 LIMIT 1",
                 [
                   clean_code
                 ]
               ) do
            {:ok, [%{"user_id" => uid} | _]} -> uid
            _ -> nil
          end

        db_result ||
          case Kv.get("family_invite_code_#{clean_code}", nil) do
            %{"userId" => uid} -> uid
            _ -> nil
          end ||
          find_kv_profile_by_code(clean_code)
      end

    cond do
      from_code != nil ->
        resolve_user_summary_by_id(from_code)

      clean_handle != "" ->
        sql = """
        SELECT u.id
        FROM "user" u
        LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
        WHERE LOWER(COALESCE(ui.username, '')) = $1
           OR LOWER(COALESCE(u.username, '')) = $1
           OR LOWER(COALESCE(ui.email, '')) = $1
           OR u.id = $2
        LIMIT 1
        """

        fallback_sql = """
        SELECT u.id
        FROM "user" u
        LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
        WHERE LOWER(COALESCE(ui.email, '')) = $1 OR u.id = $2
        LIMIT 1
        """

        raw_handle = opts[:username] |> to_string() |> String.trim()

        rows =
          case Db.query(sql, [clean_handle, raw_handle]) do
            {:ok, rows} ->
              rows

            _ ->
              case Db.query(fallback_sql, [clean_handle, raw_handle]) do
                {:ok, rows} -> rows
                _ -> []
              end
          end

        case rows do
          [%{"id" => uid} | _] -> resolve_user_summary_by_id(uid)
          _ -> nil
        end

      true ->
        nil
    end
  end

  def now_iso_fallback, do: Time.now_iso()

  def to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> DateTime.utc_now()
    end
  end

  def format_number_id(number) do
    number = round(Types.to_number(number))
    sign = if number < 0, do: "-", else: ""
    digits = number |> abs() |> Integer.to_string() |> String.reverse()

    grouped =
      digits
      |> String.graphemes()
      |> Enum.chunk_every(3)
      |> Enum.map(&Enum.join/1)
      |> Enum.join(".")

    sign <> String.reverse(grouped)
  end

  def format_date_id(nil), do: ""

  def format_date_id(value) do
    dt = to_datetime(value)
    "#{dt.day} #{Enum.at(@id_months, dt.month - 1)} #{dt.year}"
  end

  defp find_kv_profile_by_code(code) do
    case Kv.get("family_profiles_kv", %{}) do
      %{} = profiles ->
        Enum.find_value(profiles, fn {uid, profile} ->
          if String.upcase(to_string(profile["inviteCode"] || "")) == code, do: uid, else: nil
        end)

      _ ->
        nil
    end
  end

  defp extract_unit(text, regex) do
    case Regex.run(regex, text) do
      [_, digits | _] -> String.to_integer(digits)
      _ -> 0
    end
  end

  defp pad2(value), do: value |> Integer.to_string() |> String.pad_leading(2, "0")

  defp to_datetime(%DateTime{} = value), do: value
  defp to_datetime(%NaiveDateTime{} = value), do: DateTime.from_naive!(value, "Etc/UTC")

  defp to_datetime(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, dt, _} -> dt
      _ -> DateTime.utc_now()
    end
  end

  defp to_datetime(_), do: DateTime.utc_now()
end
