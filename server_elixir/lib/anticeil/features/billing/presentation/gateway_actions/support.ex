defmodule Anticeil.Features.Billing.Presentation.GatewayActions.Support do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  def resolve_meta_or_reply(conn, body) do
    user_id =
      conn.assigns[:principal]
      |> then(fn principal ->
        if principal, do: to_string(principal["id"] || principal["sub"] || ""), else: ""
      end)

    try do
      Anticeil.Features.Billing.Checkout.resolve_order_pricing_and_meta(user_id, body)
    rescue
      error ->
        message = Exception.message(error)

        status_code =
          cond do
            String.contains?(message, "AUTHENTICATION_REQUIRED") -> 401
            String.contains?(message, "FAMILY_SPENDING_CAP_EXCEEDED") -> 403
            true -> 400
          end

        error_code =
          cond do
            String.contains?(message, "FAMILY_SPENDING_CAP_EXCEEDED") ->
              "FAMILY_SPENDING_CAP_EXCEEDED"

            String.contains?(message, "AUTHENTICATION_REQUIRED") ->
              "AUTHENTICATION_REQUIRED"

            true ->
              message |> String.split(":") |> List.first()
          end

        clean_message =
          String.replace(
            message,
            ~r/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/,
            ""
          )

        conn
        |> put_status(status_code)
        |> json(%{
          error: error_code,
          message:
            if(clean_message == "", do: "Item tidak valid untuk checkout.", else: clean_message)
        })
    end
  end

  def match_order_id(product_description) when is_binary(product_description) do
    case Regex.run(~r/AC-[A-Z0-9-]+|ATC-\d+-[A-Z0-9]+/, product_description) do
      [match] -> match
      _ -> nil
    end
  end

  def match_order_id(_), do: nil

  def constant_time_hex_equal(a, b) when is_binary(a) and is_binary(b) do
    with true <- byte_size(a) == byte_size(b),
         true <- Regex.match?(~r/^[0-9a-f]+$/, a) and Regex.match?(~r/^[0-9a-f]+$/, b) do
      :crypto.hash_equals(a, b)
    else
      _ -> false
    end
  end

  def constant_time_hex_equal(_, _), do: false

  def to_amount(value) when is_number(value), do: value

  def to_amount(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  def to_amount(_), do: 0

  def get_or(map, key, default) do
    cond do
      is_map(map) and Map.has_key?(map, key) -> map[key]
      true -> default
    end
  end

  def stringify(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end
end
