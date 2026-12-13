defmodule Mix.Tasks.Anticeil.PurgeWhiskerBezel do
  @moduledoc """
  Menghapus item kosmetik `cozy_cat_frame` (Whisker Bezel) dari storage:
  inventory shop di `anticeil_key_value`, `profileFrame` di KV profil, dan
  `anticeil_user_profiles.widgets`. Mendukung kolom JSONB maupun TEXT dan
  idempoten lewat marker migrasi.

      mix anticeil.purge_whisker_bezel
  """

  use Mix.Task

  alias Anticeil.Core.Db

  @shortdoc "Purge the retired Whisker Bezel cosmetic from storage"

  @marker "migration_cozy_cat_frame_removed"

  @impl true
  def run(_args) do
    Mix.Task.run("app.start")

    case Db.query("SELECT 1 FROM anticeil_key_value WHERE key = $1 LIMIT 1", [@marker]) do
      {:ok, [_ | _]} ->
        Mix.shell().info("Whisker Bezel sudah dibersihkan sebelumnya.")

      _ ->
        purge()
        Mix.shell().info("Whisker Bezel dibersihkan dari inventory dan profil.")
    end
  end

  defp purge do
    kv_type = column_type("anticeil_key_value", "value")
    profile_type = column_type("anticeil_user_profiles", "widgets")

    Db.query(inventory_sql(kv_type))
    Db.query(profile_kv_sql(kv_type))
    Db.query(profile_widgets_sql(profile_type))
    insert_marker(kv_type)
  end

  defp column_type(table, column) do
    case Db.query(
           "SELECT data_type FROM information_schema.columns WHERE table_name = $1 AND column_name = $2",
           [table, column]
         ) do
      {:ok, [%{"data_type" => type} | _]} -> type
      _ -> "jsonb"
    end
  end

  defp inventory_sql("jsonb") do
    """
    UPDATE anticeil_key_value AS kv
    SET value = COALESCE((
        SELECT jsonb_agg(entry)
        FROM jsonb_array_elements(kv.value) AS entry
        WHERE entry->>'id' IS DISTINCT FROM 'cozy_cat_frame'
          AND entry #>> '{}' IS DISTINCT FROM 'cozy_cat_frame'
    ), '[]'::jsonb)
    WHERE kv.key LIKE 'community_shop_inventory_%'
      AND kv.value::text LIKE '%cozy_cat_frame%'
    """
  end

  defp inventory_sql(_text) do
    """
    UPDATE anticeil_key_value AS kv
    SET value = COALESCE((
        SELECT jsonb_agg(entry)::text
        FROM jsonb_array_elements(kv.value::jsonb) AS entry
        WHERE entry->>'id' IS DISTINCT FROM 'cozy_cat_frame'
          AND entry #>> '{}' IS DISTINCT FROM 'cozy_cat_frame'
    ), '[]')
    WHERE kv.key LIKE 'community_shop_inventory_%'
      AND kv.value LIKE '%cozy_cat_frame%'
    """
  end

  defp profile_kv_sql("jsonb") do
    """
    UPDATE anticeil_key_value
    SET value = jsonb_set(value, '{widgets,profileFrame}', '"none"')
    WHERE value #>> '{widgets,profileFrame}' = 'cozy_cat_frame'
    """
  end

  defp profile_kv_sql(_text) do
    """
    UPDATE anticeil_key_value
    SET value = jsonb_set(value::jsonb, '{widgets,profileFrame}', '"none"')::text
    WHERE (value::jsonb #>> '{widgets,profileFrame}') = 'cozy_cat_frame'
    """
  end

  defp profile_widgets_sql("jsonb") do
    """
    UPDATE anticeil_user_profiles
    SET widgets = jsonb_set(widgets, '{profileFrame}', '"none"')
    WHERE widgets->>'profileFrame' = 'cozy_cat_frame'
    """
  end

  defp profile_widgets_sql(_text) do
    """
    UPDATE anticeil_user_profiles
    SET widgets = jsonb_set(widgets::jsonb, '{profileFrame}', '"none"')::text
    WHERE (widgets::jsonb)->>'profileFrame' = 'cozy_cat_frame'
    """
  end

  defp insert_marker("jsonb") do
    Db.query(
      """
      INSERT INTO anticeil_key_value (key, value, updated_at)
      VALUES ($1, 'true'::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = 'true'::jsonb, updated_at = NOW()
      """,
      [@marker]
    )
  end

  defp insert_marker(_text) do
    Db.query(
      """
      INSERT INTO anticeil_key_value (key, value, updated_at)
      VALUES ($1, 'true', NOW())
      ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = NOW()
      """,
      [@marker]
    )
  end
end
