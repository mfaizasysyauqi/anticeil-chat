defmodule Anticeil.Features.Community.Engine.ModerationActions.AuditLog do
  alias Anticeil.Features.Community.Engine.Bootstrap
  alias Anticeil.Features.Community.Engine.ModerationActions.Support
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_audit_log(caller_id, hub_id, query \\ %{}) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "view_audit_log") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        limit = max(1, Support.to_int(query["limit"] || 50))
        offset = max(0, Support.to_int(query["offset"] || 0))
        {:ok, query_audit_logs(hub_id, query, limit, offset)}
    end
  end

  defp query_audit_logs(hub_id, query, limit, offset) do
    {where, params} = audit_where(hub_id, query)

    sql = """
    SELECT * FROM anticeil_community_audit_log
    WHERE #{Enum.join(where, " AND ")}
    ORDER BY created_at DESC
    LIMIT $#{length(params) + 1} OFFSET $#{length(params) + 2}
    """

    items =
      case Db.query(sql, params ++ [limit, offset]) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            %{
              "id" => r["id"],
              "hubId" => r["hub_id"],
              "action" => r["action"],
              "actorId" => r["actor_id"],
              "actorName" => r["actor_name"],
              "actorAvatar" => r["actor_avatar"],
              "targetId" => r["target_id"],
              "targetName" => r["target_name"],
              "details" => Support.parse_json(r["details"], %{}),
              "createdAt" => Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          []
      end

    total =
      case Db.query(
             "SELECT COUNT(*)::int AS cnt FROM anticeil_community_audit_log WHERE #{Enum.join(where, " AND ")}",
             params
           ) do
        {:ok, [row | _]} -> Support.to_int(row["cnt"])
        _ -> length(items)
      end

    items =
      if items == [] and total == 0, do: kv_audit_fallback(hub_id, query, limit), else: items

    %{items: items, total: max(total, length(items))}
  end

  defp audit_where(hub_id, query) do
    where = ["hub_id = $1"]
    params = [hub_id]

    {where, params} =
      if query["userId"] not in [nil, ""] do
        {where ++ ["(actor_id = $#{length(params) + 1} OR target_id = $#{length(params) + 1})"],
         params ++ [query["userId"]]}
      else
        {where, params}
      end

    {where, params} =
      if query["action"] not in [nil, ""] do
        {where ++ ["action = $#{length(params) + 1}"], params ++ [query["action"]]}
      else
        {where, params}
      end

    {where, params} =
      if query["q"] not in [nil, ""] do
        idx = length(params) + 1
        like = "%#{query["q"]}%"

        {where ++
           [
             "(actor_name ILIKE $#{idx} OR target_name ILIKE $#{idx} OR action ILIKE $#{idx})"
           ], params ++ [like]}
      else
        {where, params}
      end

    {where, params}
  end

  defp kv_audit_fallback(hub_id, query, limit) do
    Kv.get("colony_audit_log_#{hub_id}", [])
    |> List.wrap()
    |> Enum.filter(fn entry ->
      is_map(entry) and
        (query["action"] in [nil, ""] or entry["action"] == query["action"]) and
        (query["userId"] in [nil, ""] or entry["actorId"] == query["userId"] or
           entry["targetId"] == query["userId"])
    end)
    |> Enum.take(limit)
  end
end
