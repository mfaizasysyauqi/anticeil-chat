defmodule AnticeilChatApi.Features.Media.Constants do
  @media_retention_seconds 90 * 24 * 60 * 60

  @personal_paid_plans MapSet.new([
                         "nectar_basic",
                         "pollen",
                         "nectar_boost",
                         "nectar",
                         "nectar_1y",
                         "royal_enterprise",
                         "royal"
                       ])

  @chat_media_types MapSet.new(["image", "video", "audio", "voice-note", "file"])

  def media_retention_seconds, do: @media_retention_seconds
  def personal_paid_plans, do: @personal_paid_plans
  def chat_media_types, do: @chat_media_types
end
