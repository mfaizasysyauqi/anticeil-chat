defmodule Anticeil.Features.Users.TwoFactor do
  alias Anticeil.Core.{Db, Kv, Time}

  @alphabet ~c"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

  def generate_base32_secret(length \\ 16) do
    bytes = :crypto.strong_rand_bytes(length)

    for <<byte <- bytes>>, into: "" do
      <<Enum.at(@alphabet, rem(byte, length(@alphabet)))>>
    end
  end

  def decode_base32_secret(base32) do
    values = @alphabet |> Enum.with_index() |> Map.new()

    bits =
      base32
      |> to_string()
      |> String.upcase()
      |> String.replace(~r/[^A-Z2-7]/, "")
      |> String.graphemes()
      |> Enum.map(fn char ->
        value = Map.get(values, char |> String.to_charlist() |> hd(), 0)
        value |> Integer.to_string(2) |> String.pad_leading(5, "0")
      end)
      |> Enum.join()

    bits
    |> String.to_charlist()
    |> Enum.chunk_every(8)
    |> Enum.filter(&(length(&1) == 8))
    |> Enum.map(fn chunk -> chunk |> List.to_string() |> String.to_integer(2) end)
    |> :binary.list_to_bin()
  end

  def verify_totp_code(secret, raw_code, window_steps \\ 1) do
    code = raw_code |> to_string() |> String.replace(~r/\s+/, "")

    with true <- Regex.match?(~r/^\d{6}$/, code),
         true <- secret not in [nil, ""],
         key when byte_size(key) >= 4 <- decode_base32_secret(secret) do
      step = div(System.system_time(:millisecond), 30_000)

      Enum.any?(-window_steps..window_steps, fn offset ->
        counter = <<step + offset::big-64>>
        digest = :crypto.mac(:hmac, :sha, key, counter)
        dyn_offset = :binary.last(digest) |> Bitwise.band(0x0F)

        bin_code =
          Bitwise.band(:binary.at(digest, dyn_offset), 0x7F) * 16_777_216 +
            :binary.at(digest, dyn_offset + 1) * 65_536 +
            :binary.at(digest, dyn_offset + 2) * 256 +
            :binary.at(digest, dyn_offset + 3)

        expected = rem(bin_code, 1_000_000) |> Integer.to_string() |> String.pad_leading(6, "0")
        byte_size(expected) == byte_size(code) and :crypto.hash_equals(expected, code)
      end)
    else
      _ -> false
    end
  end

  def generate_secure_backup_codes(count \\ 8) do
    charset = ~c"ABCDEFGHJKLMNPQRSTUVWXYZ234567"

    for _ <- 1..count do
      bytes = :crypto.strong_rand_bytes(8) |> :binary.bin_to_list()

      encode = fn byte_list ->
        byte_list
        |> Enum.map(fn byte -> <<Enum.at(charset, rem(byte, length(charset)))>> end)
        |> Enum.join()
      end

      "#{encode.(Enum.take(bytes, 4))}-#{encode.(Enum.drop(bytes, 4))}"
    end
  end

  def get_status(user_id) do
    if user_id in [nil, "", "default-user", "me"] do
      %{isEnabled: false, enabledAt: nil, hasBackupCodes: false, backupCodesRemaining: 0}
    else
      raw = Kv.get("user_2fa_status_#{user_id}", nil)
      raw = if is_map(raw), do: raw, else: %{}

      %{
        isEnabled: raw["isEnabled"] == true,
        enabledAt: raw["enabledAt"],
        hasBackupCodes:
          if(is_list(raw["backupCodes"]),
            do: raw["backupCodes"] != [],
            else: raw["hasBackupCodes"] == true
          ),
        backupCodesRemaining:
          if(is_list(raw["backupCodes"]),
            do: length(raw["backupCodes"]),
            else: to_int(raw["backupCodesRemaining"])
          )
      }
    end
  end

  def setup(user_id, email \\ nil) do
    if user_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Silakan login terlebih dahulu untuk mengatur 2FA."}}
    else
      clean_email =
        (email || "user@anticeil.com")
        |> to_string()
        |> String.trim()
        |> String.replace(~r/\s+/, "")

      secret = generate_base32_secret(16)
      existing = Kv.get("user_2fa_status_#{user_id}", %{})
      existing = if is_map(existing), do: existing, else: %{}

      Kv.set(
        "user_2fa_status_#{user_id}",
        existing
        |> Map.put("pendingSecret", secret)
        |> Map.put("pendingCreatedAt", Time.now_iso())
      )

      otpauth =
        "otpauth://totp/Anticeil:#{URI.encode_www_form(clean_email)}?secret=#{secret}&issuer=Anticeil&algorithm=SHA1&digits=6&period=30"

      {:ok, %{secret: secret, otpauthUrl: otpauth}}
    end
  end

  def enable(user_id, code) do
    if user_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      existing = Kv.get("user_2fa_status_#{user_id}", %{})
      existing = if is_map(existing), do: existing, else: %{}
      secret = existing["pendingSecret"] |> to_string() |> String.trim() |> String.upcase()
      code = code |> to_string() |> String.replace(~r/\s+/, "")

      cond do
        secret == "" ->
          {:error, 400,
           %{
             error: "TOTP_SECRET_MISSING",
             message: "Sesi setup 2FA tidak ditemukan. Ulangi setup 2FA."
           }}

        not verify_totp_code(secret, code, 1) ->
          {:error, 400,
           %{
             error: "INVALID_TOTP_CODE",
             message: "Kode TOTP 6 digit tidak valid atau sudah kedaluwarsa."
           }}

        true ->
          backup_codes = generate_secure_backup_codes(8)

          state = %{
            "isEnabled" => true,
            "secret" => secret,
            "enabledAt" => Time.now_iso(),
            "hasBackupCodes" => true,
            "backupCodesRemaining" => length(backup_codes),
            "backupCodes" => backup_codes
          }

          Kv.set("user_2fa_status_#{user_id}", state)

          {:ok,
           %{
             success: true,
             isEnabled: true,
             enabledAt: state["enabledAt"],
             hasBackupCodes: true,
             backupCodesRemaining: length(backup_codes),
             backupCodes: backup_codes
           }}
      end
    end
  end

  def disable(user_id, credential \\ %{}) do
    if user_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      existing = Kv.get("user_2fa_status_#{user_id}", nil)
      existing = if is_map(existing), do: existing, else: %{}
      credential = if is_map(credential), do: credential, else: %{}

      code = credential["code"] |> to_string() |> String.replace(~r/\s+/, "")
      password = to_string(credential["password"] || "")

      cond do
        existing["isEnabled"] != true ->
          do_disable(user_id)

        code == "" and password == "" ->
          {:error, 400,
           %{
             error: "REAUTH_REQUIRED",
             message: "Masukkan kode 2FA atau password untuk menonaktifkan 2FA."
           }}

        code != "" ->
          if valid_second_factor?(existing, code) do
            do_disable(user_id)
          else
            {:error, 401, %{error: "INVALID_CREDENTIALS", message: "Kode 2FA tidak valid."}}
          end

        true ->
          if verify_account_password(user_id, password) do
            do_disable(user_id)
          else
            {:error, 401, %{error: "INVALID_CREDENTIALS", message: "Password tidak valid."}}
          end
      end
    end
  end

  defp valid_second_factor?(existing, code) do
    secret = existing["secret"] |> to_string() |> String.trim() |> String.upcase()
    backup_codes = if is_list(existing["backupCodes"]), do: existing["backupCodes"], else: []

    (secret != "" and verify_totp_code(secret, code, 1)) or code in backup_codes
  end

  defp verify_account_password(_user_id, ""), do: false

  defp verify_account_password(user_id, password) do
    case Db.query(
           ~s|SELECT ui.password FROM "user" u JOIN "user_identity" ui ON u."identityId" = ui.id WHERE u.id = $1 LIMIT 1|,
           [user_id]
         ) do
      {:ok, [row | _]} ->
        hash = row["password"]

        is_binary(hash) and String.starts_with?(hash, "$2") and
          Bcrypt.verify_pass(password, hash)

      _ ->
        false
    end
  end

  defp do_disable(user_id) do
    Kv.set("user_2fa_status_#{user_id}", %{
      "isEnabled" => false,
      "enabledAt" => nil,
      "hasBackupCodes" => false,
      "backupCodesRemaining" => 0,
      "backupCodes" => []
    })

    {:ok,
     %{
       success: true,
       isEnabled: false,
       enabledAt: nil,
       hasBackupCodes: false,
       backupCodesRemaining: 0
     }}
  end

  def get_backup_codes(user_id) do
    if user_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      existing = Kv.get("user_2fa_status_#{user_id}", nil)
      existing = if is_map(existing), do: existing, else: %{}

      if existing["isEnabled"] != true do
        {:error, 400,
         %{error: "TWO_FACTOR_NOT_ENABLED", message: "2FA belum aktif pada akun ini."}}
      else
        {:ok,
         %{
           backupCodes:
             if(is_list(existing["backupCodes"]), do: existing["backupCodes"], else: [])
         }}
      end
    end
  end

  def regenerate_backup_codes(user_id, credential \\ %{}) do
    if user_id in [nil, "", "default-user", "me"] do
      {:error, 401, %{message: "Unauthorized"}}
    else
      existing = Kv.get("user_2fa_status_#{user_id}", nil)
      existing = if is_map(existing), do: existing, else: %{}

      if existing["isEnabled"] != true do
        {:error, 400,
         %{
           error: "TWO_FACTOR_NOT_ENABLED",
           message: "Aktifkan 2FA terlebih dahulu sebelum membuat kode cadangan."
         }}
      else
        credential = if is_map(credential), do: credential, else: %{}
        code = credential["code"] |> to_string() |> String.replace(~r/\s+/, "")
        password = to_string(credential["password"] || "")

        cond do
          code == "" and password == "" ->
            {:error, 400,
             %{
               error: "REAUTH_REQUIRED",
               message: "Masukkan kode 2FA atau password untuk membuat ulang kode cadangan."
             }}

          code != "" and not valid_second_factor?(existing, code) ->
            {:error, 401, %{error: "INVALID_CREDENTIALS", message: "Kode 2FA tidak valid."}}

          code == "" and not verify_account_password(user_id, password) ->
            {:error, 401, %{error: "INVALID_CREDENTIALS", message: "Password tidak valid."}}

          true ->
            backup_codes = generate_secure_backup_codes(8)

            next =
              existing
              |> Map.put("hasBackupCodes", true)
              |> Map.put("backupCodesRemaining", length(backup_codes))
              |> Map.put("backupCodesUpdatedAt", Time.now_iso())
              |> Map.put("backupCodes", backup_codes)

            Kv.set("user_2fa_status_#{user_id}", next)

            {:ok,
             %{
               success: true,
               backupCodes: backup_codes,
               backupCodesRemaining: length(backup_codes)
             }}
        end
      end
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value),
    do:
      (case Integer.parse(value) do
         {int, _} -> int
         :error -> 0
       end)

  defp to_int(_), do: 0
end
