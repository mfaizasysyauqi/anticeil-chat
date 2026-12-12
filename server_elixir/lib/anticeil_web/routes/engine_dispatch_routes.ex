defmodule AnticeilWeb.Routes.EngineDispatchRoutes do
  @moduledoc "Catch-all terakhir ke dispatcher engine; harus dideklarasikan paling akhir."

  defmacro routes do
    quote do
      scope "/v1", AnticeilWeb do
        pipe_through(:api)

        get("/*rest", EngineDispatchController, :dispatch)
        post("/*rest", EngineDispatchController, :dispatch)
        put("/*rest", EngineDispatchController, :dispatch)
        patch("/*rest", EngineDispatchController, :dispatch)
        delete("/*rest", EngineDispatchController, :dispatch)
      end

      scope "/api/v1", AnticeilWeb do
        pipe_through(:api)

        get("/*rest", EngineDispatchController, :dispatch)
        post("/*rest", EngineDispatchController, :dispatch)
        put("/*rest", EngineDispatchController, :dispatch)
        patch("/*rest", EngineDispatchController, :dispatch)
        delete("/*rest", EngineDispatchController, :dispatch)
      end
    end
  end
end
