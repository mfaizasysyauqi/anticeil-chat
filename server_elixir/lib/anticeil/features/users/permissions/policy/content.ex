defmodule AnticeilChatApi.Features.Users.Permissions.Policy.Content do
  @spam_patterns [
    ~r/free\s*(nitro|nectar|crypto|gift|robux)/i,
    ~r/claim\s*(your\s*)?(prize|gift|airdrop|reward)/i,
    ~r/airdrop.*(claim|connect|wallet)/i,
    ~r/steamcommun[il1]ty|disc0rd|antice[il1]gift/i,
    ~r/(bit\.ly|tinyurl\.com|t\.me\/joinchat)/i,
    ~r/@everyone/i,
    ~r/(.)\1{14,}/
  ]

  @dangerous_ext ~r/\.(exe|bat|cmd|scr|vbs|pif|msi)$/i

  def detect_spam_message(content, attachments \\ nil, explicit_spam \\ false) do
    text = content |> to_string() |> String.trim()

    cond do
      explicit_spam ->
        true

      text != "" and Enum.any?(@spam_patterns, &Regex.match?(&1, text)) ->
        true

      is_list(attachments) ->
        Enum.any?(attachments, fn att ->
          name = to_string(att["name"] || att["url"] || "")
          name != "" and Regex.match?(@dangerous_ext, name)
        end)

      true ->
        false
    end
  end

  def classify_message_sensitivity(
        content,
        attachments \\ nil,
        explicit_sensitivity \\ nil,
        options \\ %{}
      ) do
    list = if is_list(attachments), do: attachments, else: []

    initial_level =
      if explicit_sensitivity in ["graphic", "mature"], do: explicit_sensitivity, else: nil

    {msg_level, annotated} =
      Enum.reduce(list, {initial_level, []}, fn att, {msg_level, annotated} ->
        if not is_map(att) do
          {msg_level, annotated ++ [att]}
        else
          raw_level = att["sensitivity"]
          label = "#{att["name"] || ""} #{att["url"] || ""}" |> String.downcase()

          level =
            cond do
              raw_level in ["graphic", "mature"] ->
                raw_level

              att["isGraphic"] == true or
                Regex.match?(~r/\b(gore|graphic|violence|blood)_/i, label) or
                  Regex.match?(~r/_(gore|graphic)\b/i, label) ->
                "graphic"

              att["isMature"] == true or att["isNsfw"] == true or att["isSensitive"] == true or
                Regex.match?(~r/\b(nsfw|mature|explicit|18\+|nude|porn)_/i, label) or
                  Regex.match?(~r/_(nsfw|mature|explicit)\b/i, label) ->
                "mature"

              true ->
                nil
            end

          next_msg_level =
            cond do
              level == "graphic" -> "graphic"
              level == "mature" and msg_level == nil -> "mature"
              true -> msg_level
            end

          next_att = if level, do: Map.put(att, "sensitivity", level), else: att
          {next_msg_level, annotated ++ [next_att]}
        end
      end)

    {msg_level, dm_flag} =
      if is_binary(content) do
        msg_level =
          cond do
            Regex.match?(~r/\[(graphic|gore)\]/i, content) -> "graphic"
            msg_level == nil and Regex.match?(~r/\[(nsfw|mature|18\+)\]/i, content) -> "mature"
            true -> msg_level
          end

        if options[:scanSafeDm] do
          lower = String.downcase(content)

          cond do
            Enum.any?(@spam_patterns, &Regex.match?(&1, content)) ->
              {msg_level, "suspicious"}

            Regex.match?(~r/\b(nsfw|porn|xxx|hentai|nude|onlyfans\.com|18\+)\b/i, lower) ->
              {msg_level || "mature", "explicit"}

            true ->
              {msg_level, nil}
          end
        else
          {msg_level, nil}
        end
      else
        {msg_level, nil}
      end

    %{sensitivity: msg_level, annotatedAttachments: annotated, dmSafetyFlag: dm_flag}
  end
end
