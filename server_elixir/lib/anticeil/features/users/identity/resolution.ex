defmodule AnticeilChatApi.Features.Users.Identity.Resolution do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Users.Identity.{Holds, Tables, Types, Utils}

  def resolve_identity_record(user_id) do
    db_ready = Tables.ensure_identity_change_tables()
    kv_meta = Kv.get("identity_meta_kv_#{user_id}", nil)

    db_record =
      if db_ready do
        sql = """
        SELECT u.id AS "userId", ui.id AS "identityId", ui.email, ui.username,
               ui."usernameUpdatedAt", ui."firstName", ui."lastName",
               ui."displayNameUpdatedAt", ui."previousDisplayName",
               ui."previousDisplayNameHeldUntil", ui."displayNameCanRevert"
        FROM "user" u
        JOIN "user_identity" ui ON u."identityId" = ui.id
        WHERE u.id = $1 OR ui.id = $1
        ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
        LIMIT 1
        """

        case Db.query(sql, [user_id]) do
          {:ok, [row | _]} -> record_from_row(row)
          _ -> nil
        end
      end

    db_record || record_from_kv(user_id, kv_meta)
  end

  defp record_from_row(row) do
    first = row["firstName"] |> to_string() |> String.trim()
    last = row["lastName"] |> to_string() |> String.trim()

    display_name =
      [first, last]
      |> Enum.reject(&(&1 == ""))
      |> Enum.join(" ")
      |> String.trim()
      |> then(fn name ->
        if name == "", do: row["username"] || row["email"] || "Pengguna Anticeil", else: name
      end)

    %{
      userId: to_string(row["userId"]),
      identityId: to_string(row["identityId"]),
      username: Utils.normalize_username_input(row["username"] || ""),
      usernameLastChangedAt: Time.to_js_iso(row["usernameUpdatedAt"]),
      displayName: display_name,
      firstName: if(first == "", do: display_name, else: first),
      lastName: last,
      displayNameLastChangedAt: Time.to_js_iso(row["displayNameUpdatedAt"]),
      previousDisplayName:
        if(row["previousDisplayName"], do: to_string(row["previousDisplayName"]), else: nil),
      previousDisplayNameHeldUntil: Time.to_js_iso(row["previousDisplayNameHeldUntil"]),
      displayNameCanRevert: row["displayNameCanRevert"] == true
    }
  end

  defp record_from_kv(user_id, kv_meta) do
    meta = if is_map(kv_meta), do: kv_meta, else: %{}
    display_name = Utils.normalize_full_name_input(meta["displayName"] || user_id)
    split = Utils.split_full_name(display_name)

    %{
      userId: user_id,
      identityId: nil,
      username: Utils.normalize_username_input(meta["username"] || user_id),
      usernameLastChangedAt: meta["usernameLastChangedAt"],
      displayName: display_name,
      firstName: split.firstName,
      lastName: split.lastName,
      displayNameLastChangedAt: meta["displayNameLastChangedAt"],
      previousDisplayName: meta["previousDisplayName"],
      previousDisplayNameHeldUntil: meta["previousDisplayNameHeldUntil"],
      displayNameCanRevert: meta["displayNameCanRevert"] == true
    }
  end

  def get_identity_change_status(user_id) do
    rec = resolve_identity_record(user_id)
    holds = Holds.list_active_holds_for_owner(rec.userId)
    now_ms = System.system_time(:millisecond)

    u_end_ms =
      if rec.usernameLastChangedAt do
        Time.parse_ms(rec.usernameLastChangedAt) + Types.identity_cooldown_ms()
      else
        0
      end

    is_username_cooldown_active = u_end_ms > now_ms

    revert_hold =
      Enum.find(holds, fn h ->
        h["canRevert"] == true and Time.parse_ms(h["heldUntil"]) > now_ms
      end)

    d_end_ms =
      if rec.displayNameLastChangedAt do
        Time.parse_ms(rec.displayNameLastChangedAt) + Types.identity_cooldown_ms()
      else
        0
      end

    is_display_name_cooldown_active = d_end_ms > now_ms

    d_prev_valid =
      rec.displayNameCanRevert and rec.previousDisplayName not in [nil, ""] and
        rec.previousDisplayNameHeldUntil not in [nil, ""] and
        Time.parse_ms(rec.previousDisplayNameHeldUntil) > now_ms

    %{
      username: rec.username,
      usernameLastChangedAt: rec.usernameLastChangedAt,
      usernameCooldownEndsAt:
        if(u_end_ms > 0,
          do: Time.to_js_iso(DateTime.from_unix!(u_end_ms, :millisecond)),
          else: nil
        ),
      isUsernameCooldownActive: is_username_cooldown_active,
      previousUsername: if(revert_hold, do: revert_hold["username"], else: nil),
      previousUsernameHeldUntil: if(revert_hold, do: revert_hold["heldUntil"], else: nil),
      canRevertUsername: revert_hold != nil,
      heldUsernames:
        Enum.map(holds, fn h ->
          %{username: h["username"], heldUntil: h["heldUntil"], canRevert: h["canRevert"] == true}
        end),
      displayName: rec.displayName,
      firstName: rec.firstName,
      lastName: rec.lastName,
      displayNameLastChangedAt: rec.displayNameLastChangedAt,
      displayNameCooldownEndsAt:
        if(d_end_ms > 0,
          do: Time.to_js_iso(DateTime.from_unix!(d_end_ms, :millisecond)),
          else: nil
        ),
      isDisplayNameCooldownActive: is_display_name_cooldown_active,
      previousDisplayName: if(d_prev_valid, do: rec.previousDisplayName, else: nil),
      previousDisplayNameHeldUntil:
        if(d_prev_valid, do: rec.previousDisplayNameHeldUntil, else: nil),
      canRevertDisplayName: d_prev_valid
    }
  end

  def check_username_availability(raw_username, caller_user_id \\ nil) do
    clean = Utils.normalize_username_input(raw_username)

    cond do
      not Regex.match?(~r/^[a-z0-9_]{3,32}$/, clean) ->
        %{
          status: "invalid",
          username: clean,
          message: "Username harus 3–32 karakter (huruf kecil a-z, angka 0-9, atau underscore _)."
        }

      caller_user_id && caller_user_id != "default-user" ->
        check_availability_with_caller(clean, caller_user_id)

      true ->
        availability_from_reservation(clean, caller_user_id)
    end
  end

  defp check_availability_with_caller(clean, caller_user_id) do
    mine = get_identity_change_status(caller_user_id)
    own_hold = Enum.find(mine.heldUsernames, fn h -> h.username == clean end)

    cond do
      mine.username == clean ->
        %{
          status: "current",
          username: clean,
          message: "Username Anda saat ini adalah @#{clean}."
        }

      own_hold && (own_hold.canRevert || not mine.isUsernameCooldownActive) ->
        %{
          status: "revert_available",
          username: clean,
          heldUntil: own_hold.heldUntil,
          message:
            "Username lama Anda (@#{clean}) sedang ditahan 14 hari dan dapat langsung dikembalikan."
        }

      own_hold ->
        %{
          status: "held_locked",
          username: clean,
          heldUntil: mine.usernameCooldownEndsAt,
          message:
            "Masa tunggu 14 hari masih aktif. Dapat diubah kembali dalam #{Utils.format_remaining_cooldown(mine.usernameCooldownEndsAt)}."
        }

      true ->
        availability_from_reservation(clean, caller_user_id)
    end
  end

  defp availability_from_reservation(clean, caller_user_id) do
    res = Holds.is_username_reserved_or_taken(clean, caller_user_id)

    cond do
      res.taken ->
        %{
          status: "taken",
          username: clean,
          message: "Username @#{clean} sudah digunakan pengguna lain."
        }

      res.heldByOther ->
        %{
          status: "held",
          username: clean,
          heldUntil: res.heldUntil,
          message:
            "Username @#{clean} sedang ditahan 14 hari oleh pemilik sebelumnya (#{Utils.format_remaining_cooldown(res.heldUntil)} lagi)."
        }

      true ->
        %{status: "available", username: clean, message: "Username @#{clean} tersedia."}
    end
  end
end
