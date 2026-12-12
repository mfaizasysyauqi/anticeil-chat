defmodule Anticeil.Features.Community.CreatorIntegration.SyncRoles do
  def ensure_creator_role(
        hub_id,
        provider,
        requested_role_id,
        requested_role_name,
        actor_name \\ nil
      ) do
    db_roles =
      case Anticeil.Core.Db.query(
             "SELECT * FROM anticeil_community_roles WHERE hub_id = $1",
             [hub_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    mem_roles =
      (Anticeil.Features.Community.Runtime.State.get(:memory_roles) || %{})[hub_id] || []

    found =
      cond do
        requested_role_id not in [nil, ""] ->
          Enum.find(db_roles, &(&1["id"] == requested_role_id)) ||
            Enum.find(mem_roles, &(is_map(&1) and &1["id"] == requested_role_id))

        true ->
          nil
      end

    if is_map(found) do
      {:ok, %{id: found["id"], name: found["name"], color: found["color"], created: false}}
    else
      default_name =
        (requested_role_name && String.trim(to_string(requested_role_name)) != "" &&
           String.trim(to_string(requested_role_name))) ||
          if(provider == "twitch", do: "Twitch Subscriber", else: "YouTube Member")

      existing_by_name =
        Enum.find(
          db_roles,
          &(String.downcase(to_string(&1["name"] || "")) == String.downcase(default_name))
        ) ||
          Enum.find(
            mem_roles,
            &(is_map(&1) and
                String.downcase(to_string(&1["name"] || "")) == String.downcase(default_name))
          )

      if is_map(existing_by_name) do
        {:ok,
         %{
           id: existing_by_name["id"],
           name: existing_by_name["name"],
           color: existing_by_name["color"],
           created: false
         }}
      else
        role_id = "role_#{provider}_#{System.system_time(:millisecond) |> Integer.to_string(36)}"
        color = if provider == "twitch", do: "#9146ff", else: "#ef4444"
        permissions = ["SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS"]

        new_role = %{
          "id" => role_id,
          "hubId" => hub_id,
          "name" => default_name,
          "color" => color,
          "permissions" => permissions,
          "position" => 10
        }

        Anticeil.Core.Db.query(
          "INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position) VALUES ($1, $2, $3, $4, $5, $6)",
          [role_id, hub_id, default_name, color, Jason.encode!(permissions), 10]
        )

        Anticeil.Features.Community.Runtime.State.update(:memory_roles, fn roles ->
          roles = if is_map(roles), do: roles, else: %{}
          Map.update(roles, hub_id, [new_role], &(&1 ++ [new_role]))
        end)

        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "ROLE_CREATED",
          actorName: actor_name || "Admin",
          targetName: default_name,
          details: %{"color" => color, "source" => "#{provider}_sync"}
        })

        Anticeil.Realtime.emit_global("COMMUNITY_ROLE_CREATED", %{
          "hubId" => hub_id,
          "role" => new_role
        })

        {:ok, %{id: role_id, name: default_name, color: color, created: true}}
      end
    end
  end

  def list_colony_member_roles_map(hub_id) do
    db_map =
      case Anticeil.Core.Db.query(
             "SELECT user_id, role FROM anticeil_community_members WHERE hub_id = $1",
             [
               hub_id
             ]
           ) do
        {:ok, rows} ->
          Enum.reduce(rows, %{}, fn r, acc ->
            if r["user_id"], do: Map.put(acc, r["user_id"], r["role"] || "member"), else: acc
          end)

        _ ->
          %{}
      end

    mem_map =
      case Anticeil.Features.Community.Runtime.State.get(:memory_hub_members) do
        %{} = map -> Map.get(map, hub_id, %{}) || %{}
        _ -> %{}
      end

    Map.merge(mem_map, db_map, fn _key, _mem, db -> db end)
  end

  def assign_member_role_dual(hub_id, user_id, role_id) do
    Anticeil.Core.Db.query(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4",
      ["mem_#{hub_id}_#{user_id}", hub_id, user_id, role_id]
    )

    Anticeil.Features.Community.Runtime.State.update(:memory_hub_members, fn members ->
      members = if is_map(members), do: members, else: %{}
      hub_members = Map.get(members, hub_id, %{})
      Map.put(members, hub_id, Map.put(hub_members, user_id, role_id))
    end)

    Anticeil.Realtime.emit_global("COMMUNITY_MEMBER_ROLE_UPDATED", %{
      "hubId" => hub_id,
      "userId" => user_id,
      "role" => role_id
    })
  end
end
