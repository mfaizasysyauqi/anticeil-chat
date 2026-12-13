defmodule Anticeil.Features.Community.Webhooks.Support do
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv

  def fetch(map, snake_key, camel_key) when is_map(map) do
    cond do
      Map.has_key?(map, snake_key) -> map[snake_key]
      Map.has_key?(map, camel_key) -> map[camel_key]
      Map.has_key?(map, to_string(snake_key)) -> map[to_string(snake_key)]
      Map.has_key?(map, to_string(camel_key)) -> map[to_string(camel_key)]
      true -> nil
    end
  end

  def get_field(map, key), do: fetch(map, key, key)

  def to_int(nil), do: 0
  def to_int(value) when is_integer(value), do: value
  def to_int(value) when is_float(value), do: trunc(value)

  def to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  def to_int(_), do: 0

  def random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)

  def get_channel_name(channel_id, fallback \\ "general") do
    from_db =
      case Db.query("SELECT name FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
             channel_id
           ]) do
        {:ok, [%{"name" => name} | _]} -> name
        _ -> nil
      end

    from_db ||
      case Kv.get("colony_channels_kv", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and to_string(&1["id"]) == to_string(channel_id))) do
            nil -> fallback
            channel -> channel["name"] || fallback
          end

        _ ->
          fallback
      end
  end

  def get_colony_meta(colony_id) do
    from_db =
      case Db.query("SELECT name, icon_url FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
             colony_id
           ]) do
        {:ok, [row | _]} -> %{name: row["name"] || "Colony", icon: row["icon_url"]}
        _ -> nil
      end

    from_db ||
      case Kv.get("colony_hubs_kv", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and to_string(&1["id"]) == to_string(colony_id))) do
            nil -> %{name: "Colony", icon: nil}
            hub -> %{name: hub["name"] || "Colony", icon: hub["iconUrl"]}
          end

        _ ->
          %{name: "Colony", icon: nil}
      end
  end
end
