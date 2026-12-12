defmodule Anticeil.Features.Media.Domain.Repositories.MediaRepository do
  @moduledoc "Kontrak akses data/storage untuk fitur media."

  @callback get_retention_info(s3_key :: String.t()) :: map() | nil

  @callback register_retention(params :: map()) :: map() | nil

  @callback read_object(s3_key :: String.t()) :: binary() | nil

  @callback delete_object(s3_key :: String.t()) :: :ok | {:error, term()}
end
