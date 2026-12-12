defmodule Anticeil.Features.Badges.Domain.BadgeMath do
  alias Anticeil.Core.Time

  def parse_json_array(value) when is_list(value),
    do: value |> Enum.map(&to_string/1) |> Enum.reject(&(&1 == ""))

  def parse_json_array(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_list(decoded) ->
        decoded |> Enum.map(&to_string/1) |> Enum.reject(&(&1 == ""))

      _ ->
        []
    end
  end

  def parse_json_array(_), do: []

  def parse_json_object(value) when is_map(value) and not is_struct(value), do: value

  def parse_json_object(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      _ -> %{}
    end
  end

  def parse_json_object(_), do: %{}

  def diff_months_and_parts(from_iso) do
    start_ms = Time.parse_ms(from_iso)

    if from_iso in [nil, ""] or start_ms == 0 do
      %{totalMonths: 0, years: 0, remainderMonths: 0, formattedDuration: "0 months"}
    else
      start = DateTime.from_unix!(start_ms, :millisecond)
      now = DateTime.utc_now()

      months = (now.year - start.year) * 12 + (now.month - start.month)
      months = if now.day < start.day, do: months - 1, else: months
      months = max(0, months)

      years = div(months, 12)
      remainder = rem(months, 12)

      parts =
        []
        |> then(fn parts ->
          if years > 0,
            do: parts ++ ["#{years} #{if years == 1, do: "year", else: "years"}"],
            else: parts
        end)
        |> then(fn parts ->
          if remainder > 0 or years == 0,
            do: parts ++ ["#{remainder} #{if remainder == 1, do: "month", else: "months"}"],
            else: parts
        end)

      %{
        totalMonths: months,
        years: years,
        remainderMonths: remainder,
        formattedDuration: Enum.join(parts, ", ")
      }
    end
  end

  def add_months_to_iso(base_iso, months_to_add) do
    base_ms = if base_iso, do: Time.parse_ms(base_iso), else: 0

    base =
      if base_ms > 0, do: DateTime.from_unix!(base_ms, :millisecond), else: DateTime.utc_now()

    total_months = base.year * 12 + (base.month - 1) + months_to_add
    target_year = Integer.floor_div(total_months, 12)
    target_month = Integer.mod(total_months, 12) + 1
    days_in_target = Date.days_in_month(%Date{year: target_year, month: target_month, day: 1})
    day = min(base.day, days_in_target)

    {:ok, naive} =
      NaiveDateTime.new(
        target_year,
        target_month,
        day,
        base.hour,
        base.minute,
        base.second,
        base.microsecond
      )

    naive |> DateTime.from_naive!("Etc/UTC") |> Time.to_js_iso()
  end

  def format_short_date(iso) do
    ms = Time.parse_ms(iso)

    if iso in [nil, ""] or ms == 0 do
      ""
    else
      dt = DateTime.from_unix!(ms, :millisecond)
      "#{dt.month}/#{dt.day}/#{dt.year |> Integer.to_string() |> String.slice(-2, 2)}"
    end
  end

  def to_number(value) when is_number(value), do: value

  def to_number(value) when is_binary(value),
    do:
      (case Float.parse(value) do
         {n, _} -> n
         :error -> 0
       end)

  def to_number(_), do: 0
end
