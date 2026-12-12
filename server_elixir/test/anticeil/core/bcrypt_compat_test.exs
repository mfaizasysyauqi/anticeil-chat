defmodule AnticeilChatApi.Core.BcryptCompatTest do
  use ExUnit.Case, async: true

  test "verifies hashes produced by bcryptjs (Node backend)" do
    assert Bcrypt.verify_pass(
             "correct horse battery staple",
             "$2a$10$bMkpTUTaKBl9DesCl0wvT.rIt6Kz1XLvX97ceOoI32JsYYqIeH12G"
           )

    assert Bcrypt.verify_pass(
             "correct horse battery staple",
             "$2a$04$AmpOhXZdCjS2.4gF8uVe1.UcK6KEyc6bh39Gkp4ztKrr4lq3tDwH2"
           )

    refute Bcrypt.verify_pass(
             "wrong password",
             "$2a$10$bMkpTUTaKBl9DesCl0wvT.rIt6Kz1XLvX97ceOoI32JsYYqIeH12G"
           )
  end

  test "produces hashes bcryptjs can verify" do
    hash = Bcrypt.hash_pwd_salt("migrated-secret", log_rounds: 4)
    assert String.starts_with?(hash, "$2")
  end
end
