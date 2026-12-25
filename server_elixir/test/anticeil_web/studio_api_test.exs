defmodule AnticeilWeb.StudioApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Studio.Handlers.Media
  alias Anticeil.Features.Studio.Tables

  setup do
    Tables.ensure_studio_tables()
    File.mkdir_p!(Media.work_dir())

    Anticeil.Repo.query!(
      ~s|TRUNCATE studio_template, studio_template_version, studio_run, studio_step_run, studio_artifact, studio_step_log CASCADE|
    )

    :ok
  end

  test "creates, lists and runs a template" do
    token = sign_up("studio-api@example.com")["token"]

    created =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "clip-basic",
          "definition" => %{
            "name" => "clip-basic",
            "steps" => [
              %{"id" => "extract", "kind" => "render"},
              %{"id" => "approve", "kind" => "approval", "dependsOn" => ["extract"]}
            ]
          }
        },
        token
      )

    assert created.status == 201
    template = json_body(created)
    assert template["name"] == "clip-basic"

    listed = request(:get, "/api/v1/studio/templates", nil, token)
    assert listed.status == 200
    assert length(json_body(listed)["items"]) == 1

    run =
      request(
        :post,
        "/v1/studio/templates/#{template["id"]}/runs",
        %{"input" => %{"videoPath" => "sample.mp4"}},
        token
      )

    assert run.status == 201
    run_body = json_body(run)
    assert length(run_body["steps"]) == 2
    assert run_body["input"] == %{"videoPath" => "sample.mp4"}

    fetched = request(:get, "/api/v1/studio/runs/#{run_body["id"]}", nil, token)
    assert fetched.status == 200
    assert json_body(fetched)["status"] == "queued"

    runs = request(:get, "/v1/studio/runs?templateId=#{template["id"]}", nil, token)
    assert runs.status == 200
    assert length(json_body(runs)["items"]) == 1

    canceled = request(:post, "/v1/studio/runs/#{run_body["id"]}/cancel", %{}, token)
    assert canceled.status == 200
    assert json_body(canceled)["run"]["status"] == "canceled"
  end

  test "returns the storage summary" do
    token = sign_up("studio-storage@example.com")["token"]

    response = request(:get, "/v1/storage/summary", nil, token)
    assert response.status == 200

    body = json_body(response)
    assert body["antapps"]["quotaBytes"] == 1_073_741_824
    assert body["chatMedia"]["retentionDays"] == 90
  end

  test "seeds the builtin Clip Studio template once" do
    token = sign_up("studio-builtin@example.com")["token"]

    first =
      request(:post, "/v1/studio/templates/builtin", %{}, token)
      |> json_body()

    second =
      request(:post, "/v1/studio/templates/builtin", %{}, token)
      |> json_body()

    assert first["id"] == second["id"]
    assert length(first["definition"]["steps"]) == 5
  end

  test "desktop step dispatches and accepts a submitted result" do
    session = sign_up("studio-desktop@example.com")
    token = session["token"]
    Phoenix.PubSub.subscribe(Anticeil.PubSub, "realtime:room:user:#{session["id"]}")

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "desk",
          "definition" => %{
            "steps" => [
              %{"id" => "desk", "kind" => "desktop", "params" => %{"command" => "blender.render"}}
            ]
          }
        },
        token
      )
      |> json_body()

    run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, token)
      |> json_body()

    assert {:ok, :waiting} = Anticeil.Features.Studio.Runner.execute_next_step()
    assert_receive {:realtime_event, "studio_step", payload}, 1_000
    assert payload["command"] == "blender.render"

    resolved =
      request(
        :post,
        "/v1/studio/runs/#{run["id"]}/steps/desk/result",
        %{"output" => %{"videoPath" => "hasil.mp4"}},
        token
      )

    assert resolved.status == 200
    assert json_body(resolved)["run"]["status"] == "succeeded"
  end

  test "requires authentication" do
    assert request(:get, "/v1/studio/templates").status == 401
  end

  test "rejects invalid template definitions" do
    token = sign_up("studio-invalid@example.com")["token"]

    response =
      request(
        :post,
        "/v1/studio/templates",
        %{"name" => "bad", "definition" => %{"steps" => []}},
        token
      )

    assert response.status == 400
  end

  test "forbids access to another user's run" do
    owner_token = sign_up("studio-owner@example.com")["token"]
    other_token = sign_up("studio-other@example.com")["token"]

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "private",
          "definition" => %{"steps" => [%{"id" => "approve", "kind" => "approval"}]}
        },
        owner_token
      )
      |> json_body()

    run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, owner_token)
      |> json_body()

    forbidden = request(:get, "/v1/studio/runs/#{run["id"]}", nil, other_token)
    assert forbidden.status == 403
  end

  test "reruns a step with patched params and resets dependents" do
    token = sign_up("studio-rerun@example.com")["token"]

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "rerun",
          "definition" => %{
            "steps" => [
              %{"id" => "cut", "kind" => "render"},
              %{"id" => "approve", "kind" => "approval", "dependsOn" => ["cut"]}
            ]
          }
        },
        token
      )
      |> json_body()

    run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, token)
      |> json_body()

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET status = 'succeeded', output = '{"approved":true}'::jsonb WHERE run_id = $1 AND step_id = 'approve'|,
      [run["id"]]
    )

    response =
      request(
        :post,
        "/v1/studio/runs/#{run["id"]}/steps/cut/rerun",
        %{"params" => %{"clips" => [%{"start" => 1, "end" => 2}]}},
        token
      )

    assert response.status == 200
    rerun = json_body(response)["run"]
    steps = Map.new(rerun["steps"], &{&1["step_id"], &1})

    assert steps["cut"]["status"] == "pending"
    assert steps["cut"]["params"]["clips"] == [%{"start" => 1, "end" => 2}]
    assert steps["approve"]["status"] == "pending"
    assert steps["approve"]["output"] == nil
    assert rerun["status"] == "running"
  end

  test "deletes runs, clips and templates" do
    token = sign_up("studio-delete@example.com")["token"]

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "del",
          "definition" => %{"steps" => [%{"id" => "cut", "kind" => "render"}]}
        },
        token
      )
      |> json_body()

    source = Path.join(Media.work_dir(), "source-#{System.unique_integer([:positive])}.mp4")
    File.write!(source, "source-bytes")
    on_exit(fn -> File.rm(source) end)

    run =
      request(
        :post,
        "/v1/studio/templates/#{template["id"]}/runs",
        %{"input" => %{"videoPath" => source}},
        token
      )
      |> json_body()

    dir = Path.join(Media.work_dir(), run["id"])
    File.mkdir_p!(dir)
    clip_file = Path.join(dir, "clip-1.mp4")
    raw_file = Path.join(dir, "clip-1-raw.mp4")
    File.write!(clip_file, "clip-bytes")
    File.write!(raw_file, "raw-bytes")

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET status = 'succeeded', output = $1::text::jsonb WHERE run_id = $2 AND step_id = 'cut'|,
      [
        Jason.encode!(%{
          "clips" => [%{"clipPath" => clip_file, "rawClipPath" => raw_file}],
          "count" => 1
        }),
        run["id"]
      ]
    )

    deleted_clip =
      request(:delete, "/v1/studio/runs/#{run["id"]}/steps/cut/clips/0", nil, token)

    assert deleted_clip.status == 200
    assert json_body(deleted_clip)["count"] == 0
    refute File.exists?(clip_file)
    refute File.exists?(raw_file)

    deleted_run = request(:delete, "/v1/studio/runs/#{run["id"]}", nil, token)
    assert deleted_run.status == 200
    assert request(:get, "/v1/studio/runs/#{run["id"]}", nil, token).status == 404
    refute File.exists?(dir)
    refute File.exists?(source)

    deleted_template = request(:delete, "/v1/studio/templates/#{template["id"]}", nil, token)
    assert deleted_template.status == 200
    assert json_body(request(:get, "/v1/studio/templates", nil, token))["items"] == []
  end

  test "cleans up failed runs and their source uploads" do
    token = sign_up("studio-cleanup@example.com")["token"]

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "cleanup",
          "definition" => %{"steps" => [%{"id" => "cut", "kind" => "render"}]}
        },
        token
      )
      |> json_body()

    failed_run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, token)
      |> json_body()

    ok_run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, token)
      |> json_body()

    source =
      Path.join(Media.work_dir(), "cleanup-source-#{System.unique_integer([:positive])}.mp4")

    File.write!(source, "source-bytes")

    Anticeil.Repo.query!(
      ~s|UPDATE studio_run SET status = 'failed', input = $1::text::jsonb WHERE id = $2|,
      [Jason.encode!(%{"videoPath" => source}), failed_run["id"]]
    )

    response = request(:post, "/v1/studio/storage/cleanup", %{}, token)
    assert response.status == 200
    assert json_body(response)["deleted"] == 1

    assert request(:get, "/v1/studio/runs/#{failed_run["id"]}", nil, token).status == 404
    refute File.exists?(source)
    assert request(:get, "/v1/studio/runs/#{ok_run["id"]}", nil, token).status == 200

    Anticeil.Repo.query!(~s|UPDATE studio_run SET status = 'succeeded' WHERE id = $1|, [
      ok_run["id"]
    ])

    finished =
      request(
        :post,
        "/v1/studio/storage/cleanup",
        %{"statuses" => ["succeeded"]},
        token
      )

    assert finished.status == 200
    assert json_body(finished)["deleted"] == 1
    assert request(:get, "/v1/studio/runs/#{ok_run["id"]}", nil, token).status == 404
  end

  test "serves step artifacts to the run owner only" do
    token = sign_up("studio-artifact@example.com")["token"]
    other_token = sign_up("studio-artifact-other@example.com")["token"]

    template =
      request(
        :post,
        "/v1/studio/templates",
        %{
          "name" => "artifact",
          "definition" => %{"steps" => [%{"id" => "extract", "kind" => "render"}]}
        },
        token
      )
      |> json_body()

    run =
      request(:post, "/v1/studio/templates/#{template["id"]}/runs", %{}, token)
      |> json_body()

    dir = Path.join([Media.work_dir(), "api-test-#{System.unique_integer([:positive])}"])
    File.mkdir_p!(dir)
    artifact = Path.join(dir, "clip.mp4")
    File.write!(artifact, "fake-video-bytes")
    on_exit(fn -> File.rm_rf(dir) end)

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET status = 'succeeded', output = $1::text::jsonb WHERE run_id = $2 AND step_id = $3|,
      [Jason.encode!(%{"clipPath" => artifact}), run["id"], "extract"]
    )

    path = "/v1/studio/runs/#{run["id"]}/steps/extract/artifact?key=clipPath"

    ok = request(:get, path, nil, token)
    assert ok.status == 200
    assert ok.resp_body == "fake-video-bytes"

    forbidden = request(:get, path, nil, other_token)
    assert forbidden.status == 403

    missing =
      request(:get, "/v1/studio/runs/#{run["id"]}/steps/extract/artifact?key=nope", nil, token)

    assert missing.status == 404
  end
end
