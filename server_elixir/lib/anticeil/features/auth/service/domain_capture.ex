defmodule Anticeil.Features.Auth.Service.DomainCapture do
  def run_enterprise_domain_capture(user_id, email) do
    if is_nil(email) or not String.contains?(to_string(email), "@") do
      []
    else
      domain =
        email
        |> to_string()
        |> String.split("@")
        |> List.last()
        |> String.downcase()
        |> String.trim()

      if domain == "" do
        []
      else
        clean_user_id = if user_id in [nil, "default-user", "me"], do: nil, else: user_id
        capture_from_hubs(domain, email, clean_user_id)
      end
    end
  end

  defp capture_from_hubs(domain, email, clean_user_id) do
    case Anticeil.Core.Db.query("""
         SELECT id, name, description, tier, sso_enabled, allowed_email_domains, default_channel_id, domain_verified
         FROM anticeil_community_hubs
         WHERE tier = 'royal'
           AND COALESCE(sso_enabled, TRUE) = TRUE
           AND COALESCE(domain_verified, FALSE) = TRUE
         """) do
      {:ok, hubs} ->
        Enum.reduce(hubs, [], fn hub, acc ->
          allowed = normalize_domains(hub["allowed_email_domains"])

          if domain in allowed do
            join_hub_if_possible(hub, clean_user_id, email, domain)
            acc ++ [hub_to_colony(hub, allowed)]
          else
            acc
          end
        end)

      {:error, _} ->
        capture_from_kv(domain)
    end
  end

  defp join_hub_if_possible(_hub, nil, _email, _domain), do: :ok

  defp join_hub_if_possible(hub, user_id, email, domain) do
    banned =
      match?(
        {:ok, [_ | _]},
        Anticeil.Core.Db.query(
          "SELECT 1 FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
          [
            hub["id"],
            user_id
          ]
        )
      )

    existing_member =
      match?(
        {:ok, [_ | _]},
        Anticeil.Core.Db.query(
          "SELECT id FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
          [
            hub["id"],
            user_id
          ]
        )
      )

    if not banned and not existing_member do
      Anticeil.Core.Db.query(
        """
        INSERT INTO anticeil_community_members (id, hub_id, user_id, role, joined_at)
        VALUES ($1, $2, $3, 'member', NOW())
        ON CONFLICT DO NOTHING
        """,
        ["mem_sso_#{System.system_time(:millisecond)}_#{random_suffix()}", hub["id"], user_id]
      )

      Anticeil.Core.Db.query(
        """
        INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details)
        VALUES ($1, $2, 'SSO_JIT_JOIN', $3, $4, $5)
        """,
        [
          "audit_sso_#{System.system_time(:millisecond)}_#{random_suffix()}",
          hub["id"],
          email,
          hub["name"] || hub["id"],
          Jason.encode!(%{"domain" => domain, "method" => "domain_capture"})
        ]
      )
    end

    :ok
  end

  defp hub_to_colony(hub, allowed) do
    %{
      "id" => hub["id"],
      "name" => hub["name"],
      "description" => hub["description"],
      "tier" => hub["tier"],
      "ssoEnabled" => truthy(hub["sso_enabled"]),
      "allowedEmailDomains" => allowed,
      "defaultChannelId" => hub["default_channel_id"],
      "domainVerified" => truthy(hub["domain_verified"]),
      "role" => "member"
    }
  end

  defp capture_from_kv(domain) do
    colonies = Anticeil.Core.Kv.get("community_colonies", [])

    colonies
    |> List.wrap()
    |> Enum.filter(fn colony ->
      colony["tier"] == "royal" and colony["ssoEnabled"] != false and
        truthy(colony["domainVerified"]) and
        domain in normalize_domains(colony["allowedEmailDomains"])
    end)
    |> Enum.map(fn colony -> Map.put(colony, "role", colony["role"] || "member") end)
  end

  defp normalize_domains(value) when is_list(value) do
    value |> Enum.map(&normalize_domain/1) |> Enum.reject(&(&1 == ""))
  end

  defp normalize_domains(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> normalize_domains(decoded)
      _ -> []
    end
  end

  defp normalize_domains(_), do: []

  defp normalize_domain(domain) do
    domain |> to_string() |> String.downcase() |> String.trim() |> String.replace(~r/^@/, "")
  end

  defp truthy(value), do: value in [true, 1, "1", "true", "t"]

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
