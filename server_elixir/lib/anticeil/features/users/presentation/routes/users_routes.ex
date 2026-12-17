defmodule Anticeil.Features.Users.Presentation.Routes.UsersRoutes do
  @moduledoc "Route pengguna; dipakai dalam scope prefix /users."

  defmacro routes do
    quote do
      get("/me", UsersController, :me)
      get("/me/bootstrap", UsersController, :bootstrap)
      get("/", UsersController, :index)
      get("/username-availability", UsersController, :username_availability)
      patch("/me/username", UsersController, :update_username)
      post("/me/username", UsersController, :update_username)
      patch("/me/display-name", UsersController, :update_display_name)
      post("/me/display-name", UsersController, :update_display_name)
      post("/me/password", UsersController, :update_password)
      patch("/me/email", UsersController, :update_email)
      post("/me/email", UsersController, :update_email)
      post("/me/disable", UsersController, :disable)
      delete("/me", UsersController, :delete_me)
    end
  end
end
