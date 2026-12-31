package com.calothrix.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(name = "NativeOAuth")
public class NativeOAuthPlugin extends Plugin {

    private static final List<String> PREFERRED_CUSTOM_TAB_PACKAGES = Arrays.asList(
        "com.android.chrome",
        "com.chrome.beta",
        "com.chrome.dev",
        "com.google.android.apps.chrome"
    );

    private static final long CANCEL_CHECK_DELAY_MS = 1200L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable pendingCancelCheck;
    private PluginCall activeCall;
    private String activeCallbackScheme;
    private boolean waitingForAuthResult = false;
    private boolean customTabLaunched = false;

    @PluginMethod
    public void startAuthSession(PluginCall call) {
        String urlString = call.getString("url");
        if (TextUtils.isEmpty(urlString)) {
            call.reject("A valid HTTPS authentication URL is required.");
            return;
        }

        Uri authUri;
        try {
            authUri = Uri.parse(urlString);
        } catch (Exception ex) {
            call.reject("A valid HTTPS authentication URL is required.");
            return;
        }

        String scheme = authUri.getScheme();
        String host = authUri.getHost();
        if (scheme == null || !"https".equalsIgnoreCase(scheme) || TextUtils.isEmpty(host)) {
            call.reject("A valid HTTPS authentication URL is required.");
            return;
        }

        String rawCallbackScheme = call.getString("callbackScheme", "com.calothrix.app");
        String callbackScheme = rawCallbackScheme == null ? "" : rawCallbackScheme.trim().toLowerCase();
        if (
            TextUtils.isEmpty(callbackScheme) ||
            "http".equals(callbackScheme) ||
            "https".equals(callbackScheme) ||
            "javascript".equals(callbackScheme) ||
            "data".equals(callbackScheme) ||
            "file".equals(callbackScheme)
        ) {
            call.reject("A valid custom callback URL scheme is required.");
            return;
        }

        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("Application activity is unavailable.");
            return;
        }

        mainHandler.post(() -> {
            // Clean up any stale auth call before opening a fresh Custom Tab.
            resolveCanceledAndClear();

            activeCall = call;
            activeCallbackScheme = callbackScheme;
            waitingForAuthResult = true;
            customTabLaunched = false;

            try {
                CustomTabColorSchemeParams lightColors = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.WHITE)
                    .setSecondaryToolbarColor(Color.WHITE)
                    .setNavigationBarColor(Color.WHITE)
                    .build();

                CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setColorScheme(CustomTabsIntent.COLOR_SCHEME_LIGHT)
                    .setDefaultColorSchemeParams(lightColors)
                    .setShowTitle(true)
                    .setUrlBarHidingEnabled(false)
                    .setInstantAppsEnabled(false)
                    .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                    .build();

                // MainActivity uses launchMode="singleTask", so Android automatically clears
                // the Custom Tab when the OAuth callback intent returns, while still allowing
                // users to switch briefly to an authenticator/SMS app for 2FA without losing login.
                String customTabPackage = resolveCustomTabsPackage(activity);
                if (customTabPackage != null) {
                    customTabsIntent.intent.setPackage(customTabPackage);
                }

                customTabsIntent.launchUrl(activity, authUri);
                customTabLaunched = true;
            } catch (ActivityNotFoundException ex) {
                try {
                    Intent fallback = new Intent(Intent.ACTION_VIEW, authUri);
                    activity.startActivity(fallback);
                    customTabLaunched = true;
                } catch (Exception fallbackEx) {
                    clearActiveState();
                    call.reject("No browser is available to complete sign-in.");
                }
            } catch (Exception ex) {
                clearActiveState();
                call.reject("Could not open Google sign-in. Please try again.");
            }
        });
    }

    @PluginMethod
    public void cancelAuthSession(PluginCall call) {
        mainHandler.post(() -> {
            resolveCanceledAndClear();
            call.resolve();
        });
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null || !waitingForAuthResult || activeCall == null) {
            return;
        }

        Uri data = intent.getData();
        if (data == null) {
            return;
        }

        String incomingScheme = data.getScheme();
        if (incomingScheme == null || !incomingScheme.equalsIgnoreCase(activeCallbackScheme)) {
            return;
        }
        if ("com.calothrix.app".equals(activeCallbackScheme)) {
            String incomingHost = data.getHost();
            if (incomingHost == null || !"auth".equalsIgnoreCase(incomingHost)) {
                return;
            }
        }

        cancelPendingCheck();
        PluginCall call = activeCall;
        clearActiveState();

        JSObject result = new JSObject();
        result.put("canceled", false);
        result.put("url", data.toString());
        call.resolve(result);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (!waitingForAuthResult || !customTabLaunched || activeCall == null) {
            return;
        }

        // Wait briefly so onNewIntent (singleTask callback) always wins the race.
        cancelPendingCheck();
        pendingCancelCheck = () -> {
            if (waitingForAuthResult && activeCall != null) {
                resolveCanceledAndClear();
            }
        };
        mainHandler.postDelayed(pendingCancelCheck, CANCEL_CHECK_DELAY_MS);
    }

    @Override
    protected void handleOnDestroy() {
        cancelPendingCheck();
        super.handleOnDestroy();
    }

    private String resolveCustomTabsPackage(Context context) {
        try {
            String preferred = CustomTabsClient.getPackageName(context, PREFERRED_CUSTOM_TAB_PACKAGES, false);
            if (!TextUtils.isEmpty(preferred)) {
                return preferred;
            }
            return CustomTabsClient.getPackageName(context, null, false);
        } catch (Exception ex) {
            return null;
        }
    }

    private void cancelPendingCheck() {
        if (pendingCancelCheck != null) {
            mainHandler.removeCallbacks(pendingCancelCheck);
            pendingCancelCheck = null;
        }
    }

    private void resolveCanceledAndClear() {
        cancelPendingCheck();
        PluginCall call = activeCall;
        clearActiveState();
        if (call != null) {
            JSObject result = new JSObject();
            result.put("canceled", true);
            call.resolve(result);
        }
    }

    private void clearActiveState() {
        cancelPendingCheck();
        activeCall = null;
        activeCallbackScheme = null;
        waitingForAuthResult = false;
        customTabLaunched = false;
    }
}
