defmodule Anticeil.Features.Auth.Service.EmailFlow do
  @moduledoc "Alur email autentikasi: verifikasi email, kirim ulang, lupa & reset password."

  alias Anticeil.Core.{Db, Ids}
  alias Anticeil.Features.Auth.Service.{ActionTokens, Mailer, PasswordPolicy, Session}

  def normalize_email(value), do: value |> to_string() |> String.trim() |> String.downcase()

  def verification_enabled?, do: Mailer.configured?()

  def valid_email?(email) do
    is_binary(email) and Regex.match?(~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, email)
  end

  def find_identity(email) do
    case Db.query(~s|SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1|, [
           email
         ]) do
      {:ok, [identity | _]} -> identity
      _ -> nil
    end
  end

  def sign_in(email, password) do
    email = normalize_email(email)
    password = to_string(password)

    if email == "" or password == "" do
      {:error, :missing_credentials}
    else
      case find_identity(email) do
        nil ->
          {:error, :invalid_credentials}

        identity ->
          password_hash = identity["password"]

          valid =
            is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
              Bcrypt.verify_pass(password, password_hash)

          cond do
            identity["verified"] == false ->
              {:error, :email_not_verified}

            valid ->
              {:ok,
               Session.provision_and_issue_session(%{
                 email: identity["email"],
                 firstName: identity["firstName"],
                 lastName: identity["lastName"],
                 imageUrl: identity["imageUrl"],
                 provider: identity["provider"] || "EMAIL"
               })}

            true ->
              {:error, :invalid_credentials}
          end
      end
    end
  end

  def sign_up(params) do
    email = normalize_email(params["email"])
    password = params["password"]
    first_name = params["firstName"] || "User"
    last_name = params["lastName"] || "Anticeil"

    cond do
      not valid_email?(email) ->
        {:error, 400, "Email tidak valid"}

      true ->
        case PasswordPolicy.validate(password) do
          {:error, message} ->
            {:error, 400, message}

          :ok ->
            case find_identity(email) do
              nil -> create_account(email, password, first_name, last_name)
              identity -> existing_account(identity, email)
            end
        end
    end
  end

  def send_verification(identity) do
    token = ActionTokens.issue(identity["id"], ActionTokens.email_verify_type())
    Mailer.send_verification_email(identity["email"], token, identity["firstName"])
  end

  def verify_email(token) do
    case ActionTokens.consume(token, ActionTokens.email_verify_type()) do
      {:ok, row} ->
        Db.query(~s|UPDATE "user_identity" SET verified = TRUE, updated = NOW() WHERE id = $1|, [
          row["identityId"]
        ])

        :ok

      {:error, reason} ->
        {:error, reason}
    end
  end

  def resend_verification(email) do
    if Mailer.configured?() and valid_email?(email) do
      case find_identity(email) do
        %{"verified" => false} = identity -> send_verification(identity)
        _ -> :ok
      end
    end

    :ok
  end

  def request_password_reset(email) do
    if Mailer.configured?() and valid_email?(email) do
      case find_identity(email) do
        nil ->
          :ok

        identity ->
          token = ActionTokens.issue(identity["id"], ActionTokens.password_reset_type())
          Mailer.send_password_reset_email(identity["email"], token, identity["firstName"])
      end
    end

    :ok
  end

  def reset_password(token, password) do
    case PasswordPolicy.validate(password) do
      {:error, _message} ->
        {:error, :weak_password}

      :ok ->
        case ActionTokens.consume(token, ActionTokens.password_reset_type()) do
          {:ok, row} ->
            Db.query(
              ~s|UPDATE "user_identity" SET password = $1, verified = TRUE, "tokenVersion" = $2, updated = NOW() WHERE id = $3|,
              [
                Bcrypt.hash_pwd_salt(password, log_rounds: 10),
                Ids.generate_ap_id(),
                row["identityId"]
              ]
            )

            :ok

          {:error, reason} ->
            {:error, reason}
        end
    end
  end

  defp create_account(email, password, first_name, last_name) do
    password_hash = Bcrypt.hash_pwd_salt(password, log_rounds: 10)

    if verification_enabled?() do
      identity =
        Session.create_pending_identity(%{
          email: email,
          first_name: first_name,
          last_name: last_name,
          password_hash: password_hash
        })

      send_verification(identity)
      {:pending_verification, email}
    else
      {:ok,
       Session.provision_and_issue_session(%{
         email: email,
         firstName: first_name,
         lastName: last_name,
         provider: "EMAIL",
         passwordHash: password_hash
       })}
    end
  end

  defp existing_account(identity, email) do
    if identity["verified"] == false and verification_enabled?() do
      send_verification(identity)
      {:pending_verification, email}
    else
      {:error, 409, "Email sudah terdaftar"}
    end
  end
end
