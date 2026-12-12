defmodule AnticeilChatApiWeb.Helpers do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  def principal_user_id(nil), do: ""
  def principal_user_id(principal), do: to_string(principal["id"] || principal["sub"] || "")

  def require_auth_user_id(conn) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id == "" or user_id in ["me", "default-user"] do
      conn = conn |> put_status(401) |> json(%{ok: false, message: "Authentication required"})
      {:error, conn}
    else
      {:ok, user_id, conn}
    end
  end
end
