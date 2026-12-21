defmodule Anticeil.Features.Auth.Service.ActionTokens do
  @moduledoc "Token sekali pakai untuk verifikasi email dan reset password (disimpan sebagai hash)."

  alias Anticeil.Core.{Db, Hash, Ids}

  @email_verify "EMAIL_VERIFY"
  @password_reset "PASSWORD_RESET"

  @ttl_seconds %{@email_verify => 24 * 60 * 60, @password_reset => 60 * 60}

  def email_verify_type, do: @email_verify
  def password_reset_type, do: @password_reset

  def issue(identity_id, type) when is_binary(identity_id) and is_binary(type) do
    Anticeil.Features.Auth.Service.Tables.ensure_core_auth_tables()
    delete_active(identity_id, type)

    raw = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    expires_at = DateTime.utc_now() |> DateTime.add(ttl(type), :second)

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO "auth_action_token" (id, "identityId", type, "tokenHash", "expiresAt") VALUES ($1, $2, $3, $4, $5)|,
        [Ids.generate_ap_id(), identity_id, type, Hash.sha256_hex(raw), expires_at]
      )

    raw
  end

  def consume(raw, type) when is_binary(raw) and is_binary(type) do
    Anticeil.Features.Auth.Service.Tables.ensure_core_auth_tables()

    case Db.query(
           ~s|UPDATE "auth_action_token" SET "usedAt" = NOW() WHERE "tokenHash" = $1 AND type = $2 AND "usedAt" IS NULL AND "expiresAt" > NOW() RETURNING *|,
           [Hash.sha256_hex(String.trim(raw)), type]
         ) do
      {:ok, [row | _]} -> {:ok, row}
      _ -> {:error, :invalid_token}
    end
  end

  defp delete_active(identity_id, type) do
    Db.query(
      ~s|DELETE FROM "auth_action_token" WHERE "identityId" = $1 AND type = $2 AND "usedAt" IS NULL|,
      [identity_id, type]
    )

    :ok
  end

  defp ttl(type), do: Map.get(@ttl_seconds, type, 60 * 60)
end
