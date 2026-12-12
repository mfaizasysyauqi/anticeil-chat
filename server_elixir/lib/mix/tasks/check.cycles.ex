defmodule Mix.Tasks.Check.Cycles do
  @moduledoc """
  Audit dependensi melingkar antar modul Elixir di `lib/`.

      mix check.cycles           # laporan (tidak menggagalkan build)
      mix check.cycles --strict  # gagal jika ada siklus
  """

  use Mix.Task

  @impl true
  def run(args) do
    strict? = "--strict" in args

    files = Path.wildcard("lib/**/*.ex")

    defined =
      files
      |> Enum.flat_map(fn file ->
        Regex.scan(~r/defmodule\s+([A-Z][A-Za-z0-9_.]+)\s+do/, File.read!(file))
        |> Enum.map(fn [_, name] -> String.to_atom(name) end)
      end)
      |> MapSet.new()

    graph =
      Enum.reduce(files, %{}, fn file, acc ->
        content = File.read!(file)

        refs =
          content
          |> referenced_modules()
          |> Enum.filter(&MapSet.member?(defined, &1))
          |> MapSet.new()

        case Regex.run(~r/defmodule\s+([A-Z][A-Za-z0-9_.]+)\s+do/, content) do
          [_, name] ->
            module = String.to_atom(name)
            refs = MapSet.delete(refs, module)
            Map.update(acc, module, refs, &MapSet.union(&1, refs))

          _ ->
            acc
        end
      end)

    cycles = find_cycles(graph)

    case cycles do
      [] ->
        Mix.shell().info("OK: tidak ada dependensi melingkar antar modul.")

      _ ->
        cycles
        |> Enum.uniq()
        |> Enum.each(fn cycle ->
          Mix.shell().error("SIKLUS: " <> Enum.map_join(cycle, " -> ", &inspect/1))
        end)

        message = "#{length(cycles)} siklus dependensi ditemukan"

        if strict?, do: Mix.raise(message), else: Mix.shell().info("PERINGATAN: " <> message)
    end
  end

  defp referenced_modules(content) do
    grouped =
      Regex.scan(~r/alias\s+([A-Z][A-Za-z0-9_.]*)\.\{([^}]*)\}/, content)
      |> Enum.flat_map(fn [_, prefix, names] ->
        names
        |> String.split(",")
        |> Enum.map(&String.trim/1)
        |> Enum.reject(&(&1 == ""))
        |> Enum.map(&"#{prefix}.#{&1}")
      end)

    plain_aliases =
      content
      |> String.split("\n")
      |> Enum.filter(&String.contains?(&1, "alias "))
      |> Enum.reject(&String.contains?(&1, ".{"))
      |> Enum.flat_map(fn line ->
        case Regex.run(~r/alias\s+([A-Z][A-Za-z0-9_.]*)/, line) do
          [_, name] -> [name]
          _ -> []
        end
      end)

    full_refs =
      Regex.scan(~r/\b(Anticeil(?:\.[A-Z][A-Za-z0-9_]*)+)/, content, return: :index)
      |> Enum.flat_map(fn [{start, length}, {name_start, name_length}] ->
        name = String.slice(content, name_start, name_length)
        after_match = String.slice(content, start + length, 2)
        if after_match == ".{", do: [], else: [name]
      end)

    (grouped ++ plain_aliases ++ full_refs)
    |> Enum.map(&String.to_atom/1)
    |> Enum.uniq()
  end

  defp find_cycles(graph) do
    Enum.reduce(Map.keys(graph), [], fn node, acc ->
      case dfs(graph, node, [node], MapSet.new()) do
        {:cycle, path} -> [path | acc]
        :ok -> acc
      end
    end)
  end

  defp dfs(graph, node, path, visited) do
    neighbours = Map.get(graph, node, MapSet.new())

    Enum.reduce_while(neighbours, :ok, fn neighbour, _acc ->
      cond do
        neighbour in path ->
          cycle = Enum.drop_while(path, &(&1 != neighbour)) ++ [neighbour]
          {:halt, {:cycle, cycle}}

        MapSet.member?(visited, neighbour) ->
          {:cont, :ok}

        true ->
          case dfs(graph, neighbour, path ++ [neighbour], MapSet.put(visited, neighbour)) do
            {:cycle, _} = found -> {:halt, found}
            :ok -> {:cont, :ok}
          end
      end
    end)
  end
end
