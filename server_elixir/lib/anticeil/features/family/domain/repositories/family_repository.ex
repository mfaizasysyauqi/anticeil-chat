defmodule Anticeil.Features.Family.Domain.Repositories.FamilyRepository do
  @moduledoc "Kontrak akses data Family Center."

  @callback ensure_profile(user_id :: String.t()) :: map()

  @callback list_links(user_id :: String.t()) :: [map()]

  @callback save_link(link :: map()) :: :ok

  @callback remove_link(link_id :: String.t(), user_id :: String.t()) :: map() | nil

  @callback list_reports(user_id :: String.t()) :: [map()]

  @callback save_report(report :: map()) :: map()

  @callback get_active_restrictions(user_id :: String.t()) :: map()

  @callback initiate_connection(
              initiator_id :: String.t(),
              partner_id :: String.t(),
              role :: String.t()
            ) :: map()
end
