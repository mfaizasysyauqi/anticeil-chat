defmodule Anticeil.Features.Auth.Presentation.Validators.AuthRequestValidator do
  @moduledoc "Sanitasi payload autentikasi (kredensial & klaim federated)."

  @spec validate_credentials(map() | nil) :: map()
  def validate_credentials(params) do
    params = params || %{}

    params
    |> Map.put("email", params |> Map.get("email", "") |> to_string() |> String.trim())
    |> Map.put("password", params |> Map.get("password", "") |> to_string())
  end

  @spec validate_federated_claim(map() | nil) :: {:ok, map()} | {:error, :code_required}
  def validate_federated_claim(params) do
    params = params || %{}
    code = params |> Map.get("code", "") |> to_string() |> String.trim()

    if code == "" do
      {:error, :code_required}
    else
      {:ok, Map.put(params, "code", code)}
    end
  end
end
