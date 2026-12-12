defmodule Anticeil.Features.Users.UsersCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Users.Data.Repositories.UsersRepository
  alias Anticeil.Features.Users.Domain.Entities.UserAccount
  alias Anticeil.Features.Users.Domain.UseCases.GetUserAccount

  test "user account entity maps round trip" do
    entity =
      UserAccount.new(%{
        "id" => "u1",
        "email" => "a@b.c",
        "firstName" => "A",
        "platformRole" => "ADMIN"
      })

    assert entity.id == "u1"
    assert entity.platform_role == "ADMIN"

    map = UserAccount.to_map(entity)
    assert map["email"] == "a@b.c"
    assert map["platformRole"] == "ADMIN"
  end

  test "get user account usecase returns an entity or not_found" do
    user = sign_up("users-ca@example.com")

    assert {:ok, account} = GetUserAccount.execute(user["id"])
    assert account.email == "users-ca@example.com"

    assert {:error, :not_found} = GetUserAccount.execute("user_tidak_ada_xyz")
  end

  test "users data repository implements the behaviour" do
    user = sign_up("users-ca-repo@example.com")
    profile = UsersRepository.get_profile(user["id"])
    assert profile.email == "users-ca-repo@example.com"
  end
end
