defmodule AnticeilChatApi.Features.Community.Engine.RouteRegistry do
  alias AnticeilChatApi.Features.Community.Engine, as: E

  @routes [
    {:get, ["youtube", "search"], :youtube_search},
    {:get, ["channels"], :get_channels},
    {:post, ["channels"], :create_channel},
    {:put, ["channels", ":id"], :update_channel},
    {:delete, ["channels", ":id"], :delete_channel},
    {:get, ["channels", ":channelId", "permissions"], :get_channel_permissions},
    {:put, ["channels", ":channelId", "permissions", ":targetId"], :update_channel_permission},
    {:delete, ["channels", ":channelId", "permissions", ":targetId"], :delete_channel_permission},
    {:get, ["channels", ":channelId", "threads"], :get_threads},
    {:post, ["channels", ":channelId", "threads"], :create_thread},
    {:get, ["threads", ":threadId", "messages"], :get_thread_messages},
    {:post, ["threads", ":threadId", "messages"], :send_thread_message},
    {:get, ["channels", ":channelId", "messages"], :get_messages},
    {:post, ["channels", ":channelId", "messages"], :create_message},
    {:delete, ["channels", ":channelId", "messages"], :clear_dm_history},
    {:post, ["channels", ":channelId", "read"], :mark_channel_read},
    {:get, ["unread-counts"], :get_unread_counts},
    {:delete, ["messages", ":id"], :delete_message},
    {:post, ["messages", ":id", "reactions"], :toggle_reaction},
    {:get, ["channels", ":channelId", "notifications"], :get_channel_notifications},
    {:put, ["channels", ":channelId", "notifications"], :update_channel_notifications},
    {:get, ["colonies", ":hubId", "notifications"], :get_colony_notifications},
    {:put, ["colonies", ":hubId", "notifications"], :update_colony_notifications},
    {:get, ["hubs", ":hubId", "notifications"], :get_colony_notifications},
    {:put, ["hubs", ":hubId", "notifications"], :update_colony_notifications},
    {:get, ["channels", ":channelId", "pins"], :get_pins},
    {:post, ["channels", ":channelId", "pins"], :toggle_pin},
    {:delete, ["channels", ":channelId", "pins", ":messageId"], :toggle_pin},
    {:post, ["messages", ":id", "pin"], :toggle_pin},
    {:post, ["messages", ":id", "claim-gift"], :claim_gift},
    {:get, ["members"], :get_members},
    {:get, ["users", "search"], :search_users},
    {:get, ["hubs", ":hubId", "stickers"], :get_hub_stickers},
    {:post, ["hubs", ":hubId", "stickers"], :create_hub_sticker},
    {:put, ["hubs", ":hubId", "stickers", ":stickerId"], :update_hub_sticker},
    {:delete, ["hubs", ":hubId", "stickers", ":stickerId"], :delete_hub_sticker},
    {:get, ["emojis", "usable"], :get_usable_emojis},
    {:get, ["colonies", "emojis", "usable"], :get_usable_emojis},
    {:get, ["users", "me", "emojis"], :get_usable_emojis},
    {:get, ["hubs", ":hubId", "emojis"], :get_hub_emojis},
    {:post, ["hubs", ":hubId", "emojis"], :create_hub_emoji},
    {:put, ["hubs", ":hubId", "emojis", ":emojiId"], :update_hub_emoji},
    {:delete, ["hubs", ":hubId", "emojis", ":emojiId"], :delete_hub_emoji},
    {:get, ["hubs", ":hubId", "sounds"], :get_hub_sounds},
    {:post, ["hubs", ":hubId", "sounds"], :create_hub_sound},
    {:put, ["hubs", ":hubId", "sounds", ":soundId"], :update_hub_sound},
    {:delete, ["hubs", ":hubId", "sounds", ":soundId"], :delete_hub_sound},
    {:post, ["hubs", ":hubId", "sounds", ":soundId", "play"], :play_hub_sound},
    {:post, ["hubs", ":hubId", "soundboard", "play"], :play_hub_sound},
    {:get, ["gifs", "search"], :search_gifs},
    {:get, ["gifs", "trending"], :search_gifs}
  ]

  def routes, do: @routes

  def handlers do
    %{
      youtube_search: fn ctx ->
        AnticeilChatApi.Features.Community.YouTubeSearch.search(
          ctx.query["q"],
          ctx.query["category"],
          ctx.query["page"]
        )
      end,
      get_channels: fn ctx ->
        E.Channels.get_channels(ctx.query["hubId"] || ctx.query["colonyId"])
      end,
      create_channel: fn ctx -> E.Channels.create_channel(ctx.user_id, ctx.body) end,
      update_channel: fn ctx ->
        E.Channels.update_channel(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_channel: fn ctx -> E.Channels.delete_channel(ctx.user_id, ctx.params["id"]) end,
      get_channel_permissions: fn ctx ->
        E.Channels.get_channel_permissions(ctx.user_id, ctx.params["channelId"])
      end,
      update_channel_permission: fn ctx ->
        E.Channels.update_channel_permission(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.params["targetId"],
          ctx.body
        )
      end,
      delete_channel_permission: fn ctx ->
        E.Channels.delete_channel_permission(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.params["targetId"]
        )
      end,
      get_threads: fn ctx ->
        E.Threads.get_threads(ctx.user_id, ctx.params["channelId"], ctx.query["search"])
      end,
      create_thread: fn ctx ->
        E.Threads.create_thread(ctx.user_id, ctx.params["channelId"], ctx.body)
      end,
      get_thread_messages: fn ctx ->
        E.Threads.get_thread_messages(ctx.user_id, ctx.params["threadId"])
      end,
      send_thread_message: fn ctx ->
        E.Threads.send_thread_message(ctx.user_id, ctx.params["threadId"], ctx.body)
      end,
      get_messages: fn ctx ->
        E.Messages.get_messages(ctx.user_id, ctx.params["channelId"], ctx.headers, ctx.query)
      end,
      create_message: fn ctx ->
        E.MessageCreate.create_message(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.body,
          ctx.principal
        )
      end,
      clear_dm_history: fn ctx ->
        E.MessageDelete.clear_dm_history(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.query["peerId"]
        )
      end,
      mark_channel_read: fn ctx ->
        E.ChannelReads.mark_channel_read(ctx.user_id, ctx.params["channelId"])
      end,
      get_unread_counts: fn ctx -> E.Unread.get_unread_counts(ctx.user_id) end,
      delete_message: fn ctx ->
        E.MessageDelete.delete_message(
          ctx.user_id,
          ctx.params["id"],
          ctx.query["scope"] || ctx.body["scope"] || "everyone"
        )
      end,
      toggle_reaction: fn ctx ->
        E.ReactionsPins.toggle_reaction(
          ctx.user_id,
          ctx.params["id"],
          ctx.body["emoji"],
          ctx.body["isSuper"] == true
        )
      end,
      get_channel_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.get_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"]
        )
      end,
      update_channel_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.set_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.body
        )
      end,
      get_colony_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.get_colony_notification_pref(
          ctx.user_id,
          ctx.params["hubId"]
        )
      end,
      update_colony_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.set_colony_notification_pref(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.body
        )
      end,
      get_pins: fn ctx -> E.ReactionsPins.get_pins(ctx.user_id, ctx.params["channelId"]) end,
      toggle_pin: fn ctx ->
        target = ctx.params["messageId"] || ctx.params["id"] || ctx.body["messageId"]
        channel = ctx.body["channelId"] || ctx.params["channelId"]
        E.ReactionsPins.toggle_pin(ctx.user_id, target, channel, ctx.body["userName"])
      end,
      claim_gift: fn ctx ->
        E.GiftClaim.claim_gift(ctx.params["id"], ctx.body["userName"] || "You")
      end,
      get_members: fn ctx -> E.Members.get_members(nil, ctx.query["projectId"]) end,
      search_users: fn ctx -> E.Social.search_users(ctx.query["q"] || ctx.query["query"]) end,
      get_hub_stickers: fn ctx -> E.EmojisStickers.get_hub_stickers(ctx.params["hubId"]) end,
      create_hub_sticker: fn ctx ->
        E.EmojisStickers.create_hub_sticker(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_sticker: fn ctx ->
        E.EmojisStickers.update_hub_sticker(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["stickerId"],
          ctx.body
        )
      end,
      delete_hub_sticker: fn ctx ->
        E.EmojisStickers.delete_hub_sticker(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["stickerId"]
        )
      end,
      get_usable_emojis: fn ctx -> E.EmojisStickers.get_usable_emojis(ctx.user_id) end,
      get_hub_emojis: fn ctx -> E.EmojisStickers.get_hub_emojis(ctx.params["hubId"]) end,
      create_hub_emoji: fn ctx ->
        E.EmojisStickers.create_hub_emoji(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_emoji: fn ctx ->
        E.EmojisStickers.update_hub_emoji(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["emojiId"],
          ctx.body
        )
      end,
      delete_hub_emoji: fn ctx ->
        E.EmojisStickers.delete_hub_emoji(ctx.user_id, ctx.params["hubId"], ctx.params["emojiId"])
      end,
      get_hub_sounds: fn ctx -> E.EmojisStickers.get_hub_sounds(ctx.params["hubId"]) end,
      create_hub_sound: fn ctx ->
        E.EmojisStickers.create_hub_sound(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_sound: fn ctx ->
        E.EmojisStickers.update_hub_sound(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["soundId"],
          ctx.body
        )
      end,
      delete_hub_sound: fn ctx ->
        E.EmojisStickers.delete_hub_sound(ctx.user_id, ctx.params["hubId"], ctx.params["soundId"])
      end,
      play_hub_sound: fn ctx ->
        E.EmojisStickers.play_hub_sound(
          ctx.user_id,
          ctx.params["soundId"],
          ctx.body,
          ctx.params["hubId"]
        )
      end,
      search_gifs: fn ctx ->
        AnticeilChatApi.Features.Community.Gifs.search_gifs(ctx.query["q"], ctx.query["limit"])
      end
    }
  end

  def match(method, segments) when is_list(segments) do
    method = method |> to_string() |> String.downcase()

    Enum.find_value(@routes, fn {route_method, pattern, handler} ->
      if to_string(route_method) == method do
        case match_segments(pattern, segments, %{}) do
          {:ok, params} -> {handler, params}
          :error -> nil
        end
      end
    end)
  end

  defp match_segments([], [], params), do: {:ok, params}

  defp match_segments([segment | rest_pattern], [segment | rest_path], params) do
    match_segments(rest_pattern, rest_path, params)
  end

  defp match_segments([param | rest_pattern], [value | rest_path], params) do
    if String.starts_with?(param, ":") do
      match_segments(
        rest_pattern,
        rest_path,
        Map.put(params, String.trim_leading(param, ":"), value)
      )
    else
      :error
    end
  end

  defp match_segments(_, _, _), do: :error
end
