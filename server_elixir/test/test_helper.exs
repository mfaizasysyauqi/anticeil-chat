case Anticeil.Shared.Compute.Binary.path() do
  {:ok, _binary} ->
    Anticeil.Shared.Compute.RustBridge.compute(
      "cv.extract",
      %{"rawText" => "warm up"},
      timeout: 60_000
    )

  {:error, _reason} ->
    :ok
end

ExUnit.start(exclude: if(System.get_env("DATABASE_URL"), do: [], else: [:db]))
