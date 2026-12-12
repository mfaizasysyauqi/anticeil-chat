defmodule Anticeil.Features.Badges.Definitions.Account do
  @badges [
    %{
      id: "account_age",
      category: "Account Age",
      name: "Account Age",
      defaultTitle: "ACCOUNT AGE",
      description:
        "Keep an active Anticeil account to level up this badge. Time will do the rest.",
      lockedDescription:
        "Reach 1 year with an active Anticeil account to unlock your first tree badge.",
      unitSingular: "month",
      unitPlural: "months",
      tiers: [
        %{
          id: "seed",
          name: "Seed",
          threshold: 12,
          requirementLabel: "1 year",
          color: "#94a3b8",
          tierIndex: 0
        },
        %{
          id: "sprout",
          name: "Sprout",
          threshold: 24,
          requirementLabel: "2 years",
          color: "#84cc16",
          tierIndex: 1
        },
        %{
          id: "sapling",
          name: "Sapling",
          threshold: 36,
          requirementLabel: "3 years",
          color: "#22c55e",
          tierIndex: 2
        },
        %{
          id: "bud",
          name: "Bud",
          threshold: 48,
          requirementLabel: "4 years",
          color: "#14b8a6",
          tierIndex: 3
        },
        %{
          id: "blossom",
          name: "Blossom",
          threshold: 60,
          requirementLabel: "5 years",
          color: "#06b6d4",
          tierIndex: 4
        },
        %{
          id: "redwood",
          name: "Redwood",
          threshold: 72,
          requirementLabel: "6 years",
          color: "#3b82f6",
          tierIndex: 5
        },
        %{
          id: "sequoia",
          name: "Sequoia",
          threshold: 84,
          requirementLabel: "7 years",
          color: "#8b5cf6",
          tierIndex: 6
        },
        %{
          id: "bristlecone",
          name: "Bristlecone",
          threshold: 96,
          requirementLabel: "8 years",
          color: "#a855f7",
          tierIndex: 7
        },
        %{
          id: "stromatolite",
          name: "Stromatolite",
          threshold: 108,
          requirementLabel: "9 years",
          color: "#ef4444",
          tierIndex: 8
        },
        %{
          id: "primordial",
          name: "Primordial",
          threshold: 120,
          requirementLabel: "10+ years",
          color: "#f59e0b",
          tierIndex: 9
        }
      ]
    },
    %{
      id: "legacy_account",
      category: "Legacy Badge",
      name: "Legacy Username",
      defaultTitle: "LEGACY USERNAME",
      description: "Unlocked with the release of the Anticeil handle & identity system.",
      lockedDescription:
        "Claim a unique @username handle on your Anticeil account to unlock this badge.",
      unitSingular: "handle",
      unitPlural: "handles",
      rarity: "legacy",
      tiers: []
    },
    %{
      id: "quest_champion",
      category: "Quests",
      name: "Quest Champion",
      defaultTitle: "COMPLETED A QUEST",
      description:
        "Earned by completing and claiming rewards from an Anticeil Quest in the Quests hub.",
      lockedDescription: "Complete and claim 1 Quest in Anticeil Quests to unlock this badge.",
      actionType: "quests",
      actionLabel: "Explore Quests",
      unitSingular: "quest",
      unitPlural: "quests",
      tiers: []
    },
    %{
      id: "nectar_subscriber",
      category: "Nectar",
      name: "Nectar Starter",
      defaultTitle: "NECTAR STARTER",
      description:
        "Stay subscribed to Pollen, Nectar, or Royal Enterprise to evolve your supporter emblem.",
      lockedDescription: "Subscribe to Nectar to unlock this badge.",
      actionType: "nectar",
      actionLabel: "Get Nectar",
      unitSingular: "month",
      unitPlural: "months",
      tiers: [
        %{
          id: "starter",
          name: "Starter",
          threshold: 0,
          requirementLabel: "Active plan",
          color: "#94a3b8",
          tierIndex: 0
        },
        %{
          id: "bronze",
          name: "Bronze",
          threshold: 1,
          requirementLabel: "1 month",
          color: "#ea580c",
          tierIndex: 1
        },
        %{
          id: "silver",
          name: "Silver",
          threshold: 3,
          requirementLabel: "3 months",
          color: "#cbd5e1",
          tierIndex: 2
        },
        %{
          id: "gold",
          name: "Gold",
          threshold: 6,
          requirementLabel: "6 months",
          color: "#f59e0b",
          tierIndex: 3
        },
        %{
          id: "platinum",
          name: "Platinum",
          threshold: 12,
          requirementLabel: "1 year",
          color: "#38bdf8",
          tierIndex: 4
        },
        %{
          id: "diamond",
          name: "Diamond",
          threshold: 24,
          requirementLabel: "2 years",
          color: "#a855f7",
          tierIndex: 5
        },
        %{
          id: "emerald",
          name: "Emerald",
          threshold: 36,
          requirementLabel: "3 years",
          color: "#4ade80",
          tierIndex: 6
        },
        %{
          id: "ruby",
          name: "Ruby",
          threshold: 60,
          requirementLabel: "5 years",
          color: "#f43f5e",
          tierIndex: 7
        },
        %{
          id: "opal",
          name: "Opal",
          threshold: 72,
          requirementLabel: "6+ years",
          color: "#ec4899",
          tierIndex: 8
        }
      ]
    }
  ]

  def badges, do: @badges
end
