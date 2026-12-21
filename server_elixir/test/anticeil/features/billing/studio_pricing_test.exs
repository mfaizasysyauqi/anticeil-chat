defmodule Anticeil.Features.Billing.StudioPricingTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Billing.StudioPricing

  test "clip render is priced per minute and resolution" do
    assert StudioPricing.clip_render_cost(%{
             minutes: 10,
             resolution: "1080p",
             runtime: :server
           }) == 10

    assert StudioPricing.clip_render_cost(%{minutes: 10, resolution: "720p", runtime: :server}) ==
             5

    assert StudioPricing.clip_render_cost(%{minutes: 10, resolution: "4k", runtime: :server}) ==
             20
  end

  test "desktop runtime gets the compute discount" do
    assert StudioPricing.clip_render_cost(%{
             minutes: 10,
             resolution: "1080p",
             runtime: :desktop
           }) == 5

    assert StudioPricing.clip_render_cost(%{
             minutes: 10,
             resolution: "1080p",
             runtime: "desktop"
           }) == 5
  end

  test "unknown resolution falls back to 1080p and zero minutes bills one minute" do
    assert StudioPricing.clip_render_cost(%{minutes: 1, resolution: "8k", runtime: :server}) == 1

    assert StudioPricing.clip_render_cost(%{minutes: 0, resolution: "1080p", runtime: :server}) ==
             1
  end

  test "transcription and clip selection are priced like a small AI call" do
    assert StudioPricing.transcribe_cost(10) == 5
    assert StudioPricing.transcribe_cost(0) == 0.5
    assert StudioPricing.select_clips_cost() == 1
  end

  test "dubbing is priced per minute" do
    assert StudioPricing.dubbing_cost(5) == 5
    assert StudioPricing.dubbing_cost(0) == 1
  end

  test "quote sums all lines" do
    quote =
      StudioPricing.quote([
        {:transcribe, 10},
        {:select_clips, nil},
        {:clip_render, %{minutes: 10, resolution: "1080p", runtime: :server}},
        {:dubbing, 5},
        {:thumbnail, :server},
        {:publish, "youtube"}
      ])

    assert quote.totalDew == 5 + 1 + 10 + 5 + 1 + 1

    assert Enum.map(quote.lines, & &1.type) ==
             ["transcribe", "select_clips", "clip_render", "dubbing", "thumbnail", "publish"]
  end

  test "a ten minute run stays around ten Dew" do
    quote =
      StudioPricing.quote([
        {:transcribe, 10},
        {:select_clips, nil},
        {:clip_render, %{minutes: 4.5, resolution: "1080p", runtime: :server}}
      ])

    assert quote.totalDew == 10.5
  end

  test "monthly allowance follows the subscription plan" do
    assert StudioPricing.monthly_allowance_for_plan("free") == 10
    assert StudioPricing.monthly_allowance_for_plan("pollen") == 120
    assert StudioPricing.monthly_allowance_for_plan("nectar") == 500
    assert StudioPricing.monthly_allowance_for_plan("royal") == 2_000
  end

  test "empty quote is never charged" do
    assert %{ok: false} = StudioPricing.charge("user-1", %{totalDew: 0})
  end
end
