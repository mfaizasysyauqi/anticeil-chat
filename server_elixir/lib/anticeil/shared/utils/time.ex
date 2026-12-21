defmodule Anticeil.Core.Time do
  def to_js_iso(nil), do: nil

  def to_js_iso(%DateTime{} = value) do
    value = DateTime.truncate(value, :millisecond)
    Calendar.strftime(value, "%Y-%m-%dT%H:%M:%S.%fZ") |> truncate_millis()
  end

  def to_js_iso(%NaiveDateTime{} = value) do
    value
    |> DateTime.from_naive!("Etc/UTC")
    |> to_js_iso()
  end

  def to_js_iso(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, dt, _} -> to_js_iso(dt)
      _ -> value
    end
  end

  def to_js_iso(value), do: to_string(value)

  def now_iso, do: DateTime.utc_now() |> to_js_iso()

  def parse_ms(nil), do: 0

  def parse_ms(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, dt, _} -> DateTime.to_unix(dt, :millisecond)
      _ -> 0
    end
  end

  def parse_ms(%DateTime{} = value), do: DateTime.to_unix(value, :millisecond)

  def parse_ms(%NaiveDateTime{} = value) do
    value |> DateTime.from_naive!("Etc/UTC") |> DateTime.to_unix(:millisecond)
  end

  def parse_ms(_), do: 0

  def to_db_time(nil), do: nil

  def to_db_time(%DateTime{} = value), do: value

  def to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end

  defp truncate_millis(iso) do
    case Regex.run(~r/^(.*\.\d{3})\d*Z$/, iso) do
      [_, head] -> head <> "Z"
      _ -> iso
    end
  end
end
