defmodule Anticeil.Shared.Pagination do
  @moduledoc """
  Helper pagination berbasis halaman untuk query dan respons API.
  Murni Elixir (tanpa Ecto/Phoenix/Plug).
  """

  @default_limit 20
  @max_limit 200

  @type t :: %{page: pos_integer(), limit: pos_integer(), offset: non_neg_integer()}

  @type meta :: %{
          page: pos_integer(),
          limit: pos_integer(),
          total: non_neg_integer(),
          total_pages: non_neg_integer(),
          has_next: boolean(),
          has_prev: boolean()
        }

  @spec parse(map() | keyword(), keyword()) :: t()
  def parse(params, opts \\ []) do
    params = params_map(params)
    default_limit = Keyword.get(opts, :default_limit, @default_limit)
    max_limit = Keyword.get(opts, :max_limit, @max_limit)
    page = params |> fetch("page") |> to_int(1) |> max(1)
    limit = params |> fetch("limit") |> to_int(default_limit) |> max(1) |> min(max_limit)
    %{page: page, limit: limit, offset: (page - 1) * limit}
  end

  @spec meta(pos_integer(), pos_integer(), non_neg_integer()) :: meta()
  def meta(page, limit, total) do
    total = max(to_int(total, 0), 0)
    total_pages = if limit > 0, do: ceil(total / limit), else: 0

    %{
      page: page,
      limit: limit,
      total: total,
      total_pages: total_pages,
      has_next: page < total_pages,
      has_prev: page > 1
    }
  end

  @spec paginate(list(), t()) :: %{items: list(), meta: meta()}
  def paginate(list, %{page: page, limit: limit}) when is_list(list) do
    items = Enum.slice(list, (page - 1) * limit, limit)
    %{items: items, meta: meta(page, limit, length(list))}
  end

  @spec cursor_next(list(), non_neg_integer()) :: %{items: list(), next_cursor: String.t() | nil}
  def cursor_next(list, offset \\ 0) when is_list(list) do
    next_cursor =
      if offset + @default_limit < length(list), do: Integer.to_string(offset + @default_limit)

    %{items: Enum.slice(list, offset, @default_limit), next_cursor: next_cursor}
  end

  defp params_map(params) when is_list(params), do: Map.new(params)
  defp params_map(params) when is_map(params), do: params
  defp params_map(_), do: %{}

  defp fetch(map, key) when is_map(map), do: map[key]
  defp fetch(_, _), do: nil

  defp to_int(value, _default) when is_integer(value), do: value

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default
end
