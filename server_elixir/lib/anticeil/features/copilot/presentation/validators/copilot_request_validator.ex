defmodule Anticeil.Features.Copilot.Presentation.Validators.CopilotRequestValidator do
  @moduledoc "Validasi schemaless untuk payload copilot (CV, turn, heartbeat)."

  import Ecto.Changeset

  @parse_cv_types %{
    fileName: :string,
    mimeType: :string,
    fileBase64: :string,
    rawText: :string,
    roleHint: :string
  }

  @turn_types %{
    text: :string,
    textOverride: :string,
    audioBase64: :string,
    mimeType: :string,
    language: :string,
    sourceLang: :string,
    targetLang: :string,
    mode: :string,
    voiceId: :string,
    turnId: :string
  }

  @spec validate_parse_cv(map() | nil) :: map()
  def validate_parse_cv(params) do
    sanitize(params, @parse_cv_types)
  end

  @spec validate_turn(map() | nil) :: map()
  def validate_turn(params) do
    sanitize(params, @turn_types)
  end

  @spec validate_heartbeat(map() | nil) :: map()
  def validate_heartbeat(params) do
    params = params || %{}

    delta =
      case params["deltaSeconds"] do
        number when is_number(number) ->
          number

        string when is_binary(string) ->
          case Float.parse(string) do
            {number, _} -> number
            :error -> 5
          end

        _ ->
          5
      end

    Map.put(params, "deltaSeconds", delta |> max(1) |> min(60))
  end

  defp sanitize(params, types) do
    params = params || %{}

    sanitized =
      {%{}, types}
      |> cast(params, Map.keys(types))
      |> apply_changes()
      |> Map.new(fn {key, value} -> {to_string(key), value} end)

    Map.merge(params, sanitized)
  end
end
