defmodule Mix.Tasks.Check.LineLimit do
  @moduledoc """
  Audit hard limit baris per file Elixir.

      mix check.line_limit           # laporan (tidak menggagalkan build)
      mix check.line_limit --strict  # gagal jika ada file > batas
  """

  use Mix.Task

  @limit 500

  @impl true
  def run(args) do
    strict? = "--strict" in args

    offenders =
      (Path.wildcard("lib/**/*.ex") ++ Path.wildcard("test/**/*.exs"))
      |> Enum.map(fn file ->
        {file, file |> File.read!() |> String.split("\n", trim: true) |> length()}
      end)
      |> Enum.filter(fn {_file, lines} -> lines > @limit end)
      |> Enum.sort_by(fn {_file, lines} -> -lines end)

    case offenders do
      [] ->
        Mix.shell().info("OK: semua file <= #{@limit} baris")

      _ ->
        Enum.each(offenders, fn {file, lines} ->
          Mix.shell().error("#{lines} baris: #{file}")
        end)

        message = "#{length(offenders)} file melebihi batas #{@limit} baris"

        if strict? do
          Mix.raise(message)
        else
          Mix.shell().info(
            "PERINGATAN: " <> message <> " (jalankan dengan --strict untuk menggagalkan build)"
          )
        end
    end
  end
end
