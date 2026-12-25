defmodule Anticeil.Features.ColorCards.Domain.GameTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.ColorCards.Domain.Game

  defp stacked_deck do
    [
      # tangan 3 pemain x7 (deal berurutan per pemain)
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      %{color: :red, value: 1}, %{color: :red, value: 1}, %{color: :red, value: 1},
      # kartu awal
      %{color: :red, value: 1},
      # sisa deck
      %{color: :red, value: 2}, %{color: :blue, value: 7}, %{color: :green, value: 5},
      %{color: :yellow, value: 3}, %{color: :red, value: 9}, %{color: :blue, value: 4},
      %{color: :green, value: 8}, %{color: :yellow, value: 6}
    ]
  end

  defp game do
    Game.new_game(["a", "b", "c"], deck: stacked_deck())
  end

  test "deck penuh berisi 108 kartu" do
    deck = Game.build_deck()
    assert length(deck) == 108
    assert Enum.count(deck, &(&1.value == :wild)) == 4
    assert Enum.count(deck, &(&1.value == :wild_draw_four)) == 4
    assert Enum.count(deck, &(&1.color == :red and &1.value == 0)) == 1
    assert Enum.count(deck, &(&1.color == :red and &1.value == 5)) == 2
  end

  test "dibagikan 7 kartu per pemain dan satu kartu awal" do
    state = game()
    assert Enum.map(state.players, &length(&1.hand)) == [7, 7, 7]
    assert length(state.discard) == 1
    assert state.current == 0
    assert state.direction == 1
  end

  test "pemain lain tidak bisa melihat tangan lawan" do
    state = game()
    public = Game.public_state(state, "b")
    assert length(public.hand) == 7
    assert Enum.map(public.players, & &1.cards) == [7, 7, 7]
    refute Map.has_key?(public.players |> hd(), :hand)
  end

  test "hanya pemain giliran yang boleh aksi" do
    state = game()
    assert {:error, :not_your_turn} = Game.play(state, "b", 0)
    assert {:error, :not_your_turn} = Game.draw(state, "b")
  end

  test "kartu harus cocok warna atau angka" do
    state = game()
    tak_cocok = %{color: :blue, value: 3}
    hand = [tak_cocok | tl(Enum.at(state.players, 0).hand)]
    state = %{state | players: List.update_at(state.players, 0, fn p -> %{p | hand: hand} end)}
    assert {:error, :card_not_playable} = Game.play(state, "a", 0)
  end

  test "kartu cocok warna dimainkan dan giliran maju" do
    state = game()
    {:ok, state} = Game.play(state, "a", 0)
    assert state.current == 1
    assert length(hd(state.players).hand) == 6
    assert hd(state.discard).value == 1
  end

  test "skip melewati pemain berikutnya" do
    state = game()
    players = List.update_at(state.players, 0, fn p -> %{p | hand: [%{color: :red, value: :skip} | tl(p.hand)]} end)
    state = %{state | players: players}
    {:ok, state} = Game.play(state, "a", 0)
    assert state.current == 2
  end

  test "reverse membalik arah" do
    state = game()
    players = List.update_at(state.players, 0, fn p -> %{p | hand: [%{color: :red, value: :reverse} | tl(p.hand)]} end)
    state = %{state | players: players}
    {:ok, state} = Game.play(state, "a", 0)
    assert state.direction == -1
    assert state.current == 2
  end

  test "draw two memberi 2 kartu ke pemain berikutnya dan melewatinya" do
    state = game()
    players = List.update_at(state.players, 0, fn p -> %{p | hand: [%{color: :red, value: :draw_two} | tl(p.hand)]} end)
    state = %{state | players: players}
    {:ok, state} = Game.play(state, "a", 0)
    assert Enum.at(state.players, 1).hand |> length() == 9
    assert state.current == 2
  end

  test "wild wajib memilih warna" do
    state = game()
    players = List.update_at(state.players, 0, fn p -> %{p | hand: [%{color: :wild, value: :wild} | tl(p.hand)]} end)
    state = %{state | players: players}
    assert {:error, :color_required} = Game.play(state, "a", 0)
    {:ok, state} = Game.play(state, "a", 0, :green)
    assert hd(state.discard).color == :green
  end

  test "menarik hanya sekali per giliran lalu boleh lewati" do
    state = game()
    assert {:error, :draw_first} = Game.pass(state, "a")
    assert {:ok, state, _card} = Game.draw(state, "a")
    assert {:error, :already_drawn} = Game.draw(state, "a")
    assert {:ok, state} = Game.pass(state, "a")
    assert state.current == 1
    assert state.drawn == false
  end

  test "pemain menang saat tangan habis" do
    state = game()
    players = List.update_at(state.players, 0, fn p -> %{p | hand: [%{color: :red, value: 1}]} end)
    state = %{state | players: players}
    {:ok, state} = Game.play(state, "a", 0)
    assert state.winner == "a"
    assert {:error, :game_over} = Game.play(state, "b", 0)
  end

  test "uno bisa dipanggil saat tinggal sedikit kartu" do
    state = game()
    assert {:error, :too_many_cards} = Game.call_uno(state, "a")
    players = List.update_at(state.players, 0, fn p -> %{p | hand: Enum.take(p.hand, 1)} end)
    state = %{state | players: players}
    assert {:ok, state} = Game.call_uno(state, "a")
    assert MapSet.member?(state.uno_called, "a")
  end

  test "menangkap pemain yang lupa UNO memberi 2 kartu" do
    state = game()
    players = List.update_at(state.players, 1, fn p -> %{p | hand: Enum.take(p.hand, 1)} end)
    state = %{state | players: players}
    assert {:ok, state} = Game.catch_uno(state, "a", "b")
    assert length(Enum.at(state.players, 1).hand) == 3
  end

  test "aturan minimal dua pemain" do
    assert_raise ArgumentError, fn -> Game.new_game(["a"]) end
  end
end
