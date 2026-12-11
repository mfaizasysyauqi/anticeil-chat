defmodule AnticeilChatApi.Features.Community.Engine.KvParity do
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Community.Engine.State

  @hydrated_key {__MODULE__, :core_hydrated}

  def hydrate_community_memory_from_kv do
    if :persistent_term.get(@hydrated_key, false) do
      :ok
    else
      :persistent_term.put(@hydrated_key, true)

      hubs = Kv.get("colony_hubs_kv", [])
      channels = Kv.get("colony_channels_kv", [])
      messages = Kv.get("colony_messages_kv", %{})
      roles = Kv.get("colony_roles_kv", %{})
      invites = Kv.get("colony_invites_kv", %{})
      bans = Kv.get("colony_bans_kv", %{})
      members = Kv.get("colony_members_kv", %{})
      sounds = Kv.get("colony_sounds_kv", %{})
      stickers = Kv.get("colony_stickers_kv", %{})
      reads = Kv.get("colony_channel_reads_kv", %{})

      if is_list(hubs) and hubs != [] and State.get(:memory_hubs) == [] do
        State.put(:memory_hubs, hubs)
      end

      if is_list(channels) and channels != [] and State.get(:memory_channels) == [] do
        State.put(:memory_channels, channels)
      end

      merge_map(:memory_messages, messages)
      merge_map(:memory_roles, roles)
      merge_map(:memory_invites, invites)
      merge_map(:memory_bans, bans)
      merge_map(:memory_hub_members, members)
      merge_map(:memory_sounds, sounds)
      merge_map(:memory_stickers, stickers)
      merge_map(:memory_channel_reads, reads)

      :ok
    end
  end

  def persist_core_store_kv(name, data) do
    Kv.set("colony_#{name}_kv", data)
  end

  defp merge_map(key, value) do
    if is_map(value) do
      State.update(key, fn existing ->
        Map.merge(if(is_map(existing), do: existing, else: %{}), value)
      end)
    end
  end
end
