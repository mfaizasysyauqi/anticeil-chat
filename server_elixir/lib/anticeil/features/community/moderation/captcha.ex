defmodule AnticeilChatApi.Features.Community.Moderation.Captcha do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.{Kv, Time}
  alias AnticeilChatApi.Features.Community.Engine.State
  alias AnticeilChatApi.Features.Community.Moderation.Safety

  def issue_join_captcha_challenge(hub_id, user_id) do
    a = :rand.uniform(8) + 1
    b = :rand.uniform(8) + 1
    answer = Integer.to_string(a + b)
    exp = System.system_time(:millisecond) + 5 * 60_000
    payload = "#{hub_id}:#{user_id}:#{answer}:#{exp}"
    sig = :crypto.mac(:hmac, :sha256, Env.jwt_secret(), payload) |> Base.encode16(case: :lower)

    challenge_token =
      %{"hubId" => hub_id, "userId" => user_id, "exp" => exp, "sig" => sig}
      |> Jason.encode!()
      |> Base.url_encode64(padding: false)

    %{
      "provider" =>
        if(String.trim(System.get_env("TURNSTILE_SECRET_KEY") || "") != "",
          do: "turnstile",
          else: "anticeil_challenge"
        ),
      "challengeToken" => challenge_token,
      "prompt" => "Verifikasi Anti-Bot: Berapakah hasil dari #{a} + #{b}?"
    }
  end

  def verify_join_captcha_proof(hub_id, user_id, body) do
    body = if is_map(body), do: body, else: %{}
    turnstile_secret = String.trim(System.get_env("TURNSTILE_SECRET_KEY") || "")
    cf_token = body["turnstileToken"] || body["captchaToken"]

    if turnstile_secret != "" and is_binary(cf_token) and String.length(cf_token) > 10 and
         body["challengeToken"] in [nil, ""] do
      case Req.post("https://challenges.cloudflare.com/turnstile/v0/siteverify",
             form: [secret: turnstile_secret, response: cf_token],
             retry: false,
             receive_timeout: 10_000
           ) do
        {:ok, %{body: json}} when is_map(json) -> json["success"] == true
        _ -> false
      end
    else
      raw_token = to_string(body["challengeToken"] || "")

      raw_answer =
        to_string(body["challengeAnswer"] || body["captchaAnswer"] || "") |> String.trim()

      if raw_token == "" or raw_answer == "" do
        false
      else
        with {:ok, decoded} <- Base.url_decode64(raw_token, padding: false),
             {:ok, parsed} <- Jason.decode(decoded),
             true <- parsed["hubId"] == hub_id and parsed["userId"] == user_id,
             false <- System.system_time(:millisecond) > to_int(parsed["exp"]) do
          expected_payload = "#{hub_id}:#{user_id}:#{raw_answer}:#{parsed["exp"]}"

          expected_sig =
            :crypto.mac(:hmac, :sha256, Env.jwt_secret(), expected_payload)
            |> Base.encode16(case: :lower)

          incoming = to_string(parsed["sig"] || "")

          byte_size(expected_sig) == byte_size(incoming) and
            :crypto.hash_equals(expected_sig, incoming)
        else
          _ -> false
        end
      end
    end
  end

  def evaluate_join_raid_and_challenge(hub_id, hub_name, owner_id, user_id, body, headers) do
    safety = Safety.load_colony_safety_context(hub_id, nil).safety
    now = System.system_time(:millisecond)
    window_key = "colony_join_velocity_#{hub_id}"

    raw_entries =
      case State.get(:join_velocity) do
        %{} = map -> map[window_key] || []
        _ -> []
      end

    active_entries =
      Enum.filter(raw_entries, fn e ->
        is_map(e) and now - to_int(e["time"]) < 60_000 and e["userId"] != user_id
      end)

    next_recent = active_entries ++ [%{"userId" => user_id, "time" => now}]

    State.update(:join_velocity, fn map ->
      map = if is_map(map), do: map, else: %{}
      Map.put(map, window_key, next_recent)
    end)

    explicit_suspicious =
      headers["x-suspicious-join"] == "true" or body["requireCaptcha"] == true

    join_velocity_count = length(next_recent)
    raid_influx = join_velocity_count >= 5
    suspicious_velocity = join_velocity_count >= 3 or explicit_suspicious

    cond do
      raid_influx ->
        if safety.raidProtection.raidAlerts do
          emit_incident(
            hub_id,
            "RAID_ALERT",
            hub_name || hub_id,
            "#{join_velocity_count} join / 60s",
            "raidAlerts"
          )

          if owner_id not in [nil, "", user_id] do
            AnticeilChatApi.Features.Community.Notifications.Dispatch.dispatch_user_notifications(
              %{
                recipientIds: [owner_id],
                actorId: "automod",
                actorName: "Anticeil Guard",
                type: "system",
                title: "Peringatan Raid: #{hub_name}",
                summary:
                  "Lonjakan #{join_velocity_count} join baru dalam 60 detik terdeteksi di #{hub_name}.",
                colonyId: hub_id,
                hubName: hub_name
              }
            )
          end
        end

        if safety.raidProtection.autoPauseInvites do
          pause_key = "colony_security_pause_#{hub_id}"
          existing_pause = Kv.get(pause_key, nil)

          if not (is_map(existing_pause) and existing_pause["isPaused"]) do
            Kv.set(pause_key, %{
              "isPaused" => true,
              "pauseDuration" => "2 hours",
              "pauseDMs" => false,
              "pausedUntil" =>
                DateTime.utc_now() |> DateTime.add(2 * 3600, :second) |> Time.to_js_iso(),
              "updatedBy" => "automod",
              "reason" => "auto_raid_influx",
              "updatedAt" => Time.now_iso()
            })

            emit_incident(
              hub_id,
              "INVITES_PAUSED",
              hub_name || hub_id,
              "autoPauseInvites",
              "autoPauseInvites"
            )
          end

          %{
            allowed: false,
            status: 403,
            error: "INVITES_PAUSED",
            message:
              "Tautan undangan ke colony ini dijeda sementara secara otomatis oleh proteksi Anti-Raid."
          }
        else
          maybe_captcha(safety, hub_id, user_id, body, suspicious_velocity)
        end

      true ->
        maybe_captcha(safety, hub_id, user_id, body, suspicious_velocity)
    end
  end

  defp maybe_captcha(safety, hub_id, user_id, body, suspicious_velocity) do
    if safety.raidProtection.captchaOnJoin and suspicious_velocity do
      if verify_join_captcha_proof(hub_id, user_id, body) do
        %{allowed: true}
      else
        %{
          allowed: false,
          status: 403,
          error: "CAPTCHA_REQUIRED",
          message:
            "Aktivitas bergabung mencurigakan terdeteksi. Selesaikan verifikasi anti-bot terlebih dahulu.",
          challenge: issue_join_captcha_challenge(hub_id, user_id)
        }
      end
    else
      %{allowed: true}
    end
  end

  defp emit_incident(hub_id, type, target_name, matched_keyword, rule) do
    AnticeilChatApi.Features.Community.Audit.record_colony_audit_log(%{
      hubId: hub_id,
      action: type,
      actorId: "automod",
      actorName: "AutoMod",
      targetName: target_name,
      details: %{"rule" => rule, "matchedKeyword" => matched_keyword}
    })
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
