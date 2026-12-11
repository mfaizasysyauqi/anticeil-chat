defmodule AnticeilChatApi.Features.Users.Identity.Utils do
  alias AnticeilChatApi.Core.Time

  def normalize_username_input(raw) do
    raw
    |> to_string()
    |> String.trim()
    |> String.replace(~r/^@+/, "")
    |> String.downcase()
  end

  def normalize_full_name_input(raw) do
    raw
    |> to_string()
    |> String.trim()
    |> String.replace(~r/\s+/, " ")
  end

  def split_full_name(full_name) do
    clean = normalize_full_name_input(full_name)

    case String.split(clean, " ", parts: 2) do
      [first, last] -> %{firstName: first, lastName: last}
      [first] -> %{firstName: first, lastName: ""}
      [] -> %{firstName: "", lastName: ""}
    end
  end

  def format_remaining_cooldown(nil), do: ""

  def format_remaining_cooldown(target_iso) do
    diff = Time.parse_ms(target_iso) - System.system_time(:millisecond)

    if diff <= 0 do
      "0 menit"
    else
      total_minutes = ceil(diff / 60_000)
      days = div(total_minutes, 24 * 60)
      hours = div(rem(total_minutes, 24 * 60), 60)
      mins = rem(total_minutes, 60)

      cond do
        days > 0 -> if hours > 0, do: "#{days} hari #{hours} jam", else: "#{days} hari"
        hours > 0 -> if mins > 0, do: "#{hours} jam #{mins} menit", else: "#{hours} jam"
        true -> "#{mins} menit"
      end
    end
  end
end
