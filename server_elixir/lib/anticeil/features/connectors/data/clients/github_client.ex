defmodule Anticeil.Features.Connectors.Data.Clients.GithubClient do
  alias Anticeil.Config.Env
  alias Anticeil.Core.Json

  def exchange_oauth_code(code, redirect_uri \\ nil) do
    response =
      Req.post!("https://github.com/login/oauth/access_token",
        json: %{
          client_id: Env.github_client_id(),
          client_secret: Env.github_client_secret(),
          code: code,
          redirect_uri: redirect_uri || Env.github_callback_url()
        },
        headers: [{"accept", "application/json"}]
      )

    token_json = response.body || %{}
    access_token = if is_map(token_json), do: token_json["access_token"], else: nil

    if access_token in [nil, ""] do
      raise oauth_error(token_json, "Gagal memperoleh access token GitHub")
    end

    user_response =
      Req.get!("https://api.github.com/user",
        headers: [
          {"authorization", "Bearer #{access_token}"},
          {"accept", "application/vnd.github+json"},
          {"user-agent", "anticeil-chat-api"}
        ]
      )

    gh_user = user_response.body || %{}

    if user_response.status >= 400 or not is_map(gh_user) or gh_user["login"] in [nil, ""] do
      raise (is_map(gh_user) && gh_user["message"]) || "Gagal membaca profil user GitHub"
    end

    %{
      "accessToken" => access_token,
      "login" => gh_user["login"],
      "name" => gh_user["name"] || gh_user["login"],
      "avatarUrl" => gh_user["avatar_url"],
      "htmlUrl" => gh_user["html_url"],
      "bio" => gh_user["bio"],
      "publicRepos" =>
        if(is_number(gh_user["public_repos"]), do: gh_user["public_repos"], else: nil)
    }
  end

  def run_mcp_action(access_token, params) do
    action = params["action"] || "list_repos"

    headers = [
      {"authorization", "Bearer #{access_token}"},
      {"accept", "application/vnd.github+json"},
      {"x-github-api-version", "2022-11-28"}
    ]

    case action do
      "list_repos" ->
        body =
          Req.get!("https://api.github.com/user/repos?sort=updated&per_page=15", headers: headers).body

        if(is_list(body), do: body, else: [])
        |> Enum.map(fn it ->
          %{
            "fullName" => it["full_name"],
            "private" => it["private"],
            "description" => it["description"],
            "url" => it["html_url"],
            "defaultBranch" => it["default_branch"]
          }
        end)

      "search_code" ->
        q = to_string(params["query"] || "")

        q =
          if params["owner"] not in [nil, ""] and params["repo"] not in [nil, ""] do
            assert_safe_segment(params["owner"], "owner")
            assert_safe_segment(params["repo"], "repo")
            "#{q} repo:#{String.trim(params["owner"])}/#{String.trim(params["repo"])}"
          else
            q
          end

        data =
          Req.get!("https://api.github.com/search/code?q=#{URI.encode_www_form(q)}&per_page=10",
            headers: headers
          ).body

        if(is_map(data) and is_list(data["items"]), do: data["items"], else: [])
        |> Enum.map(fn item ->
          %{
            "name" => item["name"],
            "path" => item["path"],
            "repo" => get_in(item, ["repository", "full_name"]),
            "url" => item["html_url"]
          }
        end)

      _ ->
        if params["owner"] in [nil, ""] or params["repo"] in [nil, ""] do
          raise Anticeil.Features.Connectors.Domain.Errors.GithubError,
            status: 400,
            message: "Parameter owner dan repo wajib diisi."
        end

        safe_owner = assert_safe_segment(params["owner"], "owner")
        safe_repo = assert_safe_segment(params["repo"], "repo")
        run_repo_action(action, safe_owner, safe_repo, params, headers)
    end
  end

  defp run_repo_action("get_file_contents", owner, repo, params, headers) do
    safe_path = sanitize_repo_path(params["path"])

    data =
      Req.get!("https://api.github.com/repos/#{owner}/#{repo}/contents/#{safe_path}",
        headers: headers
      ).body

    decoded =
      if (is_map(data) and data["content"]) && data["encoding"] == "base64" do
        Base.decode64!(String.replace(data["content"], ~r/\s/, ""))
      end

    %{
      "name" => is_map(data) && data["name"],
      "path" => is_map(data) && data["path"],
      "content" => decoded || data
    }
  end

  defp run_repo_action("list_issues", owner, repo, _params, headers) do
    body =
      Req.get!("https://api.github.com/repos/#{owner}/#{repo}/issues?state=open&per_page=15",
        headers: headers
      ).body

    if(is_list(body), do: body, else: [])
    |> Enum.map(fn item ->
      %{
        "number" => item["number"],
        "title" => item["title"],
        "state" => item["state"],
        "url" => item["html_url"]
      }
    end)
  end

  defp run_repo_action("create_issue", owner, repo, params, headers) do
    data =
      Req.post!("https://api.github.com/repos/#{owner}/#{repo}/issues",
        json: %{"title" => params["title"] || "New Issue", "body" => params["body"] || ""},
        headers: headers
      ).body

    %{
      "number" => is_map(data) && data["number"],
      "title" => is_map(data) && data["title"],
      "url" => is_map(data) && data["html_url"]
    }
  end

  defp run_repo_action("list_pull_requests", owner, repo, _params, headers) do
    body =
      Req.get!("https://api.github.com/repos/#{owner}/#{repo}/pulls?state=open&per_page=15",
        headers: headers
      ).body

    if(is_list(body), do: body, else: [])
    |> Enum.map(fn item ->
      %{
        "number" => item["number"],
        "title" => item["title"],
        "state" => item["state"],
        "url" => item["html_url"]
      }
    end)
  end

  defp run_repo_action(action, _owner, _repo, _params, _headers) do
    raise Anticeil.Features.Connectors.Domain.Errors.GithubError,
      status: 400,
      message: "Action MCP GitHub tidak dikenal: #{action}"
  end

  def sanitize_repo_path(raw_path) do
    clean = raw_path |> to_string() |> String.trim() |> String.replace(~r/^\/+/, "")

    if clean == "" do
      ""
    else
      segments = String.split(clean, "/") |> Enum.reject(&(&1 == ""))

      Enum.each(segments, fn seg ->
        if seg in [".", ".."] or String.contains?(seg, "\\") or String.contains?(seg, <<0>>) do
          raise Anticeil.Features.Connectors.Domain.Errors.GithubError,
            status: 400,
            message: "Parameter path tidak valid."
        end
      end)

      segments |> Enum.map(&URI.encode_www_form/1) |> Enum.join("/")
    end
  end

  defp assert_safe_segment(value, field_name) do
    clean = value |> to_string() |> String.trim()

    if clean == "" or clean in [".", ".."] or not Regex.match?(~r/^[A-Za-z0-9._-]+$/, clean) do
      raise Anticeil.Features.Connectors.Domain.Errors.GithubError,
        status: 400,
        message: "Parameter #{field_name} tidak valid."
    end

    URI.encode_www_form(clean)
  end

  defp oauth_error(token_json, fallback) when is_map(token_json) do
    token_json["error_description"] || token_json["error"] || fallback
  end

  defp oauth_error(_, fallback), do: fallback

  def normalize(data), do: Json.normalize(data)
end
