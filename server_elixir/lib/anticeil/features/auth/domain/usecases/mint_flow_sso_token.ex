defmodule Anticeil.Features.Auth.Domain.UseCases.MintFlowSsoToken do
  @moduledoc """
  Menerbitkan token SSO berumur pendek untuk Anticeil Flow dengan payload
  `Principal` yang sama seperti yang diverifikasi Flow (`id`, `type`,
  `platform.id`, `projectId`, `tokenVersion`), ditandatangani `AP_JWT_SECRET`.
  """

  alias Anticeil.Core.Jwt

  @ttl_seconds 300

  def execute(principal) when is_map(principal) do
    user_id = to_string(principal["id"] || principal["sub"] || "")
    platform_id = get_in(principal, ["platform", "id"]) || principal["platformId"]

    cond do
      user_id == "" ->
        {:error, :user_required}

      platform_id in [nil, ""] ->
        {:error, :platform_required}

      true ->
        token =
          Jwt.sign(
            %{
              "id" => user_id,
              "type" => principal["type"] || "USER",
              "platform" => %{"id" => platform_id},
              "projectId" => principal["projectId"],
              "tokenVersion" => principal["tokenVersion"],
              "email" => principal["email"]
            },
            @ttl_seconds
          )

        {:ok, %{token: token, expiresIn: @ttl_seconds}}
    end
  end

  def execute(_principal), do: {:error, :user_required}
end
