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
  alias Anticeil.Features.Copilot.{Db, Entitlement}
  alias Anticeil.Features.Copilot.Data.VoiceSamples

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
    %{name: name, sampleText: sample_text, share: share, audio: audio, contentType: content_type} =
      params

    Db.ensure_copilot_tables()

    id = "clone_#{:crypto.strong_rand_bytes(6) |> Base.encode16(case: :lower)}"
    sample = VoiceSamples.store(id, audio, content_type)
    now = DateTime.utc_now()
    expires_at = if share, do: nil, else: DateTime.add(now, 90, :day)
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
      VALUES ($1, $2, 'custom_clone', 'nectar', $3, $4, 'id', 'Custom Voice Clone (rekaman)',
        $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)
      """,
      [
        id,
        name,
        embedding_ref,
        user_id,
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
            "language" => "id",
            "description" => "Custom Voice Clone (rekaman)",
            "sampleText" => sample_text,
            "shareToCommunity" => share,
            "hasStoredSample" => sample.storageKey != nil,
            "expiresAt" => expires_at && DateTime.to_iso8601(expires_at),
            "createdAt" => Time.now_iso()
          }
        ]
    )

    next_state = Entitlement.build_copilot_entitlement_state(user_id)
    json(conn, %{ok: true, id: id, shared: share, state: next_state})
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
end
