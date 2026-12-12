defmodule AnticeilChatApi.Features.Community.Shop do
  alias AnticeilChatApi.Features.Community.Shop.{
    Catalog,
    CatalogData,
    Equip,
    Purchase,
    Storefront
  }

  def legacy_retired_shop_ids, do: CatalogData.legacy_retired_shop_ids()
  def default_shop_collections, do: CatalogData.default_shop_collections()
  def initial_shop_items, do: Catalog.initial_shop_items()
  def is_shop_media_asset_url(url), do: Catalog.is_shop_media_asset_url(url)
  def is_builtin_shop_item?(item), do: Catalog.is_builtin_shop_item?(item)
  def sanitize_shop_items(items), do: Catalog.sanitize_shop_items(items)
  def get_or_seed_shop_items, do: Catalog.get_or_seed_shop_items()
  def get_shop_items(query \\ %{}), do: Catalog.get_shop_items(query)
  def create_shop_item(caller_id, body), do: Catalog.create_shop_item(caller_id, body)
  def delete_shop_item(caller_id, item_id), do: Catalog.delete_shop_item(caller_id, item_id)
  def get_shop_featured, do: Storefront.get_shop_featured()
  def update_shop_featured(caller_id, body), do: Storefront.update_shop_featured(caller_id, body)
  def get_shop_balance(caller_id), do: Storefront.get_shop_balance(caller_id)
  def topup_shop_balance(caller_id, body), do: Storefront.topup_shop_balance(caller_id, body)
  def get_shop_inventory(caller_id), do: Storefront.get_shop_inventory(caller_id)
  def get_shop_wishlist(caller_id), do: Storefront.get_shop_wishlist(caller_id)

  def toggle_shop_wishlist(caller_id, item_id, body \\ %{}),
    do: Storefront.toggle_shop_wishlist(caller_id, item_id, body)

  def purchase_shop_item(caller_id, body), do: Purchase.purchase_shop_item(caller_id, body)
  def equip_item(caller_id, body), do: Equip.equip_item(caller_id, body)
end
