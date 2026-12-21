defmodule Anticeil.Features.Auth.Service.QrFlow do
  @moduledoc "Sesi hasil otorisasi QR: menerbitkan token bagi pengguna yang memindai kode."

  alias Anticeil.Core.{Jwt, Users}
  alias Anticeil.Features.Auth.Service.Session

  def issue_session(user_id, principal) do
    profile = Users.get_db_user_profile(user_id)

    if profile && profile.email do
      session =
        Session.provision_and_issue_session(%{
          email: profile.email,
          firstName: profile.name || "User",
          lastName: "",
          imageUrl: nil,
          provider: "QR_AUTH"
        })

      {session["token"], session}
    else
      display_name =
        principal["name"] || principal["firstName"] ||
          String.split(to_string(principal["email"] || ""), "@") |> List.first() ||
          "Pengguna Anticeil"

      platform_id = get_in(principal, ["platform", "id"]) || principal["platformId"]
      project_id = Users.get_personal_project_id(platform_id)

      token =
        Jwt.sign(%{
          "id" => user_id,
          "type" => principal["type"] || "USER",
          "email" => principal["email"] || "#{user_id}@anticeil.local",
          "name" => display_name,
          "platform" => principal["platform"],
          "projectId" => if(project_id, do: project_id, else: nil),
          "tokenVersion" => principal["tokenVersion"]
        })

      user = %{
        "id" => user_id,
        "email" => principal["email"] || "#{user_id}@anticeil.local",
        "firstName" => principal["firstName"] || display_name,
        "lastName" => principal["lastName"] || "",
        "name" => display_name,
        "imageUrl" => principal["imageUrl"] || nil,
        "token" => token
      }

      {token, user}
    end
  end

  def parse_expiry_ms(value), do: Anticeil.Core.Time.parse_ms(value)
end
