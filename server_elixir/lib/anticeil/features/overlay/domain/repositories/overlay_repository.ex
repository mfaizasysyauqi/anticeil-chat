defmodule Anticeil.Features.Overlay.Domain.Repositories.OverlayRepository do
  @moduledoc """
  Kontrak akses data fitur overlay. Layer domain hanya bergantung pada
  behaviour ini, implementasinya ada di `data/repositories`.
  """

  alias Anticeil.Features.Overlay.Domain.Entities.OverlayReport

  @callback ensure_schema() :: :ok | {:error, term()}

  @callback list_user_reports(user_id :: String.t()) ::
              {:ok, [OverlayReport.t()]} | {:error, term()}

  @callback create_report(user_id :: String.t(), attrs :: map()) ::
              {:ok, OverlayReport.t()} | {:error, term()}
end
