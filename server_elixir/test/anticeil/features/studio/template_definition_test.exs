defmodule Anticeil.Features.Studio.TemplateDefinitionTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Studio.Domain.TemplateDefinition

  defp step(id, kind, deps \\ nil) do
    base = %{"id" => id, "kind" => kind}
    if deps == nil, do: base, else: Map.put(base, "dependsOn", deps)
  end

  test "accepts a valid DAG and defaults dependsOn" do
    definition = %{
      "name" => "clip-basic",
      "steps" => [
        step("transcribe", "connector"),
        step("select", "agent", ["transcribe"]),
        step("render", "render", ["select"]),
        step("approve", "approval", ["render"])
      ]
    }

    assert {:ok, normalized} = TemplateDefinition.validate(definition)

    assert Enum.map(normalized["steps"], & &1["dependsOn"]) == [
             [],
             ["transcribe"],
             ["select"],
             ["render"]
           ]
  end

  test "rejects empty or non-list steps" do
    assert {:error, :no_steps} = TemplateDefinition.validate(%{"steps" => []})
    assert {:error, :no_steps} = TemplateDefinition.validate(%{"steps" => nil})
    assert {:error, :invalid_definition} = TemplateDefinition.validate(nil)
  end

  test "rejects duplicate ids" do
    definition = %{"steps" => [step("a", "agent"), step("a", "render")]}
    assert {:error, :duplicate_step_id} = TemplateDefinition.validate(definition)
  end

  test "rejects unknown dependencies" do
    definition = %{"steps" => [step("a", "agent", ["ghost"])]}
    assert {:error, {:unknown_dependency, "a"}} = TemplateDefinition.validate(definition)
  end

  test "rejects cycles" do
    definition = %{
      "steps" => [step("a", "agent", ["b"]), step("b", "render", ["a"])]
    }

    assert {:error, :cycle} = TemplateDefinition.validate(definition)
  end

  test "rejects self dependency" do
    assert {:error, :cycle} =
             TemplateDefinition.validate(%{"steps" => [step("a", "agent", ["a"])]})
  end

  test "rejects invalid kind, id and dependsOn shape" do
    assert {:error, {:invalid_step_kind, "magic"}} =
             TemplateDefinition.validate(%{"steps" => [step("a", "magic")]})

    assert {:error, {:invalid_step_id, "Bad Id"}} =
             TemplateDefinition.validate(%{"steps" => [step("Bad Id", "agent")]})

    assert {:error, {:invalid_depends_on, "a"}} =
             TemplateDefinition.validate(%{"steps" => [step("a", "agent", "b")]})
  end

  test "the builtin Clip Studio template is valid and ordered" do
    definition = Anticeil.Features.Studio.Templates.ClipStudio.definition()

    assert {:ok, _} = TemplateDefinition.validate(definition)
    assert {:ok, order} = TemplateDefinition.execution_order(definition["steps"])
    assert order == ["extract", "transcribe", "select", "subtitles", "cut"]
  end

  test "execution order respects dependencies" do
    steps = [
      step("render", "render", ["select"]),
      step("transcribe", "connector"),
      step("select", "agent", ["transcribe"])
    ]

    assert {:ok, ["transcribe", "select", "render"]} = TemplateDefinition.execution_order(steps)
  end

  test "exposes the supported step kinds" do
    assert TemplateDefinition.kinds() == ~w(agent connector desktop approval render)
  end
end
