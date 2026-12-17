defmodule Anticeil.Core.Net do
  @restricted_hosts ["localhost", "metadata.google.internal"]
  @restricted_suffixes [".local", ".internal", ".localhost"]

  def is_private_or_local_ip(ip) do
    clean = ip |> to_string() |> String.trim() |> String.downcase()

    cond do
      clean == "" ->
        true

      String.starts_with?(clean, "::ffff:") ->
        is_private_or_local_ip(String.slice(clean, 7..-1//1))

      clean == "::1" or clean == "::" ->
        true

      String.starts_with?(clean, "fe80:") or String.starts_with?(clean, "fc") or
        String.starts_with?(clean, "fd") or String.starts_with?(clean, "ff") ->
        true

      match?({:ok, {_, _, _, _}}, :inet.parse_ipv4strict_address(String.to_charlist(clean))) ->
        private_ipv4?(clean)

      match?({:ok, _}, :inet.parse_ipv6strict_address(String.to_charlist(clean))) ->
        clean == "::1" or clean == "::" or Regex.match?(~r/^f[cd][0-9a-f]{2}:/i, clean) or
          Regex.match?(~r/^fe[89ab][0-9a-f]:/i, clean)

      true ->
        true
    end
  end

  def assert_safe_external_http_url(raw_url, opts \\ []) do
    allow_http = Keyword.get(opts, :allow_http, true)

    uri = URI.parse(String.trim(to_string(raw_url || "")))

    cond do
      not is_binary(uri.host) or uri.host == "" ->
        {:error, "Invalid external URL"}

      uri.scheme not in ["https", "http"] or (uri.scheme == "http" and not allow_http) ->
        {:error, "Unsupported URL scheme"}

      uri.userinfo not in [nil, ""] ->
        {:error, "URL credentials are not permitted"}

      true ->
        host =
          uri.host |> String.downcase() |> String.trim_leading("[") |> String.trim_trailing("]")

        cond do
          host == "" or host in @restricted_hosts or
              Enum.any?(@restricted_suffixes, &String.ends_with?(host, &1)) ->
            {:error, "Restricted hostname"}

          ip_literal?(host) ->
            if is_private_or_local_ip(host) do
              {:error, "Private or loopback IP addresses are not permitted"}
            else
              {:ok, uri}
            end

          true ->
            case resolve_host(host) do
              [] ->
                {:error, "Unable to resolve hostname"}

              addresses ->
                if Enum.any?(addresses, &is_private_or_local_ip/1) do
                  {:error, "Destination resolves to a restricted IP address"}
                else
                  {:ok, uri}
                end
            end
        end
    end
  end

  def resolve_allowed_redirect_url(raw_url, fallback_path \\ "/") do
    candidate = String.trim(to_string(raw_url || ""))
    base = redirect_base()
    env = Anticeil.Config.Env

    cond do
      String.starts_with?(candidate, "/") and not String.starts_with?(candidate, "//") ->
        base <> candidate

      candidate != "" ->
        uri = URI.parse(candidate)

        if uri.scheme != nil and uri.host != nil and
             env.is_allowed_origin(URI.to_string(%{uri | path: nil, query: nil, fragment: nil})) do
          candidate
        else
          fallback(env, base, fallback_path)
        end

      true ->
        fallback(env, base, fallback_path)
    end
  end

  def append_query_param(raw_url, key, value) do
    uri = URI.parse(to_string(raw_url))

    query =
      uri.query
      |> to_string()
      |> URI.decode_query()
      |> Map.put(to_string(key), to_string(value))

    URI.to_string(%{uri | query: URI.encode_query(query)})
  end

  defp fallback(env, base, fallback_path) do
    cond do
      String.starts_with?(fallback_path, "http://") or
          String.starts_with?(fallback_path, "https://") ->
        uri = URI.parse(fallback_path)

        if uri.host != nil and
             env.is_allowed_origin(URI.to_string(%{uri | path: nil, query: nil, fragment: nil})) do
          fallback_path
        else
          base <> clean_fallback(fallback_path)
        end

      true ->
        base <> clean_fallback(fallback_path)
    end
  end

  defp clean_fallback(path) do
    if String.starts_with?(path, "/"), do: path, else: "/" <> path
  end

  defp redirect_base do
    env = Anticeil.Config.Env

    if env.oauth_redirect_base_url() != "",
      do: env.oauth_redirect_base_url(),
      else: env.frontend_url()
  end

  defp ip_literal?(host) do
    match?({:ok, _}, :inet.parse_address(String.to_charlist(host)))
  end

  defp resolve_host(host) do
    charlist = String.to_charlist(host)

    case :inet.getaddrs(charlist, :inet) ++ :inet.getaddrs(charlist, :inet6) do
      [] -> []
      addresses -> Enum.map(addresses, &:inet.ntoa/1) |> Enum.map(&to_string/1)
    end
  rescue
    _ -> []
  end

  defp private_ipv4?(clean) do
    parts = clean |> String.split(".") |> Enum.map(&String.to_integer/1)

    case parts do
      [a, b, _, _] ->
        a == 0 or a == 10 or a == 127 or (a == 169 and b == 254) or
          (a == 172 and b >= 16 and b <= 31) or (a == 192 and b == 168) or
          (a == 100 and b >= 64 and b <= 127) or a >= 224

      _ ->
        true
    end
  rescue
    _ -> true
  end
end
