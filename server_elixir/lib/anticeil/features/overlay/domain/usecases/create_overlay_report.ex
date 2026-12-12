defmodule Anticeil.Features.Overlay.Domain.UseCases.CreateOverlayReport do
  alias Anticeil.Features.Overlay.Domain.Entities.OverlayReport

  @spec execute(String.t(), map()) :: {:ok, OverlayReport.t()} | {:error, term()}
  def execute(user_id, attrs) when is_binary(user_id) and is_map(attrs) do
    with :ok <- validate(attrs),
         :ok <- repo().ensure_schema(),
         {:ok, report} <- repo().create_report(user_id, attrs) do
      {:ok, report}
    end
  end

  defp validate(attrs) do
    description =
      attrs |> Map.get("description", attrs[:description]) |> to_string() |> String.trim()

    if description == "" do
      {:error, :description_required}
    else
      :ok
    end
  end

  defp repo, do: Application.fetch_env!(:anticeil_chat_api, :overlay_repository)
end
