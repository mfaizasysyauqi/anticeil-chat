defmodule Anticeil.Features.Overlay.Domain.UseCases.ListUserOverlayReports do
  @spec execute(String.t()) ::
          {:ok, [Anticeil.Features.Overlay.Domain.Entities.OverlayReport.t()]} | {:error, term()}
  def execute(user_id) when is_binary(user_id) do
    with :ok <- repo().ensure_schema(),
         {:ok, reports} <- repo().list_user_reports(user_id) do
      {:ok, reports}
    end
  end

  defp repo, do: Application.fetch_env!(:anticeil_chat_api, :overlay_repository)
end
