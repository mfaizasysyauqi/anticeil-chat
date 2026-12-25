defmodule Anticeil.Features.Studio.RunnerTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Studio.{Runner, Tables}

  defmodule TestHandler do
    @behaviour Anticeil.Features.Studio.Domain.StepHandler

    @impl true
    def run(step, _context) do
      case step["params"]["mode"] do
        "fail" ->
          {:error, "boom"}

        "permanent" ->
          {:error, :stt_not_configured}

        "rate_limited" ->
          {:error, {:stt_failed, 429, %{"error" => %{"message" => "Please try again in 3m20s"}}}}

        "wait" ->
          {:wait, :approval_required}

        _ ->
          {:ok, %{"done" => step["step_id"]}}
      end
    end
  end

  setup do
    Tables.ensure_studio_tables()

    Anticeil.Repo.query!(
      ~s|TRUNCATE studio_template, studio_template_version, studio_run, studio_step_run, studio_artifact, studio_step_log CASCADE|
    )

    Application.put_env(:anticeil_chat_api, :studio_handlers, %{
      "agent" => TestHandler,
      "render" => TestHandler
    })

    on_exit(fn -> Application.delete_env(:anticeil_chat_api, :studio_handlers) end)
    :ok
  end

  test "create_run materializes steps with dependencies" do
    run =
      create_run([
        %{"id" => "extract", "kind" => "render"},
        %{"id" => "select", "kind" => "agent", "dependsOn" => ["extract"]}
      ])

    assert run["status"] == "queued"
    assert length(run["steps"]) == 2

    select = Enum.find(run["steps"], &(&1["step_id"] == "select"))
    assert select["depends_on"] == ["extract"]
    assert select["status"] == "pending"
  end

  test "executes in dependency order and finishes the run" do
    run =
      create_run([
        %{"id" => "extract", "kind" => "render"},
        %{"id" => "select", "kind" => "agent", "dependsOn" => ["extract"]}
      ])

    assert {:ok, :succeeded} = Runner.execute_next_step()
    assert {:ok, :succeeded} = Runner.execute_next_step()
    assert :idle = Runner.execute_next_step()

    finished = Runner.get_run(run["id"])
    assert finished["status"] == "succeeded"
    assert Enum.all?(finished["steps"], &(&1["status"] == "succeeded"))

    select = Enum.find(finished["steps"], &(&1["step_id"] == "select"))
    assert select["output"] == %{"done" => "select"}

    messages = Enum.map(select["logs"], & &1["message"])
    assert Enum.any?(messages, &String.contains?(&1, "diklaim"))
    assert Enum.any?(messages, &String.contains?(&1, "selesai"))
  end

  test "dependency blocks a step until its upstream is done" do
    create_run([
      %{"id" => "first", "kind" => "render"},
      %{"id" => "second", "kind" => "agent", "dependsOn" => ["first"]}
    ])

    claimed = Runner.claim_step()
    assert claimed["step_id"] == "first"

    second_claim = Runner.claim_step()
    assert second_claim == nil
  end

  test "failed step retries until max attempts then fails the run" do
    run =
      create_run([
        %{
          "id" => "flaky",
          "kind" => "agent",
          "params" => %{"mode" => "fail"},
          "retry" => %{"maxAttempts" => 2}
        }
      ])

    assert {:error, :retrying} = Runner.execute_next_step()

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET next_attempt_at = NOW() - interval '1 second' WHERE run_id = $1|,
      [run["id"]]
    )

    assert {:error, :failed} = Runner.execute_next_step()

    finished = Runner.get_run(run["id"])
    assert finished["status"] == "failed"

    step = hd(finished["steps"])
    assert step["status"] == "failed"
    assert step["attempt"] == 2
    assert step["error"] == "boom"
  end

  test "permanent configuration errors are not retried" do
    run =
      create_run([
        %{
          "id" => "transcribe",
          "kind" => "agent",
          "params" => %{"mode" => "permanent"},
          "retry" => %{"maxAttempts" => 3}
        }
      ])

    assert {:error, :failed} = Runner.execute_next_step()

    finished = Runner.get_run(run["id"])
    assert finished["status"] == "failed"
    step = hd(finished["steps"])
    assert step["status"] == "failed"
    assert step["attempt"] == 1
    assert step["error"] =~ "transkripsi"
  end

  test "reclaims steps whose lease expired" do
    create_run([%{"id" => "slow", "kind" => "agent", "params" => %{"mode" => "wait"}}])

    step = Runner.claim_step()
    assert step["step_id"] == "slow"

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET lease_until = NOW() - interval '1 minute' WHERE id = $1|,
      [step["id"]]
    )

    reclaimed = Runner.claim_step()
    assert reclaimed["step_id"] == "slow"
    assert reclaimed["attempt"] == 2
  end

  test "expired steps past max attempts are failed instead of reclaimed" do
    run =
      create_run([
        %{
          "id" => "slow",
          "kind" => "agent",
          "params" => %{"mode" => "wait"},
          "retry" => %{"maxAttempts" => 1}
        }
      ])

    step = Runner.claim_step()
    assert step["attempt"] == 1

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET lease_until = NOW() - interval '1 minute' WHERE id = $1|,
      [step["id"]]
    )

    assert Runner.claim_step() == nil
    assert Runner.fail_expired_steps() == 1

    finished = Runner.get_run(run["id"])
    assert finished["status"] == "failed"
    assert hd(finished["steps"])["status"] == "failed"
  end

  test "rate limit errors schedule a delayed retry" do
    run =
      create_run([
        %{
          "id" => "rl",
          "kind" => "agent",
          "params" => %{"mode" => "rate_limited"},
          "retry" => %{"maxAttempts" => 3}
        }
      ])

    assert {:error, :retrying} = Runner.execute_next_step()
    assert Runner.claim_step() == nil

    step = hd(Runner.get_run(run["id"])["steps"])
    assert step["status"] == "retrying"

    Anticeil.Repo.query!(
      ~s|UPDATE studio_step_run SET next_attempt_at = NOW() - interval '1 second' WHERE id = $1|,
      [step["id"]]
    )

    reclaimed = Runner.claim_step()
    assert reclaimed["step_id"] == "rl"
    assert reclaimed["attempt"] == 2
  end

  test "approval step waits and can be resolved" do
    run = create_run([%{"id" => "approve", "kind" => "approval"}])

    assert {:ok, :waiting} = Runner.execute_next_step()

    waiting = Runner.get_run(run["id"])
    assert waiting["status"] == "waiting"
    assert hd(waiting["steps"])["status"] == "waiting"

    assert {:ok, :succeeded} =
             Runner.resolve_waiting_step(run["id"], "approve", %{"approved" => true})

    assert Runner.get_run(run["id"])["status"] == "succeeded"
  end

  test "retry_step re-queues a failed step" do
    run =
      create_run([
        %{
          "id" => "job",
          "kind" => "agent",
          "params" => %{"mode" => "fail"},
          "retry" => %{"maxAttempts" => 1}
        }
      ])

    assert {:error, :failed} = Runner.execute_next_step()
    assert Runner.get_run(run["id"])["status"] == "failed"

    retried = Runner.retry_step(run["id"], "job")
    assert retried["status"] == "pending"
    assert Runner.get_run(run["id"])["status"] == "running"
  end

  test "create_run rejects unknown templates" do
    assert {:error, :template_not_found} =
             Runner.create_run(%{template_id: "missing", user_id: "user-1"})
  end

  defp create_run(steps) do
    {:ok, template} =
      Runner.create_template(%{
        owner_id: "owner-1",
        name: "clip-basic",
        definition: %{"name" => "clip-basic", "steps" => steps}
      })

    {:ok, run} =
      Runner.create_run(%{
        template_id: template["id"],
        user_id: "user-1",
        input: %{"video" => "sample.mp4"}
      })

    run
  end
end
