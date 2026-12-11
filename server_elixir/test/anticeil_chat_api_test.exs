defmodule AnticeilChatApiTest do
  use ExUnit.Case
  doctest AnticeilChatApi

  test "greets the world" do
    assert AnticeilChatApi.hello() == :world
  end
end
