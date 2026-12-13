defmodule Anticeil.Features.Media.MediaCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Media.Data.Repositories.MediaRepository
  alias Anticeil.Features.Media.Domain.Entities.MediaObject
  alias Anticeil.Features.Media.Data.Models.MediaObjectModel
  alias Anticeil.Features.Media.Domain.UseCases.GetMediaRetentionInfo

  test "media object entity maps round trip" do
    entity =
      MediaObject.new(%{
        "s3Key" => "community/media/x.png",
        "scope" => "colony",
        "colonyId" => "hub_1",
        "sizeBytes" => "123",
        "isPaused" => true
      })

    assert entity.s3_key == "community/media/x.png"
    assert entity.scope == "colony"
    assert entity.size_bytes == 123
    assert entity.is_paused == true

    map = MediaObject.to_map(entity)
    assert map["s3Key"] == "community/media/x.png"
    assert map["colonyId"] == "hub_1"
  end

  test "media model converts rows and structs to the entity" do
    from_row =
      MediaObjectModel.to_entity(%{
        "s3_key" => "community/media/model.png",
        "scope" => "personal",
        "remaining_ttl_seconds" => 90,
        "is_paused" => true
      })

    assert from_row.s3_key == "community/media/model.png"
    assert from_row.remaining_ttl_seconds == 90
    assert from_row.is_paused == true

    from_struct =
      MediaObjectModel.to_entity(%MediaObjectModel{
        s3_key: "community/media/struct.png",
        scope: "colony",
        remaining_ttl_seconds: 10
      })

    assert from_struct.s3_key == "community/media/struct.png"
    assert from_struct.scope == "colony"
  end

  test "retention info usecase returns a standard tuple" do
    assert {:ok, nil} = GetMediaRetentionInfo.execute("community/media/tidak-ada.bin")
  end

  test "media data repository implements the behaviour" do
    key = "community/media/ca_test_#{System.unique_integer([:positive])}_#{System.system_time(:microsecond)}.bin"

    assert nil == MediaRepository.get_retention_info(key)

    registered =
      MediaRepository.register_retention(%{
        "s3Key" => key,
        "scope" => "personal",
        "sizeBytes" => 10
      })

    assert is_map(registered)
    assert MediaRepository.get_retention_info(key) != nil

    assert MediaRepository.read_object(key) == nil
  end
end
