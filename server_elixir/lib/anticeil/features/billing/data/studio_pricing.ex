defmodule Anticeil.Features.Billing.StudioPricing do
  @moduledoc "Tarif kredit Dew untuk aksi Anticeil Studio (render klip, dubbing, thumbnail, publish)."

  alias Anticeil.Features.Billing.{Dew, Plans}

  @clip_render_per_minute %{"720p" => 0.5, "1080p" => 1, "4k" => 2}
  @transcribe_per_minute 0.5
  @select_clips_cost 1
  @dubbing_per_minute 1
  @thumbnail_cost 1
  @publish_cost 1
  @desktop_multiplier 0.5

  @monthly_allowance %{
    "free" => 10,
    "nectar_basic" => 120,
    "nectar_boost" => 500,
    "royal_enterprise" => 2_000
  }

  def rates do
    %{
      clipRenderPerMinute: @clip_render_per_minute,
      transcribePerMinute: @transcribe_per_minute,
      selectClips: @select_clips_cost,
      dubbingPerMinute: @dubbing_per_minute,
      thumbnail: @thumbnail_cost,
      publish: @publish_cost,
      desktopMultiplier: @desktop_multiplier
    }
  end

  def clip_render_cost(%{minutes: minutes, resolution: resolution, runtime: runtime}) do
    per_minute =
      Map.get(
        @clip_render_per_minute,
        to_string(resolution || "1080p"),
        @clip_render_per_minute["1080p"]
      )

    base = per_minute * max(minutes, 1)
    apply_runtime(base, runtime)
  end

  def transcribe_cost(minutes), do: @transcribe_per_minute * max(minutes, 1)

  def select_clips_cost, do: @select_clips_cost

  def dubbing_cost(minutes) do
    @dubbing_per_minute * max(minutes, 1)
  end

  def thumbnail_cost(runtime \\ :server), do: apply_runtime(@thumbnail_cost, runtime)

  def publish_cost, do: @publish_cost

  def quote(items) when is_list(items) do
    lines =
      Enum.map(items, fn
        {:clip_render, params} ->
          %{type: "clip_render", dew: clip_render_cost(params)}

        {:transcribe, minutes} ->
          %{type: "transcribe", dew: transcribe_cost(minutes)}

        {:select_clips, _} ->
          %{type: "select_clips", dew: @select_clips_cost}

        {:dubbing, minutes} ->
          %{type: "dubbing", dew: dubbing_cost(minutes)}

        {:thumbnail, runtime} ->
          %{type: "thumbnail", dew: thumbnail_cost(runtime)}

        {:publish, _} ->
          %{type: "publish", dew: @publish_cost}
      end)

    %{
      lines: lines,
      totalDew: lines |> Enum.map(& &1.dew) |> Enum.sum()
    }
  end

  def monthly_allowance_for_plan(plan_id) do
    normalized = Plans.get_subscription_plan_meta(plan_id).planId
    Map.get(@monthly_allowance, normalized, @monthly_allowance["free"])
  end

  def charge(user_id, %{totalDew: total}) when is_number(total) and total > 0 do
    Dew.spend_shop_dew(user_id, total)
  end

  def charge(_user_id, _quote), do: %{ok: false, balance: nil, seasonalUsed: 0, paidUsed: 0}

  defp apply_runtime(base, runtime) when runtime in [:desktop, "desktop"],
    do: round(base * @desktop_multiplier)

  defp apply_runtime(base, _runtime), do: base
end
