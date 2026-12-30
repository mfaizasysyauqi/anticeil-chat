defmodule Anticeil.DbCase do
  use ExUnit.CaseTemplate

  import Plug.Test
  import Plug.Conn, only: [put_req_header: 3]

  using do
    quote do
      import Plug.Test
      import Plug.Conn, only: [put_req_header: 3]
      import Anticeil.DbCase

      alias Anticeil.Repo
      alias Anticeil.Features.Auth.Service
    end
  end

  setup do
    Anticeil.Features.Auth.Service.ensure_core_auth_tables()

    Anticeil.Repo.query!(
      ~s|CREATE TABLE IF NOT EXISTS anticeil_key_value (key TEXT PRIMARY KEY, value TEXT, updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW())|
    )

    Anticeil.Repo.query!(
      ~s|CREATE TABLE IF NOT EXISTS anticeil_user_profiles (user_id VARCHAR(128) PRIMARY KEY, avatar_url TEXT, widgets JSONB)|
    )

    Anticeil.Repo.query!(
      ~s|ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT|
    )

    Anticeil.Repo.query!(
      ~s|ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS widgets JSONB|
    )

    Anticeil.Repo.query!(
      ~s|TRUNCATE "user_identity", "user", "platform", "project", anticeil_key_value, anticeil_username_holds, anticeil_user_profiles CASCADE|
    )

    if :ets.whereis(:anticeil_kv_memory) != :undefined,
      do: :ets.delete_all_objects(:anticeil_kv_memory)

    if :ets.whereis(:anticeil_kv_pending) != :undefined,
      do: :ets.delete_all_objects(:anticeil_kv_pending)

    if :ets.whereis(:anticeil_principal_cache) != :undefined,
      do: :ets.delete_all_objects(:anticeil_principal_cache)

    :ok
  end

  def request(method, path, body \\ nil, token \\ nil) do
    payload = if is_nil(body), do: "", else: Jason.encode!(body)

    conn =
      conn(method, path, payload)
      |> put_req_header("content-type", "application/json")

    conn = if token, do: put_req_header(conn, "authorization", "Bearer " <> token), else: conn

    AnticeilWeb.Endpoint.call(conn, [])
  end

  def sign_up(email, password \\ "secret123") do
    response =
      request(:post, "/v1/authn/sign-up", %{
        "email" => email,
        "password" => password,
        "firstName" => email |> String.split("@") |> List.first(),
        "lastName" => "Tester"
      })

    if response.status != 200 do
      raise "sign-up failed with #{response.status}: #{response.resp_body}"
    end

    Jason.decode!(response.resp_body)
  end

  def json_body(response), do: Jason.decode!(response.resp_body)
end
