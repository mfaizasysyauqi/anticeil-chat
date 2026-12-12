defmodule AnticeilChatApi.Features.Voice.HttpUpstreamError do
  defexception [:message, :status_code, :code]

  @impl true
  def exception(opts) do
    %__MODULE__{
      message: Keyword.get(opts, :message, ""),
      status_code: Keyword.get(opts, :status_code, 500),
      code: Keyword.get(opts, :code, "INTERNAL_ERROR")
    }
  end
end
