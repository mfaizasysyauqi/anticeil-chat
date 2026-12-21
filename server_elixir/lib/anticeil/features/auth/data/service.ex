defmodule Anticeil.Features.Auth.Service do
  alias Anticeil.Features.Auth.Service.{DomainCapture, OAuth, Session, Tables}

  def ensure_core_auth_tables, do: Tables.ensure_core_auth_tables()

  def resolve_unique_username(email, preferred \\ nil),
    do: Session.resolve_unique_username(email, preferred)

  def provision_and_issue_session(params), do: Session.provision_and_issue_session(params)

  def run_enterprise_domain_capture(user_id, email),
    do: DomainCapture.run_enterprise_domain_capture(user_id, email)

  def exchange_google_code(code, redirect_uri \\ nil),
    do: OAuth.exchange_google_code(code, redirect_uri)

  def exchange_github_code(code), do: OAuth.exchange_github_code(code)

  def exchange_microsoft_code(code, redirect_uri \\ nil),
    do: OAuth.exchange_microsoft_code(code, redirect_uri)

  def exchange_okta_code(code, redirect_uri \\ nil),
    do: OAuth.exchange_okta_code(code, redirect_uri)
end
