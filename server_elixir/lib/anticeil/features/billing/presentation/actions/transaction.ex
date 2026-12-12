defmodule Anticeil.Features.Billing.Presentation.Actions.Transaction do
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Features.Billing.Presentation.Actions.Support

  def transactions(conn, params) do
    Support.with_authed(conn, fn user_id, conn ->
      list = Anticeil.Features.Billing.State.load_user_transactions(user_id)
      category = (params["category"] || "all") |> String.downcase()
      search = (params["search"] || "") |> String.trim() |> String.downcase()

      filtered =
        Enum.filter(list, fn tx ->
          category_ok = category == "all" or tx.category == category

          search_ok =
            if search == "" do
              true
            else
              hay =
                "#{tx.id} #{tx.description} #{tx.paymentMethod} #{tx.gateway} #{tx.invoiceNumber}"
                |> String.downcase()

              String.contains?(hay, search)
            end

          category_ok and search_ok
        end)

      json(conn, filtered)
    end)
  end
end
