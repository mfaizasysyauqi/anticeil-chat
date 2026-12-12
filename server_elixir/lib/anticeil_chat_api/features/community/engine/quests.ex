defmodule AnticeilChatApi.Features.Community.Engine.Quests do
  alias AnticeilChatApi.Core.{Kv, Time, Users}

  @initial_quests []

  def initial_quests, do: @initial_quests

  def get_quests(user_id \\ "guest") do
    deleted_ids = deleted_ids()
    raw_list = quest_list()
    quest_list = Enum.reject(raw_list, &(is_map(&1) and &1["id"] in deleted_ids))

    if length(quest_list) != length(raw_list) do
      Kv.set("community_quests_list", quest_list)
    end

    user_state =
      case Kv.get("community_quests_user_#{user_id}", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    {:ok,
     Enum.map(quest_list, fn quest ->
       state = user_state[quest["id"]] || %{}

       quest
       |> Map.put("status", state["status"] || "available")
       |> Map.put("progress", state["progress"] || 0)
       |> Map.put("acceptedAt", state["acceptedAt"] || nil)
       |> Map.put("claimedAt", state["claimedAt"] || nil)
     end)}
  end

  def create_quest(caller_id, body) do
    if not Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    else
      quest = %{
        "id" => body["id"] || "quest_#{System.system_time(:millisecond)}_#{random_suffix()}",
        "title" => body["title"] || "Misi Komunitas Baru",
        "subtitle" => body["subtitle"] || "Selesaikan misi untuk mendapatkan Dew gratis.",
        "category" => body["category"] || "activity",
        "promoter" => body["promoter"] || "Anticeil Community",
        "coverUrl" =>
          body["coverUrl"] ||
            "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&auto=format&fit=crop&q=80",
        "badge" => body["badge"] || "Misi Baru",
        "rewardDew" => to_number(body["rewardDew"], 50),
        "rewardIcon" => "💧",
        "target" => to_number(body["target"], 1),
        "unit" => body["unit"] || "kali",
        "actionLabel" => body["actionLabel"] || "Luncurkan",
        "appId" => body["appId"] || "chat",
        "endsAt" => body["endsAt"] || "2026-12-31T23:59:59Z",
        "status" => "available",
        "progress" => 0,
        "createdAt" => Time.now_iso()
      }

      current_deleted = deleted_ids()

      if quest["id"] in current_deleted do
        Kv.set("community_quests_deleted_ids", Enum.reject(current_deleted, &(&1 == quest["id"])))
      end

      current_list = quest_list()

      updated =
        [
          quest
          | Enum.reject(
              current_list,
              &(is_map(&1) and (&1["id"] == quest["id"] or &1["id"] in current_deleted))
            )
        ]

      Kv.set("community_quests_list", updated)

      {:ok,
       %{
         success: true,
         message: "Quest \"#{quest["title"]}\" berhasil ditambahkan! 🎉",
         quest: quest,
         quests: updated
       }}
    end
  end

  def update_quest(caller_id, quest_id, body) do
    if not Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    else
      current_list = quest_list()
      index = Enum.find_index(current_list, &(is_map(&1) and &1["id"] == quest_id))

      if index == nil do
        {:ok, %{success: false, message: "Quest tidak ditemukan."}}
      else
        existing = Enum.at(current_list, index)

        updated_quest =
          existing
          |> Map.merge(body)
          |> Map.put("id", quest_id)
          |> Map.put(
            "rewardDew",
            if(body["rewardDew"] != nil,
              do: to_number(body["rewardDew"], 0),
              else: existing["rewardDew"]
            )
          )
          |> Map.put(
            "target",
            if(body["target"] != nil, do: to_number(body["target"], 0), else: existing["target"])
          )

        Kv.set("community_quests_list", List.replace_at(current_list, index, updated_quest))

        {:ok,
         %{
           success: true,
           message: "Quest \"#{updated_quest["title"]}\" berhasil diperbarui! ✅",
           quest: updated_quest
         }}
      end
    end
  end

  def delete_quest(caller_id, quest_id) do
    if not Users.is_official_platform_admin?(caller_id) do
      {:error, 403, %{error: "FORBIDDEN", message: "Khusus administrator resmi Anticeil."}}
    else
      current_deleted = deleted_ids()

      if quest_id not in current_deleted do
        Kv.set("community_quests_deleted_ids", current_deleted ++ [quest_id])
      end

      current_list = quest_list()

      updated =
        Enum.reject(
          current_list,
          &(is_map(&1) and (&1["id"] == quest_id or &1["id"] in current_deleted))
        )

      Kv.set("community_quests_list", updated)

      {:ok,
       %{
         success: true,
         message: "Quest berhasil dihapus dari daftar!",
         deletedId: quest_id,
         quests: updated
       }}
    end
  end

  def accept_quest(caller_id, quest_id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      quest_list = quest_list()
      target = Enum.find(quest_list, &(is_map(&1) and &1["id"] == quest_id))

      if target == nil do
        {:ok, %{success: false, message: "Quest tidak ditemukan."}}
      else
        state_key = "community_quests_user_#{caller_id}"

        user_quests_state =
          case Kv.get(state_key, %{}) do
            %{} = map -> map
            _ -> %{}
          end

        existing = user_quests_state[quest_id] || %{}

        if existing["status"] == "claimed" do
          {:ok, %{success: false, message: "Quest ini sudah Anda klaim sebelumnya."}}
        else
          next_state =
            existing
            |> Map.put(
              "status",
              if(existing["status"] == "completed", do: "completed", else: "in_progress")
            )
            |> Map.put("progress", existing["progress"] || 0)
            |> Map.put("acceptedAt", existing["acceptedAt"] || Time.now_iso())

          user_quests_state = Map.put(user_quests_state, quest_id, next_state)
          Kv.set(state_key, user_quests_state)

          {:ok,
           %{
             success: true,
             message:
               "Quest \"#{target["title"]}\" berhasil diterima! Selesaikan untuk mendapatkan #{target["rewardDew"]} Dew. 🎉",
             quest: Map.merge(target, next_state)
           }}
        end
      end
    end
  end

  def progress_quest(caller_id, quest_id, amount \\ 1) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      step_amount = amount |> to_number(1) |> round() |> max(1) |> min(5)
      target = Enum.find(quest_list(), &(is_map(&1) and &1["id"] == quest_id))

      if target == nil do
        {:ok, %{success: false, message: "Quest tidak ditemukan."}}
      else
        state_key = "community_quests_user_#{caller_id}"
        user_state = normalize_map(Kv.get(state_key, %{}))
        existing = user_state[quest_id]

        cond do
          existing == nil or existing["status"] == "available" ->
            {:error, 400,
             %{success: false, message: "Terima misi terlebih dahulu sebelum mencatat progres."}}

          existing["status"] == "claimed" ->
            {:ok, %{success: false, message: "Quest ini sudah diklaim."}}

          true ->
            new_progress = min(target["target"], (existing["progress"] || 0) + step_amount)
            new_status = if new_progress >= target["target"], do: "completed", else: "in_progress"

            updated =
              existing
              |> Map.put("status", new_status)
              |> Map.put("progress", new_progress)
              |> Map.put(
                "completedAt",
                if(new_status == "completed",
                  do: existing["completedAt"] || Time.now_iso(),
                  else: nil
                )
              )

            Kv.set(state_key, Map.put(user_state, quest_id, updated))

            message =
              if new_status == "completed",
                do: "Selamat! Quest \"#{target["title"]}\" telah selesai! Klaim Dew sekarang. 🎉",
                else: "Progress quest \"#{target["title"]}\" diperbarui."

            {:ok, %{success: true, message: message, quest: Map.merge(target, updated)}}
        end
      end
    end
  end

  def claim_quest(caller_id, quest_id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      :global.trans({{:user_economy, caller_id}, self()}, fn ->
        do_claim_quest(caller_id, quest_id)
      end)
    end
  end

  defp do_claim_quest(caller_id, quest_id) do
    target = Enum.find(quest_list(), &(is_map(&1) and &1["id"] == quest_id))

    if target == nil do
      {:error, 404, %{success: false, message: "Quest tidak ditemukan."}}
    else
      state_key = "community_quests_user_#{caller_id}"
      user_state = normalize_map(Kv.get(state_key, %{}))
      existing = user_state[quest_id] || %{}

      cond do
        existing["status"] == "claimed" ->
          {:error, 409, %{success: false, message: "Hadiah quest ini sudah pernah diklaim."}}

        existing["status"] != "completed" ->
          {:error, 400,
           %{success: false, message: "Selesaikan quest hingga 100% sebelum mengklaim Dew."}}

        true ->
          updated =
            existing
            |> Map.put("status", "claimed")
            |> Map.put("progress", target["target"])
            |> Map.put("claimedAt", Time.now_iso())

          Kv.set(state_key, Map.put(user_state, quest_id, updated))

          new_balance =
            AnticeilChatApi.Features.Billing.Dew.credit_seasonal_dew(
              caller_id,
              target["rewardDew"]
            )

          claimed_key = "community_quests_claimed_#{caller_id}"
          claimed_history = Kv.get(claimed_key, [])
          claimed_history = if is_list(claimed_history), do: claimed_history, else: []

          claimed_record = Map.put(target, "claimedAt", Time.now_iso())

          Kv.set(
            claimed_key,
            [
              claimed_record
              | Enum.reject(claimed_history, &(is_map(&1) and &1["id"] == quest_id))
            ]
          )

          {:ok,
           %{
             success: true,
             message:
               "Selamat! Anda berhasil mengklaim +#{target["rewardDew"]} Dew Musiman (#{new_balance.seasonLabel}) dari quest \"#{target["title"]}\"! 🎉",
             rewardDew: target["rewardDew"],
             newBalance: new_balance,
             quest: Map.merge(target, updated)
           }}
      end
    end
  end

  def get_claimed_quests(caller_id) do
    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      case Kv.get("community_quests_claimed_#{caller_id}", []) do
        list when is_list(list) -> {:ok, list}
        _ -> {:ok, []}
      end
    end
  end

  def route_prefixes do
    [
      "/v1/community",
      "/v1/messages",
      "/v1/colony",
      "/api/v1/community",
      "/api/v1/messages",
      "/api/v1/colony"
    ]
  end

  defp normalize_map(map) when is_map(map), do: map
  defp normalize_map(_), do: %{}

  defp quest_list do
    case Kv.get("community_quests_list", @initial_quests) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  defp deleted_ids do
    case Kv.get("community_quests_deleted_ids", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  defp to_number(value, default) do
    case value do
      number when is_number(number) ->
        number

      string when is_binary(string) ->
        case Float.parse(string) do
          {number, _} -> number
          :error -> default
        end

      _ ->
        default
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
