defmodule AnticeilChatApi.Features.Badges.Definitions do
  @badges [
    %{
      id: "game_hours",
      category: "Playtime",
      name: "Hours Played",
      defaultTitle: "HOURS PLAYED",
      description:
        "Play more hours of detectable PC games or Anticeil activities with Anticeil open to level up this badge.",
      lockedDescription:
        "Play 1 hour of detectable games or Anticeil activities to unlock this badge.",
      actionType: "games",
      actionLabel: "Manage Games",
      unitSingular: "hour of games",
      unitPlural: "hours of games",
      tiers: [
        %{
          id: "casual",
          name: "Casual",
          threshold: 1,
          requirementLabel: "1 hour",
          color: "#94a3b8",
          tierIndex: 0
        },
        %{
          id: "recreational",
          name: "Recreational",
          threshold: 5,
          requirementLabel: "5 hours",
          color: "#84cc16",
          tierIndex: 1
        },
        %{
          id: "dedicated",
          name: "Dedicated",
          threshold: 20,
          requirementLabel: "20 hours",
          color: "#22c55e",
          tierIndex: 2
        },
        %{
          id: "committed",
          name: "Committed",
          threshold: 75,
          requirementLabel: "75 hours",
          color: "#14b8a6",
          tierIndex: 3
        },
        %{
          id: "serious",
          name: "Serious",
          threshold: 150,
          requirementLabel: "150 hours",
          color: "#06b6d4",
          tierIndex: 4
        },
        %{
          id: "devoted",
          name: "Devoted",
          threshold: 300,
          requirementLabel: "300 hours",
          color: "#3b82f6",
          tierIndex: 5
        },
        %{
          id: "seasoned",
          name: "Seasoned",
          threshold: 500,
          requirementLabel: "500 hours",
          color: "#8b5cf6",
          tierIndex: 6
        },
        %{
          id: "ironclad",
          name: "Ironclad",
          threshold: 1000,
          requirementLabel: "1,000 hours",
          color: "#ec4899",
          tierIndex: 7
        },
        %{
          id: "unshakeable",
          name: "Unshakeable",
          threshold: 2000,
          requirementLabel: "2,000 hours",
          color: "#ef4444",
          tierIndex: 8
        },
        %{
          id: "eternal",
          name: "Eternal",
          threshold: 5000,
          requirementLabel: "5,000+ hours",
          color: "#f59e0b",
          tierIndex: 9
        }
      ]
    },
    %{
      id: "stream_hours",
      category: "Streaming",
      name: "Streaming",
      defaultTitle: "STREAMING",
      description:
        "Stream more hours to other users in voice or stage channels to level up this badge.",
      lockedDescription: "Stream for 1 hour in any voice or DM call to unlock this badge.",
      unitSingular: "hour",
      unitPlural: "hours",
      tiers: [
        %{
          id: "newcomer",
          name: "Newcomer",
          threshold: 1,
          requirementLabel: "1 hour",
          color: "#94a3b8",
          tierIndex: 0
        },
        %{
          id: "fledgling",
          name: "Fledgling",
          threshold: 5,
          requirementLabel: "5 hours",
          color: "#84cc16",
          tierIndex: 1
        },
        %{
          id: "breakout",
          name: "Breakout",
          threshold: 20,
          requirementLabel: "20 hours",
          color: "#22c55e",
          tierIndex: 2
        },
        %{
          id: "standout",
          name: "Standout",
          threshold: 75,
          requirementLabel: "75 hours",
          color: "#14b8a6",
          tierIndex: 3
        },
        %{
          id: "trendsetter",
          name: "Trendsetter",
          threshold: 150,
          requirementLabel: "150 hours",
          color: "#06b6d4",
          tierIndex: 4
        },
        %{
          id: "headliner",
          name: "Headliner",
          threshold: 300,
          requirementLabel: "300 hours",
          color: "#3b82f6",
          tierIndex: 5
        },
        %{
          id: "star",
          name: "Star",
          threshold: 500,
          requirementLabel: "500 hours",
          color: "#8b5cf6",
          tierIndex: 6
        },
        %{
          id: "sensation",
          name: "Sensation",
          threshold: 1000,
          requirementLabel: "1,000 hours",
          color: "#ec4899",
          tierIndex: 7
        },
        %{
          id: "visionary",
          name: "Visionary",
          threshold: 2000,
          requirementLabel: "2,000 hours",
          color: "#ef4444",
          tierIndex: 8
        },
        %{
          id: "phenomenon",
          name: "Phenomenon",
          threshold: 5000,
          requirementLabel: "5,000+ hours",
          color: "#f59e0b",
          tierIndex: 9
        }
      ]
    },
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
    },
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

  def valid_badge_ids do
    badges() |> Enum.map(& &1.id) |> MapSet.new()
  end
end
