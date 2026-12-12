defmodule AnticeilChatApi.Features.Chat.Translation.EntitlementError do
  defexception [:message, :status_code, :code, :details]

  @impl true
  def exception(opts) do
    %__MODULE__{
      message: Keyword.get(opts, :message, ""),
      status_code: Keyword.get(opts, :status_code, 403),
      code: Keyword.get(opts, :code, "TRANSLATION_NOT_ALLOWED"),
      details: Keyword.get(opts, :details, %{})
    }
  end
end
