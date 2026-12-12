defmodule Anticeil.Shared.ResponseHelpers do
  @moduledoc """
  Pembentuk respons standar untuk lapisan presentation/data.
  """

  @spec ok(term()) :: {:ok, term()}
  def ok(data \\ nil), do: {:ok, data}

  @spec ok(pos_integer(), term()) :: {:ok, pos_integer(), term()}
  def ok(status, data), do: {:ok, status, data}

  @spec error(pos_integer(), term()) :: {:error, pos_integer(), term()}
  def error(status, payload) when is_integer(status), do: {:error, status, payload}

  @spec error(atom(), term()) :: {:error, atom()}
  def error(reason, _context) when is_atom(reason), do: {:error, reason}

  @spec message_error(String.t(), String.t() | nil) :: map()
  def message_error(message, code \\ nil) do
    base = %{"message" => message}
    if code, do: Map.put(base, "error", code), else: base
  end

  @spec paginated(list(), map()) :: map()
  def paginated(items, meta) when is_list(items) and is_map(meta) do
    %{"data" => items, "meta" => meta}
  end

  @spec success(map()) :: map()
  def success(payload \\ %{}) when is_map(payload), do: Map.put(payload, "success", true)
end
