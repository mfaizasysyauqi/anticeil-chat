defmodule AnticeilChatApi.Features.Community.Moderation.Safety do
  alias AnticeilChatApi.Core.Kv

  @default_colony_safety %{
    raidProtection: %{captchaOnJoin: true, raidAlerts: true, autoPauseInvites: false},
    dmSpamProtection: %{
      filterExplicitMedia: true,
      blockKnownSpam: true,
      rateLimitNewMembers: true,
      warnUnverifiedLinks: true,
      filterInvites: true
    },
    autoMod: %{
      blockFlaggedWords: true,
      blockSevereProfanity: false,
      blockSpamRepeated: false,
      blockEveryoneMentions: false,
      customBlocklist: ["free nitro", "crypto-airdrop", "steam-gift-card"]
    },
    permissions: %{
      restrictEveryoneMention: true,
      disableUploadsUnverified: false,
      require2faModeration: false
    }
  }

  @sections [
    {"raidProtection", "Proteksi Raid & CAPTCHA"},
    {"dmSpamProtection", "Proteksi DM & Spam"},
    {"autoMod", "AutoMod & Daftar Kata"},
    {"permissions", "Izin & Verifikasi"}
  ]

  def default_colony_safety, do: @default_colony_safety

  def normalize_safety_settings(raw) do
    src = if is_map(raw), do: raw, else: %{}

    %{
      raidProtection: %{
        captchaOnJoin: field(src, :raidProtection, :captchaOnJoin, true),
        raidAlerts: field(src, :raidProtection, :raidAlerts, true),
        autoPauseInvites: field(src, :raidProtection, :autoPauseInvites, false)
      },
      dmSpamProtection: %{
        filterExplicitMedia: field(src, :dmSpamProtection, :filterExplicitMedia, true),
        blockKnownSpam: field(src, :dmSpamProtection, :blockKnownSpam, true),
        rateLimitNewMembers: field(src, :dmSpamProtection, :rateLimitNewMembers, true),
        warnUnverifiedLinks: field(src, :dmSpamProtection, :warnUnverifiedLinks, true),
        filterInvites: field(src, :dmSpamProtection, :filterInvites, true)
      },
      autoMod: %{
        blockFlaggedWords: field(src, :autoMod, :blockFlaggedWords, true),
        blockSevereProfanity: field(src, :autoMod, :blockSevereProfanity, false),
        blockSpamRepeated: field(src, :autoMod, :blockSpamRepeated, false),
        blockEveryoneMentions: field(src, :autoMod, :blockEveryoneMentions, false),
        customBlocklist:
          normalize_blocklist(
            fetch_section(src, :autoMod)[:customBlocklist] ||
              fetch_section(src, :autoMod)["customBlocklist"]
          )
      },
      permissions: %{
        restrictEveryoneMention: field(src, :permissions, :restrictEveryoneMention, true),
        disableUploadsUnverified: field(src, :permissions, :disableUploadsUnverified, false),
        require2faModeration: field(src, :permissions, :require2faModeration, false)
      }
    }
  end

  def build_safety_update_changes(prev_raw, next_raw) do
    prev = normalize_safety_settings(prev_raw)
    next = normalize_safety_settings(next_raw)

    changes =
      Enum.flat_map(@sections, fn {key, label} ->
        atom_key = String.to_existing_atom(key)

        if prev[atom_key] != next[atom_key] do
          [%{field: key, label: label, oldValue: prev[atom_key], newValue: next[atom_key]}]
        else
          []
        end
      end)

    %{changes: changes, summaryFields: Enum.map(changes, & &1.label)}
  end

  def load_colony_safety_context(hub_id, channel_id \\ nil) do
    resolved_hub_id =
      cond do
        hub_id not in [nil, ""] -> hub_id
        channel_id not in [nil, ""] -> hub_id_for_channel(channel_id)
        true -> nil
      end

    if resolved_hub_id in [nil, "", "anticeil"] do
      %{hubId: nil, hubRow: nil, safety: normalize_safety_settings(nil)}
    else
      hub_row =
        case AnticeilChatApi.Core.Db.query(
               "SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
               [resolved_hub_id]
             ) do
          {:ok, [row | _]} -> row
          _ -> nil
        end

      safety_raw =
        case hub_row && hub_row["safety_settings"] do
          nil ->
            nil

          value when is_binary(value) ->
            case Jason.decode(value) do
              {:ok, decoded} -> decoded
              _ -> nil
            end

          value ->
            value
        end

      safety_raw =
        if safety_raw in [nil, %{}] do
          case Kv.get("colony_safety_#{resolved_hub_id}", nil) do
            %{} = kv_safety -> kv_safety
            _ -> safety_raw
          end
        else
          safety_raw
        end

      %{hubId: resolved_hub_id, hubRow: hub_row, safety: normalize_safety_settings(safety_raw)}
    end
  end

  defp hub_id_for_channel(channel_id) do
    case AnticeilChatApi.Core.Db.query(
           "SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1",
           [channel_id]
         ) do
      {:ok, [row | _]} -> row["hub_id"]
      _ -> nil
    end
  end

  defp field(src, section, key, default) do
    section_map = fetch_section(src, section)
    value = section_map[key] || section_map[to_string(key)]
    if is_nil(value), do: default, else: value
  end

  defp fetch_section(src, section) do
    value = src[section] || src[to_string(section)]
    if is_map(value), do: value, else: %{}
  end

  defp normalize_blocklist(list) when is_list(list) do
    list |> Enum.map(&(&1 |> to_string() |> String.trim())) |> Enum.reject(&(&1 == ""))
  end

  defp normalize_blocklist(_), do: @default_colony_safety.autoMod.customBlocklist
end
