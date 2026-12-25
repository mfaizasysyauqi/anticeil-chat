defmodule Anticeil.Features.Auth.MintFlowSsoTokenTest do
  use ExUnit.Case, async: true

  alias Anticeil.Core.Jwt
  alias Anticeil.Features.Auth.Domain.UseCases.MintFlowSsoToken

  @principal %{
    "id" => "user_1",
    "type" => "USER",
    "email" => "user@anticeil.com",
    "platform" => %{"id" => "platform_1"},
    "projectId" => "project_1",
    "tokenVersion" => "v1"
  }

  test "menerbitkan token Principal berumur pendek yang bisa diverifikasi" do
    assert {:ok, %{token: token, expiresIn: 300}} = MintFlowSsoToken.execute(@principal)

    assert %{} = claims = Jwt.verify(token)

    assert claims["id"] == "user_1"
    assert claims["sub"] == "user_1"
    assert claims["aud"] == "anticeil-flow"
    assert is_binary(claims["jti"]) and claims["jti"] != ""
    assert claims["type"] == "USER"
    assert claims["platform"] == %{"id" => "platform_1"}
    assert claims["projectId"] == "project_1"
    assert claims["tokenVersion"] == "v1"
    assert claims["iss"] == "activepieces"
    assert claims["exp"] - claims["iat"] == 300
  end

  test "menolak principal tanpa id atau platform" do
    assert {:error, :user_required} = MintFlowSsoToken.execute(%{"platform" => %{"id" => "p"}})

    assert {:error, :platform_required} =
             MintFlowSsoToken.execute(%{"id" => "user_1"})

    assert {:error, :user_required} = MintFlowSsoToken.execute(nil)
  end
end
