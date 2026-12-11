defmodule AnticeilChatApi.Features.Community.Engine.Invites do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Community.Engine.State
  alias AnticeilChatApi.Features.Media.Retention.Attachments

  def resolve_invite_target(raw_code) do
    lower = raw_code |> to_string() |> String.trim() |> String.downcase()

    if lower == "" or MapSet.member?(State.reserved_invite_codes(), lower) do
      nil
    else
      Ledger.maybe_sync_expired_boosts_throttled(
        on_tier_changed: fn colony_id, _previous_tier, _next_tier ->
          Attachments.sync_media_pause_states(%{colonyId: colony_id})
        end
      )

      resolve_from_db(lower) || resolve_from_memory(lower)
    end
  end

  defp resolve_from_db(lower) do
    invite =
      case Db.query("SELECT * FROM anticeil_community_invites WHERE LOWER(code) = $1 LIMIT 1", [
             lower
           ]) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    custom =
      if invite do
        case Db.query(
               ~s|SELECT * FROM anticeil_community_hubs WHERE id = $1 AND id != 'anticeil' LIMIT 1|,
               [
                 invite["hub_id"]
               ]
             ) do
          {:ok, [hub | _]} -> %{kind: "custom", invite: invite, hub: hub}
          _ -> nil
        end
      end

    custom || resolve_hub_by_code(lower)
  end

  defp resolve_hub_by_code(lower) do
    case Db.query(
           """
           SELECT * FROM anticeil_community_hubs
           WHERE id != 'anticeil'
             AND (LOWER(invite_code) = $1
                  OR (COALESCE(boost_tier, 0) >= 3 AND LOWER(custom_invite_vanity) = $1))
           LIMIT 1
           """,
           [lower]
         ) do
      {:ok, [hub | _]} ->
        is_vanity =
          to_int(hub["boost_tier"]) >= 3 and hub["custom_invite_vanity"] not in [nil, ""] and
            String.downcase(hub["custom_invite_vanity"]) == lower and
            String.downcase(to_string(hub["invite_code"] || "")) != lower

        %{kind: if(is_vanity, do: "vanity", else: "primary"), invite: nil, hub: hub}

      _ ->
        nil
    end
  end

  defp resolve_from_memory(lower) do
    memory_invites = State.get(:memory_invites) || %{}
    memory_hubs = State.get(:memory_hubs) || []

    from_invite =
      Enum.find_value(memory_invites, fn {hub_id, list} ->
        if is_list(list) do
          found =
            Enum.find(list, &(String.downcase(to_string((&1 && &1["code"]) || "")) == lower))

          if found do
            hub =
              Enum.find(
                memory_hubs,
                &(is_map(&1) and &1["id"] == hub_id and &1["id"] != "anticeil")
              )

            if hub, do: %{kind: "custom", invite: found, hub: hub}
          end
        end
      end)

    from_invite ||
      case Enum.find(memory_hubs, fn h ->
             is_map(h) and h["id"] != "anticeil" and
               (String.downcase(to_string(h["inviteCode"] || "")) == lower or
                  (to_int(h["boostTier"]) >= 3 and
                     String.downcase(to_string(h["customInviteVanity"] || "")) == lower))
           end) do
        nil -> nil
        hub -> %{kind: "primary", invite: nil, hub: hub}
      end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
