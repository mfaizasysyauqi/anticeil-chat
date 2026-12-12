defmodule AnticeilChatApi.Features.Billing.Mayar do
  alias AnticeilChatApi.Config.Env

  def is_configured, do: String.length(Env.mayar_api_key()) > 0

  def create_payment_link(input) do
    api_key = Env.mayar_api_key()
    base_url = Env.mayar_base_url()

    if api_key == "" do
      raise "Mayar API key is not configured"
    end

    response =
      Req.post("#{base_url}/payment/create",
        json: %{
          name: input[:name],
          email: input[:email],
          amount: round(input[:amount]),
          mobile: "080000000000",
          redirectUrl: input[:redirectUrl],
          description: input[:description],
          expiredAt:
            DateTime.utc_now() |> DateTime.add(24 * 60 * 60, :second) |> DateTime.to_iso8601()
        },
        headers: [{"authorization", "Bearer #{api_key}"}],
        retry: false
      )

    case response do
      {:ok, %Req.Response{status: status, body: json}} ->
        data = (is_map(json) && json["data"]) || json
        id = is_map(data) && (data["id"] || data["paymentLinkId"])
        link = is_map(data) && (data["link"] || data["paymentUrl"])

        if status >= 400 or id in [nil, ""] or link in [nil, ""] do
          raise (is_map(json) && (json["messages"] || json["message"])) ||
                  "Gagal membuat link pembayaran Mayar"
        end

        %{id: to_string(id), link: to_string(link)}

      _ ->
        raise "Gagal membuat link pembayaran Mayar"
    end
  end

  def get_payment_status(payment_id) do
    api_key = Env.mayar_api_key()
    base_url = Env.mayar_base_url()

    if api_key == "" do
      raise "Mayar API key is not configured"
    end

    response =
      Req.get("#{base_url}/payment/#{URI.encode_www_form(payment_id)}",
        headers: [{"authorization", "Bearer #{api_key}"}],
        retry: false
      )

    case response do
      {:ok, %Req.Response{body: json}} ->
        data = (is_map(json) && json["data"]) || json
        status = String.downcase(to_string((is_map(data) && data["status"]) || ""))
        %{status: status, isPaid: status in ["paid", "settled", "success"]}

      _ ->
        %{status: "", isPaid: false}
    end
  end

  def verify_webhook_token(conn) do
    expected = Env.mayar_webhook_token()

    incoming =
      (List.first(Plug.Conn.get_req_header(conn, "x-callback-token")) ||
         List.first(Plug.Conn.get_req_header(conn, "x-mayar-token")) ||
         (List.first(Plug.Conn.get_req_header(conn, "authorization")) || "")
         |> String.replace(~r/^Bearer\s+/i, ""))
      |> to_string()
      |> String.trim()

    if expected == "" or incoming == "" do
      false
    else
      byte_size(expected) == byte_size(incoming) and :crypto.hash_equals(expected, incoming)
    end
  end
end
