defmodule AnticeilChatApi.Core.IdsTest do
  use ExUnit.Case, async: true

  alias AnticeilChatApi.Core.Ids

  test "generates ids from the ap alphabet" do
    id = Ids.generate_ap_id()
    assert String.length(id) == 21
    assert Regex.match?(~r/^[0-9A-Za-z]+$/, id)
    assert id != Ids.generate_ap_id()
    assert String.length(Ids.generate_ap_id(18)) == 18
  end
end
