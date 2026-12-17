defmodule Anticeil.Features.Community.Shop.CatalogData do
  alias Anticeil.Features.Community.Shop.Catalog.{
    AnticeilOriginals,
    DefaultCollections,
    LegacyRetiredIds,
    NectarExclusive
  }

  @seed_key "community_shop_catalog_seeded_v21_autumn_harvest"

  def builtin_shop_descriptions,
    do: NectarExclusive.items() ++ AnticeilOriginals.items()

  def legacy_retired_shop_ids, do: LegacyRetiredIds.ids()

  def seed_key,
    do: "#{@seed_key}_#{Anticeil.Features.Billing.Shop.cosmetic_asset_version()}"

  def default_shop_collections, do: DefaultCollections.collections()
end