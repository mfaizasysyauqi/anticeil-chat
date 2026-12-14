defmodule AnticeilWeb.MediaIntegrationTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Media.Storage
  alias Anticeil.Features.Media.Retention.Attachments
  alias Anticeil.Features.Media.Runtime.Retention, as: Runtime

  test "uploads a file, stores it locally and serves it back" do
    session = sign_up("media@example.com")
    content = <<0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A>> <> "hello media"

    upload =
      request(
        :post,
        "/v1/community/upload",
        %{
          "filename" => "cat.png",
          "mimeType" => "image/png",
          "base64" => Base.encode64(content),
          "scope" => "personal"
        },
        session["token"]
      )

    assert upload.status == 200
    body = json_body(upload)
    s3_key = body["s3Key"]
    assert body["size"] == byte_size(content)
    assert s3_key =~ "community/media/"
    assert body["expiresAt"] != nil

    on_exit(fn ->
      case Storage.get_media_cache_path(s3_key) do
        nil -> :ok
        path -> File.rm(path)
      end
    end)

    served = request(:get, "/api/v1/community/media/#{URI.encode_www_form(s3_key)}")
    assert served.status == 200
    assert served.resp_body == content
    assert Plug.Conn.get_resp_header(served, "content-type") |> List.first() =~ "image/png"
    assert Plug.Conn.get_resp_header(served, "x-content-type-options") == ["nosniff"]
  end

  test "upload validates input and authentication" do
    session = sign_up("media-invalid@example.com")

    assert request(:post, "/v1/community/upload", %{"filename" => "a.png"}).status == 401

    missing =
      request(:post, "/v1/community/upload", %{"filename" => "a.png"}, session["token"])

    assert missing.status == 400

    invalid_base64 =
      request(
        :post,
        "/v1/community/upload",
        %{"filename" => "a.png", "base64" => "%%%not-base64%%%"},
        session["token"]
      )

    assert invalid_base64.status == 400
  end

  test "retention status and expired media responses" do
    session = sign_up("media-retention@example.com")

    status = request(:get, "/v1/community/media/retention-status", nil, session["token"])
    assert status.status == 200
    assert json_body(status)["graceDays"] == 90
    assert json_body(status)["personalPaused"] == false

    upload =
      request(
        :post,
        "/v1/colony/upload",
        %{"filename" => "doc.pdf", "base64" => Base.encode64("pdf-bytes"), "scope" => "personal"},
        session["token"]
      )

    s3_key = json_body(upload)["s3Key"]

    on_exit(fn ->
      case Storage.get_media_cache_path(s3_key) do
        nil -> :ok
        path -> File.rm(path)
      end
    end)

    info = Attachments.get_media_retention_info(s3_key)
    assert info != nil
    assert info.deletedAt == nil

    Repo.query!(
      ~s|UPDATE anticeil_media_objects SET deleted_at = NOW(), expired_at = NOW() WHERE s3_key = $1|,
      [s3_key]
    )

    expired = request(:get, "/v1/community/media/#{URI.encode_www_form(s3_key)}")
    assert expired.status == 410
    assert json_body(expired)["error"] == "MEDIA_EXPIRED"
  end

  test "rejects path traversal media keys" do
    traversal = request(:get, "/v1/community/media/..%2Fetc%2Fpasswd")
    assert traversal.status == 400
  end

  test "registers message attachments with retention metadata" do
    session = sign_up("media-attach@example.com")

    [attachment] =
      Attachments.register_message_media_attachments(%{
        channelId: "dm-#{session["id"]}",
        hubId: nil,
        messageId: "msg_1",
        senderId: session["id"],
        attachments: [
          %{
            "type" => "image",
            "url" =>
              "https://chat.anticeil.com/api/v1/community/media/community/media/x_y_img.png"
          }
        ]
      })

    assert attachment["s3Key"] == "community/media/x_y_img.png"
    assert attachment["expired"] == false
    assert Map.has_key?(attachment, "expiresAt")
  end

  test "retention sweep purges media whose ttl ran out" do
    session = sign_up("media-sweep@example.com")

    key =
      "community/media/sweep_test_#{System.os_time(:microsecond)}_#{System.unique_integer([:positive])}.bin"

    Attachments.register_media_retention(%{
      s3Key: key,
      scope: "personal",
      ownerId: session["id"],
      sizeBytes: 10
    })

    Repo.query!(
      ~s|UPDATE anticeil_media_objects SET remaining_ttl_seconds = 0, last_ticked_at = NOW(), deleted_at = NULL, expired_at = NULL, is_paused = FALSE WHERE s3_key = $1|,
      [key]
    )

    result = Runtime.run_media_retention_sweep(delete_object: fn _key -> :ok end)
    assert result.checked >= 1
    assert result.purged >= 1

    [[deleted_at]] =
      Repo.query!(~s|SELECT deleted_at FROM anticeil_media_objects WHERE s3_key = $1|, [key]).rows

    assert deleted_at != nil
  end
end
