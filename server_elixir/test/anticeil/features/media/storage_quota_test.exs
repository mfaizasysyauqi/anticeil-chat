defmodule Anticeil.Features.Media.StorageQuotaTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.{Db, Ids}
  alias Anticeil.Features.Media.StorageQuota
  alias Anticeil.Features.Studio.Handlers.Media
  alias Anticeil.Features.Studio.Tables

  setup do
    Tables.ensure_studio_tables()

    Anticeil.Repo.query!(
      ~s|TRUNCATE studio_template, studio_template_version, studio_run, studio_step_run, studio_artifact, studio_step_log CASCADE|
    )

    :ok
  end

  test "plan limits follow the subscription plan" do
    assert StorageQuota.limits("free").quotaBytes == 1_073_741_824
    assert StorageQuota.limits("free").retentionDays == 90
    assert StorageQuota.limits("pollen").quotaBytes == 10_737_418_240
    assert StorageQuota.limits("nectar").retentionDays == 90
    assert StorageQuota.limits("royal").quotaBytes == 214_748_364_800
  end

  test "summary includes antapps storage and chat media policy" do
    summary = StorageQuota.summary("user-quota")

    assert summary["planId"] == "free"
    assert summary["antapps"]["quotaBytes"] == 1_073_741_824
    assert summary["chatMedia"]["retentionDays"] == 90
    assert summary["chatMedia"]["maxFileBytes"] > 0
  end

  test "usage counts uploads and run directories" do
    user = Ids.generate_ap_id()
    upload_dir = Path.join([Media.work_dir(), "uploads", user])
    run_id = Ids.generate_ap_id()
    run_dir = Path.join(Media.work_dir(), run_id)

    File.mkdir_p!(upload_dir)
    File.write!(Path.join(upload_dir, "a.mp4"), String.duplicate("x", 100))
    File.mkdir_p!(Path.join(run_dir, "cut"))
    File.write!(Path.join([run_dir, "cut", "clip.mp4"]), String.duplicate("y", 200))

    on_exit(fn ->
      File.rm_rf(upload_dir)
      File.rm_rf(run_dir)
    end)

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status) VALUES ($1, 'tpl', 1, $2, 'succeeded')|,
        [run_id, user]
      )

    assert StorageQuota.usage_bytes(user) == 300
  end

  test "check rejects uploads over the quota" do
    assert :ok = StorageQuota.check("user-check", 100)
    assert {:error, :quota_exceeded} = StorageQuota.check("user-check", 1_073_741_825)
  end

  test "cleanup is paused while the user has a paid plan" do
    Anticeil.Features.Billing.Tables.ensure_billing_tables()
    user = Ids.generate_ap_id()
    run_id = Ids.generate_ap_id()
    run_dir = Path.join(Media.work_dir(), run_id)

    File.mkdir_p!(run_dir)
    File.write!(Path.join(run_dir, "clip.mp4"), "data")
    on_exit(fn -> File.rm_rf(run_dir) end)

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status, created) VALUES ($1, 'tpl', 1, $2, 'succeeded', NOW() - interval '10 days')|,
        [run_id, user]
      )

    Anticeil.Repo.query!(
      ~s|DELETE FROM anticeil_user_subscriptions WHERE user_id = $1|,
      [user]
    )

    Anticeil.Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, renews_at) VALUES ($1, 'nectar_basic', 'Pollen Tier', 'active', NOW() + interval '20 days')|,
      [user]
    )

    on_exit(fn ->
      Anticeil.Repo.query!(
        ~s|DELETE FROM anticeil_user_subscriptions WHERE user_id = $1|,
        [user]
      )
    end)

    assert StorageQuota.cleanup_expired() == 0
    assert File.exists?(run_dir)
  end

  test "retention countdown starts from the end of the paid plan" do
    Anticeil.Features.Billing.Tables.ensure_billing_tables()
    user = Ids.generate_ap_id()

    old_run = Ids.generate_ap_id()
    recent_run = Ids.generate_ap_id()

    for run <- [old_run, recent_run] do
      File.mkdir_p!(Path.join(Media.work_dir(), run))
      File.write!(Path.join([Media.work_dir(), run, "clip.mp4"]), "data")
    end

    on_exit(fn ->
      File.rm_rf(Path.join(Media.work_dir(), old_run))
      File.rm_rf(Path.join(Media.work_dir(), recent_run))

      Anticeil.Repo.query!(~s|DELETE FROM anticeil_user_subscriptions WHERE user_id = $1|, [user])
    end)

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status, created) VALUES ($1, 'tpl', 1, $2, 'succeeded', NOW() - interval '200 days')|,
        [old_run, user]
      )

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status, created) VALUES ($1, 'tpl', 1, $2, 'succeeded', NOW() - interval '2 days')|,
        [recent_run, user]
      )

    Anticeil.Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, renews_at) VALUES ($1, 'nectar_basic', 'Pollen Tier', 'expired', NOW() - interval '100 days')|,
      [user]
    )

    assert StorageQuota.cleanup_expired() >= 1
    refute File.exists?(Path.join(Media.work_dir(), old_run))
    assert File.exists?(Path.join(Media.work_dir(), recent_run))
  end

  test "retention is uniform 90 days, pause depends on boost or plan" do
    assert StorageQuota.chat_media_retention_days(%{scope: "colony", boostTier: 0}) == 90
    assert StorageQuota.chat_media_retention_days(%{scope: "colony", boostTier: 3}) == 90
    assert StorageQuota.chat_media_retention_days(%{scope: "dm", planId: "pollen"}) == 90
    assert StorageQuota.chat_media_retention_days(%{}) == 90

    refute StorageQuota.chat_media_paused?(%{scope: "colony", boostTier: 0})
    refute StorageQuota.chat_media_paused?(%{scope: "colony", boostsCount: 1})
    assert StorageQuota.chat_media_paused?(%{scope: "colony", boostsCount: 2})
    assert StorageQuota.chat_media_paused?(%{scope: "colony", boostTier: 1})
    assert StorageQuota.chat_media_paused?(%{scope: "dm", planId: "nectar_basic"})
    refute StorageQuota.chat_media_paused?(%{scope: "dm", planId: "free"})

    assert StorageQuota.chat_media_paused?(%{
             scope: "group_dm",
             creatorPlanId: "royal_enterprise"
           })

    refute StorageQuota.chat_media_paused?(%{scope: "group_dm", creatorPlanId: "free"})
  end

  test "cleanup removes runs older than the plan retention" do
    user = Ids.generate_ap_id()
    old_run = Ids.generate_ap_id()
    fresh_run = Ids.generate_ap_id()

    for run <- [old_run, fresh_run] do
      File.mkdir_p!(Path.join(Media.work_dir(), run))
      File.write!(Path.join([Media.work_dir(), run, "clip.mp4"]), "data")
    end

    on_exit(fn ->
      File.rm_rf(Path.join(Media.work_dir(), old_run))
      File.rm_rf(Path.join(Media.work_dir(), fresh_run))
    end)

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status, created) VALUES ($1, 'tpl', 1, $2, 'succeeded', NOW() - interval '100 days')|,
        [old_run, user]
      )

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status) VALUES ($1, 'tpl', 1, $2, 'succeeded')|,
        [fresh_run, user]
      )

    assert StorageQuota.cleanup_expired() >= 1
    refute File.exists?(Path.join(Media.work_dir(), old_run))
    assert File.exists?(Path.join(Media.work_dir(), fresh_run))
  end
end
