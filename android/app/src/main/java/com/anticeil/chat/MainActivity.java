package com.anticeil.chat;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        bridge.getWebView().addJavascriptInterface(new ThemeBridge(), "AnticeilNativeTheme");
        bridge.getWebView().addJavascriptInterface(new AppInfoBridge(), "AnticeilNativeApp");
        applyBars("#09090b", false);
        deliverDeepLink(getIntent(), 20);
    }

    @Override
    public void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        deliverDeepLink(intent, 5);
    }

    private void deliverDeepLink(android.content.Intent intent, int attemptsLeft) {
        if (intent == null || intent.getData() == null || bridge == null) return;
        String url = intent.getData().toString();
        if (!url.startsWith("anticeil://")) return;
        dispatchDeepLink(url, attemptsLeft);
    }

    private void dispatchDeepLink(String url, int attemptsLeft) {
        if (attemptsLeft <= 0 || bridge == null) return;

        String script =
                "(function(){var u=" + org.json.JSONObject.quote(url) + ";" +
                "if(!window.__anticeilDeepLinkReady){window.__anticeilPendingDeepLink=u;return 'pending';}" +
                "window.dispatchEvent(new CustomEvent('anticeil_deeplink',{detail:u}));return 'done';})()";

        bridge.getWebView().evaluateJavascript(script, value -> {
            if (value == null || !value.contains("done")) {
                bridge.getWebView().postDelayed(() -> dispatchDeepLink(url, attemptsLeft - 1), 1000);
            }
        });
    }

    private void applyBars(String color, boolean lightIcons) {
        runOnUiThread(() -> {
            int parsed;
            try {
                parsed = Color.parseColor(color);
            } catch (IllegalArgumentException error) {
                parsed = Color.parseColor("#09090b");
            }

            getWindow().setStatusBarColor(parsed);
            getWindow().setNavigationBarColor(parsed);

            View decor = getWindow().getDecorView();
            int flags = decor.getSystemUiVisibility();

            if (lightIcons) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
            } else {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                }
            }

            decor.setSystemUiVisibility(flags);
        });
    }

    public class ThemeBridge {
        @JavascriptInterface
        public void setBars(String color, boolean lightIcons) {
            applyBars(color, lightIcons);
        }
    }

    public class AppInfoBridge {
        @JavascriptInterface
        public String getVersion() {
            try {
                android.content.pm.PackageInfo info =
                        getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName == null ? "" : info.versionName;
            } catch (Exception error) {
                return "";
            }
        }

        @JavascriptInterface
        public int getVersionCode() {
            try {
                android.content.pm.PackageInfo info =
                        getPackageManager().getPackageInfo(getPackageName(), 0);
                return android.os.Build.VERSION.SDK_INT >= 28 ? (int) info.getLongVersionCode() : info.versionCode;
            } catch (Exception error) {
                return 0;
            }
        }
    }
}
