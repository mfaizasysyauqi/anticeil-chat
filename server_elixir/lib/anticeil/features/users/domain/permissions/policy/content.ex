defmodule Anticeil.Features.Users.Permissions.Policy.Content do
  @moduledoc """
  Content policy heuristik untuk spam dan sensitivitas pesan. Pencocokan pola
  (CPU-bound) dijalankan di worker Rust lewat `Anticeil.Shared.Compute.RustBridge`;
  modul ini hanya memetakan hasilnya ke bentuk API Elixir.
  """

  require Logger

  alias Anticeil.Shared.Compute.RustBridge

  def detect_spam_message(content, attachments \\ nil, explicit_spam \\ false) do
    payload = %{
      "content" => to_string(content),
      "attachments" => attachments,
      "explicitSpam" => explicit_spam
    }

    case RustBridge.compute("content.detect_spam", payload) do
      {:ok, %{"spam" => spam}} ->
        spam == true

      {:error, reason} ->
        Logger.warning("deteksi spam di worker Rust gagal: #{inspect(reason)}")
        false
    end
  end

  def classify_message_sensitivity(
        content,
        attachments \\ nil,
        explicit_sensitivity \\ nil,
        options \\ %{}
      ) do
    payload = %{
      "content" => content,
      "attachments" => attachments,
      "explicitSensitivity" => explicit_sensitivity,
      "scanSafeDm" => Map.get(options, :scanSafeDm, false)
    }

    case RustBridge.compute("content.classify_sensitivity", payload) do
      {:ok, result} when is_map(result) ->
        %{
          sensitivity: result["sensitivity"],
          annotatedAttachments: result["annotatedAttachments"],
          dmSafetyFlag: result["dmSafetyFlag"]
        }

      {:error, reason} ->
        Logger.warning("klasifikasi sensitivitas di worker Rust gagal: #{inspect(reason)}")
        %{
          sensitivity: nil,
          annotatedAttachments: if(is_list(attachments), do: attachments, else: []),
          dmSafetyFlag: nil
        }
    end
  end
end
