defmodule Anticeil.Features.Badges.Domain.UseCases.GetUserBadgesSummary do
  alias Anticeil.Config.Env
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Badges.{Definitions, Evaluators, Utils}
  alias Anticeil.Features.Badges.Data.Repositories.BadgeSourcesRepository
  alias Anticeil.Features.Billing.{Dew, Plans}

  def execute(user_id) do
    clean_user_id = user_id |> to_string() |> String.trim()

    stored = Utils.load_stored_stats(clean_user_id)
    account = BadgeSourcesRepository.fetch_user_account_meta(clean_user_id)
    sub = BadgeSourcesRepository.fetch_subscription_summary(clean_user_id)
    boost = BadgeSourcesRepository.fetch_boost_summary(clean_user_id)
    gifts = BadgeSourcesRepository.fetch_gifts_summary(clean_user_id)

    claimed_quests = list_or_empty(Kv.get("community_quests_claimed_#{clean_user_id}", []))
    inventory = list_or_empty(Kv.get("community_shop_inventory_#{clean_user_id}", []))
    registered_games = list_or_empty(Kv.get("community_games_#{clean_user_id}", []))
    balance = Dew.load_user_dew_balance(clean_user_id)

    game_set =
      stored["gamesPlayed"]
      |> Enum.map(&(&1 |> String.trim() |> String.downcase()))
      |> Enum.reject(&(&1 == ""))
      |> MapSet.new()
      |> then(fn set ->
        Enum.reduce(registered_games, set, fn game, acc ->
          name = game && game["name"] |> to_string() |> String.trim() |> String.downcase()
          if name in [nil, ""], do: acc, else: MapSet.put(acc, name)
        end)
      end)

    unique_games_count = MapSet.size(game_set)
    play_hours = div(stored["playtimeSeconds"], 3600)
    stream_hours = div(stored["streamSeconds"], 3600)
    age_info = Utils.diff_months_and_parts(account.createdAt)

    first_dew_purchase = Enum.find(inventory, fn item -> dew_purchase?(item) end)
    has_dew_apprentice_item = first_dew_purchase != nil

    dew_balance =
      cond do
        is_number(balance["dew"]) -> balance["dew"]
        is_number(balance["orbs"]) -> balance["orbs"]
        true -> 0
      end

    state = Evaluators.new(stored["hiddenBadges"], stored["seenBadges"], stored["unlockedAtMap"])

    {evaluated, state} =
      Enum.reduce(Definitions.badges(), {[], state}, fn definition, {acc, state} ->
        case definition.id do
          "anticeil_staff" ->
            is_staff =
              Env.is_official_platform_admin_email(account.email) or
                String.upcase(to_string(account.platformRole || "")) == "STAFF"

            if is_staff do
              subtitle =
                "Anticeil Team • #{if Utils.format_short_date(account.createdAt) != "", do: Utils.format_short_date(account.createdAt), else: "Verified"}"

              {badge, state} =
                Evaluators.evaluate_single_badge(state, definition, true, 1, %{
                  subtitle: subtitle,
                  color: "#38bdf8",
                  deterministic_unlocked_at: account.createdAt
                })

              {acc ++ [badge], state}
            else
              {acc, state}
            end

          "game_hours" ->
            {badge, state} = Evaluators.evaluate_multi_tier_badge(state, definition, play_hours)
            {acc ++ [badge], state}

          "stream_hours" ->
            {badge, state} = Evaluators.evaluate_multi_tier_badge(state, definition, stream_hours)
            {acc ++ [badge], state}

          "account_age" ->
            {badge, state} =
              Evaluators.evaluate_multi_tier_badge(state, definition, age_info.totalMonths, %{
                unlocked_subtitle: fn _tier -> age_info.formattedDuration end,
                deterministic_unlocked_at: fn tier ->
                  Utils.add_months_to_iso(account.createdAt, tier.threshold)
                end,
                format_remaining: fn remaining ->
                  "#{remaining} more #{if remaining == 1, do: "month", else: "months"}"
                end
              })

            {acc ++ [badge], state}

          "legacy_account" ->
            has_handle = account.username not in [nil, ""]
            unlocked_date = Utils.format_short_date(account.createdAt)

            subtitle =
              if account.username do
                "@#{account.username} • #{if unlocked_date != "", do: "Unlocked #{unlocked_date}", else: "iykyk"}"
              else
                "Unlocked"
              end

            {badge, state} =
              Evaluators.evaluate_single_badge(
                state,
                definition,
                has_handle,
                if(has_handle, do: 1, else: 0),
                %{
                  subtitle: subtitle,
                  color: "#10b981",
                  deterministic_unlocked_at: account.createdAt
                }
              )

            {acc ++ [badge], state}

          "quest_champion" ->
            count = length(claimed_quests)

            {badge, state} =
              Evaluators.evaluate_single_badge(state, definition, count >= 1, count, %{
                subtitle: "#{count} #{if count == 1, do: "quest", else: "quests"} completed",
                color: "#818cf8"
              })

            {acc ++ [badge], state}

          "nectar_subscriber" ->
            {badge, state} =
              Evaluators.evaluate_multi_tier_badge(state, definition, sub.months, %{
                force_locked: not sub.isEntitled,
                unlocked_subtitle: fn tier ->
                  if tier.threshold == 0 do
                    Plans.get_subscription_plan_meta(sub.planId).planName
                  else
                    "#{sub.months} #{if sub.months == 1, do: "month", else: "months"} subscribed"
                  end
                end,
                deterministic_unlocked_at: fn _tier -> sub.firstSubscribedAt end,
                format_remaining: fn remaining ->
                  "#{remaining} more #{if remaining == 1, do: "month", else: "months"}"
                end
              })

            badge =
              if sub.isEntitled do
                case sub.planId do
                  "royal_enterprise" ->
                    badge
                    |> Map.put(:name, "Sovereign Crown")
                    |> Map.put(:title, "SOVEREIGN CROWN dY``")
                    |> Map.put(:currentTierColor, "#f59e0b")

                  "nectar_basic" ->
                    badge
                    |> Map.put(:name, "Pollen Tier")
                    |> Map.put(:title, "POLLEN dYO�")
                    |> Map.put(:currentTierColor, "#facc15")

                  _ ->
                    badge
                end
              else
                badge
              end

            {acc ++ [badge], state}

          "colony_boosting" ->
            {badge, state} =
              Evaluators.evaluate_multi_tier_badge(state, definition, boost.months, %{
                force_locked: boost.activeCount <= 0 and boost.months <= 0,
                unlocked_subtitle: fn _tier ->
                  "#{boost.months} #{if boost.months == 1, do: "month", else: "months"} boosting"
                end,
                deterministic_unlocked_at: fn _tier -> boost.firstBoostAt end,
                format_remaining: fn remaining ->
                  "#{remaining} more #{if remaining == 1, do: "month", else: "months"}"
                end
              })

            {acc ++ [badge], state}

          "dew_apprentice" ->
            date_str =
              Utils.format_short_date(first_dew_purchase && first_dew_purchase["purchasedAt"])

            {badge, state} =
              Evaluators.evaluate_single_badge(
                state,
                definition,
                has_dew_apprentice_item,
                if(has_dew_apprentice_item, do: 1, else: 0),
                %{
                  subtitle:
                    if(date_str != "",
                      do: "Dew Shop • Unlocked #{date_str}",
                      else: "Unlocked on 1st Dew Purchase"
                    ),
                  color: "#a855f7",
                  deterministic_unlocked_at:
                    first_dew_purchase && first_dew_purchase["purchasedAt"]
                }
              )

            {acc ++ [badge], state}

          "gifting" ->
            {badge, state} =
              Evaluators.evaluate_multi_tier_badge(state, definition, gifts.sentCount, %{
                unlocked_subtitle: fn _tier ->
                  "#{gifts.sentCount} #{if gifts.sentCount == 1, do: "gift", else: "gifts"} sent"
                end,
                deterministic_unlocked_at: fn tier ->
                  if tier.tierIndex == 0, do: gifts.firstGiftAt, else: nil
                end,
                format_remaining: fn remaining ->
                  "#{remaining} more #{if remaining == 1, do: "gift", else: "gifts"}"
                end
              })

            {acc ++ [badge], state}

          "game_variety" ->
            {badge, state} =
              Evaluators.evaluate_multi_tier_badge(state, definition, unique_games_count, %{
                unlocked_subtitle: fn _tier ->
                  "#{unique_games_count} #{if unique_games_count == 1, do: "game", else: "games"} played"
                end,
                format_remaining: fn remaining ->
                  "#{remaining} more #{if remaining == 1, do: "game", else: "games"}"
                end
              })

            {acc ++ [badge], state}

          _ ->
            {acc, state}
        end
      end)

    if Evaluators.was_unlocked_at_changed(state) and
         clean_user_id not in ["", "default-user", "me"] do
      Utils.save_stored_stats(Map.put(stored, "unlockedAtMap", state.unlockedAtMap))
      EventBus.publish("badges:updated", %{"userId" => clean_user_id})
    end

    order_map =
      stored["badgeOrder"]
      |> Enum.with_index()
      |> Map.new()

    sorted =
      Enum.sort_by(evaluated, fn badge ->
        {if(badge.unlocked, do: 0, else: 1), Map.get(order_map, badge.id, 999)}
      end)

    unlocked_count = Enum.count(sorted, & &1.unlocked)
    unseen_count = Enum.count(sorted, & &1.isUnseen)

    %{
      userId: clean_user_id,
      badges: sorted,
      unlockedCount: unlocked_count,
      unseenCount: unseen_count,
      dewBalance: dew_balance,
      stats: %{
        accountCreatedAt: account.createdAt,
        accountAgeMonths: age_info.totalMonths,
        playtimeSeconds: stored["playtimeSeconds"],
        streamSeconds: stored["streamSeconds"],
        uniqueGamesCount: unique_games_count,
        giftsSentCount: gifts.sentCount,
        questsClaimedCount: length(claimed_quests),
        activeBoostsCount: boost.activeCount,
        boostMonths: boost.months,
        subscriptionMonths: sub.months,
        hasDewApprenticeItem: has_dew_apprentice_item,
        hiddenBadges: stored["hiddenBadges"],
        badgeOrder: stored["badgeOrder"]
      }
    }
  end

  defp dew_purchase?(nil), do: false

  defp dew_purchase?(item) when is_map(item) do
    cond do
      item["id"] in ["dew_apprentice_badge", "orbs_apprentice_badge"] or
          item["category"] == "profile_badge" ->
        true

      true ->
        tx_id = to_string(item["transactionId"] || "")

        cond do
          String.starts_with?(tx_id, "GFT-") or item["paymentGateway"] == "dew_gift" ->
            false

          String.starts_with?(tx_id, "dew_") or String.starts_with?(tx_id, "orb_") ->
            true

          true ->
            dew_price = Utils.to_number(item["priceDew"] || item["priceOrbs"] || 0)
            item["allowDew"] != false and dew_price > 0 and item["paymentGateway"] in [nil, ""]
        end
    end
  end

  defp dew_purchase?(_), do: false

  defp list_or_empty(value) when is_list(value), do: value
  defp list_or_empty(_), do: []
end
