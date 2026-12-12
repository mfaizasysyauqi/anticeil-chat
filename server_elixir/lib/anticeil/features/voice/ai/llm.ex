defmodule AnticeilChatApi.Features.Voice.Ai.Llm do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Features.Voice.Ai.{Endpoint, Providers}
  alias AnticeilChatApi.Features.Voice.HttpUpstreamError

  def call_server_llm(params) do
    provider =
      case params[:provider] |> to_string() |> String.trim() do
        "" -> "groq"
        value -> value
      end

    provider_meta = Providers.get_provider_meta(provider)
    server_key = Providers.server_env_key_for_provider(provider)
    client_key = params[:apiKey] |> to_string() |> String.trim()
    effective_key = if client_key != "", do: client_key, else: server_key
    using_server_key = client_key == ""
    key_optional = provider in ["ollama", "lmstudio", "openai_compatible"]
    fallback_target = Providers.get_server_fallback_ai_target()
    raw_base_url = params[:baseUrl] |> to_string() |> String.trim()

    if effective_key == "" and not key_optional do
      if fallback_target == nil do
        raise HttpUpstreamError,
          status_code: 400,
          code: "AI_KEY_MISSING",
          message:
            "API Key untuk #{provider} belum dikonfigurasi. Isi API Key di Pengaturan AI Atlas."
      end

      clean_base = String.replace(raw_base_url, ~r/\/+$/, "")

      if clean_base != "" and clean_base != fallback_target.baseUrl do
        raise HttpUpstreamError,
          status_code: 400,
          code: "CUSTOM_BASE_URL_REQUIRES_CLIENT_KEY",
          message: "Custom baseUrl tidak diizinkan menggunakan API Key server."
      end

      call_single_llm_target(
        fallback_target
        |> Map.merge(%{
          systemPrompt: params[:systemPrompt],
          messages: normalize_messages(params[:messages]),
          temperature: params[:temperature] || 0.2,
          maxTokens: params[:maxTokens] || 1024
        })
      )
    else
      safe_base_url =
        Endpoint.resolve_safe_ai_endpoint_base(
          params[:baseUrl],
          provider_meta.baseUrl,
          using_server_key
        )

      resolved_model =
        case params[:model] |> to_string() |> String.trim() do
          "" -> provider_meta.defaultModel
          model -> model
        end

      resolved_model =
        if provider == "groq" and resolved_model == "llama-3.3-70b-versatile",
          do: "openai/gpt-oss-120b",
          else: resolved_model

      target = %{
        apiFormat: provider_meta.apiFormat,
        provider: provider,
        baseUrl: safe_base_url,
        apiKey: effective_key,
        model: resolved_model,
        systemPrompt: params[:systemPrompt],
        messages: normalize_messages(params[:messages]),
        temperature: params[:temperature] || 0.2,
        maxTokens: params[:maxTokens] || 1024
      }

      try do
        call_single_llm_target(target)
      rescue
        error ->
          treat_as_custom =
            case params[:isCustomKey] do
              nil -> client_key != "" or raw_base_url != ""
              value -> value
            end

          if fallback_target != nil and fallback_target.provider != provider and
               not treat_as_custom do
            call_single_llm_target(
              fallback_target
              |> Map.merge(%{
                systemPrompt: params[:systemPrompt],
                messages: normalize_messages(params[:messages]),
                temperature: params[:temperature] || 0.2,
                maxTokens: params[:maxTokens] || 1024
              })
            )
          else
            reraise error, __STACKTRACE__
          end
      end
    end
  end

  defp call_single_llm_target(%{apiFormat: "anthropic"} = target) do
    clean_base = target.baseUrl |> String.trim() |> String.replace(~r/\/+$/, "")

    response =
      Req.post("#{clean_base}/messages",
        json: %{
          model: target.model,
          max_tokens: target.maxTokens,
          system: target.systemPrompt,
          messages: target.messages,
          temperature: target.temperature
        },
        headers: [
          {"x-api-key", target.apiKey},
          {"anthropic-version", "2023-06-01"}
        ],
        receive_timeout: 30_000,
        retry: false
      )

    case response do
      {:ok, %Req.Response{status: status, body: json}} ->
        if status >= 400 do
          raise HttpUpstreamError,
            status_code: if(status < 500, do: status, else: 502),
            code: "AI_UPSTREAM_ERROR",
            message:
              get_in(json, ["error", "message"]) ||
                "Gagal menghubungi #{target.provider} (HTTP #{status})."
        end

        text =
          if(is_map(json) and is_list(json["content"]), do: json["content"], else: [])
          |> Enum.filter(&(is_map(&1) and &1["type"] == "text" and &1["text"] != nil))
          |> Enum.map(&to_string(&1["text"]))
          |> Enum.join("\n")
          |> String.trim()

        if text == "" do
          raise HttpUpstreamError,
            status_code: 502,
            code: "AI_EMPTY_RESPONSE",
            message: "Model AI tidak mengembalikan teks jawaban."
        end

        text

      {:error, error} ->
        raise network_error(error, target.provider)
    end
  end

  defp call_single_llm_target(target) do
    clean_base = target.baseUrl |> String.trim() |> String.replace(~r/\/+$/, "")

    headers =
      []
      |> then(fn h ->
        if target.apiKey != "", do: h ++ [{"authorization", "Bearer #{target.apiKey}"}], else: h
      end)
      |> then(fn h ->
        if target.provider == "openrouter" do
          h ++
            [
              {"http-referer", Env.frontend_url()},
              {"x-title", "Anticeil Atlas Voice"}
            ]
        else
          h
        end
      end)

    messages =
      [%{"role" => "system", "content" => target.systemPrompt} | target.messages]

    response =
      Req.post("#{clean_base}/chat/completions",
        json: %{
          model: target.model,
          messages: messages,
          temperature: target.temperature,
          max_tokens: target.maxTokens
        },
        headers: headers,
        receive_timeout: 30_000,
        retry: false
      )

    case response do
      {:ok, %Req.Response{status: status, body: json}} ->
        if status >= 400 do
          raise HttpUpstreamError,
            status_code: if(status < 500, do: status, else: 502),
            code: "AI_UPSTREAM_ERROR",
            message:
              get_in(json, ["error", "message"]) ||
                "Gagal menghubungi #{target.provider} (HTTP #{status})."
        end

        text =
          if(is_map(json),
            do: get_in(json, ["choices", Access.at(0), "message", "content"]),
            else: nil
          )
          |> to_string()
          |> String.trim()

        if text == "" do
          raise HttpUpstreamError,
            status_code: 502,
            code: "AI_EMPTY_RESPONSE",
            message: "Model AI tidak mengembalikan teks jawaban."
        end

        text

      {:error, error} ->
        raise network_error(error, target.provider)
    end
  end

  defp network_error(error, provider) do
    message = Exception.message(error)

    if String.contains?(String.downcase(message), "timeout") do
      %HttpUpstreamError{
        status_code: 504,
        code: "AI_TIMEOUT",
        message: "Permintaan AI timeout setelah 30 detik."
      }
    else
      %HttpUpstreamError{
        status_code: 502,
        code: "AI_NETWORK_ERROR",
        message: "Koneksi jaringan ke #{provider} gagal: #{message}"
      }
    end
  end

  defp normalize_messages(messages) when is_list(messages) do
    Enum.map(messages, fn message ->
      %{
        "role" => to_string(message[:role] || message["role"] || "user"),
        "content" => to_string(message[:content] || message["content"] || "")
      }
    end)
  end

  defp normalize_messages(_), do: []
end
