defmodule Anticeil.Features.Studio.Templates.ClipStudio do
  @moduledoc "Definisi template bawaan Clip Studio."

  def name, do: "Clip Studio"

  def description do
    "Ekstrak audio, transkrip, pilih klip, buat subtitle, lalu potong klip dari video yang diunggah."
  end

  def definition do
    %{
      "name" => "clip-studio",
      "description" => description(),
      "steps" => [
        %{
          "id" => "extract",
          "kind" => "render",
          "params" => %{"action" => "extract_audio"}
        },
        %{
          "id" => "transcribe",
          "kind" => "connector",
          "dependsOn" => ["extract"],
          "params" => %{
            "action" => "transcribe",
            "inputFrom" => "extract",
            "inputKey" => "audioPath"
          }
        },
        %{
          "id" => "select",
          "kind" => "agent",
          "dependsOn" => ["transcribe"],
          "params" => %{
            "action" => "select_clips",
            "transcriptFrom" => "transcribe",
            "maxClips" => 3,
            "minSeconds" => 60,
            "maxSeconds" => 600
          }
        },
        %{
          "id" => "subtitles",
          "kind" => "render",
          "dependsOn" => ["transcribe"],
          "params" => %{
            "action" => "write_subtitles",
            "transcriptFrom" => "transcribe"
          }
        },
        %{
          "id" => "cut",
          "kind" => "render",
          "dependsOn" => ["select"],
          "params" => %{
            "action" => "cut_selected_clips",
            "clipsFrom" => "select",
            "transcriptFrom" => "transcribe"
          }
        }
      ]
    }
  end
end
