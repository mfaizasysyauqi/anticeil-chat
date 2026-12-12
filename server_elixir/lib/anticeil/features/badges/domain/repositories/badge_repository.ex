defmodule Anticeil.Features.Badges.Domain.Repositories.BadgeRepository do
  @moduledoc "Kontrak akses data untuk sumber metrik badge."

  @callback fetch_user_account_meta(user_id :: String.t()) :: map()

  @callback fetch_subscription_summary(user_id :: String.t()) :: map()

  @callback fetch_boost_summary(user_id :: String.t()) :: map()

  @callback fetch_gifts_summary(user_id :: String.t()) :: map()
end
