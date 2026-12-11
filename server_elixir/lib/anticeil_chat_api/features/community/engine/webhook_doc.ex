defmodule AnticeilChatApi.Features.Community.Engine.WebhookDoc do
  def document do
    %{
      "name" => "Anticeil Realtime Chat Bot Webhook API",
      "status" => "online",
      "description" =>
        "Kirim pesan instan langsung ke saluran Anticeil Chat / Messages via webhook HTTP POST.",
      "endpoints" => [
        "POST /api/v1/community/webhook",
        "POST /api/v1/messages/webhook",
        "POST /api/v1/community/bot/message",
        "POST /api/v1/messages/bot/message"
      ],
      "payloadExample" => %{
        "content" => "Halo! Pesan ini dikirim secara otomatis dari workflow Anticeil.",
        "channel" => "general",
        "botName" => "Activepieces Flow Bot",
        "botAvatar" => "https://api.dicebear.com/7.x/bottts/svg?seed=FlowBot",
        "attachments" => []
      }
    }
  end
end
