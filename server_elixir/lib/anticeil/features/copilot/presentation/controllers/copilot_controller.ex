defmodule Anticeil.Features.Copilot.Presentation.Controllers.CopilotController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Core.{Kv, Net, Time, Users}
  alias Anticeil.Features.Billing.Mayar
  alias Anticeil.Features.Copilot.{Ai, CvParser, Db, Entitlement, Types, Wallet}

  def state(conn, params) do
    with_user(conn, fn user_id, conn ->
      state = Entitlement.build_copilot_entitlement_state(user_id, params["deviceHash"])
      cv_profile = CvParser.get_cached_user_cv(user_id)

      json(conn, Map.merge(%{ok: true}, Map.put(state, :cvProfile, cv_profile)))
    end)
  end

  def parse_cv(conn, body) do
    body =
      Anticeil.Features.Copilot.Presentation.Validators.CopilotRequestValidator.validate_parse_cv(
        body
      )

    with_user(conn, fn user_id, conn ->
      try do
        cv_profile = CvParser.parse_and_cache_user_cv(user_id, atomize(body))
        json(conn, %{ok: true, cvProfile: cv_profile})
      rescue
        error ->
          conn
          |> put_status(400)
          |> json(%{
            ok: false,
            message: Exception.message(error)
          })
      end
    end)
  end

  def update_cv(conn, body) do
    with_user(conn, fn user_id, conn ->
      cond do
        body["clear"] == true ->
          Kv.set("copilot_cv_profile_#{user_id}", nil)
          json(conn, %{ok: true, cvProfile: nil})

        body["rawText"] not in [nil, ""] ->
          cv_profile =
            CvParser.parse_and_cache_user_cv(user_id, %{
              rawText: body["rawText"],
              roleHint: body["headline"]
            })

          json(conn, %{ok: true, cvProfile: cv_profile})

        true ->
          prev = CvParser.get_cached_user_cv(user_id)

          next = %{
            "headline" =>
              String.slice(
                to_string(body["headline"] || (prev && prev["headline"]) || "Candidate Profile"),
                0,
                140
              ),
            "skills" => list_field(body["skills"], (prev && prev["skills"]) || [], 12),
            "roles" => list_field(body["roles"], (prev && prev["roles"]) || [], 5),
            "projects" => list_field(body["projects"], (prev && prev["projects"]) || [], 5),
            "metrics" => list_field(body["metrics"], (prev && prev["metrics"]) || [], 6),
            "summaryText" =>
              String.slice(
                to_string(body["summaryText"] || (prev && prev["summaryText"]) || ""),
                0,
                900
              ),
            "rawExcerpt" =>
              String.slice(
                to_string(body["rawExcerpt"] || (prev && prev["rawExcerpt"]) || ""),
                0,
                1500
              ),
            "fileName" => body["fileName"] || (prev && prev["fileName"]),
            "updatedAt" => Time.now_iso()
          }

          Kv.set("copilot_cv_profile_#{user_id}", next)
          json(conn, %{ok: true, cvProfile: next})
      end
    end)
  end

  def start_session(conn, body) do
    with_user(conn, fn user_id, conn ->
      mode = Types.sanitize_mode(body["mode"])
      target_app = Types.sanitize_target_app(body["targetApp"])
      cached_cv = CvParser.get_cached_user_cv(user_id)

      cv_summary =
        String.trim(
          to_string(body["cvContextSummary"] || (cached_cv && cached_cv["summaryText"]) || "")
        )

      case Entitlement.authorize_copilot_mode_start(%{
             userId: user_id,
             mode: mode,
             targetApp: target_app,
             cvContextSummary: cv_summary,
             deviceHash: body["deviceHash"]
           }) do
        {:error, error} ->
          status =
            case error.code do
              "GLOBAL_CIRCUIT_BREAKER" -> 503
              "VERIFICATION_REQUIRED" -> 403
              _ -> 402
            end

          conn
          |> put_status(status)
          |> json(%{
            ok: false,
            code: error.code,
            message: error.message,
            cooldownUntil: error[:cooldownUntil] || nil
          })

        {:ok, result} ->
          state = Entitlement.build_copilot_entitlement_state(user_id, body["deviceHash"])

          json(conn, %{
            ok: true,
            session: result.session,
            isTrial: result.isTrial,
            remainingSeconds: result.remainingSeconds,
            state: state
          })
      end
    end)
  end

  def heartbeat(conn, %{"id" => session_id} = body) do
    with_user(conn, fn user_id, conn ->
      meter =
        Entitlement.meter_copilot_heartbeat(%{
          userId: user_id,
          sessionId: session_id,
          deltaSeconds: to_number(body["deltaSeconds"], 5),
          mode: if(body["mode"], do: Types.sanitize_mode(body["mode"]), else: nil),
          deviceHash: body["deviceHash"]
        })

      json(conn, meter)
    end)
  end

  def end_session(conn, %{"id" => session_id}) do
    with_user(conn, fn user_id, conn ->
      case Db.get_copilot_session(session_id) do
        %{userId: ^user_id} = session ->
          session =
            session
            |> Map.put(:status, "ended")
            |> Map.put(:endedAt, Time.now_iso())

          Db.upsert_copilot_session(session)
          json(conn, %{ok: true, session: session})

        _ ->
          conn |> put_status(404) |> json(%{ok: false, message: "Session not found"})
      end
    end)
  end

  def warmup_turn(conn, body) do
    with_user(conn, fn user_id, conn ->
      state = Entitlement.build_copilot_entitlement_state(user_id, body["deviceHash"])

      if state.wallet.planTier == "free" and (state.warmupSecondsRemaining || 0) <= 0 do
        conn
        |> put_status(402)
        |> json(%{
          ok: false,
          code: "WARMUP_QUOTA_EXHAUSTED",
          message: "Kuota gratis Warm-up 15 menit hari ini telah habis."
        })
      else
        cv = CvParser.get_cached_user_cv(user_id)

        turn =
          Ai.generate_warmup_turn(%{
            candidateResponse: body["candidateResponse"],
            targetRole: body["targetRole"] || (cv && cv["headline"]),
            cvContextSummary: cv && cv["summaryText"],
            language: body["language"] || "en",
            turnIndex: to_number(body["turnIndex"], 0)
          })

        json(conn, Map.put(turn, :ok, true))
      end
    end)
  end

  def interviewer_turn(conn, body) do
    with_user(conn, fn user_id, conn ->
      mode = Types.sanitize_mode(body["mode"])
      question_text = body["text"] |> to_string() |> String.trim()

      question_text =
        if question_text == "" and body["audioBase64"] not in [nil, ""] do
          stt =
            Ai.transcribe_copilot_audio(%{
              audioBase64: body["audioBase64"],
              mimeType: body["mimeType"],
              language: body["language"]
            })

          stt.text
        else
          question_text
        end

      if question_text == "" do
        json(conn, %{
          ok: true,
          empty: true,
          originalQuestion: "",
          translatedQuestionId: "",
          bullets: []
        })
      else
        cv = CvParser.get_cached_user_cv(user_id)

        result =
          Ai.process_interviewer_turn(%{
            questionText: question_text,
            cvContextSummary: cv && cv["summaryText"],
            includeCvBullets: mode in ["interview", "full_assist"],
            answerLanguage: body["answerLanguage"] || "id",
            targetRole: body["targetRole"] || (cv && cv["headline"])
          })

        json(conn, Map.put(result, :ok, true))
      end
    end)
  end

  def applicant_turn(conn, body) do
    with_user(conn, fn user_id, conn ->
      source_text = body["text"] |> to_string() |> String.trim()

      source_text =
        if source_text == "" and body["audioBase64"] not in [nil, ""] do
          stt =
            Ai.transcribe_copilot_audio(%{
              audioBase64: body["audioBase64"],
              mimeType: body["mimeType"],
              language: body["sourceLang"] || "id"
            })

          stt.text
        else
          source_text
        end

      if source_text == "" do
        json(conn, %{ok: true, empty: true, sourceText: "", translatedText: ""})
      else
        state = Entitlement.build_copilot_entitlement_state(user_id)

        selected_voice =
          Enum.find(state.voices, fn voice -> voice.id == body["voiceId"] end)

        embedding_ref =
          if selected_voice && selected_voice.unlocked do
            selected_voice.embeddingRef
          else
            "af_heart"
          end

        dub =
          Ai.process_applicant_turn(%{
            sourceText: source_text,
            sourceLang: body["sourceLang"] || "id",
            targetLang: body["targetLang"] || "en",
            embeddingRef: embedding_ref,
            synthesizeAudio: body["dubEnabled"] != false
          })

        json(conn, Map.put(dub, :ok, true))
      end
    end)
  end

  def clone_voice(conn, body) do
    with_user(conn, fn user_id, conn ->
      state = Entitlement.build_copilot_entitlement_state(user_id)

      cond do
        state.wallet.planTier != "royal" ->
          conn
          |> put_status(403)
          |> json(%{
            ok: false,
            code: "ROYAL_TIER_REQUIRED",
            message: "Custom Voice Cloning tersedia eksklusif untuk paket Royal Enterprise."
          })

        state.customCloneUsedSlots >= 2 ->
          conn
          |> put_status(400)
          |> json(%{
            ok: false,
            code: "CLONE_SLOT_LIMIT",
            message:
              "Batas maksimal 2 slot suara kustom Royal sudah terpakai. Hapus salah satu untuk menambah baru."
          })

        true ->
          do_clone_voice(conn, user_id, body)
      end
    end)
  end

  defp do_clone_voice(conn, user_id, body) do
    name = body["name"] |> to_string() |> String.trim() |> String.slice(0, 60)

    if name == "" do
      conn |> put_status(400) |> json(%{ok: false, message: "Nama profil suara wajib diisi."})
    else
      allowed_base_voices =
        MapSet.new([
          "af_heart",
          "af_bella",
          "af_sarah",
          "am_adam",
          "am_michael",
          "bm_george",
          "bm_daniel"
        ])

      base_voice =
        if MapSet.member?(allowed_base_voices, to_string(body["baseVoiceId"] || "")),
          do: to_string(body["baseVoiceId"]),
          else: "bm_daniel"

      timbre_style =
        if body["timbreStyle"] in ["warm", "crisp"], do: body["timbreStyle"], else: "balanced"

      id = "clone_#{:crypto.strong_rand_bytes(6) |> Base.encode16(case: :lower)}"

      embedding_ref =
        to_string(
          body["sampleRef"] ||
            "clone:#{base_voice}:#{timbre_style}:#{String.slice(user_id, 0, 8)}_#{System.system_time(:millisecond)}"
        )
        |> String.slice(0, 120)

      language = to_string(body["language"] || "en") |> String.slice(0, 16)

      Db.ensure_copilot_tables()

      Anticeil.Core.Db.query(
        """
        INSERT INTO voice_profiles (id, name, provider, required_tier, embedding_ref, owner_user_id, language, description)
        VALUES ($1, $2, 'custom_clone', 'royal', $3, $4, $5, 'Royal Custom Voice Clone')
        """,
        [id, name, embedding_ref, user_id, language]
      )

      existing_kv = Kv.get("copilot_custom_voices_#{user_id}", [])
      existing_kv = if is_list(existing_kv), do: existing_kv, else: []

      Kv.set(
        "copilot_custom_voices_#{user_id}",
        existing_kv ++
          [
            %{
              "id" => id,
              "name" => name,
              "provider" => "custom_clone",
              "requiredTier" => "royal",
              "embeddingRef" => embedding_ref,
              "ownerUserId" => user_id,
              "language" => language,
              "description" => "Royal Custom Voice Clone",
              "createdAt" => Time.now_iso()
            }
          ]
      )

      next_state = Entitlement.build_copilot_entitlement_state(user_id)
      json(conn, %{ok: true, id: id, state: next_state})
    end
  end

  def delete_voice(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      Db.ensure_copilot_tables()

      Anticeil.Core.Db.query(
        "DELETE FROM voice_profiles WHERE id = $1 AND owner_user_id = $2 AND provider = 'custom_clone'",
        [id, user_id]
      )

      existing_kv = Kv.get("copilot_custom_voices_#{user_id}", [])
      existing_kv = if is_list(existing_kv), do: existing_kv, else: []
      Kv.set("copilot_custom_voices_#{user_id}", Enum.reject(existing_kv, &(&1["id"] == id)))

      next_state = Entitlement.build_copilot_entitlement_state(user_id)
      json(conn, %{ok: true, state: next_state})
    end)
  end

  def topup_checkout(conn, body) do
    with_user(conn, fn user_id, conn ->
      pack = Types.copilot_dew_packs()[to_string(body["packId"] || "")]

      if is_nil(pack) do
        conn |> put_status(400) |> json(%{ok: false, message: "Paket Dew tidak ditemukan."})
      else
        state = Entitlement.build_copilot_entitlement_state(user_id)

        amount_idr =
          if state.paygDiscountPct > 0 do
            round(pack.priceIdr * (100 - state.paygDiscountPct) / 100)
          else
            pack.priceIdr
          end

        order_id =
          "COPDEW-#{System.system_time(:millisecond)}-#{random_hex(3) |> String.upcase()}"

        profile = Users.get_db_user_profile(user_id)
        user_name = (profile && profile.name) || "Anticeil Member"
        user_email = (profile && profile.email) || "#{user_id}@anticeil.local"

        if not Mayar.is_configured() do
          json(conn, %{
            ok: false,
            configured: false,
            gateway: "mayar",
            orderId: order_id,
            message: "Mayar gateway belum dikonfigurasi."
          })
        else
          redirect_url =
            Net.resolve_allowed_redirect_url(
              body["redirectUrl"],
              "/?copilotTopupOrder=#{URI.encode_www_form(order_id)}"
            )

          link =
            Mayar.create_payment_link(%{
              name: user_name,
              email: user_email,
              amount: amount_idr,
              redirectUrl: redirect_url,
              description: "#{pack.name} (#{order_id})"
            })

          Kv.set("copilot_topup_order_#{order_id}", %{
            "orderId" => order_id,
            "userId" => user_id,
            "packId" => pack.id,
            "dewAmount" => pack.dewAmount,
            "amountIdr" => amount_idr,
            "gateway" => "mayar",
            "paymentId" => link.id,
            "status" => "pending",
            "createdAt" => Time.now_iso()
          })

          json(conn, %{
            ok: true,
            configured: true,
            gateway: "mayar",
            orderId: order_id,
            paymentId: link.id,
            paymentUrl: link.link,
            amountIdr: amount_idr,
            dewAmount: pack.dewAmount
          })
        end
      end
    end)
  end

  def topup_verify(conn, body) do
    with_user(conn, fn user_id, conn ->
      order_id = body["orderId"] |> to_string() |> String.trim()

      if order_id == "" do
        conn |> put_status(400) |> json(%{ok: false, message: "orderId wajib disertakan"})
      else
        order_rec = Kv.get("copilot_topup_order_#{order_id}", nil)

        if not is_map(order_rec) or order_rec["userId"] != user_id do
          conn
          |> put_status(404)
          |> json(%{ok: false, message: "Transaksi top-up tidak ditemukan."})
        else
          credited = Kv.get("copilot_topup_credited_#{order_id}", nil)

          if is_map(credited) do
            state = Entitlement.build_copilot_entitlement_state(user_id)

            json(conn, %{
              ok: true,
              status: "settlement",
              dewGranted: credited["dewAmount"],
              state: state
            })
          else
            payment_id = body["paymentId"] || order_rec["paymentId"]

            is_paid =
              if payment_id not in [nil, ""] and Mayar.is_configured() do
                Mayar.get_payment_status(payment_id).isPaid
              else
                false
              end

            if not is_paid do
              json(conn, %{ok: false, status: "pending", message: "Pembayaran belum selesai."})
            else
              Wallet.credit_copilot_dew_seconds(user_id, to_number(order_rec["dewAmount"], 0))

              Kv.set("copilot_topup_credited_#{order_id}", %{
                "dewAmount" => to_number(order_rec["dewAmount"], 0),
                "creditedAt" => Time.now_iso()
              })

              state = Entitlement.build_copilot_entitlement_state(user_id)

              json(conn, %{
                ok: true,
                status: "settlement",
                dewGranted: to_number(order_rec["dewAmount"], 0),
                state: state
              })
            end
          end
        end
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp atomize(body) do
    %{
      fileName: body["fileName"],
      mimeType: body["mimeType"],
      fileBase64: body["fileBase64"],
      rawText: body["rawText"],
      roleHint: body["roleHint"]
    }
  end

  defp list_field(value, _prev, limit) when is_list(value) do
    value |> Enum.map(&to_string/1) |> Enum.take(limit)
  end

  defp list_field(_, prev, _limit), do: prev

  defp to_number(value, _default) when is_number(value), do: value

  defp to_number(value, default) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> default
    end
  end

  defp to_number(_, default), do: default

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
