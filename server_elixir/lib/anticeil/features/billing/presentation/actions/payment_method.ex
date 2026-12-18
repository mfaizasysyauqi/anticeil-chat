defmodule Anticeil.Features.Billing.Presentation.Actions.PaymentMethod do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Features.Billing.Presentation.Actions.Support

  def payment_methods(conn, _params) do
    Support.with_authed(conn, fn user_id, conn ->
      json(conn, Anticeil.Features.Billing.State.load_user_payment_methods(user_id))
    end)
  end

  def create_payment_method(conn, body) do
    body =
      Anticeil.Features.Billing.Presentation.Validators.BillingRequestValidator.validate_payment_method(
        body
      )

    Support.with_authed(conn, fn user_id, conn ->
      type =
        if body["type"] in ["e-wallet", "bank_transfer", "card"],
          do: body["type"],
          else: "e-wallet"

      provider = body["provider"] |> to_string() |> String.trim()

      raw_account =
        (body["accountNumber"] || body["details"] || "") |> to_string() |> String.trim()

      custom_name = body["name"] |> to_string() |> String.trim()

      cond do
        type == "card" ->
          conn
          |> put_status(400)
          |> json(%{
            success: false,
            message:
              "Kartu disimpan aman melalui Midtrans saat pembayaran. Kartu muncul otomatis di sini setelah transaksi kartu pertama berhasil."
          })

        provider == "" and custom_name == "" ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: "Nama atau penyedia metode pembayaran wajib diisi."})

        raw_account == "" ->
          conn
          |> put_status(400)
          |> json(%{
            success: false,
            message: "Nomor akun, VA, e-wallet, atau 4 digit terakhir kartu wajib diisi."
          })

        true ->
          %{details: details, last4: last4} =
            Anticeil.Features.Billing.Gateway.mask_account_details(
              type,
              provider,
              raw_account
            )

          name = if custom_name == "", do: provider || "Metode Pembayaran", else: custom_name
          existing = Anticeil.Features.Billing.State.load_user_payment_methods(user_id)
          is_default = body["isDefault"] == true or existing == []

          new_method = %{
            id: "pm_#{System.system_time(:millisecond)}_#{Support.random_suffix()}",
            name: name,
            type: type,
            provider: if(provider == "", do: nil, else: provider),
            details: details,
            last4: last4,
            isDefault: is_default,
            savedCard: false,
            maskedCard: nil,
            createdAt: Anticeil.Core.Time.now_iso()
          }

          case insert_payment_method(user_id, new_method, is_default) do
            :ok ->
              conn |> put_status(201) |> json(new_method)

            :error ->
              key = "billing_payment_methods_#{user_id}"

              updated =
                if is_default,
                  do: Enum.map(existing, &Map.put(&1, :isDefault, false)),
                  else: existing

              Anticeil.Core.Kv.set(key, [new_method | updated])
              conn |> put_status(201) |> json(new_method)
          end
      end
    end)
  end

  defp insert_payment_method(user_id, method, is_default) do
    if is_default do
      Anticeil.Core.Db.query(
        "UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1",
        [
          user_id
        ]
      )
    end

    case Anticeil.Core.Db.query(
           """
           INSERT INTO anticeil_payment_methods (id, user_id, name, type, provider, details, last4, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           """,
           [
             method.id,
             user_id,
             method.name,
             method.type,
             method.provider,
             method.details,
             method.last4,
             is_default
           ]
         ) do
      {:ok, _} -> :ok
      _ -> :error
    end
  end

  def update_payment_method(conn, %{"id" => id} = body) do
    Support.with_authed(conn, fn user_id, conn ->
      existing = Anticeil.Features.Billing.State.load_user_payment_methods(user_id)
      target = Enum.find(existing, &(&1.id == id))

      if is_nil(target) do
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Metode pembayaran tidak ditemukan."})
      else
        next_name =
          if is_binary(body["name"]) and String.trim(body["name"]) != "",
            do: String.trim(body["name"]),
            else: target.name

        next_details =
          if is_binary(body["details"]) and String.trim(body["details"]) != "",
            do: String.trim(body["details"]),
            else: target.details

        next_default =
          cond do
            body["isDefault"] == true -> true
            body["isDefault"] == false -> false
            true -> target.isDefault
          end

        db_result =
          with {:ok, _} <- maybe_unset_defaults(user_id, next_default) do
            Anticeil.Core.Db.query(
              """
              UPDATE anticeil_payment_methods
              SET name = $3, details = $4, is_default = $5, updated_at = NOW()
              WHERE id = $1 AND user_id = $2
              """,
              [id, user_id, next_name, next_details, next_default]
            )
          end

        case db_result do
          {:ok, _} ->
            :ok

          _ ->
            key = "billing_payment_methods_#{user_id}"

            updated =
              Enum.map(existing, fn p ->
                cond do
                  p.id == id ->
                    %{p | name: next_name, details: next_details, isDefault: next_default}

                  next_default ->
                    %{p | isDefault: false}

                  true ->
                    p
                end
              end)

            Anticeil.Core.Kv.set(key, updated)
        end

        refreshed = Anticeil.Features.Billing.State.load_user_payment_methods(user_id)

        json(
          conn,
          Enum.find(refreshed, &(&1.id == id)) ||
            %{
              target
              | name: next_name,
                details: next_details,
                isDefault: next_default
            }
        )
      end
    end)
  end

  defp maybe_unset_defaults(user_id, true) do
    Anticeil.Core.Db.query(
      "UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1",
      [
        user_id
      ]
    )
  end

  defp maybe_unset_defaults(_user_id, _), do: {:ok, nil}

  def delete_payment_method(conn, %{"id" => id}) do
    Support.with_authed(conn, fn user_id, conn ->
      existing = Anticeil.Features.Billing.State.load_user_payment_methods(user_id)
      target = Enum.find(existing, &(&1.id == id))

      if is_nil(target) do
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Metode pembayaran tidak ditemukan."})
      else
        remaining = Enum.reject(existing, &(&1.id == id))
        promote_id = if target.isDefault and remaining != [], do: hd(remaining).id, else: nil

        case Anticeil.Core.Db.query(
               "DELETE FROM anticeil_payment_methods WHERE id = $1 AND user_id = $2",
               [
                 id,
                 user_id
               ]
             ) do
          {:ok, _} ->
            if promote_id do
              Anticeil.Core.Db.query(
                "UPDATE anticeil_payment_methods SET is_default = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2",
                [promote_id, user_id]
              )
            end

            :ok

          _ ->
            Anticeil.Core.Kv.set(
              "billing_payment_methods_#{user_id}",
              Enum.map(remaining, fn p ->
                if p.id == promote_id, do: %{p | isDefault: true}, else: p
              end)
            )
        end

        json(conn, %{success: true, id: id})
      end
    end)
  end
end
