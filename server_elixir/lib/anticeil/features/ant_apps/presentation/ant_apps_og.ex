defmodule Anticeil.Features.AntApps.Presentation.OgHtml do
  @moduledoc "HTML fallback Open Graph untuk deep link antapp."

  def build_fallback(origin) do
    """
    <!doctype html>
    <html lang="en"><head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Anticeil Chat</title>
    <meta name="description" content="Low-latency messaging, WebRTC voice/video, and embedded antapps." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Anticeil Chat" />
    <meta property="og:url" content="#{escape_attr(origin)}/" />
    <meta property="og:title" content="Anticeil Chat" />
    <meta property="og:description" content="Low-latency messaging, WebRTC voice/video, and embedded antapps." />
    <meta property="og:image" content="#{escape_attr(origin)}/og-image.png?v=20261202" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Anticeil Chat" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Anticeil Chat" />
    <meta name="twitter:description" content="Low-latency messaging, WebRTC voice/video, and embedded antapps." />
    <meta name="twitter:image" content="#{escape_attr(origin)}/og-image.png?v=20261202" />
    </head><body><div id="root"></div>
    <script>
      (function () {
        var ua = navigator.userAgent || "";
        if (/bot|crawler|spider|preview/i.test(ua)) return;
        var url = new URL(window.location.href);
        if (!url.searchParams.has("app") && !url.searchParams.has("activity") && !url.searchParams.has("antapp")) return;
        try {
          window.sessionStorage.setItem("anticeil_deep_link", url.search);
        } catch (err) {}
        url.searchParams.delete("app");
        url.searchParams.delete("activity");
        url.searchParams.delete("antapp");
        window.location.replace(url.toString());
      })();
    </script>
    </body></html>
    """
    |> String.trim()
  end

  defp escape_attr(str) do
    (str || "")
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
    |> String.replace("'", "&#39;")
  end
end
