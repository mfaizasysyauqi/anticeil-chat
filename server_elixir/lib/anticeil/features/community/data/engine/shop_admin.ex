defmodule Anticeil.Features.Community.Engine.ShopAdmin do
  alias Anticeil.Core.{Kv, Users}
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_categories(colony_id \\ "global") do
    case Kv.get("colony_categories_#{colony_id}", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def create_category(caller_id, body) do
    colony_id = body["colonyId"] || "global"

    with :ok <- authorize(caller_id, colony_id) do
      category =
        body
        |> Map.put(
          "id",
          body["id"] || "cat_#{System.system_time(:millisecond)}_#{random_suffix()}"
        )
        |> Map.put("colonyId", colony_id)

      key = "colony_categories_#{colony_id}"
      current = get_categories(colony_id)
      updated = [category | Enum.reject(current, &(is_map(&1) and &1["id"] == category["id"]))]
      Kv.set(key, updated)
      {:ok, category}
    end
  end

  def update_category(caller_id, category_id, body) do
    colony_id = body["colonyId"] || "global"

    with :ok <- authorize(caller_id, colony_id) do
      key = "colony_categories_#{colony_id}"
      current = get_categories(colony_id)

      updated =
        Enum.map(current, fn c ->
          if is_map(c) and c["id"] == category_id, do: Map.merge(c, body), else: c
        end)

      Kv.set(key, updated)
      {:ok, %{success: true, id: category_id}}
    end
  end

  def delete_category(caller_id, category_id, colony_id \\ "global") do
    with :ok <- authorize(caller_id, colony_id) do
      key = "colony_categories_#{colony_id}"
      current = get_categories(colony_id)
      Kv.set(key, Enum.reject(current, &(is_map(&1) and &1["id"] == category_id)))
      {:ok, %{success: true, id: category_id}}
    end
  end

  defp authorize(caller_id, "global") do
    if Users.is_official_platform_admin?(caller_id),
      do: :ok,
      else: {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
  end

  defp authorize(caller_id, colony_id) do
    case Permissions.assert_colony_moderation_permission(colony_id, caller_id, "manage_colony") do
      {:ok, _} -> :ok
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
    end
  end

  def get_community_apps do
    case Kv.get("community_ant_apps", nil) do
      nil ->
        case Kv.get("community_apps", []) do
          list when is_list(list) ->
            if list != [], do: Kv.set("community_ant_apps", list)
            list

          _ ->
            []
        end

      list when is_list(list) ->
        list

      _ ->
        []
    end
  end

  def create_community_app(caller_id, body) do
    if Users.is_official_platform_admin?(caller_id) do
      apps = get_community_apps()
      updated = [body | Enum.reject(apps, &(is_map(&1) and &1["id"] == body["id"]))]
      Kv.set("community_ant_apps", updated)
      {:ok, body}
    else
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    end
  end

  def update_community_app(caller_id, app_id, body) do
    if Users.is_official_platform_admin?(caller_id) do
      apps = get_community_apps()

      updated =
        Enum.map(apps, fn a ->
          if is_map(a) and a["id"] == app_id, do: Map.merge(a, body), else: a
        end)

      Kv.set("community_ant_apps", updated)
      {:ok, %{success: true, id: app_id}}
    else
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    end
  end

  def delete_community_app(caller_id, app_id) do
    if Users.is_official_platform_admin?(caller_id) do
      apps = get_community_apps()
      Kv.set("community_ant_apps", Enum.reject(apps, &(is_map(&1) and &1["id"] == app_id)))
      {:ok, %{success: true, id: app_id}}
    else
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    end
  end

  def count_app_colonies_from_kv(app_id) do
    case Kv.get("community_colonies", []) do
      list when is_list(list) ->
        Enum.count(list, fn colony ->
          apps =
            if is_map(colony),
              do: colony["installedAntApps"] || colony["installedApps"] || [],
              else: []

          is_list(apps) and Enum.any?(apps, &(is_map(&1) and &1["id"] == app_id))
        end)

      _ ->
        0
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
