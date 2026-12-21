defmodule Anticeil.Features.ColorCards.RuntimeTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.AntApps.Runtime.CallAntApps

  setup do
    %{channel_id: "ch_cc_#{System.unique_integer([:positive])}"}
  end

  defp dispatch(channel_id, action, payload, user_id) do
    CallAntApps.dispatch(
      %{"channelId" => channel_id, "action" => action, "payload" => payload},
      %{sid: "sid_#{user_id}", user_id: user_id}
    )
  end

  defp ack(replies) do
    Enum.find_value(replies, fn
      {:ack, payload} -> payload["colorCards"]
      _ -> nil
    end)
  end

  defp error_of(nil), do: nil
  defp error_of(snapshot) when is_map(snapshot), do: snapshot[:error] || snapshot["error"]

  test "join, start, dan tangan pemain tersembunyi", %{channel_id: channel_id} do
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u1")
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u2")

    started = dispatch(channel_id, "COLOR_CARDS_START", %{}, "u1") |> ack()
    assert started.current == "u1"
    assert length(started.hand) == 7
    assert Enum.map(started.players, & &1.cards) == [7, 7]

    u2 = dispatch(channel_id, "COLOR_CARDS_QUERY_STATE", %{}, "u2") |> ack()
    assert length(u2.hand) == 7
    refute Map.has_key?(hd(u2.players), :hand)
  end

  test "start butuh minimal 2 pemain", %{channel_id: channel_id} do
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u1")
    assert dispatch(channel_id, "COLOR_CARDS_START", %{}, "u1") |> ack() |> error_of() == "min_two_players"
  end

  test "aksi divalidasi oleh server", %{channel_id: channel_id} do
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u1")
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u2")
    dispatch(channel_id, "COLOR_CARDS_START", %{}, "u1")

    assert dispatch(channel_id, "COLOR_CARDS_DRAW", %{}, "u2") |> ack() |> error_of() == "not_your_turn"

    drawn = dispatch(channel_id, "COLOR_CARDS_DRAW", %{}, "u1") |> ack()
    assert is_list(drawn.hand)

    assert dispatch(channel_id, "COLOR_CARDS_DRAW", %{}, "u1") |> ack() |> error_of() == "already_drawn"

    after_pass = dispatch(channel_id, "COLOR_CARDS_PASS", %{}, "u1") |> ack()
    assert after_pass.current == "u2"
  end

  test "aksi sebelum game dimulai ditolak", %{channel_id: channel_id} do
    dispatch(channel_id, "COLOR_CARDS_JOIN", %{}, "u1")
    assert dispatch(channel_id, "COLOR_CARDS_DRAW", %{}, "u1") |> ack() |> error_of() == "game_not_started"
  end
end
