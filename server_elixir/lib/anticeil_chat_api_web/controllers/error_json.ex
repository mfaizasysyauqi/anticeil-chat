defmodule AnticeilChatApiWeb.ErrorJSON do
  def render(template, _assigns) do
    status = template |> to_string() |> String.replace_suffix(".json", "")

    %{error: %{status: status, message: message_for(status)}}
  end

  defp message_for("400"), do: "Bad Request"
  defp message_for("401"), do: "Unauthorized"
  defp message_for("403"), do: "Forbidden"
  defp message_for("404"), do: "Not Found"
  defp message_for("405"), do: "Method Not Allowed"
  defp message_for("406"), do: "Not Acceptable"
  defp message_for("409"), do: "Conflict"
  defp message_for("410"), do: "Gone"
  defp message_for("413"), do: "Payload Too Large"
  defp message_for("415"), do: "Unsupported Media Type"
  defp message_for("422"), do: "Unprocessable Entity"
  defp message_for("429"), do: "Too Many Requests"
  defp message_for(_), do: "Internal Server Error"
end
