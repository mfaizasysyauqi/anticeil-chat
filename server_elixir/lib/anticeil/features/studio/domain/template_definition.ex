defmodule Anticeil.Features.Studio.Domain.TemplateDefinition do
  @moduledoc "Validasi dan normalisasi definisi template studio (DAG step)."

  @kinds ~w(agent connector desktop approval render)
  @id_pattern ~r/^[a-z0-9][a-z0-9_-]{0,63}$/

  def kinds, do: @kinds

  def validate(definition) when is_map(definition) do
    with steps when is_list(steps) and steps != [] <- Map.get(definition, "steps"),
         {:ok, steps} <- normalize_steps(steps),
         :ok <- ensure_unique_ids(steps),
         :ok <- ensure_dependencies_exist(steps),
         {:ok, _order} <- execution_order(steps) do
      {:ok, Map.put(definition, "steps", steps)}
    else
      {:error, reason} -> {:error, reason}
      _empty_or_invalid -> {:error, :no_steps}
    end
  end

  def validate(_definition), do: {:error, :invalid_definition}

  def execution_order(steps) when is_list(steps) do
    do_execution_order(steps, MapSet.new(), [])
  end

  defp do_execution_order([], _done, order), do: {:ok, Enum.reverse(order)}

  defp do_execution_order(remaining, done, order) do
    case Enum.find(remaining, fn step ->
           Enum.all?(step["dependsOn"] || [], &MapSet.member?(done, &1))
         end) do
      nil ->
        {:error, :cycle}

      step ->
        do_execution_order(
          List.delete(remaining, step),
          MapSet.put(done, step["id"]),
          [step["id"] | order]
        )
    end
  end

  defp normalize_steps(steps) do
    steps
    |> Enum.reduce_while({:ok, []}, fn step, {:ok, acc} ->
      case normalize_step(step) do
        {:ok, normalized} -> {:cont, {:ok, [normalized | acc]}}
        {:error, reason} -> {:halt, {:error, reason}}
      end
    end)
    |> case do
      {:ok, list} -> {:ok, Enum.reverse(list)}
      error -> error
    end
  end

  defp normalize_step(step) when is_map(step) do
    id = step |> Map.get("id", "") |> to_string() |> String.trim()
    kind = step |> Map.get("kind", "") |> to_string() |> String.trim()
    depends_on = step["dependsOn"]

    cond do
      not Regex.match?(@id_pattern, id) ->
        {:error, {:invalid_step_id, id}}

      kind not in @kinds ->
        {:error, {:invalid_step_kind, kind}}

      depends_on != nil and
          not (is_list(depends_on) and Enum.all?(depends_on, &is_binary/1)) ->
        {:error, {:invalid_depends_on, id}}

      true ->
        {:ok,
         step
         |> Map.put("id", id)
         |> Map.put("kind", kind)
         |> Map.put("dependsOn", depends_on || [])}
    end
  end

  defp normalize_step(_step), do: {:error, :invalid_step}

  defp ensure_unique_ids(steps) do
    ids = Enum.map(steps, & &1["id"])

    if length(ids) == length(Enum.uniq(ids)) do
      :ok
    else
      {:error, :duplicate_step_id}
    end
  end

  defp ensure_dependencies_exist(steps) do
    ids = MapSet.new(Enum.map(steps, & &1["id"]))

    case Enum.find(steps, fn step ->
           Enum.any?(step["dependsOn"], &(not MapSet.member?(ids, &1)))
         end) do
      nil -> :ok
      step -> {:error, {:unknown_dependency, step["id"]}}
    end
  end
end
