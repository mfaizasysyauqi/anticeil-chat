defmodule Anticeil.Features.Copilot.Presentation.Actions.VoiceClone do
  @moduledoc """
  Aksi kloning suara kustom: wajib teks yang dibacakan dan rekaman mikrofon
  (tanpa unggah file), opsi bagikan ke komunitas, dan penyimpanan sampel di
  database + storage.
  """

  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import Anticeil.Features.Copilot.Presentation.Actions.Support

  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Billing.Dew
  alias Anticeil.Features.Copilot.{Db, Entitlement}
  alias Anticeil.Features.Copilot.Data.VoiceSamples

  @donation_reward_dew 10
  @donation_reward_max 2
  @retention_days 90

  def clone_voice(conn, body) do
    with_user(conn, fn user_id, conn ->
      state = Entitlement.build_copilot_entitlement_state(user_id)

      cond do
        state.wallet.planTier not in ["nectar", "royal"] ->
          conn
          |> put_status(403)
          |> json(%{
            ok: false,
            code: "CLONE_PLAN_REQUIRED",
            message: "Custom Voice Cloning tersedia untuk paket Nectar dan Royal Enterprise."
          })

        state.customCloneUsedSlots >= state.customCloneMaxSlots ->
          conn
          |> put_status(400)
          |> json(%{
            ok: false,
            code: "CLONE_SLOT_LIMIT",
            message:
              "Batas maksimal #{state.customCloneMaxSlots} slot suara kustom untuk paket Anda sudah terpakai. Hapus salah satu untuk menambah baru."
          })

        true ->
          do_clone_voice(conn, user_id, body)
      end
    end)
  end

  defp do_clone_voice(conn, user_id, body) do
    name = body["name"] |> to_string() |> String.trim() |> String.slice(0, 60)
    sample_text = body["sampleText"] |> to_string() |> String.trim() |> String.slice(0, 500)
    share = body["shareToCommunity"] == true
    language = normalize_language(body["language"])

    file_upload =
      Enum.any?(["fileBase64", "audioFileBase64", "fileName"], fn key ->
        body[key] not in [nil, ""]
      end)

    cond do
      name == "" ->
        conn
        |> put_status(400)
        |> json(%{ok: false, code: "NAME_REQUIRED", message: "Nama profil suara wajib diisi."})

      String.length(sample_text) < 20 ->
        conn
        |> put_status(400)
        |> json(%{
          ok: false,
          code: "SAMPLE_TEXT_REQUIRED",
          message:
            "Teks yang Anda bacakan wajib diisi (minimal 20 karakter) sebagai bukti persetujuan."
        })

      file_upload ->
        conn
        |> put_status(400)
        |> json(%{
          ok: false,
          code: "FILE_UPLOAD_FORBIDDEN",
          message:
            "Kloning suara hanya menerima rekaman mikrofon langsung, bukan unggahan file audio."
        })

      true ->
        case decode_recording(body["recordedAudioBase64"]) do
          {:ok, audio, content_type} ->
            create_clone(conn, user_id, %{
              name: name,
              language: language,
              sampleText: sample_text,
              share: share,
              audio: audio,
              contentType: content_type
            })

          {:error, message} ->
            conn
            |> put_status(400)
            |> json(%{ok: false, code: "RECORDING_REQUIRED", message: message})
        end
    end
  end

  defp decode_recording(raw) do
    value = raw |> to_string() |> String.trim()

    mime =
      case Regex.run(~r/^data:([^;]+);base64,/, value) do
        [_, mime] -> mime
        _ -> "audio/webm"
      end

    content_type = VoiceSamples.normalize_content_type(mime)
    encoded = String.replace(value, ~r/^data:[^;]+;base64,/, "")

    cond do
      encoded == "" ->
        {:error, "Rekaman suara wajib dikirim."}

      content_type == nil ->
        {:error, "Format rekaman tidak didukung (gunakan rekaman mikrofon WebM/OGG/WAV)."}

      true ->
        case Base.decode64(encoded) do
          {:ok, audio} when byte_size(audio) < 1_000 ->
            {:error, "Rekaman terlalu pendek."}

          {:ok, audio} when byte_size(audio) > 5_000_000 ->
            {:error, "Rekaman terlalu besar (maksimal 5MB)."}

          {:ok, audio} ->
            {:ok, audio, content_type}

          :error ->
            {:error, "Rekaman tidak valid."}
        end
    end
  end

  defp create_clone(conn, user_id, params) do
    %{
      name: name,
      language: language,
      sampleText: sample_text,
      share: share,
      audio: audio,
      contentType: content_type
    } = params

    Db.ensure_copilot_tables()

    id = "clone_#{:crypto.strong_rand_bytes(6) |> Base.encode16(case: :lower)}"
    sample = VoiceSamples.store(id, audio, content_type)
    now = DateTime.utc_now()
    expires_at = if share, do: nil, else: DateTime.add(now, @retention_days, :day)
    shared_at = if share, do: now, else: nil

    embedding_ref =
      "clone:recorded:#{String.slice(user_id, 0, 8)}_#{System.system_time(:millisecond)}"
      |> String.slice(0, 120)

    Anticeil.Core.Db.query(
      """
      INSERT INTO voice_profiles
        (id, name, provider, required_tier, embedding_ref, owner_user_id, language, description,
         sample_text, sample_storage_key, sample_audio, sample_content_type,
         share_to_community, shared_at, expires_at)
      VALUES ($1, $2, 'custom_clone', 'nectar', $3, $4, $5, 'Custom Voice Clone (rekaman)',
        $6, $7, $8, $9, $10, $11::timestamptz, $12::timestamptz)
      """,
      [
        id,
        name,
        embedding_ref,
        user_id,
        language,
        sample_text,
        sample.storageKey,
        sample.inline,
        sample.contentType,
        share,
        shared_at,
        expires_at
      ]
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
            "requiredTier" => "nectar",
            "embeddingRef" => embedding_ref,
            "ownerUserId" => user_id,
            "language" => language,
            "description" => "Custom Voice Clone (rekaman)",
            "sampleText" => sample_text,
            "shareToCommunity" => share,
            "hasStoredSample" => sample.storageKey != nil,
            "expiresAt" => expires_at && DateTime.to_iso8601(expires_at),
            "createdAt" => Time.now_iso()
          }
        ]
    )

    reward = if share, do: claim_donation_reward(id, user_id), else: 0
    if reward > 0, do: Dew.credit_paid_dew(user_id, reward)

    next_state = Entitlement.build_copilot_entitlement_state(user_id)
    json(conn, %{ok: true, id: id, shared: share, rewardDew: reward, state: next_state})
  end

  def delete_voice(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      Db.ensure_copilot_tables()

      case Anticeil.Core.Db.query(
             "SELECT sample_storage_key FROM voice_profiles WHERE id = $1 AND owner_user_id = $2 AND provider = 'custom_clone'",
             [id, user_id]
           ) do
        {:ok, [row | _]} -> VoiceSamples.delete(row["sample_storage_key"])
        _ -> :ok
      end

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

  def share_voice(conn, %{"id" => id} = params) do
    with_user(conn, fn user_id, conn ->
      Db.ensure_copilot_tables()
      share = params["shareToCommunity"] == true
      consent = params["consent"] == true

      row =
        case Anticeil.Core.Db.query(
               "SELECT share_to_community FROM voice_profiles WHERE id = $1 AND owner_user_id = $2 AND provider = 'custom_clone'",
               [id, user_id]
             ) do
          {:ok, [voice | _]} -> voice
          _ -> nil
        end

      cond do
        row == nil ->
          conn
          |> put_status(404)
          |> json(%{ok: false, code: "VOICE_NOT_FOUND", message: "Suara tidak ditemukan."})

        share and not consent ->
          conn
          |> put_status(400)
          |> json(%{
            ok: false,
            code: "CONSENT_REQUIRED",
            message: "Persetujuan berbagi suara ke komunitas wajib dicentang."
          })

        (row["share_to_community"] == true) == share ->
          next_state = Entitlement.build_copilot_entitlement_state(user_id)
          json(conn, %{ok: true, shared: share, rewardDew: 0, state: next_state})

        share ->
          Anticeil.Core.Db.query(
            "UPDATE voice_profiles SET share_to_community = TRUE, shared_at = NOW(), expires_at = NULL WHERE id = $1 AND owner_user_id = $2",
            [id, user_id]
          )

          reward = claim_donation_reward(id, user_id)
          if reward > 0, do: Dew.credit_paid_dew(user_id, reward)

          sync_kv_voice(user_id, id, true, nil)
          next_state = Entitlement.build_copilot_entitlement_state(user_id)
          json(conn, %{ok: true, shared: true, rewardDew: reward, state: next_state})

        true ->
          expires_at =
            DateTime.utc_now()
            |> DateTime.add(@retention_days, :day)
            |> DateTime.to_iso8601()

          Anticeil.Core.Db.query(
            "UPDATE voice_profiles SET share_to_community = FALSE, shared_at = NULL, expires_at = NOW() + make_interval(days => $3) WHERE id = $1 AND owner_user_id = $2",
            [id, user_id, @retention_days]
          )

          sync_kv_voice(user_id, id, false, expires_at)
          next_state = Entitlement.build_copilot_entitlement_state(user_id)
          json(conn, %{ok: true, shared: false, rewardDew: 0, state: next_state})
      end
    end)
  end

  defp claim_donation_reward(id, user_id) do
    :global.trans({{:dew_balance, user_id}, self()}, fn ->
      key = "copilot_voice_donation_rewards_#{user_id}"
      rewarded = Kv.get(key, 0)
      rewarded = if is_integer(rewarded), do: rewarded, else: 0

      if rewarded >= @donation_reward_max do
        0
      else
        case Anticeil.Core.Db.query(
               "UPDATE voice_profiles SET donation_rewarded_at = NOW() WHERE id = $1 AND owner_user_id = $2 AND donation_rewarded_at IS NULL RETURNING id",
               [id, user_id]
             ) do
          {:ok, [_ | _]} ->
            Kv.set(key, rewarded + 1)
            @donation_reward_dew

          _ ->
            0
        end
      end
    end)
  end

  defp sync_kv_voice(user_id, id, share, expires_at) do
    key = "copilot_custom_voices_#{user_id}"
    existing = Kv.get(key, [])
    existing = if is_list(existing), do: existing, else: []

    updated =
      Enum.map(existing, fn voice ->
        if voice["id"] == id do
          voice
          |> Map.put("shareToCommunity", share)
          |> Map.put("expiresAt", if(share, do: nil, else: expires_at))
        else
          voice
        end
      end)

    Kv.set(key, updated)
  end

  defp normalize_language(raw) do
    clean = raw |> to_string() |> String.trim() |> String.downcase()
    if Regex.match?(~r/^[a-z]{2,3}(-[a-z]{2,4})?$/, clean), do: clean, else: "id"
  end
end
