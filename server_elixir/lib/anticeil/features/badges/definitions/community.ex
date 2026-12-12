defmodule Anticeil.Features.Badges.Definitions.Community do
  @badges [
    %{
      id: "colony_boosting",
      category: "Colony Boosting",
      name: "Colony Boosting",
      defaultTitle: "COLONY BOOSTING",
      description:
        "Keep boosting your favorite Colonies to level up this crystal badge over time.",
      lockedDescription: "Boost 1 colony to unlock this badge.",
      actionType: "boost",
      actionLabel: "Boost a colony",
      unitSingular: "month",
      unitPlural: "months",
      tiers: [
        %{
          id: "boost_1m",
          name: "Booster I",
          threshold: 1,
          requirementLabel: "1 month",
          color: "#f472b6",
          tierIndex: 0
        },
        %{
          id: "boost_2m",
          name: "Booster II",
          threshold: 2,
          requirementLabel: "2 months",
          color: "#e879f9",
          tierIndex: 1
        },
        %{
          id: "boost_3m",
          name: "Booster III",
          threshold: 3,
          requirementLabel: "3 months",
          color: "#c084fc",
          tierIndex: 2
        },
        %{
          id: "boost_6m",
          name: "Booster IV",
          threshold: 6,
          requirementLabel: "6 months",
          color: "#a855f7",
          tierIndex: 3
        },
        %{
          id: "boost_9m",
          name: "Booster V",
          threshold: 9,
          requirementLabel: "9 months",
          color: "#ec4899",
          tierIndex: 4
        },
        %{
          id: "boost_12m",
          name: "Booster VI",
          threshold: 12,
          requirementLabel: "12 months",
          color: "#f43f5e",
          tierIndex: 5
        },
        %{
          id: "boost_15m",
          name: "Booster VII",
          threshold: 15,
          requirementLabel: "15 months",
          color: "#fb7185",
          tierIndex: 6
        },
        %{
          id: "boost_18m",
          name: "Booster VIII",
          threshold: 18,
          requirementLabel: "18 months",
          color: "#d946ef",
          tierIndex: 7
        },
        %{
          id: "boost_24m",
          name: "Booster IX",
          threshold: 24,
          requirementLabel: "24+ months",
          color: "#fbbf24",
          tierIndex: 8
        }
      ]
    },
    %{
      id: "dew_apprentice",
      category: "Dew Shop",
      name: "Dew Apprentice",
      defaultTitle: "DEW APPRENTICE",
      description:
        "Unlocked automatically after buying your first item with Dew in the Dew Shop.",
      lockedDescription:
        "Buy 1 item with Dew in the Dew Shop to unlock this badge automatically.",
      actionType: "shop",
      actionLabel: "Dew Shop",
      unitSingular: "item",
      unitPlural: "items",
      tiers: []
    },
    %{
      id: "gifting",
      category: "Gifting",
      name: "Gifting",
      defaultTitle: "GIFTING",
      description: "Send Nectar or Colony Boost gifts to friends to evolve your Gifting badge.",
      lockedDescription: "Send 1 gift to unlock this badge.",
      actionType: "gifts",
      actionLabel: "Send Gift",
      unitSingular: "gift",
      unitPlural: "gifts",
      tiers: [
        %{
          id: "patron",
          name: "Patron",
          threshold: 1,
          requirementLabel: "1 gift",
          color: "#38bdf8",
          tierIndex: 0
        },
        %{
          id: "champion",
          name: "Champion",
          threshold: 2,
          requirementLabel: "2 gifts",
          color: "#2dd4bf",
          tierIndex: 1
        },
        %{
          id: "luminary",
          name: "Luminary",
          threshold: 3,
          requirementLabel: "3 gifts",
          color: "#f472b6",
          tierIndex: 2
        },
        %{
          id: "icon",
          name: "Icon",
          threshold: 6,
          requirementLabel: "6 gifts",
          color: "#a855f7",
          tierIndex: 3
        },
        %{
          id: "hero",
          name: "Hero",
          threshold: 10,
          requirementLabel: "10 gifts",
          color: "#d946ef",
          tierIndex: 4
        },
        %{
          id: "legend",
          name: "Legend",
          threshold: 20,
          requirementLabel: "20+ gifts",
          color: "#f59e0b",
          tierIndex: 5
        }
      ]
    },
    %{
      id: "game_variety",
      category: "Game Variety",
      name: "Game Variety",
      defaultTitle: "GAME VARIETY",
      description: "Play more detectable games or Anticeil activities to level up this badge.",
      lockedDescription:
        "Play 2 detectable PC games or Anticeil activities to unlock this badge.",
      actionType: "games",
      actionLabel: "Manage Games",
      unitSingular: "game",
      unitPlural: "games",
      tiers: [
        %{
          id: "sampler",
          name: "Sampler",
          threshold: 2,
          requirementLabel: "2 games",
          color: "#94a3b8",
          tierIndex: 0
        },
        %{
          id: "dabbler",
          name: "Dabbler",
          threshold: 5,
          requirementLabel: "5 games",
          color: "#86efac",
          tierIndex: 1
        },
        %{
          id: "enthusiast",
          name: "Enthusiast",
          threshold: 10,
          requirementLabel: "10 games",
          color: "#22c55e",
          tierIndex: 2
        },
        %{
          id: "ranger",
          name: "Ranger",
          threshold: 15,
          requirementLabel: "15 games",
          color: "#06b6d4",
          tierIndex: 3
        },
        %{
          id: "explorer",
          name: "Explorer",
          threshold: 20,
          requirementLabel: "20 games",
          color: "#0ea5e9",
          tierIndex: 4
        },
        %{
          id: "adventurer",
          name: "Adventurer",
          threshold: 30,
          requirementLabel: "30 games",
          color: "#3b82f6",
          tierIndex: 5
        },
        %{
          id: "voyager",
          name: "Voyager",
          threshold: 40,
          requirementLabel: "40 games",
          color: "#8b5cf6",
          tierIndex: 6
        },
        %{
          id: "maverick",
          name: "Maverick",
          threshold: 60,
          requirementLabel: "60 games",
          color: "#d946ef",
          tierIndex: 7
        },
        %{
          id: "polymath",
          name: "Polymath",
          threshold: 80,
          requirementLabel: "80 games",
          color: "#ef4444",
          tierIndex: 8
        },
        %{
          id: "universalist",
          name: "Universalist",
          threshold: 100,
          requirementLabel: "100+ games",
          color: "#f59e0b",
          tierIndex: 9
        }
      ]
    },
    %{
      id: "anticeil_staff",
      category: "Platform",
      name: "Anticeil Staff",
      defaultTitle: "ANTICEIL STAFF",
      description: "Official Anticeil platform administrator and engineering team member.",
      lockedDescription: "Reserved for Anticeil team members.",
      unitSingular: "role",
      unitPlural: "roles",
      rarity: "staff",
      staffOnly: true,
      tiers: []
    }
  ]

  def badges, do: @badges
end
