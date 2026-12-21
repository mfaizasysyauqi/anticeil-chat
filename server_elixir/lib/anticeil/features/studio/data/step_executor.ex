defmodule Anticeil.Features.Studio.StepExecutor do
  @moduledoc "Dispatch eksekusi step studio ke handler berdasarkan kind dan action."

  alias Anticeil.Features.Studio.Handlers.{
    Approval,
    CutSelectedClips,
    Desktop,
    Render,
    SelectClips,
    Subtitles,
    Transcribe,
    Unconfigured
  }

  @default_handlers %{
    "approval" => Approval,
    "desktop" => Desktop,
    "render" => Render,
    "render:write_subtitles" => Subtitles,
    "render:cut_selected_clips" => CutSelectedClips,
    "connector:transcribe" => Transcribe,
    "agent:select_clips" => SelectClips,
    "agent" => Unconfigured,
    "connector" => Unconfigured
  }

  def default_handlers, do: @default_handlers

  def handler_for(step) do
    registry = Application.get_env(:anticeil_chat_api, :studio_handlers, %{})
    kind = step["kind"]
    action = get_in(step, ["params", "action"]) || step["uses"]

    Map.get(registry, "#{kind}:#{action}") ||
      Map.get(registry, kind) ||
      Map.get(@default_handlers, "#{kind}:#{action}") ||
      Map.get(@default_handlers, kind, Unconfigured)
  end

  def run(step, context) do
    handler = handler_for(step)

    if is_atom(handler) and Code.ensure_loaded?(handler) and function_exported?(handler, :run, 2) do
      handler.run(step, context)
    else
      {:error, :handler_not_configured}
    end
  end
end
