defmodule Anticeil.SharedHelpersTest do
  use ExUnit.Case, async: true

  alias Anticeil.Shared.{ChangesetHelpers, Pagination, ResponseHelpers}

  describe "pagination" do
    test "parses page and limit with bounds" do
      assert Pagination.parse(%{"page" => "2", "limit" => "10"}) == %{
               page: 2,
               limit: 10,
               offset: 10
             }

      assert Pagination.parse(%{"page" => "-1", "limit" => "9999"}).page == 1
      assert Pagination.parse(%{"limit" => "9999"}).limit == 200
      assert Pagination.parse(%{}).page == 1
    end

    test "builds meta and slices lists" do
      meta = Pagination.meta(2, 10, 35)
      assert meta.total_pages == 4
      assert meta.has_next == true
      assert meta.has_prev == true

      %{items: items, meta: _} = Pagination.paginate(Enum.to_list(1..35), %{page: 4, limit: 10})
      assert items == [31, 32, 33, 34, 35]
    end
  end

  describe "changeset helpers" do
    test "casts params and reports errors as a map" do
      types = %{name: :string, age: :integer}

      changeset =
        ChangesetHelpers.cast_params(%{"name" => "Anticeil", "age" => "12"}, types,
          required: [:name]
        )

      assert {:ok, data} = ChangesetHelpers.valid_to_map(changeset)
      assert data.name == "Anticeil"
      assert data.age == 12

      invalid = ChangesetHelpers.cast_params(%{}, types, required: [:name])
      assert {:error, changeset} = ChangesetHelpers.valid_to_map(invalid)
      assert %{name: ["can't be blank"]} = ChangesetHelpers.errors_to_map(changeset)

      conditional = ChangesetHelpers.put_error_if(changeset, true, :age, "harus positif")
      assert %{age: ["harus positif"]} = ChangesetHelpers.errors_to_map(conditional)
    end
  end

  describe "response helpers" do
    test "builds standard tuples and payloads" do
      assert ResponseHelpers.ok(%{"a" => 1}) == {:ok, %{"a" => 1}}
      assert ResponseHelpers.ok(201, %{"id" => "x"}) == {:ok, 201, %{"id" => "x"}}
      assert ResponseHelpers.error(404, %{"message" => "x"}) == {:error, 404, %{"message" => "x"}}
      assert ResponseHelpers.error(:not_found, nil) == {:error, :not_found}

      assert ResponseHelpers.message_error("gagal", "FAILED") == %{
               "message" => "gagal",
               "error" => "FAILED"
             }

      assert ResponseHelpers.paginated([1], %{page: 1}) == %{"data" => [1], "meta" => %{page: 1}}
      assert ResponseHelpers.success(%{"id" => "x"}) == %{"id" => "x", "success" => true}
    end
  end
end
