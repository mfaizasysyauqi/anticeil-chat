defmodule Anticeil.Features.Memory.Presentation.Controllers.MemoryController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Memory.Data.Memories

  def index(conn, _params) do
    with_user(conn, fn user_id, conn -> json(conn, payload(user_id)) end)
  end

  def create(conn, body) do
    with_user(conn, fn user_id, conn ->
      case Memories.create(user_id, body) do
        {:ok, memory} ->
          conn |> put_status(201) |> json(payload(user_id) |> Map.put(:memory, memory))

        {:error, :invalid, message} ->
          conn |> put_status(400) |> json(%{error: "INVALID_MEMORY", message: message})

        {:error, :limit_reached} ->
          conn |> put_status(409) |> json(limit_payload(user_id))

        {:error, :storage_failed} ->
          conn |> put_status(503) |> json(%{error: "MEMORY_STORAGE_FAILED"})
      end
    end)
  end

  def update(conn, params) do
    with_user(conn, fn user_id, conn ->
      case Memories.update(user_id, params["id"], params) do
        {:ok, memory} ->
          conn |> json(payload(user_id) |> Map.put(:memory, memory))

        {:error, :not_found} ->
          conn |> put_status(404) |> json(%{error: "MEMORY_NOT_FOUND"})

        {:error, :invalid, message} ->
          conn |> put_status(400) |> json(%{error: "INVALID_MEMORY", message: message})

        {:error, :limit_reached} ->
          conn |> put_status(409) |> json(limit_payload(user_id))
      end
    end)
  end

  def delete(conn, params) do
    with_user(conn, fn user_id, conn ->
      case Memories.delete(user_id, params["id"]) do
        :ok ->
          json(conn, payload(user_id))

        {:error, :storage_failed} ->
          conn |> put_status(503) |> json(%{error: "MEMORY_STORAGE_FAILED"})
      end
    end)
  end

  defp payload(user_id) do
    usage = Memories.usage(user_id)
    plan = Plans.get_effective_user_plan(user_id)
    limits = Plans.get_memory_limits_for_plan(plan)
    meta = Plans.get_subscription_plan_meta(plan)

    %{
      memories: Memories.list(user_id),
      usage: %{
        count: usage.count,
        tokens: usage.tokens,
        maxItems: limits.maxItems,
        maxTokens: limits.maxTokens
      },
      planId: meta.planId,
      planName: meta.planName,
      maxContentChars: Memories.max_content_chars(),
      canCreate: usage.count < limits.maxItems and usage.tokens < limits.maxTokens
    }
  end

  defp limit_payload(user_id) do
    payload = payload(user_id)

    %{
      error: "MEMORY_LIMIT_REACHED",
      message: "Batas memori paket Anda tercapai. Hapus beberapa memori atau upgrade paket.",
      usage: payload.usage,
      planId: payload.planId,
      planName: payload.planName
    }
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end
end
