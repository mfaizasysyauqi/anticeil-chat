defmodule AnticeilChatApi.Features.Family.Types do
  @default_screen_time %{
    enabled: false,
    dailyLimitMinutes: 120,
    bedtimeEnabled: false,
    bedtimeStart: "22:00",
    bedtimeEnd: "06:00",
    allowedDays: [0, 1, 2, 3, 4, 5, 6],
    timezone: "Asia/Jakarta"
  }

  @default_spending_cap %{enabled: false, monthlyCapIdr: 250_000, alertGuardianOnPurchase: true}

  @default_safeguards %{
    lockSensitiveFilters: false,
    blockMatureMedia: false,
    blockGraphicMedia: false,
    restrictDmsToFriendsOnly: false,
    restrictFriendRequests: false,
    blockAgeRestrictedCommands: false,
    blockNsfwColonies: false
  }

  def default_screen_time, do: @default_screen_time
  def default_spending_cap, do: @default_spending_cap
  def default_safeguards, do: @default_safeguards

  def get_field(map, key) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> map[key]
      true -> Map.get(map, to_string(key))
    end
  end

  def get_field(_, _), do: nil

  def normalize_screen_time(raw) do
    obj = if is_map(raw), do: raw, else: %{}

    allowed_days =
      case get_field(obj, :allowedDays) do
        list when is_list(list) ->
          list
          |> Enum.map(&to_number/1)
          |> Enum.filter(&(is_integer(&1) and &1 >= 0 and &1 <= 6))
          |> Enum.uniq()

        _ ->
          @default_screen_time.allowedDays
      end

    hhmm = fn value, fallback ->
      if is_binary(value) and Regex.match?(~r/^\d{2}:\d{2}$/, String.trim(value)),
        do: String.trim(value),
        else: fallback
    end

    %{
      enabled: truthy(get_field(obj, :enabled)),
      dailyLimitMinutes:
        clamp(
          round(
            to_number(
              get_field(obj, :dailyLimitMinutes) || @default_screen_time.dailyLimitMinutes
            )
          ),
          15,
          1440
        ),
      bedtimeEnabled: truthy(get_field(obj, :bedtimeEnabled)),
      bedtimeStart: hhmm.(get_field(obj, :bedtimeStart), @default_screen_time.bedtimeStart),
      bedtimeEnd: hhmm.(get_field(obj, :bedtimeEnd), @default_screen_time.bedtimeEnd),
      allowedDays: allowed_days,
      timezone:
        case get_field(obj, :timezone) do
          value when is_binary(value) ->
            if String.trim(value) != "",
              do: String.trim(value),
              else: @default_screen_time.timezone

          _ ->
            @default_screen_time.timezone
        end
    }
  end

  def normalize_spending_cap(raw) do
    obj = if is_map(raw), do: raw, else: %{}

    %{
      enabled: truthy(get_field(obj, :enabled)),
      monthlyCapIdr:
        clamp(
          round(to_number(get_field(obj, :monthlyCapIdr) || @default_spending_cap.monthlyCapIdr)),
          0,
          100_000_000
        ),
      alertGuardianOnPurchase: get_field(obj, :alertGuardianOnPurchase) != false
    }
  end

  def normalize_safeguards(raw) do
    obj = if is_map(raw), do: raw, else: %{}

    Map.new(@default_safeguards, fn {key, default} ->
      value = get_field(obj, key)
      {key, if(is_nil(value), do: default, else: truthy(value))}
    end)
  end

  def truthy(value), do: value not in [nil, false, 0, "0", "", "false"]

  def to_number(value) when is_number(value), do: value

  def to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  def to_number(_), do: 0

  defp clamp(value, min_value, max_value), do: value |> max(min_value) |> min(max_value)
end
