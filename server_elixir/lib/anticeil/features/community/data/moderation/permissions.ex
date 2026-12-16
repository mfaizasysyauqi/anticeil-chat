defmodule Anticeil.Features.Community.Moderation.Permissions do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Community.Moderation.Safety

  @role_default_perms %{
    "owner" => [
      "administrator",
      "manage_colony",
      "ban_members",
      "kick_members",
      "timeout_members",
      "manage_roles",
      "manage_channels",
      "manage_messages",
      "view_audit_log",
      "mention_everyone"
    ],
    "admin" => [
      "administrator",
      "manage_colony",
      "ban_members",
      "kick_members",
      "timeout_members",
      "manage_roles",
      "manage_channels",
      "manage_messages",
      "view_audit_log",
      "mention_everyone"
    ],
    "moderator" => [
      "kick_members",
      "ban_members",
      "timeout_members",
      "manage_messages",
      "view_audit_log",
      "mention_everyone"
    ],
    "member" => ["send_messages"]
  }

  def role_default_perms, do: @role_default_perms

  def assert_colony_manager(hub_id, caller_id) do
    case assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:ok, _} ->
        :ok

      {:error, error} ->
        {:error, error[:status] || error["status"] || 403,
         %{
           error: error[:error] || error["error"] || "FORBIDDEN",
           message: error[:message] || error["message"] || "Akses ditolak."
         }}
    end
  end

  def assert_colony_moderation_permission(hub_id, caller_id, required_perm, opts \\ []) do
    caller_id = to_string(caller_id || "") |> String.trim()
    require_2fa = Keyword.get(opts, :require_2fa_check, false)
    target_user_id = opts |> Keyword.get(:target_user_id) |> to_string_or_nil()

    cond do
      caller_id == "" or caller_id in ["default-user", "me"] ->
        {:error,
         %{
           status: 401,
           error: "UNAUTHORIZED",
           message: "Autentikasi diperlukan untuk melakukan tindakan moderasi."
         }}

      true ->
        %{hubRow: hub_row, safety: safety} = Safety.load_colony_safety_context(hub_id, nil)
        owner_id = hub_row && (hub_row["owner_id"] || hub_row["ownerId"])

        caller_role_result =
          if owner_id && to_string(owner_id) == caller_id do
            {:ok, "owner"}
          else
            resolve_member_role(hub_id, caller_id)
          end

        case caller_role_result do
          {:error, error} ->
            {:error, error}

          {:ok, caller_role} ->
            perms = role_permissions(hub_id, caller_role)

            if MapSet.member?(perms, "administrator") or MapSet.member?(perms, required_perm) do
              with :ok <-
                     check_target(
                       hub_id,
                       caller_id,
                       caller_role,
                       owner_id,
                       required_perm,
                       target_user_id
                     ),
                   :ok <- check_2fa(caller_id, safety, require_2fa) do
                {:ok, %{callerId: caller_id, callerRole: caller_role}}
              end
            else
              {:error,
               %{
                 status: 403,
                 error: "MISSING_PERMISSIONS",
                 message: "Anda tidak memiliki izin moderasi untuk tindakan ini."
               }}
            end
        end
    end
  end

  defp resolve_member_role(hub_id, caller_id) do
    db_role =
      case Db.query(
             "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
             [hub_id, caller_id]
           ) do
        {:ok, [row | _]} -> row["role"]
        _ -> nil
      end

    role =
      db_role ||
        case Kv.get("colony_members_kv", %{}) do
          %{} = members -> get_in(members, [hub_id, caller_id])
          _ -> nil
        end

    if role in [nil, ""] do
      {:error, %{status: 403, error: "NOT_A_MEMBER", message: "Anda bukan anggota colony ini."}}
    else
      {:ok, String.downcase(to_string(role))}
    end
  end

  defp role_permissions(hub_id, caller_role) do
    base =
      @role_default_perms
      |> Map.get(caller_role, [])
      |> MapSet.new()

    custom_roles =
      case Db.query("SELECT name, permissions FROM anticeil_community_roles WHERE hub_id = $1", [
             hub_id
           ]) do
        {:ok, rows} -> rows
        _ -> []
      end

    matched =
      Enum.find(custom_roles, fn role ->
        String.downcase(to_string(role["name"] || "")) == caller_role
      end)

    case matched && matched["permissions"] do
      nil ->
        base

      permissions ->
        raw =
          if is_binary(permissions) do
            case Jason.decode(permissions) do
              {:ok, decoded} -> decoded
              _ -> []
            end
          else
            permissions
          end

        if is_list(raw) do
          Enum.reduce(raw, base, fn perm, acc ->
            MapSet.put(acc, String.downcase(to_string(perm)))
          end)
        else
          base
        end
    end
  end

  defp check_target(_hub_id, _caller_id, _caller_role, _owner_id, _required_perm, nil), do: :ok

  defp check_target(hub_id, caller_id, caller_role, owner_id, required_perm, target_user_id) do
    if required_perm in ["ban_members", "kick_members", "timeout_members"] do
      cond do
        target_user_id == caller_id ->
          {:error,
           %{
             status: 400,
             error: "SELF_MODERATION_BLOCKED",
             message:
               "Anda tidak dapat memblokir, mengeluarkan, atau melakukan timeout pada diri sendiri."
           }}

        owner_id && target_user_id == to_string(owner_id) ->
          {:error,
           %{
             status: 403,
             error: "CANNOT_MODERATE_OWNER",
             message: "Pemilik Colony tidak dapat diblokir, dikeluarkan, atau ditimeout."
           }}

        caller_role == "moderator" ->
          target_role =
            case Db.query(
                   "SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
                   [hub_id, target_user_id]
                 ) do
              {:ok, [row | _]} -> row["role"] || "member"
              _ -> "member"
            end

          if target_role in ["owner", "admin"] do
            {:error,
             %{
               status: 403,
               error: "ROLE_HIERARCHY_BLOCKED",
               message: "Moderator tidak dapat menindak Admin atau Pemilik Colony."
             }}
          else
            :ok
          end

        true ->
          :ok
      end
    else
      :ok
    end
  end

  defp check_2fa(_caller_id, _safety, false), do: :ok

  defp check_2fa(caller_id, safety, true) do
    if get_in(safety, [:permissions, :require2faModeration]) do
      tfa_kv = Kv.get("user_2fa_status_#{caller_id}", nil)
      has_2fa = is_map(tfa_kv) and tfa_kv["isEnabled"] == true

      if has_2fa do
        :ok
      else
        {:error,
         %{
           status: 403,
           error: "TWO_FACTOR_REQUIRED",
           message:
             "Keamanan Colony mewajibkan Autentikasi Dua Faktor (2FA) untuk tindakan moderasi. Aktifkan 2FA di Pengaturan Akun Anda."
         }}
      end
    else
      :ok
    end
  end

  defp to_string_or_nil(nil), do: nil
  defp to_string_or_nil(value) when value == "", do: nil

  defp to_string_or_nil(value) do
    value = to_string(value) |> String.trim()
    if value == "", do: nil, else: value
  end
end
