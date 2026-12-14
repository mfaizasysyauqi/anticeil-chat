defmodule Anticeil.Features.Community.Engine.DmMembers do
  alias Anticeil.Core.Db

  def parse(value) when is_list(value) do
    value |> Enum.map(&to_string/1) |> Enum.reject(&(&1 == "")) |> Enum.uniq()
  end

  def parse(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, list} when is_list(list) -> parse(list)
      _ -> []
    end
  end

  def parse(_), do: []

  def load(channel_id) do
    case Db.query("SELECT dm_user_ids FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
           channel_id
         ]) do
      {:ok, [row | _]} -> parse(row["dm_user_ids"])
      _ -> []
    end
  end

  def member?(channel_id, user_id) do
    case load(channel_id) do
      [] -> true
      member_ids -> to_string(user_id) in member_ids
    end
  end

  def sync(channel_id, member_ids) do
    member_ids = parse(member_ids)

    Db.query("UPDATE anticeil_community_channels SET dm_user_ids = $1 WHERE id = $2", [
      Jason.encode!(member_ids),
      channel_id
    ])

    member_ids
  end
end
