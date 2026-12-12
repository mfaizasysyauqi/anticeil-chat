defmodule Anticeil.Features.Auth.Data.Repositories.AuthRepository do
  @behaviour Anticeil.Features.Auth.Domain.Repositories.AuthRepository

  alias Anticeil.Features.Auth.Service.{DomainCapture, OAuth, Session, Tables}

  @impl true
  def ensure_core_auth_tables, do: Tables.ensure_core_auth_tables()

  @impl true
  def provision_session(params) do
    {:ok, Session.provision_and_issue_session(params)}
  rescue
    error -> {:error, error}
  end

  @impl true
  def exchange_google_code(code, redirect_uri) do
    {:ok, OAuth.exchange_google_code(code, redirect_uri)}
  rescue
    error -> {:error, error}
  end

  @impl true
  def exchange_github_code(code) do
    {:ok, OAuth.exchange_github_code(code)}
  rescue
    error -> {:error, error}
  end

  @impl true
  def run_domain_capture(user_id, email),
    do: DomainCapture.run_enterprise_domain_capture(user_id, email)
end
