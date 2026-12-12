defmodule AnticeilChatApi.Features.Voice.Ai.Providers do
  alias AnticeilChatApi.Config.Env

  @groq_chat_base "https://api.groq.com/openai/v1"
  @openai_chat_base "https://api.openai.com/v1"
  @openrouter_chat_base "https://openrouter.ai/api/v1"
  @anthropic_api_base "https://api.anthropic.com/v1"

  @provider_default_bases %{
    "groq" => %{
      apiFormat: "openai",
      baseUrl: @groq_chat_base,
      defaultModel: "openai/gpt-oss-120b"
    },
    "gemini" => %{
      apiFormat: "openai",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      defaultModel: "gemini-2.5-flash"
    },
    "claude" => %{
      apiFormat: "anthropic",
      baseUrl: @anthropic_api_base,
      defaultModel: "claude-3-5-sonnet-latest"
    },
    "openai" => %{apiFormat: "openai", baseUrl: @openai_chat_base, defaultModel: "gpt-4o-mini"},
    "openrouter" => %{
      apiFormat: "openai",
      baseUrl: @openrouter_chat_base,
      defaultModel: "openrouter/free"
    },
    "grok" => %{
      apiFormat: "openai",
      baseUrl: "https://api.x.ai/v1",
      defaultModel: "grok-2-latest"
    },
    "deepseek" => %{
      apiFormat: "openai",
      baseUrl: "https://api.deepseek.com/v1",
      defaultModel: "deepseek-chat"
    },
    "kimi" => %{
      apiFormat: "openai",
      baseUrl: "https://api.moonshot.ai/v1",
      defaultModel: "moonshot-v1-8k"
    },
    "zai" => %{
      apiFormat: "openai",
      baseUrl: "https://api.z.ai/api/paas/v4",
      defaultModel: "glm-4-flash"
    },
    "mistral" => %{
      apiFormat: "openai",
      baseUrl: "https://api.mistral.ai/v1",
      defaultModel: "mistral-small-latest"
    },
    "qwen" => %{
      apiFormat: "openai",
      baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
      defaultModel: "qwen-plus"
    },
    "minimax" => %{
      apiFormat: "openai",
      baseUrl: "https://api.minimax.io/v1",
      defaultModel: "MiniMax-Text-01"
    },
    "perplexity" => %{
      apiFormat: "openai",
      baseUrl: "https://api.perplexity.ai",
      defaultModel: "sonar"
    },
    "together" => %{
      apiFormat: "openai",
      baseUrl: "https://api.together.xyz/v1",
      defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo"
    },
    "fireworks" => %{
      apiFormat: "openai",
      baseUrl: "https://api.fireworks.ai/inference/v1",
      defaultModel: "accounts/fireworks/models/llama-v3p3-70b-instruct"
    },
    "cerebras" => %{
      apiFormat: "openai",
      baseUrl: "https://api.cerebras.ai/v1",
      defaultModel: "llama-3.3-70b"
    },
    "sambanova" => %{
      apiFormat: "openai",
      baseUrl: "https://api.sambanova.ai/v1",
      defaultModel: "Meta-Llama-3.3-70B-Instruct"
    },
    "nvidia" => %{
      apiFormat: "openai",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      defaultModel: "meta/llama-3.3-70b-instruct"
    },
    "cohere" => %{
      apiFormat: "openai",
      baseUrl: "https://api.cohere.ai/compatibility/v1",
      defaultModel: "command-r-plus"
    },
    "github" => %{
      apiFormat: "openai",
      baseUrl: "https://models.inference.ai.azure.com",
      defaultModel: "gpt-4o-mini"
    },
    "huggingface" => %{
      apiFormat: "openai",
      baseUrl: "https://router.huggingface.co/v1",
      defaultModel: "Qwen/Qwen2.5-72B-Instruct"
    },
    "ollama" => %{
      apiFormat: "openai",
      baseUrl: "http://localhost:11434/v1",
      defaultModel: "llama3.2"
    },
    "lmstudio" => %{
      apiFormat: "openai",
      baseUrl: "http://localhost:1234/v1",
      defaultModel: "local-model"
    },
    "openai_compatible" => %{
      apiFormat: "openai",
      baseUrl: @openai_chat_base,
      defaultModel: "gpt-4o-mini"
    },
    "anthropic_compatible" => %{
      apiFormat: "anthropic",
      baseUrl: @anthropic_api_base,
      defaultModel: "claude-3-5-sonnet-latest"
    }
  }

  def groq_chat_base, do: @groq_chat_base
  def openai_chat_base, do: @openai_chat_base
  def openrouter_chat_base, do: @openrouter_chat_base
  def anthropic_api_base, do: @anthropic_api_base
  def provider_default_bases, do: @provider_default_bases

  def get_provider_meta(provider) do
    Map.get(@provider_default_bases, provider, @provider_default_bases["openai_compatible"])
  end

  def get_server_fallback_ai_target do
    cond do
      Env.groq_api_key() != "" ->
        %{
          provider: "groq",
          apiFormat: "openai",
          baseUrl: @groq_chat_base,
          apiKey: Env.groq_api_key(),
          model: "openai/gpt-oss-120b"
        }

      Env.openrouter_api_key() != "" ->
        %{
          provider: "openrouter",
          apiFormat: "openai",
          baseUrl: @openrouter_chat_base,
          apiKey: Env.openrouter_api_key(),
          model: Env.openrouter_model()
        }

      Env.openai_api_key() != "" ->
        %{
          provider: "openai",
          apiFormat: "openai",
          baseUrl: @openai_chat_base,
          apiKey: Env.openai_api_key(),
          model: "gpt-4o-mini"
        }

      Env.anthropic_api_key() != "" ->
        %{
          provider: "claude",
          apiFormat: "anthropic",
          baseUrl: @anthropic_api_base,
          apiKey: Env.anthropic_api_key(),
          model: "claude-3-5-sonnet-latest"
        }

      true ->
        nil
    end
  end

  def server_env_key_for_provider(provider) do
    case provider do
      "groq" -> Env.groq_api_key()
      "openai" -> Env.openai_api_key()
      "openrouter" -> Env.openrouter_api_key()
      "claude" -> Env.anthropic_api_key()
      _ -> ""
    end
  end
end
