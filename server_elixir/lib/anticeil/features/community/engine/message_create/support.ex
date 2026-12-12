defmodule Anticeil.Features.Community.Engine.MessageCreate.Support do
  alias Anticeil.Core.Db

  def verified_sender_role(hub_id, caller_id, safety_ctx, body_role) do
    hub_row = safety_ctx.hubRow
    owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

    cond do
      owner_id && to_string(owner_id) == to_string(caller_id) ->
        "owner"

      body_role in ["bot", "system"] ->
        body_role

      true ->
        case Db.query(
               "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
               [
                 hub_id,
                 caller_id
               ]
             ) do
          {:ok, [row | _]} -> to_string(row["role"] || "member")
          _ -> "member"
        end
    end
  end

  def random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def to_int(nil), do: 0
  def to_int(value) when is_integer(value), do: value
  def to_int(value) when is_float(value), do: trunc(value)
  def to_int(_), do: 0
end
