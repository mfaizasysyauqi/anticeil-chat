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
        applyBars("#09090b", false);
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
}
