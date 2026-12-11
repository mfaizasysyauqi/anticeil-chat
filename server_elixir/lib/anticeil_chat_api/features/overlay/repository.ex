defmodule AnticeilChatApi.Features.Overlay.Repository do
  alias AnticeilChatApi.Core.{Db, Kv}

  @schema_key {__MODULE__, :schema_ready}
  @retry_key {__MODULE__, :retry_after}

  def ensure_overlay_schema do
    if :persistent_term.get(@schema_key, false) do
      :ok
    else
      retry_after = :persistent_term.get(@retry_key, nil)

      if is_integer(retry_after) and System.monotonic_time(:millisecond) < retry_after do
        :ok
      else
        case Db.exec_script("""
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
             """) do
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

  def get_user_overlay_reports(user_id) do
    ensure_overlay_schema()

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
        Enum.map(rows, &map_report_row/1)

      {:error, _} ->
        case Kv.get("overlay_reports_#{user_id}", []) do
          list when is_list(list) -> list
          _ -> []
        end
    end
  end

  def create_overlay_report(user_id, payload) do
    ensure_overlay_schema()

    clean_desc = payload["description"] |> to_string() |> String.trim() |> String.slice(0, 4000)

    clean_title =
      case payload["title"] |> to_string() |> String.trim() |> String.slice(0, 200) do
        "" -> "Overlay issue (#{payload["category"] || "general"})"
        title -> title
      end

    category =
      case payload["category"] |> to_string() |> String.trim() |> String.slice(0, 64) do
        "" -> "general"
        category -> category
      end

    diagnostics =
      case payload["diagnostics"] do
        %{} = map when not is_struct(map) -> map
        _ -> %{}
      end

    record = %{
      "id" =>
        "OVL-#{System.system_time(:millisecond) |> Integer.to_string(36) |> String.upcase()}-#{random_suffix()}",
      "userId" => user_id,
      "category" => category,
      "title" => clean_title,
      "description" => clean_desc,
      "diagnostics" => diagnostics,
      "status" => "open",
      "createdAt" => AnticeilChatApi.Core.Time.now_iso()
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
      prev = Kv.get("overlay_reports_#{user_id}", [])
      prev = if is_list(prev), do: prev, else: []
      Kv.set("overlay_reports_#{user_id}", Enum.take([record | prev], 30))
    end

    record
  end

  def map_report_row(row) do
    diagnostics =
      case row["diagnostics"] do
        %{} = map ->
          map

        string when is_binary(string) ->
          case Jason.decode(string) do
            {:ok, decoded} when is_map(decoded) -> decoded
            _ -> %{}
          end

        _ ->
          %{}
      end

    %{
      "id" => to_string(row["id"]),
      "userId" => to_string(row["user_id"] || row["userId"] || ""),
      "category" => to_string(row["category"] || "general"),
      "title" => to_string(row["title"] || ""),
      "description" => to_string(row["description"] || ""),
      "diagnostics" => diagnostics,
      "status" => to_string(row["status"] || "open"),
      "createdAt" =>
        if(row["created_at"],
          do: AnticeilChatApi.Core.Time.to_js_iso(row["created_at"]),
          else: to_string(row["createdAt"] || AnticeilChatApi.Core.Time.now_iso())
        )
    }
  end

  defp random_suffix do
    alphabet = ~c"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

    for _ <- 1..4, into: "" do
      <<Enum.at(alphabet, :rand.uniform(36) - 1)>>
    end
  end
end
