defmodule AnticeilChatApiWeb.CommunityAiController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Billing.{Dew, Plans}
  alias AnticeilChatApi.Features.Community.AiCredits

  def ai_credits(conn, _params) do
    with_user(conn, fn user_id, conn ->
      today = AiCredits.today_key()
      plan = Plans.get_effective_user_plan(user_id)
      max_daily_credits = Plans.get_daily_ai_credits_limit_for_plan(plan)
      is_unlimited = plan == "royal_enterprise"
      pro_models_unlocked = Plans.has_pro_ai_model_access(plan)
      saved = Kv.get("ai_credits_#{user_id}", %{"dateKey" => today, "used" => 0})
      saved = if is_map(saved), do: saved, else: %{}
      used_today = if saved["dateKey"] == today, do: to_int(saved["used"]), else: 0
      bal = Dew.load_user_dew_balance(user_id)

      json(conn, %{
        plan: plan,
        dateKey: today,
        usedToday: used_today,
        maxDailyCredits: max_daily_credits,
        remainingCredits:
          if(is_unlimited, do: 999_999, else: max(0, max_daily_credits - used_today)),
        isUnlimited: is_unlimited,
        proModelsUnlocked: pro_models_unlocked,
        dewBalance: bal.paidDew,
        seasonalDew: bal.seasonalDew,
        totalDew: bal.dew,
        seasonKey: bal.seasonKey,
        seasonLabel: bal.seasonLabel,
        seasonEndsAt: bal.seasonEndsAt
      })
    end)
  end

  def consume_credits(conn, body) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id in ["", "default-user"] do
      conn |> put_status(401) |> json(%{error: "Unauthorized"})
    else
      raw_amount = to_number(body["amount"])
      amount = if is_number(raw_amount), do: raw_amount |> floor() |> max(1) |> min(100), else: 1

      model_id = if is_binary(body["modelId"]), do: body["modelId"], else: ""

      result =
        AiCredits.consume_ai_credits(%{
          userId: user_id,
          amount: amount,
          modelId: model_id,
          usingOwnApiKey: body["usingOwnApiKey"] == true
        })

      case result do
        {:ok, payload} -> conn |> put_status(200) |> json(payload)
        {:error, status, payload} -> conn |> put_status(status) |> json(payload)
      end
    end
  end

  def atlas_chat(conn, body) do
    with_user(conn, fn user_id, conn ->
      model_id = body["model"] |> to_string() |> String.trim()
      messages = if is_list(body["messages"]), do: body["messages"], else: []

      cond do
        model_id == "" ->
          conn
          |> put_status(400)
          |> json(%{error: "MODEL_REQUIRED", message: "Model AI wajib dipilih."})

        messages == [] ->
          conn
          |> put_status(400)
          |> json(%{error: "MESSAGES_REQUIRED", message: "Pesan tidak boleh kosong."})

        Env.omniroute_api_key() == "" ->
          conn
          |> put_status(503)
          |> json(%{
            error: "AI_NOT_CONFIGURED",
            message: "Layanan AI belum dikonfigurasi oleh admin."
          })

        true ->
          case AiCredits.consume_ai_credits(%{
                 userId: user_id,
                 amount: 1,
                 modelId: model_id,
                 usingOwnApiKey: false
               }) do
            {:error, status, payload} ->
              conn |> put_status(status) |> json(payload)

            {:ok, _credit} ->
              tools = if is_list(body["tools"]), do: body["tools"], else: nil

              temperature =
                if is_number(body["temperature"]),
                  do: body["temperature"] |> max(0) |> min(2),
                  else: 0.2

              upstream_body =
                %{
                  model: model_id,
                  messages: messages,
                  temperature: temperature
                }
                |> then(fn map ->
                  if tools && tools != [],
                    do:
                      map
                      |> Map.put(:tools, tools)
                      |> Map.put(:tool_choice, body["tool_choice"] || "auto"),
                    else: map
                end)

              case Req.post("#{Env.omniroute_base_url()}/chat/completions",
                     json: upstream_body,
                     headers: [
                       {"authorization", "Bearer #{Env.omniroute_api_key()}"},
                       {"http-referer", Env.frontend_url()},
                       {"x-title", "Anticeil Atlas Agent"}
                     ],
                     decode_body: false,
                     receive_timeout: 120_000,
                     retry: false
                   ) do
                {:ok, %{status: status, body: response_body}} ->
                  conn
                  |> put_resp_content_type("application/json")
                  |> send_resp(status, response_body)

                _ ->
                  conn
                  |> put_status(502)
                  |> json(%{
                    error: "AI_UPSTREAM_UNREACHABLE",
                    message: "Gagal menghubungi layanan AI."
                  })
              end
          end
      end
    end)
  end

  def get_workspace(conn, _params) do
    with_user(conn, fn user_id, conn ->
      json(
        conn,
        Kv.get("atlas_workspace_#{user_id}", %{
          "projects" => [],
          "enabledSkills" => [],
          "pinnedProjects" => %{},
          "sessionProjects" => %{}
        })
      )
    end)
  end

  def put_workspace(conn, body) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id in ["", "default-user"] do
      conn |> put_status(401) |> json(%{error: "Unauthorized"})
    else
      current = Kv.get("atlas_workspace_#{user_id}", %{})
      current = if is_map(current), do: current, else: %{}

      next = %{
        "projects" =>
          if(is_list(body["projects"]), do: body["projects"], else: current["projects"] || []),
        "enabledSkills" =>
          if(is_list(body["enabledSkills"]),
            do: body["enabledSkills"],
            else: current["enabledSkills"] || []
          ),
        "pinnedProjects" =>
          if(is_map(body["pinnedProjects"]),
            do: body["pinnedProjects"],
            else: current["pinnedProjects"] || %{}
          ),
        "sessionProjects" =>
          if(is_map(body["sessionProjects"]),
            do: body["sessionProjects"],
            else: current["sessionProjects"] || %{}
          ),
        "updatedAt" => AnticeilChatApi.Core.Time.now_iso()
      }

      Kv.set("atlas_workspace_#{user_id}", next)
      json(conn, Map.put(next, "success", true))
    end
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value),
    do:
      (case Integer.parse(value) do
         {int, _} -> int
         :error -> 0
       end)

  defp to_int(_), do: 0

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil
end
