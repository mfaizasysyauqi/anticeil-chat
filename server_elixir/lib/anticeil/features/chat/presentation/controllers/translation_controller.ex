defmodule Anticeil.Features.Chat.Presentation.Controllers.TranslationController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Features.Chat.Domain.UseCases.{GetTranslationStatus, TranslateChatMessages}
  alias Anticeil.Features.Chat.Translation.{Colony, EntitlementError}

  alias Anticeil.Features.Community.Moderation.Permissions

  def status(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        json(
          conn,
          GetTranslationStatus.get_translation_status_for_user(%{
            userId: user_id,
            colonyId: params["colonyId"],
            channelId: params["channelId"]
          })
        )
    end
  end

  def translate(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        scope = if body["scope"] in ["dm", "group_dm"], do: body["scope"], else: "colony"
        mode = if body["mode"] == "auto", do: "auto", else: "manual"

        items =
          cond do
            is_list(body["items"]) and body["items"] != [] ->
              body["items"]

            body["text"] not in [nil, ""] ->
              [
                %{
                  "id" => to_string(body["messageId"] || "single"),
                  "text" => to_string(body["text"])
                }
              ]

            true ->
              []
          end

        if items == [] do
          conn
          |> put_status(400)
          |> json(%{
            error: "MISSING_TEXT",
            message: "Tidak ada teks pesan yang dikirim untuk diterjemahkan."
          })
        else
          try do
            result =
              TranslateChatMessages.translate_chat_messages(%{
                userId: user_id,
                targetLang: body["targetLang"],
                scope: scope,
                mode: mode,
                colonyId: body["colonyId"],
                channelId: body["channelId"],
                isE2ee: body["isE2ee"] == true,
                items: items
              })

            json(conn, Map.put(result, :success, true))
          rescue
            error in EntitlementError ->
              conn
              |> put_status(error.status_code)
              |> json(
                Map.merge(%{"error" => error.code, "message" => error.message}, error.details)
              )

            _error ->
              conn
              |> put_status(500)
              |> json(%{
                error: "TRANSLATION_FAILED",
                message: "Gagal memproses terjemahan pesan."
              })
          end
        end
    end
  end

  def toggle_auto_translate(conn, %{"colonyId" => colony_id, "channelId" => channel_id} = body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        case Permissions.assert_colony_moderation_permission(colony_id, user_id, "manage_colony") do
          {:error, perm_error} ->
            conn
            |> put_status(perm_error.status)
            |> json(%{
              error: perm_error.error,
              message: perm_error.message
            })

          {:ok, _} ->
            result =
              Colony.toggle_colony_auto_translate_channel(%{
                colonyId: colony_id,
                channelId: channel_id,
                enabled: body["enabled"] != false
              })

            case result do
              {:ok, toggled} ->
                json(conn, Map.put(toggled, :success, true))

              {:error, error} ->
                message =
                  if error.error == "AUTO_TRANSLATE_REQUIRES_COLONY_BOOST" do
                    "Auto-Translate channel Colony membutuhkan Colony Boost minimal Level 1 (2+ Boost)."
                  else
                    "Slot channel Auto-Translate Colony Boost Level 1 penuh (maks. 2 channel). Upgrade ke Level 2 untuk membuka semua channel."
                  end

                conn
                |> put_status(error.statusCode)
                |> json(%{
                  error: error.error,
                  message: message,
                  colonyBoostTier: error.colonyBoostTier,
                  enabledChannels: error.enabledChannels,
                  maxChannels: error.maxChannels
                })
            end
        end
    end
  end
end
