defmodule AnticeilChatApi.Features.Family.Shared do
  @settled_statuses ["settled", "paid", "settlement", "capture", "completed"]
  @pair_chars "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

  def settled_statuses, do: @settled_statuses

  def generate_pair_code do
    suffix =
      for _ <- 1..6, into: "" do
        <<Enum.at(String.to_charlist(@pair_chars), :rand.uniform(String.length(@pair_chars)) - 1)>>
      end

    "ATC-#{suffix}"
  end
end
