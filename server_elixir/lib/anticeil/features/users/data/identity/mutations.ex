defmodule Anticeil.Features.Users.Identity.Mutations do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Users.Identity.{Holds, Resolution, Tables, Types, Utils}

  def update_my_username(user_id, raw_username) do
    clean_next = Utils.normalize_username_input(raw_username)

    if not Regex.match?(~r/^[a-z0-9_]{3,24}$/, clean_next) do
      {:error,
       %{
         status: 400,
         error: "INVALID_USERNAME",
         message:
           "Username harus 3–24 karakter dan hanya boleh huruf kecil, angka, atau underscore (_)."
       }}
    else
      do_update_username(user_id, clean_next)
    end
  end

  defp do_update_username(user_id, clean_next) do
    Tables.ensure_identity_change_tables()
    rec = Resolution.resolve_identity_record(user_id)
    current_username = Utils.normalize_username_input(rec.username)

    if clean_next == current_username do
      {:ok, %{unchanged: true, status: Resolution.get_identity_change_status(user_id)}}
    else
      taken_check = Holds.is_username_reserved_or_taken(clean_next, rec.userId)

      cond do
        taken_check.taken ->
          {:error,
           %{
             status: 409,
             error: "USERNAME_TAKEN",
             message: "Username @#{clean_next} sudah digunakan oleh akun lain."
           }}

        taken_check.heldByOther ->
          {:error,
           %{
             status: 409,
             error: "USERNAME_HELD",
             message:
               "Username @#{clean_next} sedang ditahan selama 14 hari oleh pemilik sebelumnya (tersedia dalam #{Utils.format_remaining_cooldown(taken_check.heldUntil)})."
           }}

        true ->
          apply_username_change(rec, clean_next, current_username)
      end
    end
  end

  defp apply_username_change(rec, clean_next, current_username) do
    now_ms = System.system_time(:millisecond)
    now_dt = DateTime.from_unix!(now_ms, :millisecond)
    hold_until_dt = DateTime.from_unix!(now_ms + Types.identity_cooldown_ms(), :millisecond)
    now_iso = Time.to_js_iso(now_dt)
    hold_until_iso = Time.to_js_iso(hold_until_dt)

    cooldown_end_ms =
      if rec.usernameLastChangedAt do
        Time.parse_ms(rec.usernameLastChangedAt) + Types.identity_cooldown_ms()
      else
        0
      end

    cooldown_active = cooldown_end_ms > now_ms
    holds = Holds.list_active_holds_for_owner(rec.userId)
    own_hold = Enum.find(holds, fn h -> h["username"] == clean_next end)
    is_revert = own_hold != nil and own_hold["canRevert"] == true

    if cooldown_active and not is_revert do
      cooldown_end_iso = Time.to_js_iso(DateTime.from_unix!(cooldown_end_ms, :millisecond))
      active_revert_hold = Enum.find(holds, fn h -> h["canRevert"] == true end)

      hint =
        if active_revert_hold do
          " Anda masih dapat mengembalikan username lama ke @#{active_revert_hold["username"]} sebelum masa tunggu berakhir."
        else
          ""
        end

      {:error,
       %{
         status: 429,
         error: "USERNAME_COOLDOWN_ACTIVE",
         cooldownEndsAt: cooldown_end_iso,
         message:
           "Anda baru saja mengubah username. Tunggu #{Utils.format_remaining_cooldown(cooldown_end_iso)} (masa tunggu 14 hari) untuk mengganti ke username baru.#{hint}"
       }}
    else
      hold_can_revert = not is_revert

      if rec.identityId do
        Db.query(
          """
          UPDATE "user_identity"
          SET username = $1, "usernameUpdatedAt" = $2, updated = NOW()
          WHERE id = $3
          """,
          [clean_next, now_dt, rec.identityId]
        )

        Db.query(
          "UPDATE anticeil_username_holds SET can_revert = FALSE, updated_at = NOW() WHERE owner_user_id = $1",
          [
            rec.userId
          ]
        )

        Db.query("DELETE FROM anticeil_username_holds WHERE LOWER(username) = LOWER($1)", [
          clean_next
        ])

        if current_username != "" do
          Db.query(
            """
            INSERT INTO anticeil_username_holds (username, owner_user_id, held_until, can_revert, created_at, updated_at)
            VALUES ($1, $2, $3, $4, NOW(), NOW())
            ON CONFLICT (username) DO UPDATE SET
              owner_user_id = $2,
              held_until = $3,
              can_revert = $4,
              updated_at = NOW()
            """,
            [current_username, rec.userId, hold_until_dt, hold_can_revert]
          )
        end
      end

      kv_meta =
        case Kv.get("identity_meta_kv_#{rec.userId}", nil) do
          %{} = meta -> meta
          _ -> %{"userId" => rec.userId}
        end

      kv_meta =
        kv_meta
        |> Map.put("username", clean_next)
        |> Map.put("usernameLastChangedAt", now_iso)
        |> then(fn meta ->
          if meta["displayName"] in [nil, ""],
            do: Map.put(meta, "displayName", rec.displayName),
            else: meta
        end)

      Kv.set("identity_meta_kv_#{rec.userId}", kv_meta)

      kv_owners = Holds.load_owners_map_kv()

      kv_owners =
        if current_username != "" and kv_owners[current_username] == rec.userId do
          Map.delete(kv_owners, current_username)
        else
          kv_owners
        end

      kv_owners = Map.put(kv_owners, clean_next, rec.userId)
      Holds.save_owners_map_kv(kv_owners)

      kv_holds =
        Holds.load_holds_map_kv()
        |> Enum.map(fn {key, entry} ->
          if is_map(entry) and entry["ownerUserId"] == rec.userId do
            {key, Map.put(entry, "canRevert", false)}
          else
            {key, entry}
          end
        end)
        |> Map.new()
        |> Map.delete(clean_next)

      kv_holds =
        if current_username != "" do
          Map.put(kv_holds, current_username, %{
            "username" => current_username,
            "ownerUserId" => rec.userId,
            "heldUntil" => hold_until_iso,
            "canRevert" => hold_can_revert,
            "createdAt" => now_iso
          })
        else
          kv_holds
        end

      Holds.save_holds_map_kv(kv_holds)

      {:ok, %{reverted: is_revert, status: Resolution.get_identity_change_status(rec.userId)}}
    end
  end

  def update_my_display_name(user_id, raw_display_name) do
    clean_next = Utils.normalize_full_name_input(raw_display_name)

    max_length = Anticeil.Core.DisplayName.max_length()

    if String.length(clean_next) < 2 or String.length(clean_next) > max_length do
      {:error,
       %{
         status: 400,
         error: "INVALID_DISPLAY_NAME",
         message: "Nama tampilan harus terdiri dari 2 hingga #{max_length} karakter."
       }}
    else
      do_update_display_name(user_id, clean_next)
    end
  end

  defp do_update_display_name(user_id, clean_next) do
    Tables.ensure_identity_change_tables()
    rec = Resolution.resolve_identity_record(user_id)
    current_display_name = Utils.normalize_full_name_input(rec.displayName)

    if clean_next == current_display_name do
      {:ok, %{unchanged: true, status: Resolution.get_identity_change_status(user_id)}}
    else
      now_ms = System.system_time(:millisecond)
      now_dt = DateTime.from_unix!(now_ms, :millisecond)
      hold_until_dt = DateTime.from_unix!(now_ms + Types.identity_cooldown_ms(), :millisecond)
      now_iso = Time.to_js_iso(now_dt)
      hold_until_iso = Time.to_js_iso(hold_until_dt)

      cooldown_end_ms =
        if rec.displayNameLastChangedAt do
          Time.parse_ms(rec.displayNameLastChangedAt) + Types.identity_cooldown_ms()
        else
          0
        end

      cooldown_active = cooldown_end_ms > now_ms

      is_revert =
        rec.displayNameCanRevert and rec.previousDisplayName not in [nil, ""] and
          clean_next == Utils.normalize_full_name_input(rec.previousDisplayName) and
          rec.previousDisplayNameHeldUntil not in [nil, ""] and
          Time.parse_ms(rec.previousDisplayNameHeldUntil) > now_ms

      if cooldown_active and not is_revert do
        cooldown_end_iso = Time.to_js_iso(DateTime.from_unix!(cooldown_end_ms, :millisecond))

        can_revert_note =
          if rec.displayNameCanRevert and rec.previousDisplayName not in [nil, ""] do
            " Anda masih dapat mengembalikan ke \"#{rec.previousDisplayName}\" dalam masa tunggu ini."
          else
            ""
          end

        {:error,
         %{
           status: 429,
           error: "DISPLAY_NAME_COOLDOWN_ACTIVE",
           cooldownEndsAt: cooldown_end_iso,
           message:
             "Nama tampilan baru saja diubah. Tunggu #{Utils.format_remaining_cooldown(cooldown_end_iso)} (masa tunggu 14 hari) untuk mengubah ke nama baru.#{can_revert_note}"
         }}
      else
        split = Utils.split_full_name(clean_next)
        next_can_revert = not is_revert
        next_prev_name = if is_revert, do: nil, else: current_display_name
        next_prev_held_until = if is_revert, do: nil, else: hold_until_iso
        next_prev_held_until_dt = if is_revert, do: nil, else: hold_until_dt

        if rec.identityId do
          Db.query(
            """
            UPDATE "user_identity"
            SET "firstName" = $1,
                "lastName" = $2,
                "displayNameUpdatedAt" = $3,
                "previousDisplayName" = $4,
                "previousDisplayNameHeldUntil" = $5,
                "displayNameCanRevert" = $6,
                updated = NOW()
            WHERE id = $7
            """,
            [
              split.firstName,
              split.lastName,
              now_dt,
              next_prev_name,
              next_prev_held_until_dt,
              next_can_revert,
              rec.identityId
            ]
          )
        end

        kv_meta =
          case Kv.get("identity_meta_kv_#{rec.userId}", nil) do
            %{} = meta -> meta
            _ -> %{"userId" => rec.userId}
          end

        kv_meta =
          kv_meta
          |> Map.put("displayName", clean_next)
          |> Map.put("displayNameLastChangedAt", now_iso)
          |> Map.put("previousDisplayName", next_prev_name)
          |> Map.put("previousDisplayNameHeldUntil", next_prev_held_until)
          |> Map.put("displayNameCanRevert", next_can_revert)
          |> then(fn meta ->
            if meta["username"] in [nil, ""] and rec.username != "",
              do: Map.put(meta, "username", rec.username),
              else: meta
          end)

        Kv.set("identity_meta_kv_#{rec.userId}", kv_meta)

        {:ok, %{reverted: is_revert, status: Resolution.get_identity_change_status(rec.userId)}}
      end
    end
  end
end
