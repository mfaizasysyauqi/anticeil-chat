defmodule Anticeil.Features.Studio.TemplateRepository do
  @moduledoc "Akses data template studio."

  alias Anticeil.Core.{Db, Ids}
  alias Anticeil.Features.Studio.Domain.TemplateDefinition
  alias Anticeil.Features.Studio.Tables

  def create_template(%{owner_id: owner_id, name: name, definition: definition} = params) do
    Tables.ensure_studio_tables()

    with {:ok, normalized} <- TemplateDefinition.validate(definition) do
      template_id = Ids.generate_ap_id()

      {:ok, _} =
        Db.query(
          ~s|INSERT INTO studio_template (id, owner_id, name, description, category, visibility, current_version, definition) VALUES ($1, $2, $3, $4, $5, $6, 1, $7::text::jsonb)|,
          [
            template_id,
            owner_id,
            name,
            params[:description],
            params[:category] || "creator",
            params[:visibility] || "private",
            Jason.encode!(normalized)
          ]
        )

      {:ok, _} =
        Db.query(
          ~s|INSERT INTO studio_template_version (id, template_id, version, definition, created_by) VALUES ($1, $2, 1, $3::text::jsonb, $4)|,
          [Ids.generate_ap_id(), template_id, Jason.encode!(normalized), owner_id]
        )

      {:ok, fetch(template_id)}
    end
  end

  def fetch(template_id) do
    case Db.query(~s|SELECT * FROM studio_template WHERE id = $1 AND deleted IS NULL LIMIT 1|, [
           template_id
         ]) do
      {:ok, [row | _]} -> row
      _ -> nil
    end
  end

  def list(owner_id) do
    Tables.ensure_studio_tables()

    case Db.query(
           ~s|SELECT * FROM studio_template WHERE owner_id = $1 AND deleted IS NULL ORDER BY created DESC|,
           [owner_id]
         ) do
      {:ok, rows} -> rows
      _ -> []
    end
  end

  def find_by_name(owner_id, name) do
    Tables.ensure_studio_tables()

    case Db.query(
           ~s|SELECT * FROM studio_template WHERE owner_id = $1 AND name = $2 AND deleted IS NULL ORDER BY created DESC LIMIT 1|,
           [owner_id, name]
         ) do
      {:ok, [row | _]} -> row
      _ -> nil
    end
  end

  def definition_of(template) do
    case template["definition"] do
      map when is_map(map) ->
        map

      binary when is_binary(binary) ->
        case Jason.decode(binary) do
          {:ok, map} -> map
          _ -> %{}
        end

      _ ->
        %{}
    end
  end

  def refresh_definition(template, definition) do
    {:ok, normalized} = TemplateDefinition.validate(definition)
    version = (template["current_version"] || 1) + 1

    Db.query(
      ~s|UPDATE studio_template SET definition = $1::text::jsonb, current_version = $2, updated = NOW() WHERE id = $3|,
      [Jason.encode!(normalized), version, template["id"]]
    )

    Db.query(
      ~s|INSERT INTO studio_template_version (id, template_id, version, definition, created_by) VALUES ($1, $2, $3, $4::text::jsonb, $5)|,
      [
        Ids.generate_ap_id(),
        template["id"],
        version,
        Jason.encode!(normalized),
        template["owner_id"]
      ]
    )

    fetch(template["id"])
  end

  def delete(template_id) do
    Db.query(
      ~s|UPDATE studio_template SET deleted = NOW(), updated = NOW() WHERE id = $1 AND deleted IS NULL|,
      [template_id]
    )

    :ok
  end
end
