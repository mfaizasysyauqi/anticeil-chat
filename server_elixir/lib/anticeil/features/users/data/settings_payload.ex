defmodule Anticeil.Features.Users.SettingsPayload do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Notifications.Preferences
  alias Anticeil.Features.Users.Permissions.{Settings, Types}

  def default_user_settings do
    %{
      "privacy" => Types.default_privacy_settings(),
      "permissions" => Types.default_permissions_settings(),
      "notifications" => Preferences.default_notification_settings(),
      "appearance" => %{
        "theme" => "dark",
        "accentColor" => "teal",
        "chatFontScale" => "normal",
        "messageDisplay" => "cozy",
        "uiDensity" => "default",
        "darkSidebar" => true,
        "syncWithOs" => false,
        "customTheme" => "midnight-abyss",
        "customGradient" => [],
        "showSendMessageButton" => false,
        "useSystemFont" => false,
        "timeFormat" => "auto",
        "hideMutedChannels" => false,
        "railFolders" => [],
        "recentColonies" => [],
        "isAgeNoticeDismissed" => false,
        "chatBackground" => %{
          "imageUrl" => nil,
          "overlayOpacity" => 60,
          "positionX" => 50,
          "positionY" => 50
        }
      },
      "accessibility" => %{
        "saturation" => 100,
        "contrast" => 100,
        "reducedMotion" => false,
        "syncReducedMotion" => true,
        "autoPlayGifs" => true,
        "autoPlayEmoji" => true,
        "stickerAnimation" => "always",
        "messageTextSize" => 16,
        "chatLineSpacing" => 22,
        "zoomLevel" => 100,
        "roleColorsMode" => "name",
        "ttsEnabled" => true,
        "ttsRate" => 1.0,
        "highContrast" => false,
        "focusIndicator" => true,
        "legacyChatInput" => false
      },
      "voiceVideo" => %{
        "inputDeviceId" => "default",
        "outputDeviceId" => "default",
        "inputVolume" => 100,
        "outputVolume" => 100,
        "inputProfile" => "voice-isolation",
        "autoSensitivity" => true,
        "sensitivityThreshold" => 50,
        "noiseSuppression" => "krisp",
        "echoCancellation" => true,
        "automaticGainControl" => true,
        "advancedVoiceActivity" => true,
        "bypassSystemAudio" => false,
        "pushToTalk" => false,
        "pushToTalkKey" => "Space",
        "pttReleaseDelay" => 200,
        "cameraDeviceId" => "default",
        "alwaysPreviewVideo" => false,
        "videoBackground" => "none",
        "customVideoBackgroundUrl" => "",
        "showStreamPreviews" => true,
        "streamResolution" => "1080p",
        "streamFps" => 60,
        "streamAttenuation" => true,
        "streamAttenuationStrength" => 75,
        "screenHardwareAccel" => true,
        "openH264" => true,
        "soundDeafen" => true,
        "soundUndeafen" => true,
        "soundMute" => true,
        "soundUnmute" => true,
        "moreSoundsState" => %{
          "cameraOn" => true,
          "cameraOff" => true,
          "voiceConnected" => true,
          "voiceDisconnected" => true,
          "userJoin" => true,
          "userLeave" => true,
          "screenShareStart" => true,
          "screenShareStop" => true,
          "pttActivate" => true,
          "pttDeactivate" => true,
          "streamStart" => true,
          "streamStop" => true,
          "activityLaunch" => true,
          "activityEnd" => true,
          "muteMember" => true,
          "deafenMember" => true,
          "ringingOutgoing" => true,
          "soundboardQuack" => true
        },
        "soundboardVolume" => 100,
        "entranceServer" => "all",
        "entranceSound" => "none",
        "entranceSoundsByColony" => %{},
        "debugLogging" => false,
        "audioSubsystem" => "standard",
        "webrtcQos" => true,
        "diagnosticPacketCapture" => false
      },
      "overlay" => %{
        "enableOverlay" => true,
        "enableLegacyOverlay" => true,
        "overlayLockKeybind" => "SHIFT + `",
        "enableClickableRegions" => true,
        "widgetVoice" => true,
        "widgetQuickActions" => true,
        "widgetNotifications" => true,
        "widgetChat" => true,
        "widgetActivity" => true,
        "widgetVideo" => true,
        "widgetStreams" => true,
        "overlayAvatarSize" => "Large",
        "overlayDisplayNames" => "Always",
        "overlayDisplayUsers" => "Always",
        "isVoiceWidgetPinned" => true,
        "overlayNotifMessages" => true,
        "overlayNotifWelcome" => true,
        "overlayNotifGoLive" => true,
        "overlayNotifGameActivity" => true,
        "overlayNotifNowPlaying" => true,
        "overlayOpacity" => 92,
        "alwaysOnTopDesktop" => false,
        "overlayMonitorIndex" => 0,
        "widgetPositions" => %{}
      },
      "system" => %{
        "autoStartApp" => true,
        "startMinimized" => false,
        "minimizeToTray" => true,
        "enableHardwareAcceleration" => true,
        "systemHelperInstalled" => false,
        "customKeybinds" => []
      },
      "activityPrivacy" => Types.default_activity_privacy_settings(),
      "timeFormat" => "auto",
      "language" => "id",
      "developer" => %{"developerMode" => false}
    }
  end

  def merge_user_settings_object(base_obj, patch_obj) do
    base = if is_map(base_obj), do: base_obj, else: %{}
    patch = if is_map(patch_obj), do: patch_obj, else: %{}

    Enum.reduce(patch, base, fn {key, value}, acc ->
      existing = Map.get(acc, key)

      if is_map(value) and not is_struct(value) and is_map(existing) and not is_struct(existing) do
        merged = Map.merge(existing, value)

        merged =
          Enum.reduce(value, merged, fn {nested_key, nested_value}, inner ->
            existing_nested = Map.get(existing, nested_key)

            if is_map(nested_value) and not is_struct(nested_value) and is_map(existing_nested) and
                 not is_struct(existing_nested) do
              Map.put(inner, nested_key, Map.merge(existing_nested, nested_value))
            else
              inner
            end
          end)

        Map.put(acc, key, merged)
      else
        Map.put(acc, key, value)
      end
    end)
  end

  def normalize_voice_video_settings(settings_obj, patch_obj \\ %{}) do
    base = if is_map(settings_obj), do: settings_obj, else: %{}
    defaults = default_user_settings()["voiceVideo"]

    vv_patch =
      if is_map(patch_obj) and is_map(patch_obj["voiceVideo"]),
        do: patch_obj["voiceVideo"],
        else: %{}

    raw =
      defaults
      |> Map.merge(if(is_map(base["voiceVideo"]), do: base["voiceVideo"], else: %{}))
      |> Map.merge(vv_patch)

    raw =
      if is_boolean(raw["noiseSuppression"]),
        do:
          Map.put(
            raw,
            "noiseSuppression",
            if(raw["noiseSuppression"], do: "standard", else: "none")
          ),
        else: raw

    raw =
      if raw["noiseSuppression"] not in ["krisp", "standard", "none"],
        do: Map.put(raw, "noiseSuppression", defaults["noiseSuppression"]),
        else: raw

    raw =
      if raw["inputProfile"] not in ["voice-isolation", "studio", "custom"],
        do: Map.put(raw, "inputProfile", defaults["inputProfile"]),
        else: raw

    raw =
      if raw["streamResolution"] not in ["720p", "1080p", "1440p", "source"],
        do: Map.put(raw, "streamResolution", defaults["streamResolution"]),
        else: raw

    parsed_fps = to_number(raw["streamFps"])

    raw =
      Map.put(
        raw,
        "streamFps",
        if(parsed_fps in [15, 30, 60], do: parsed_fps, else: defaults["streamFps"])
      )

    raw =
      if raw["audioSubsystem"] not in ["standard", "legacy", "experimental"],
        do: Map.put(raw, "audioSubsystem", "standard"),
        else: raw

    raw =
      if not Map.has_key?(vv_patch, "screenHardwareAccel") and is_boolean(raw["hardwareAccel"]) and
           not Map.has_key?(raw, "screenHardwareAccel"),
         do: Map.put(raw, "screenHardwareAccel", raw["hardwareAccel"]),
         else: raw

    raw =
      if not Map.has_key?(vv_patch, "webrtcQos") and is_boolean(raw["qosHighPacket"]) and
           not Map.has_key?(raw, "webrtcQos"),
         do: Map.put(raw, "webrtcQos", raw["qosHighPacket"]),
         else: raw

    raw =
      if not Map.has_key?(vv_patch, "pushToTalk") and raw["inputMode"] == "push_to_talk",
        do: Map.put(raw, "pushToTalk", true),
        else: raw

    raw =
      raw
      |> Map.put("inputVolume", clamp_pct(raw["inputVolume"], 100))
      |> Map.put("outputVolume", clamp_pct(raw["outputVolume"], 100))
      |> Map.put("sensitivityThreshold", clamp_pct(raw["sensitivityThreshold"], 50))
      |> Map.put("streamAttenuationStrength", clamp_pct(raw["streamAttenuationStrength"], 75))
      |> Map.put("soundboardVolume", clamp_pct(raw["soundboardVolume"], 100))
      |> Map.put("pttReleaseDelay", clamp_range(raw["pttReleaseDelay"], 0, 2000, 200))

    raw =
      Map.put(
        raw,
        "moreSoundsState",
        Map.merge(
          defaults["moreSoundsState"],
          if(is_map(raw["moreSoundsState"]), do: raw["moreSoundsState"], else: %{})
        )
      )

    raw =
      if is_map(raw["entranceSoundsByColony"]),
        do: raw,
        else: Map.put(raw, "entranceSoundsByColony", %{})

    raw =
      if is_binary(raw["customVideoBackgroundUrl"]),
        do:
          Map.put(
            raw,
            "customVideoBackgroundUrl",
            String.slice(raw["customVideoBackgroundUrl"], 0, 2_000_000)
          ),
        else: Map.put(raw, "customVideoBackgroundUrl", "")

    Map.put(base, "voiceVideo", raw)
  end

  def get_user_settings(caller_id, requested_id \\ nil) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      if requested_id not in [nil, "", "me", "@me", caller_id] do
        {:error, 403, %{error: "FORBIDDEN", message: "Akses pengaturan pengguna lain ditolak."}}
      else
        from_db =
          case Db.query(
                 "SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1",
                 [caller_id]
               ) do
            {:ok, [row | _]} ->
              case parse_json(row["settings"], nil) do
                %{} = saved -> saved
                _ -> nil
              end

            _ ->
              nil
          end

        saved =
          from_db ||
            case Kv.get("user_settings_kv_#{caller_id}", nil) do
              %{} = kv_saved -> kv_saved
              _ -> nil
            end

        merged =
          default_user_settings()
          |> merge_user_settings_object(saved || %{})
          |> Settings.sync_privacy_and_permissions()
          |> normalize_voice_video_settings()

        {:ok,
         Anticeil.Features.Family.Safeguards.clamp_user_settings_with_family_safeguards(
           caller_id,
           merged
         )}
      end
    end
  end

  def update_user_settings(caller_id, requested_id, incoming_settings) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}
    else
      if requested_id not in [nil, "", "me", "@me", caller_id] do
        {:error, 403, %{error: "FORBIDDEN", message: "Akses pengaturan pengguna lain ditolak."}}
      else
        incoming = if is_map(incoming_settings), do: incoming_settings, else: %{}

        existing =
          case Db.query(
                 "SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1",
                 [caller_id]
               ) do
            {:ok, [row | _]} ->
              case parse_json(row["settings"], nil) do
                %{} = saved -> saved
                _ -> %{}
              end

            _ ->
              %{}
          end

        merged =
          default_user_settings()
          |> merge_user_settings_object(existing)
          |> merge_user_settings_object(incoming)
          |> Settings.sync_privacy_and_permissions(incoming)
          |> normalize_voice_video_settings(incoming)
          |> then(
            &Anticeil.Features.Family.Safeguards.clamp_user_settings_with_family_safeguards(
              caller_id,
              &1
            )
          )

        Db.query(
          """
          INSERT INTO anticeil_user_settings (user_id, settings, updated_at)
          VALUES ($1, $2::jsonb, NOW())
          ON CONFLICT (user_id) DO UPDATE SET
              settings = $2::jsonb,
              updated_at = NOW()
          """,
          [caller_id, Jason.encode!(merged)]
        )

        kv_existing =
          case Kv.get("user_settings_kv_#{caller_id}", %{}) do
            %{} = saved -> saved
            _ -> %{}
          end

        merged_kv =
          default_user_settings()
          |> merge_user_settings_object(kv_existing)
          |> merge_user_settings_object(incoming)
          |> Settings.sync_privacy_and_permissions(incoming)
          |> normalize_voice_video_settings(incoming)
          |> then(
            &Anticeil.Features.Family.Safeguards.clamp_user_settings_with_family_safeguards(
              caller_id,
              &1
            )
          )

        Kv.set("user_settings_kv_#{caller_id}", merged_kv)
        get_user_settings(caller_id)
      end
    end
  end

  defp clamp_pct(value, fallback) do
    number = to_number(value)

    if number == nil do
      fallback
    else
      number |> max(0) |> min(100) |> round()
    end
  end

  defp clamp_range(value, min_value, max_value, fallback) do
    number = to_number(value)

    if number == nil do
      fallback
    else
      number |> max(min_value) |> min(max_value) |> round()
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback
end
