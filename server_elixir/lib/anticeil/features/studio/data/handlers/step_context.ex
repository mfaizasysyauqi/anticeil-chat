defmodule Anticeil.Features.Studio.Handlers.StepContext do
  @moduledoc "Akses nilai dari konteks eksekusi step (input run dan output upstream)."

  def upstream_value(context, step_id, key) do
    if step_id in [nil, ""] do
      nil
    else
      output = get_in(context, ["upstream", step_id])

      cond do
        not is_map(output) -> nil
        key in [nil, ""] -> output |> Map.values() |> Enum.find(&is_binary/1)
        true -> output[key]
      end
    end
  end

  def input_value(context, key), do: get_in(context, ["input", key])

  def log(context, message, level \\ "info") do
    case context["step"] do
      step when is_map(step) ->
        Anticeil.Features.Studio.StepLogs.append(step, message, level)

      _ ->
        :ok
    end
  end
end
