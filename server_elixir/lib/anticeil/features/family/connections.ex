defmodule AnticeilChatApi.Features.Family.Connections do
  alias AnticeilChatApi.Core.Time
  alias AnticeilChatApi.Features.Family.{Links, Profile, Safeguards, Types, Utils}

  def initiate_family_connection(opts) do
    caller_id = opts.callerId
    username = opts[:username]
    invite_code = opts[:inviteCode]
    role = opts[:role] || "teen"

    Profile.ensure_family_profile(caller_id)
    target = Utils.resolve_user_by_identifier(%{username: username, inviteCode: invite_code})

    cond do
      target == nil ->
        %{
          ok: false,
          status: 404,
          error:
            if(invite_code not in [nil, ""],
              do: "Kode pairing Family Center tidak ditemukan. Pastikan kode benar.",
              else:
                "Pengguna tidak ditemukan. Periksa kembali @username atau email Anticeil mereka."
            )
        }

      target.id == caller_id ->
        %{ok: false, status: 400, error: "Anda tidak dapat menghubungkan akun Anda sendiri."}

      true ->
        do_initiate(caller_id, target, role)
    end
  end

  defp do_initiate(caller_id, target, role) do
    guardian_id = if role == "guardian", do: target.id, else: caller_id
    teen_id = if role == "guardian", do: caller_id, else: target.id

    guardian_links =
      Links.list_family_links_for_user(guardian_id)
      |> Enum.filter(&(&1.guardianId == guardian_id and &1.status == "active"))

    cond do
      length(guardian_links) >= 8 ->
        %{ok: false, status: 400, error: "Wali sudah mencapai batas maksimal 8 remaja terhubung."}

      true ->
        existing_links = Links.list_family_links_for_user(caller_id)

        duplicate =
          Enum.find(existing_links, &(&1.guardianId == guardian_id and &1.teenId == teen_id))

        cond do
          duplicate && duplicate.status == "active" ->
            %{ok: false, status: 409, error: "Akun keluarga ini sudah terhubung."}

          duplicate && duplicate.status == "pending" && duplicate.initiatedBy != caller_id ->
            accepted = %{
              duplicate
              | status: "active",
                pairedAt: Time.now_iso(),
                updatedAt: Time.now_iso()
            }

            Links.save_family_link_record(accepted)
            caller_info = Utils.resolve_user_summary_by_id(caller_id)

            Profile.push_family_notification(%{
              userId: target.id,
              actorId: caller_id,
              actorName: caller_info.name,
              actorAvatar: caller_info.avatarUrl,
              type: "family_connection_accepted",
              title: "Koneksi Family Center Aktif",
              summary: "#{caller_info.name} dan Anda kini terhubung di Family Center."
            })

            Profile.push_family_notification(%{
              userId: caller_id,
              actorId: target.id,
              actorName: target.name,
              actorAvatar: target.avatarUrl,
              type: "family_connection_accepted",
              title: "Koneksi Family Center Aktif",
              summary: "Anda dan #{target.name} kini terhubung di Family Center."
            })

            %{ok: true, link: accepted, autoAccepted: true}

          duplicate ->
            %{
              ok: false,
              status: 409,
              error: "Permintaan koneksi sudah dikirim dan sedang menunggu persetujuan."
            }

          true ->
            Profile.ensure_family_profile(target.id)
            now_iso = Time.now_iso()

            link = %{
              id: "fam_#{System.system_time(:millisecond)}_#{random_suffix()}",
              guardianId: guardian_id,
              teenId: teen_id,
              initiatedBy: caller_id,
              status: "pending",
              screenTime: Map.new(Types.default_screen_time()),
              spendingCap: Map.new(Types.default_spending_cap()),
              safeguards: Map.new(Types.default_safeguards()),
              pairedAt: nil,
              createdAt: now_iso,
              updatedAt: now_iso
            }

            Links.save_family_link_record(link)
            caller_info = Utils.resolve_user_summary_by_id(caller_id)

            Profile.push_family_notification(%{
              userId: target.id,
              actorId: caller_id,
              actorName: caller_info.name,
              actorAvatar: caller_info.avatarUrl,
              type: "family_connection_request",
              title: "Permintaan Family Center Baru",
              summary:
                if(role == "teen",
                  do:
                    "#{caller_info.name} mengundang Anda untuk terhubung sebagai Remaja di Family Center.",
                  else: "#{caller_info.name} mengundang Anda menjadi Wali Family Center mereka."
                )
            })

            %{ok: true, link: link, autoAccepted: false}
        end
    end
  end

  def respond_to_family_request(opts) do
    caller_id = opts.callerId
    link_id = opts.linkId
    action = opts.action

    links = Links.list_family_links_for_user(caller_id)
    link = Enum.find(links, &(&1.id == link_id))

    if link == nil do
      %{ok: false, status: 404, error: "Permintaan koneksi tidak ditemukan."}
    else
      other_id = if link.guardianId == caller_id, do: link.teenId, else: link.guardianId
      caller_info = Utils.resolve_user_summary_by_id(caller_id)

      cond do
        action == "cancel" ->
          if link.initiatedBy != caller_id do
            %{ok: false, status: 403, error: "Hanya pengirim yang dapat membatalkan permintaan."}
          else
            Links.delete_or_cancel_family_link(link_id, caller_id)
            %{ok: true}
          end

        link.status != "pending" or link.initiatedBy == caller_id ->
          %{ok: false, status: 400, error: "Permintaan tidak valid atau menunggu pihak lain."}

        action == "decline" ->
          declined = %{link | status: "declined", updatedAt: Time.now_iso()}
          Links.save_family_link_record(declined)

          Profile.push_family_notification(%{
            userId: other_id,
            actorId: caller_id,
            actorName: caller_info.name,
            actorAvatar: caller_info.avatarUrl,
            type: "family_connection_declined",
            title: "Permintaan Family Center Ditolak",
            summary: "#{caller_info.name} menolak permintaan koneksi Family Center."
          })

          %{ok: true}

        true ->
          active_guardian_teens =
            Links.list_family_links_for_user(link.guardianId)
            |> Enum.filter(&(&1.guardianId == link.guardianId and &1.status == "active"))

          if length(active_guardian_teens) >= 8 do
            %{
              ok: false,
              status: 400,
              error: "Batas maksimal 8 remaja aktif untuk wali ini sudah penuh."
            }
          else
            active = %{
              link
              | status: "active",
                pairedAt: Time.now_iso(),
                updatedAt: Time.now_iso()
            }

            Links.save_family_link_record(active)
            Safeguards.sync_guardian_safeguards_to_teen_settings(link.teenId)

            Profile.push_family_notification(%{
              userId: other_id,
              actorId: caller_id,
              actorName: caller_info.name,
              actorAvatar: caller_info.avatarUrl,
              type: "family_connection_accepted",
              title: "Family Center Terhubung",
              summary: "#{caller_info.name} menyetujui koneksi Family Center."
            })

            %{ok: true}
          end
      end
    end
  end

  def remove_family_connection(opts) do
    removed = Links.delete_or_cancel_family_link(opts.connectionId, opts.callerId)

    if removed == nil do
      %{ok: false, error: "Koneksi tidak ditemukan."}
    else
      other_id =
        if removed.guardianId == opts.callerId, do: removed.teenId, else: removed.guardianId

      caller_info = Utils.resolve_user_summary_by_id(opts.callerId)
      Safeguards.sync_guardian_safeguards_to_teen_settings(removed.teenId)

      Profile.push_family_notification(%{
        userId: other_id,
        actorId: opts.callerId,
        actorName: caller_info.name,
        actorAvatar: caller_info.avatarUrl,
        type: "family_connection_removed",
        title: "Koneksi Family Center Diputus",
        summary: "#{caller_info.name} memutuskan koneksi Family Center."
      })

      %{ok: true}
    end
  end

  def update_teen_controls_by_guardian(opts) do
    links = Links.list_family_links_for_user(opts.guardianId)

    link =
      Enum.find(
        links,
        &(&1.status == "active" and &1.guardianId == opts.guardianId and &1.teenId == opts.teenId)
      )

    if link == nil do
      %{
        ok: false,
        status: 403,
        error: "Anda tidak memiliki akses wali aktif untuk remaja ini."
      }
    else
      next =
        link
        |> then(fn l ->
          if opts[:screenTime],
            do: %{
              l
              | screenTime:
                  Types.normalize_screen_time(merge_patch(l.screenTime, opts[:screenTime]))
            },
            else: l
        end)
        |> then(fn l ->
          if opts[:spendingCap],
            do: %{
              l
              | spendingCap:
                  Types.normalize_spending_cap(merge_patch(l.spendingCap, opts[:spendingCap]))
            },
            else: l
        end)
        |> then(fn l ->
          if opts[:safeguards],
            do: %{
              l
              | safeguards:
                  Types.normalize_safeguards(merge_patch(l.safeguards, opts[:safeguards]))
            },
            else: l
        end)
        |> Map.put(:updatedAt, Time.now_iso())

      Links.save_family_link_record(next)
      Safeguards.sync_guardian_safeguards_to_teen_settings(opts.teenId)
      guardian_info = Utils.resolve_user_summary_by_id(opts.guardianId)

      Profile.push_family_notification(%{
        userId: opts.teenId,
        actorId: opts.guardianId,
        actorName: guardian_info.name,
        actorAvatar: guardian_info.avatarUrl,
        type: "family_controls_updated",
        title: "Pengaturan Family Center Diperbarui",
        summary:
          "#{guardian_info.name} memperbarui pengaturan Waktu Layar, Batas Belanja, atau Pengamanan Akun Anda."
      })

      %{ok: true, link: next}
    end
  end

  defp stringify_keys(map) when is_map(map), do: Map.new(map, fn {k, v} -> {to_string(k), v} end)
  defp stringify_keys(_), do: %{}

  defp merge_patch(existing, patch) do
    Map.merge(stringify_keys(existing), stringify_keys(patch))
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
