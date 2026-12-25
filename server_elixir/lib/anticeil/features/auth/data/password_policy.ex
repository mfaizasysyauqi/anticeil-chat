defmodule Anticeil.Features.Auth.Service.PasswordPolicy do
  @moduledoc "Aturan kekuatan password: lemah, sedang, kuat."

  @min_length 8

  @common_passwords ~w(password password123 12345678 123456789 qwerty123 iloveyou admin123 anticeil123 welcome123)

  def strength(password) do
    password = to_string(password)
    length = String.length(password)
    classes = classes_count(password)

    cond do
      length < @min_length -> :weak
      common_password?(password) -> :weak
      classes < 2 -> :weak
      length >= 12 and classes >= 3 -> :strong
      length >= 10 and classes >= 4 -> :strong
      true -> :medium
    end
  end

  def validate(password) do
    case strength(password) do
      :weak -> {:error, error_message()}
      _ -> :ok
    end
  end

  def error_message do
    "Password terlalu lemah. Gunakan minimal 8 karakter dengan campuran huruf, angka, atau simbol."
  end

  defp classes_count(password) do
    [
      Regex.match?(~r/[a-z]/, password),
      Regex.match?(~r/[A-Z]/, password),
      Regex.match?(~r/[0-9]/, password),
      Regex.match?(~r/[^A-Za-z0-9]/, password)
    ]
    |> Enum.count(& &1)
  end

  defp common_password?(password), do: String.downcase(password) in @common_passwords
end
