defmodule Anticeil.Shared.Compute.Binary do
  @moduledoc """
  Resolusi lokasi binary worker compute Rust. Bisa dioverride lewat config
  `:anticeil_chat_api, Anticeil.Shared.Compute.Binary, binary_path: ...`
  atau env `ANTICEIL_COMPUTE_BIN`; default-nya binary
  `server_rust/target/{debug,release}/anticeil-compute`.
  """

  @env_var "ANTICEIL_COMPUTE_BIN"
  @repo_root Path.expand("../../../../..", __DIR__)

  def path do
    configured =
      :anticeil_chat_api
      |> Application.get_env(__MODULE__, [])
      |> Keyword.get(:binary_path)

    candidates = [
      configured,
      System.get_env(@env_var),
      build_path("debug", "anticeil-compute.exe"),
      build_path("debug", "anticeil-compute"),
      build_path("release", "anticeil-compute.exe"),
      build_path("release", "anticeil-compute")
    ]

    case Enum.find(candidates, &(is_binary(&1) and &1 != "" and File.exists?(&1))) do
      nil -> {:error, :compute_binary_not_found}
      binary -> {:ok, binary}
    end
  end

  defp build_path(profile, name) do
    Path.join([@repo_root, "server_rust", "target", profile, name])
  end
end
