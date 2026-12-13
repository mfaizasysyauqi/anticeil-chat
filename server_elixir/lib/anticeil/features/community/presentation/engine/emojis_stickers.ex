defmodule Anticeil.Features.Community.Engine.EmojisStickers do
  alias Anticeil.Features.Community.Engine.EmojisStickers.{Emojis, Sounds, Stickers}

  def get_hub_emojis(hub_id), do: Emojis.get_hub_emojis(hub_id)
  def get_usable_emojis(user_id), do: Emojis.get_usable_emojis(user_id)

  def create_hub_emoji(caller_id, hub_id, body),
    do: Emojis.create_hub_emoji(caller_id, hub_id, body)

  def update_hub_emoji(caller_id, hub_id, emoji_id, body),
    do: Emojis.update_hub_emoji(caller_id, hub_id, emoji_id, body)

  def delete_hub_emoji(caller_id, hub_id, emoji_id),
    do: Emojis.delete_hub_emoji(caller_id, hub_id, emoji_id)

  def get_hub_stickers(hub_id), do: Stickers.get_hub_stickers(hub_id)

  def create_hub_sticker(caller_id, hub_id, body),
    do: Stickers.create_hub_sticker(caller_id, hub_id, body)

  def update_hub_sticker(caller_id, hub_id, sticker_id, body),
    do: Stickers.update_hub_sticker(caller_id, hub_id, sticker_id, body)

  def delete_hub_sticker(caller_id, hub_id, sticker_id),
    do: Stickers.delete_hub_sticker(caller_id, hub_id, sticker_id)

  def default_colony_sounds, do: Sounds.default_colony_sounds()
  def get_hub_sounds(hub_id), do: Sounds.get_hub_sounds(hub_id)

  def create_hub_sound(caller_id, hub_id, body),
    do: Sounds.create_hub_sound(caller_id, hub_id, body)

  def update_hub_sound(caller_id, hub_id, sound_id, body),
    do: Sounds.update_hub_sound(caller_id, hub_id, sound_id, body)

  def delete_hub_sound(caller_id, hub_id, sound_id),
    do: Sounds.delete_hub_sound(caller_id, hub_id, sound_id)

  def play_hub_sound(caller_id, sound_id, body, hub_id),
    do: Sounds.play_hub_sound(caller_id, sound_id, body, hub_id)
end
