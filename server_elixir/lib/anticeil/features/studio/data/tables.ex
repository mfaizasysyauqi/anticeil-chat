defmodule Anticeil.Features.Studio.Tables do
  @moduledoc "Skema tabel Anticeil Studio (template, run, step run, artifact)."

  alias Anticeil.Core.Db

  @ready_key {__MODULE__, :ready}
  @retry_key {__MODULE__, :retry_after}

  @schema """
  CREATE TABLE IF NOT EXISTS studio_template (
    id VARCHAR(21) PRIMARY KEY,
    owner_id VARCHAR(21) NOT NULL,
    name VARCHAR NOT NULL,
    description TEXT,
    category VARCHAR NOT NULL DEFAULT 'creator',
    visibility VARCHAR NOT NULL DEFAULT 'private',
    current_version INTEGER NOT NULL DEFAULT 1,
    definition JSONB NOT NULL,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted TIMESTAMP WITH TIME ZONE
  );
  CREATE TABLE IF NOT EXISTS studio_template_version (
    id VARCHAR(21) PRIMARY KEY,
    template_id VARCHAR(21) NOT NULL,
    version INTEGER NOT NULL,
    definition JSONB NOT NULL,
    created_by VARCHAR(21) NOT NULL,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (template_id, version)
  );
  CREATE TABLE IF NOT EXISTS studio_run (
    id VARCHAR(21) PRIMARY KEY,
    template_id VARCHAR(21) NOT NULL,
    template_version INTEGER NOT NULL,
    user_id VARCHAR(21) NOT NULL,
    status VARCHAR NOT NULL DEFAULT 'queued',
    input JSONB NOT NULL DEFAULT '{}',
    context JSONB NOT NULL DEFAULT '{}',
    quote JSONB,
    dew_charged INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    started TIMESTAMP WITH TIME ZONE,
    finished TIMESTAMP WITH TIME ZONE
  );
  CREATE TABLE IF NOT EXISTS studio_step_run (
    id VARCHAR(21) PRIMARY KEY,
    run_id VARCHAR(21) NOT NULL,
    step_id VARCHAR NOT NULL,
    kind VARCHAR NOT NULL,
    status VARCHAR NOT NULL DEFAULT 'pending',
    attempt INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    depends_on JSONB NOT NULL DEFAULT '[]',
    params JSONB NOT NULL DEFAULT '{}',
    input JSONB,
    output JSONB,
    lease_until TIMESTAMP WITH TIME ZONE,
    next_attempt_at TIMESTAMP WITH TIME ZONE,
    idempotency_key VARCHAR NOT NULL,
    dew_cost INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    started TIMESTAMP WITH TIME ZONE,
    finished TIMESTAMP WITH TIME ZONE,
    UNIQUE (run_id, step_id)
  );
  ALTER TABLE studio_step_run ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMP WITH TIME ZONE;
  CREATE TABLE IF NOT EXISTS studio_artifact (
    id VARCHAR(21) PRIMARY KEY,
    run_id VARCHAR(21) NOT NULL,
    step_run_id VARCHAR(21),
    kind VARCHAR NOT NULL,
    url TEXT NOT NULL,
    mime VARCHAR,
    bytes BIGINT,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS studio_step_log (
    id VARCHAR(21) PRIMARY KEY,
    run_id VARCHAR(21) NOT NULL,
    step_run_id VARCHAR(21) NOT NULL,
    level VARCHAR NOT NULL DEFAULT 'info',
    message TEXT NOT NULL,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_studio_step_log_step ON studio_step_log (step_run_id, created);
  CREATE INDEX IF NOT EXISTS idx_studio_step_run_claim ON studio_step_run (status, lease_until);
  CREATE INDEX IF NOT EXISTS idx_studio_run_user ON studio_run (user_id, created DESC);
  CREATE INDEX IF NOT EXISTS idx_studio_artifact_run ON studio_artifact (run_id)
  """

  def ensure_studio_tables do
    if :persistent_term.get(@ready_key, false) and table_exists?("studio_run") do
      :ok
    else
      retry_after = :persistent_term.get(@retry_key, nil)

      if is_integer(retry_after) and System.monotonic_time(:millisecond) < retry_after do
        :ok
      else
        case Db.exec_script(@schema) do
          {:ok, _} ->
            :persistent_term.put(@ready_key, true)
            :ok

          _ ->
            :persistent_term.put(@retry_key, System.monotonic_time(:millisecond) + 30_000)
            :ok
        end
      end
    end
  end

  defp table_exists?(table_name) do
    case Db.query("SELECT to_regclass($1) AS oid", [table_name]) do
      {:ok, [row | _]} -> row["oid"] != nil
      _ -> false
    end
  end
end
