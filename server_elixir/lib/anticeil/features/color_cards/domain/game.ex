defmodule Anticeil.Features.ColorCards.Domain.Game do
  @moduledoc """
  State machine permainan kartu warna (UNO-style) yang otoritatif di server.

  State disimpan sebagai map dan setiap aksi divalidasi di sini, sehingga
  client hanya mengirim aksi (`play`/`draw`/`pass`/`uno`) dan menerima
  snapshot publik yang menyembunyikan tangan pemain lain.
  """

  @colors [:red, :yellow, :green, :blue]
  @action_values [:skip, :reverse, :draw_two]
  @wild_values [:wild, :wild_draw_four]
  @hand_size 7

  def colors, do: @colors

  def build_deck do
    numbers =
      for color <- @colors, value <- 0..9, _copy <- 1..(if value == 0, do: 1, else: 2) do
        %{color: color, value: value}
      end

    actions =
      for color <- @colors, value <- @action_values, _copy <- 1..2 do
        %{color: color, value: value}
      end

    wilds =
      for value <- @wild_values, _copy <- 1..4 do
        %{color: :wild, value: value}
      end

    numbers ++ actions ++ wilds
  end

  def new_game(player_ids, opts \\ []) do
    if length(player_ids) < 2, do: raise(ArgumentError, "butuh minimal 2 pemain")

    deck = Keyword.get(opts, :deck) || Enum.shuffle(build_deck())

    players =
      for id <- player_ids do
        %{id: to_string(id), hand: []}
      end

    {players, deck} = deal(players, deck, @hand_size)
    {start_card, deck} = draw_start_card(deck)

    %{
      players: players,
      deck: deck,
      discard: [start_card],
      current: 0,
      direction: 1,
      drawn: false,
      uno_called: MapSet.new(),
      winner: nil
    }
  end

  def play(state, player_id, index, chosen_color \\ nil)

  def play(%{winner: winner}, _player_id, _index, _color) when not is_nil(winner),
    do: {:error, :game_over}

  def play(state, player_id, index, chosen_color) do
    with :ok <- ensure_turn(state, player_id),
         {:ok, card} <- fetch_card(state, player_id, index),
         :ok <- ensure_playable(state, card),
         {:ok, color} <- resolve_color(card, chosen_color) do
      played = if card.color == :wild, do: %{card | color: color}, else: card

      players = update_player(state, player_id, fn player -> %{player | hand: List.delete_at(player.hand, index)} end)
      state = %{
        state
        | players: players,
          discard: [played | state.discard],
          drawn: false
      }

      if empty_hand?(state, player_id) do
        {:ok, %{state | winner: player_id}}
      else
        {:ok, apply_effects(state, played)}
      end
    end
  end

  def draw(%{winner: winner}, _player_id) when not is_nil(winner), do: {:error, :game_over}

  def draw(state, player_id) do
    cond do
      current_id(state) != to_string(player_id) -> {:error, :not_your_turn}
      state.drawn -> {:error, :already_drawn}
      true ->
        {state, cards} = draw_for(state, state.current, 1)
        {:ok, %{state | drawn: true}, hd(cards)}
    end
  end

  def pass(%{winner: winner}, _player_id) when not is_nil(winner), do: {:error, :game_over}

  def pass(state, player_id) do
    cond do
      current_id(state) != to_string(player_id) -> {:error, :not_your_turn}
      not state.drawn -> {:error, :draw_first}
      true -> {:ok, %{advance(state, 1) | drawn: false}}
    end
  end

  def call_uno(%{winner: winner}, _player_id) when not is_nil(winner), do: {:error, :game_over}

  def call_uno(state, player_id) do
    player = find_player(state, player_id)

    cond do
      player == nil -> {:error, :unknown_player}
      length(player.hand) > 2 -> {:error, :too_many_cards}
      true -> {:ok, %{state | uno_called: MapSet.put(state.uno_called, player.id)}}
    end
  end

  def catch_uno(%{winner: winner}, _accuser, _accused) when not is_nil(winner),
    do: {:error, :game_over}

  def catch_uno(state, accuser_id, accused_id) do
    accused = find_player(state, accused_id)
    accuser = find_player(state, accuser_id)

    cond do
      accused == nil or accuser == nil -> {:error, :unknown_player}
      length(accused.hand) != 1 -> {:error, :not_one_card}
      MapSet.member?(state.uno_called, accused.id) -> {:error, :already_called}
      true ->
        {state, _cards} = draw_for(state, player_index(state, accused.id), 2)
        {:ok, state}
    end
  end

  def public_state(state, viewer_id) do
    viewer = find_player(state, viewer_id)

    %{
      current: current_id(state),
      direction: state.direction,
      top_card: hd(state.discard),
      deck_count: length(state.deck),
      discard_count: length(state.discard),
      drawn: state.drawn,
      winner: state.winner,
      players:
        Enum.map(state.players, fn player ->
          %{
            id: player.id,
            cards: length(player.hand),
            uno: MapSet.member?(state.uno_called, player.id)
          }
        end),
      hand: if(viewer, do: viewer.hand, else: [])
    }
  end

  defp ensure_turn(state, player_id) do
    if current_id(state) == to_string(player_id), do: :ok, else: {:error, :not_your_turn}
  end

  defp fetch_card(state, player_id, index) do
    player = find_player(state, player_id)

    case player && Enum.at(player.hand, index) do
      nil -> {:error, :card_not_found}
      card -> {:ok, card}
    end
  end

  defp ensure_playable(state, card) do
    top = hd(state.discard)

    if card.color == :wild or card.color == top.color or card.value == top.value do
      :ok
    else
      {:error, :card_not_playable}
    end
  end

  defp resolve_color(card, chosen) do
    if card.color == :wild do
      if chosen in @colors, do: {:ok, chosen}, else: {:error, :color_required}
    else
      {:ok, card.color}
    end
  end

  defp apply_effects(state, card) do
    case card.value do
      :skip ->
        advance(state, 2)

      :reverse ->
        direction = state.direction * -1
        steps = if length(state.players) == 2, do: 2, else: 1
        advance(%{state | direction: direction}, steps)

      :draw_two ->
        state
        |> draw_for_player(next_index(state, 1), 2)
        |> advance(2)

      :wild_draw_four ->
        state
        |> draw_for_player(next_index(state, 1), 4)
        |> advance(2)

      _ ->
        advance(state, 1)
    end
  end

  defp advance(state, steps) do
    %{state | current: next_index(state, steps)}
  end

  defp next_index(state, steps) do
    count = length(state.players)
    Integer.mod(state.current + state.direction * steps, count)
  end

  defp draw_for_player(state, index, count) do
    {state, _cards} = draw_for(state, index, count)
    state
  end

  defp draw_for(state, index, count) do
    Enum.reduce(1..count, {state, []}, fn _, {state, cards} ->
      {state, card} = draw_one(state, index)
      {state, cards ++ [card]}
    end)
  end

  defp draw_one(state, index) do
    state = ensure_deck(state)
    [card | deck] = state.deck
    players = List.update_at(state.players, index, fn player -> %{player | hand: player.hand ++ [card]} end)
    {%{state | deck: deck, players: players}, card}
  end

  defp ensure_deck(%{deck: []} = state) do
    {top, rest} = List.pop_at(Enum.reverse(state.discard), 0)
    reshuffled = Enum.map(rest, fn card -> %{card | color: if(card.value in @wild_values, do: :wild, else: card.color)} end)
    deck = if reshuffled == [], do: Enum.shuffle(build_deck()), else: Enum.shuffle(reshuffled)

    %{state | deck: deck, discard: [top]}
  end

  defp ensure_deck(state), do: state

  defp deal(players, deck, count) do
    Enum.reduce(1..count, {players, deck}, fn _, {players, deck} ->
      {players, deck} =
        Enum.map_reduce(players, deck, fn player, [card | rest] ->
          {%{player | hand: player.hand ++ [card]}, rest}
        end)

      {players, deck}
    end)
  end

  defp draw_start_card([card | rest]) when is_integer(card.value), do: {card, rest}
  defp draw_start_card([card | rest]) do
    {start, deck} = draw_start_card(rest)
    {start, deck ++ [card]}
  end

  defp empty_hand?(state, player_id) do
    case find_player(state, player_id) do
      nil -> false
      player -> player.hand == []
    end
  end

  defp current_id(state), do: Enum.at(state.players, state.current).id

  defp find_player(state, player_id) do
    normalized = to_string(player_id)
    Enum.find(state.players, &(&1.id == normalized))
  end

  defp player_index(state, player_id) do
    normalized = to_string(player_id)
    Enum.find_index(state.players, &(&1.id == normalized))
  end

  defp update_player(state, player_id, fun) do
    index = player_index(state, player_id)
    List.update_at(state.players, index, fun)
  end
end
