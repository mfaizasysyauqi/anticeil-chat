defmodule Anticeil.Features.Auth.AuthCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Auth.Data.Repositories.AuthRepository
  alias Anticeil.Features.Auth.Domain.Entities.IssuedSession
  alias Anticeil.Features.Auth.Domain.UseCases.ProvisionSession

  test "issued session entity maps round trip" do
    entity =
      IssuedSession.from_map(%{
        "id" => "u1",
        "email" => "a@b.c",
        "token" => "jwt",
        "platformId" => "p1"
      })

    assert entity.id == "u1"
    assert entity.email == "a@b.c"

    map = IssuedSession.to_map(entity)
    assert map["email"] == "a@b.c"
    assert map["token"] == "jwt"
    assert map["platformId"] == "p1"
  end

  test "provision session usecase validates email and issues a session" do
    assert {:error, :invalid_email} = ProvisionSession.execute(%{"email" => "nope"})

    assert {:ok, session} =
             ProvisionSession.execute(%{
               "email" => "auth-clean@example.com",
               "firstName" => "Auth",
               "lastName" => "Clean",
               "provider" => "EMAIL"
             })

    assert session.email == "auth-clean@example.com"
    assert session.platformId != nil
    assert is_binary(session.token)
  end

  test "auth data repository implements the behaviour" do
    assert :ok = AuthRepository.ensure_core_auth_tables()
    assert is_list(AuthRepository.run_domain_capture(nil, nil))
  end
end
