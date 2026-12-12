defmodule Anticeil.Features.Overlay.Data.Repositories.OverlayRepository do
  @behaviour Anticeil.Features.Overlay.Domain.Repositories.OverlayRepository

  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Overlay.Data.Models.OverlayReportModel

  @schema_key {__MODULE__, :schema_ready}
  @retry_key {__MODULE__, :retry_after}

  @ddl """
  CREATE TABLE IF NOT EXISTS anticeil_overlay_reports (
    id VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'general',
    title VARCHAR(256) NOT NULL,
    description TEXT NOT NULL,
    diagnostics JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(32) NOT NULL DEFAULT 'open',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_anticeil_overlay_reports_user_created
    ON anticeil_overlay_reports (user_id, created_at DESC)
  """

  @impl true
  def ensure_schema do
    if :persistent_term.get(@schema_key, false) do
      :ok
    else
      retry_after = :persistent_term.get(@retry_key, nil)

      if is_integer(retry_after) and System.monotonic_time(:millisecond) < retry_after do
        :ok
      else
        case Db.exec_script(@ddl) do
          {:ok, _} ->
            :persistent_term.put(@schema_key, true)
            :ok

          _ ->
            :persistent_term.put(@retry_key, System.monotonic_time(:millisecond) + 30_000)
            :ok
        end
      end
    end
  end

  @impl true
  def list_user_reports(user_id) do
    case Db.query(
           """
           SELECT id, user_id, category, title, description, diagnostics, status, created_at
           FROM anticeil_overlay_reports
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 30
           """,
           [user_id]
         ) do
      {:ok, rows} ->
        {:ok, Enum.map(rows, &OverlayReportModel.to_entity/1)}

      _ ->
        kv_list =
          case Kv.get("overlay_reports_#{user_id}", []) do
            list when is_list(list) -> list
            _ -> []
          end

        {:ok, Enum.map(kv_list, &OverlayReportModel.to_entity/1)}
    end
  end

  @impl true
  def create_report(user_id, attrs) do
    clean_desc =
      attrs |> field(:description) |> to_string() |> String.trim() |> String.slice(0, 4000)

    clean_title =
      case attrs |> field(:title) |> to_string() |> String.trim() |> String.slice(0, 200) do
        "" -> "Overlay issue (#{field(attrs, :category) || "general"})"
        title -> title
      end

    category =
      case attrs |> field(:category) |> to_string() |> String.trim() |> String.slice(0, 64) do
        "" -> "general"
        category -> category
      end

    diagnostics =
      case field(attrs, :diagnostics) do
        %{} = map when not is_struct(map) -> map
        _ -> %{}
      end

    now_iso = Time.now_iso()

    record = %{
      "id" =>
        "OVL-#{System.system_time(:millisecond) |> Integer.to_string(36) |> String.upcase()}-#{random_suffix()}",
      "user_id" => user_id,
      "category" => category,
      "title" => clean_title,
      "description" => clean_desc,
      "diagnostics" => diagnostics,
      "status" => "open",
      "created_at" => now_iso
    }

    db_saved =
      match?(
        {:ok, _},
        Db.query(
          """
          INSERT INTO anticeil_overlay_reports (id, user_id, category, title, description, diagnostics, status, created_at)
          VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, NOW())
          """,
          [
            record["id"],
            user_id,
            category,
            clean_title,
            clean_desc,
            Jason.encode!(diagnostics),
            "open"
          ]
        )
      )

    if not db_saved do
      prev =
        case Kv.get("overlay_reports_#{user_id}", []) do
          list when is_list(list) -> list
          _ -> []
        end

      Kv.set("overlay_reports_#{user_id}", Enum.take([record | prev], 30))
    end

    {:ok, OverlayReportModel.to_entity(Map.put(record, "created_at", now_iso))}
  end

  defp field(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  defp random_suffix do
    alphabet = ~c"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

    for _ <- 1..4, into: "" do
      <<Enum.at(alphabet, :rand.uniform(36) - 1)>>
    end
  end
end
