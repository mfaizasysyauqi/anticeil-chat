defmodule Anticeil.Features.Badges.Definitions.Playtime do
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
    }
  ]

  def badges, do: @badges
end
