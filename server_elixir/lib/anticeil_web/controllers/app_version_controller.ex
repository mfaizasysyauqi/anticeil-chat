defmodule AnticeilWeb.AppVersionController do
  use AnticeilWeb, :controller

  alias Anticeil.Config.Env

  def show(conn, _params) do
    frontend = Env.frontend_url()

    json(conn, %{
      mobile: %{
        platform: "android",
        version: env_version("AP_ANDROID_APP_VERSION", "1.0.0"),
        url: "#{frontend}/downloads/Anticeil-Mobile.apk",
        notes: "Ikon launcher baru, dukungan safe area, dan perbaikan stabilitas."
      },
      desktop: %{
        platform: "windows",
        version: env_version("AP_DESKTOP_APP_VERSION", "1.0.0"),
        url:
          "https://github.com/mfaizasysyauqi/anticeil-chat/releases/latest/download/Anticeil-Desktop-x64.exe",
        notes: "Installer ringan dengan pembaruan terbaru dari web."
      }
    })
  end

  defp env_version(key, default) do
    case String.trim(System.get_env(key) || "") do
      "" -> default
      value -> value
    end
  end
end
