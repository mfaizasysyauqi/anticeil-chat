defmodule Anticeil.Features.Community.Engine.RouteRegistry.Matcher do
  alias Anticeil.Features.Community.Engine.RouteRegistry.Routes

  @engine_prefixes ["community", "messages", "colony"]

  def match(method, segments) when is_list(segments) do
    method = method |> to_string() |> String.downcase()
    candidates = candidate_segments(segments)

    Enum.find_value(Routes.routes(), fn {route_method, pattern, handler} ->
      if to_string(route_method) == method do
        Enum.find_value(candidates, fn candidate ->
          case match_segments(pattern, candidate, %{}) do
            {:ok, params} -> {handler, params}
            :error -> nil
          end
        end)
      end
    end)
  end

  defp candidate_segments(segments) do
    stripped =
      case segments do
        [first | rest] -> if first in @engine_prefixes, do: [rest], else: []
        [] -> []
      end

    [segments | stripped]
    |> Enum.uniq()
    |> Enum.flat_map(fn candidate ->
      case candidate do
        ["colonies" | rest] -> [candidate, ["hubs" | rest]]
        ["hubs" | rest] -> [candidate, ["colonies" | rest]]
        _ -> [candidate]
      end
    end)
    |> Enum.uniq()
  end

  defp match_segments([], [], params), do: {:ok, params}

  defp match_segments([segment | rest_pattern], [segment | rest_path], params) do
    match_segments(rest_pattern, rest_path, params)
  end

  defp match_segments([param | rest_pattern], [value | rest_path], params) do
    if String.starts_with?(param, ":") do
      match_segments(
        rest_pattern,
        rest_path,
        Map.put(params, String.trim_leading(param, ":"), value)
      )
    else
      :error
    end
  end

  defp match_segments(_, _, _), do: :error
end
