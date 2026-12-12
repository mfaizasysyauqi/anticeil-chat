defmodule AnticeilChatApi.Features.Community.Engine.DisplayStyles do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Community.Engine.Bootstrap

  def get_display_name_styles do
    Bootstrap.ensure_tables()

    rows =
      case Db.query("""
           SELECT COALESCE(u.id, p.user_id) AS user_id, p.widgets AS widgets
           FROM anticeil_user_profiles p
           LEFT JOIN "user" u ON (u.id = p.user_id OR u."identityId" = p.user_id)
           ORDER BY COALESCE(u.id, p.user_id)
           """) do
        {:ok, rows} -> rows
        _ -> []
      end

    styles =
      rows
      |> Enum.reduce(%{}, fn row, acc ->
        user_id = row["user_id"]

        style =
          case row["widgets"] do
            value when is_binary(value) ->
              case Jason.decode(value) do
                {:ok, %{} = decoded} -> decoded["displayNameStyle"]
                _ -> nil
              end

            value when is_map(value) ->
              value["displayNameStyle"]

            _ ->
              nil
          end

        cond do
          user_id in [nil, ""] -> acc
          style in [nil, "", "default"] -> acc
          Map.has_key?(acc, user_id) -> acc
          true -> Map.put(acc, user_id, style)
        end
      end)

    %{"styles" => styles}
  end
end
