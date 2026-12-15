defmodule Anticeil.Features.Community.Engine.HubUpdate.Diff do
  alias Anticeil.Features.Community.Engine.HubUpdate.Values

  @hub_field_labels %{
    "name" => "Nama Colony",
    "description" => "Deskripsi",
    "iconUrl" => "Ikon Colony",
    "color" => "Warna Aksen",
    "tags" => "Tag Komunitas",
    "customInviteVanity" => "Tautan Undangan Khusus",
    "isPublic" => "Visibilitas Publik",
    "visibility" => "Visibilitas",
    "verificationLevel" => "Tingkat Verifikasi",
    "defaultNotificationLevel" => "Notifikasi Bawaan",
    "afkTimeout" => "Batas Waktu AFK",
    "afkChannelId" => "Channel AFK",
    "systemChannelId" => "Channel Sistem",
    "rulesChannelId" => "Channel Peraturan"
  }

  @extra_diff_keys [
    "onboarding",
    "safetySettings",
    "serverTag",
    "accessSettings",
    "installedApps",
    "installedAntApps",
    "engagementSettings",
    "communitySettings"
  ]

  def build_hub_update_changes(old_hub, patch) do
    base = if is_map(old_hub), do: old_hub, else: %{}
    next = if is_map(patch), do: patch, else: %{}

    changes =
      Enum.flat_map(@hub_field_labels, fn {key, label} ->
        if Values.fetch(next, key) == nil and not Map.has_key?(next, key) do
          []
        else
          prev_val = Values.fetch(base, key)
          next_val = Values.fetch(next, key)

          if Jason.encode!(prev_val) == Jason.encode!(next_val) do
            []
          else
            [%{field: key, label: label, oldValue: prev_val, newValue: next_val}]
          end
        end
      end)

    changes =
      changes ++
        Enum.flat_map(@extra_diff_keys, fn key ->
          if Map.has_key?(next, key) do
            [%{field: key, label: key, oldValue: nil, newValue: next[key]}]
          else
            []
          end
        end)

    %{changes: changes, summaryFields: Enum.map(changes, & &1.label)}
  end
end
