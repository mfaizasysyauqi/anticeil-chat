defmodule Anticeil.Features.Chat.Domain.UseCases.GetTranslationStatus do
  alias Anticeil.Features.Chat.Translation.Constants
  alias Anticeil.Features.Chat.Data.Repositories.TranslationRepository

  def get_translation_status_for_user(params) do
    user_id = params.userId
    colony_id = params[:colonyId]
    channel_id = params[:channelId]
    today_key = Date.utc_today() |> Date.to_iso8601()

    plan = safe_plan(user_id)
    is_paid = plan != "free"

    used_today = TranslationRepository.read_quota(user_id, today_key)

    {colony_boost_tier, enabled_colony_channels} =
      if colony_id do
        {TranslationRepository.get_colony_boost_tier(colony_id),
         TranslationRepository.get_auto_translate_channels(colony_id)}
      else
        {0, []}
      end

    max_colony_auto_channels =
      cond do
        colony_boost_tier >= 2 -> nil
        colony_boost_tier >= 1 -> Constants.colony_lv1_auto_translate_channels()
        true -> 0
      end

    is_channel_auto_translate_enabled =
      colony_boost_tier >= 1 and channel_id != nil and
        (colony_boost_tier >= 2 or channel_id in enabled_colony_channels)

    %{
      plan: plan,
      manualQuotaLimit: if(is_paid, do: nil, else: Constants.free_daily_manual_translate_limit()),
      manualUsedToday: used_today,
      manualRemaining:
        if(is_paid,
          do: nil,
          else: max(0, Constants.free_daily_manual_translate_limit() - used_today)
        ),
      canAutoTranslateDm: is_paid,
      colonyBoostTier: colony_boost_tier,
      maxColonyAutoChannels: max_colony_auto_channels,
      enabledColonyChannels: enabled_colony_channels,
      canAutoTranslateColonyChannel: colony_boost_tier >= 1,
      isChannelAutoTranslateEnabled: is_channel_auto_translate_enabled
    }
  end

  def safe_plan(user_id) do
    TranslationRepository.get_effective_plan(user_id)
  rescue
    _ -> "free"
  end
end
