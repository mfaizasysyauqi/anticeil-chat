defmodule Anticeil.Features.Studio.Presentation.Controllers.StudioController do
  @moduledoc "API Anticeil Studio: template, run, approval, retry, cancel."

  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Media.StorageQuota
  alias Anticeil.Features.Studio.Handlers.Media
  alias Anticeil.Features.Studio.Runner
  alias Anticeil.Features.Studio.RunEditor
  alias Anticeil.Features.Studio.TemplateRepository
  alias Anticeil.Features.Studio.Templates.ClipStudio

  def upload(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        upload = params["file"]

        case StorageQuota.check(user_id, StorageQuota.upload_size(upload)) do
          :ok ->
            case Media.store_upload(upload, user_id) do
              {:ok, result} -> conn |> put_status(201) |> json(result)
              {:error, reason} -> conn |> put_status(400) |> json(%{error: format_reason(reason)})
            end

          {:error, :quota_exceeded} ->
            conn
            |> put_status(413)
            |> json(%{
              error: "QUOTA_EXCEEDED",
              message: "Storage penuh. Hapus file lama atau upgrade plan."
            })
        end
    end
  end

  def storage_summary(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> json(conn, StorageQuota.summary(user_id))
    end
  end

  def create_template(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case Runner.create_template(%{
               owner_id: user_id,
               name: to_string(params["name"] || "Untitled template"),
               description: params["description"],
               category: params["category"],
               visibility: params["visibility"],
               definition: params["definition"] || %{}
             }) do
          {:ok, template} -> conn |> put_status(201) |> json(template)
          {:error, reason} -> conn |> put_status(400) |> json(%{error: format_reason(reason)})
        end
    end
  end

  def create_builtin_template(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case TemplateRepository.find_by_name(user_id, ClipStudio.name()) do
          nil ->
            case Runner.create_template(%{
                   owner_id: user_id,
                   name: ClipStudio.name(),
                   description: ClipStudio.description(),
                   definition: ClipStudio.definition()
                 }) do
              {:ok, template} -> conn |> put_status(201) |> json(template)
              {:error, reason} -> conn |> put_status(400) |> json(%{error: format_reason(reason)})
            end

          template ->
            if TemplateRepository.definition_of(template) == ClipStudio.definition() do
              json(conn, template)
            else
              json(conn, TemplateRepository.refresh_definition(template, ClipStudio.definition()))
            end
        end
    end
  end

  def list_templates(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> json(conn, %{items: Runner.list_templates(user_id)})
    end
  end

  def get_template(conn, %{"templateId" => template_id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case Runner.fetch_template(template_id) do
          nil ->
            conn |> put_status(404) |> json(%{message: "Template tidak ditemukan"})

          %{"owner_id" => ^user_id} = template ->
            json(conn, template)

          _template ->
            conn |> put_status(403) |> json(%{message: "Forbidden"})
        end
    end
  end

  def create_run(conn, %{"templateId" => template_id} = params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case Runner.create_run(%{
               template_id: template_id,
               user_id: user_id,
               input: params["input"] || %{}
             }) do
          {:ok, run} ->
            conn |> put_status(201) |> json(run)

          {:error, :template_not_found} ->
            conn |> put_status(404) |> json(%{message: "Template tidak ditemukan"})

          {:error, reason} ->
            conn |> put_status(400) |> json(%{error: format_reason(reason)})
        end
    end
  end

  def get_run(conn, %{"runId" => run_id}) do
    with_run_owner(conn, run_id, fn run, conn -> json(conn, run) end)
  end

  def list_runs(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        json(conn, %{items: Runner.list_runs(user_id, params["templateId"])})
    end
  end

  def approve_step(conn, %{"runId" => run_id, "stepId" => step_id} = params) do
    with_run_owner(conn, run_id, fn _run, conn ->
      output = params["output"] || %{"approved" => true}

      case Runner.resolve_waiting_step(run_id, step_id, output) do
        {:ok, :succeeded} ->
          json(conn, %{success: true, run: Runner.get_run(run_id)})

        {:error, :not_waiting} ->
          conn
          |> put_status(409)
          |> json(%{message: "Step tidak sedang menunggu hasil"})
      end
    end)
  end

  def rerun_step(conn, %{"runId" => run_id, "stepId" => step_id} = params) do
    with_run_owner(conn, run_id, fn _run, conn ->
      case Runner.patch_step(run_id, step_id, params["params"] || %{}) do
        {:ok, run} ->
          json(conn, %{success: true, run: run})

        {:error, :step_not_found} ->
          conn |> put_status(404) |> json(%{message: "Step tidak ditemukan"})
      end
    end)
  end

  def retry_step(conn, %{"runId" => run_id, "stepId" => step_id}) do
    with_run_owner(conn, run_id, fn _run, conn ->
      case Runner.retry_step(run_id, step_id) do
        %{"step_id" => _} = step ->
          json(conn, %{success: true, step: step})

        {:error, :not_failed} ->
          conn |> put_status(409) |> json(%{message: "Step tidak dalam status gagal"})
      end
    end)
  end

  def cancel_run(conn, %{"runId" => run_id}) do
    with_run_owner(conn, run_id, fn _run, conn ->
      Runner.cancel_run(run_id)
      json(conn, %{success: true, run: Runner.get_run(run_id)})
    end)
  end

  def delete_template(conn, %{"templateId" => template_id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case TemplateRepository.fetch(template_id) do
          %{"owner_id" => ^user_id} ->
            TemplateRepository.delete(template_id)
            json(conn, %{success: true})

          nil ->
            conn |> put_status(404) |> json(%{message: "Template tidak ditemukan"})

          _template ->
            conn |> put_status(403) |> json(%{message: "Forbidden"})
        end
    end
  end

  def delete_run(conn, %{"runId" => run_id}) do
    with_run_owner(conn, run_id, fn _run, conn ->
      RunEditor.delete_run(run_id)
      json(conn, %{success: true})
    end)
  end

  def cleanup_storage(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        statuses =
          case params["statuses"] do
            list when is_list(list) -> list
            _ -> ["failed", "canceled"]
          end

        deleted = RunEditor.delete_runs(user_id, statuses)
        json(conn, %{success: true, deleted: deleted})
    end
  end

  def delete_clip(conn, %{"runId" => run_id, "stepId" => step_id, "index" => raw_index}) do
    with_run_owner(conn, run_id, fn _run, conn ->
      case Integer.parse(to_string(raw_index)) do
        {index, ""} ->
          case RunEditor.delete_clip(run_id, step_id, index) do
            {:ok, remaining} ->
              json(conn, %{success: true, clips: remaining, count: length(remaining)})

            {:error, reason} ->
              conn |> put_status(404) |> json(%{error: format_reason(reason)})
          end

        _ ->
          conn |> put_status(400) |> json(%{message: "index tidak valid"})
      end
    end)
  end

  def download_artifact(conn, %{"runId" => run_id, "stepId" => step_id} = params) do
    with_run_owner(conn, run_id, fn run, conn ->
      step = Enum.find(run["steps"], &(&1["step_id"] == step_id))

      case step && Media.artifact_file(step["output"], params["key"]) do
        {:ok, path, mime} ->
          conn
          |> put_resp_content_type(mime)
          |> put_resp_header("content-disposition", ~s|inline; filename="#{Path.basename(path)}"|)
          |> send_file(200, path)

        {:error, reason} ->
          conn |> put_status(404) |> json(%{error: format_reason(reason)})

        nil ->
          conn |> put_status(404) |> json(%{message: "Step tidak ditemukan"})
      end
    end)
  end

  defp with_run_owner(conn, run_id, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case Runner.get_run(run_id) do
          nil ->
            conn |> put_status(404) |> json(%{message: "Run tidak ditemukan"})

          %{"user_id" => ^user_id} = run ->
            fun.(run, conn)

          _run ->
            conn |> put_status(403) |> json(%{message: "Forbidden"})
        end
    end
  end

  defp format_reason(reason) when is_atom(reason), do: Atom.to_string(reason)
  defp format_reason({key, value}) when is_atom(key), do: "#{key}: #{inspect(value)}"
  defp format_reason(reason), do: inspect(reason)
end
