package ir.jx3.fjroom;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;

public final class RoomActivity extends Activity {
    private static final String HOME = "https://fj.jx3.ir/";
    private Billing billing;
    private static final int MIC = 8, PICK = 9;
    private WebView web;
    private Export export;
    private LinearLayout cover;
    private ProgressBar progress;
    private TextView label, retry;
    private PermissionRequest pending;
    private ValueCallback<Uri[]> chooser;
    private boolean failed, ready, watching;
    private ConnectivityManager network;
    private int attempt;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable reconnect = () -> {
        if (watching && failed && web != null && network.getActiveNetwork() != null) start();
    };
    private void networkReady() {
        // A Wi-Fi or cellular link can appear before WebView has updated its DNS state.
        if (!watching || !failed || web == null) return;
        main.removeCallbacks(reconnect);
        main.postDelayed(reconnect, 1200);
    }
    private final ConnectivityManager.NetworkCallback changes = new ConnectivityManager.NetworkCallback() {
        @Override public void onAvailable(Network n) {
            main.post(RoomActivity.this::networkReady);
        }
        @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities caps) {
            if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED))
                main.post(RoomActivity.this::networkReady);
        }
    };
    private final Runnable timeout = () -> {
        if (!ready && web != null) {
            web.stopLoading();
            error();
        }
    };

    private String text(String fa, String en) {
        return Locale.getDefault().getLanguage().equals("fa") ? fa : en;
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private TextView line(String value, int size, int color) {
        TextView t = new TextView(this);
        t.setText(value);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(18), dp(8), dp(18), dp(8));
        cover.addView(t);
        return t;
    }
    private void overlay(FrameLayout root) {
        cover = new LinearLayout(this);
        cover.setGravity(Gravity.CENTER);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setClickable(true);
        GradientDrawable sky = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xff13384a, 0xff09162b, 0xff161932});
        cover.setBackground(sky);
        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.voice);
        cover.addView(icon, dp(144), dp(144));
        line("FJRoom", 30, Color.WHITE).setTypeface(Typeface.DEFAULT_BOLD);
        label = line("", 16, 0xffc9dbe8);
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        cover.addView(progress, dp(154), dp(28));
        retry = line(text("تلاش دوباره", "Try again"), 16, 0xff0a2333);
        GradientDrawable pill = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{0xffaaffed,0xff87dfed});
        pill.setCornerRadius(dp(26));
        retry.setBackground(pill);
        retry.setMinHeight(dp(48));
        retry.setMinWidth(dp(154));
        retry.setFocusable(true);
        retry.setOnClickListener(v -> { attempt = 0; start(); });
        root.addView(cover);
    }
    private void start() {
        main.removeCallbacks(reconnect);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        ready = failed = false;
        cover.setVisibility(View.VISIBLE);
        progress.setVisibility(View.VISIBLE);
        retry.setVisibility(View.GONE);
        label.setText(text("در حال اتصال…", "Connecting…"));
        web.removeCallbacks(timeout);
        web.postDelayed(timeout, 30000);
        if (network.getActiveNetwork() == null) { error(); return; }
        web.loadUrl(HOME);
    }
    private void error() {
        failed = true;
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        main.removeCallbacks(reconnect);
        // Limit retry traffic. No automatic reload once the lobby or a live call is visible.
        if (attempt < 4) main.postDelayed(reconnect, 1800L << attempt++);
        ready = false;
        web.removeCallbacks(timeout);
        cover.setVisibility(View.VISIBLE);
        progress.setVisibility(View.GONE);
        retry.setVisibility(View.VISIBLE);
        label.setText(network.getActiveNetwork() == null
                ? text("اتصال اینترنت قطع است", "You're offline")
                : text("اتصال به سرویس برقرار نشد", "Could not reach FJRoom"));
    }

    private static boolean trusted(Uri u) {
        return u != null && "https".equals(u.getScheme()) && "fj.jx3.ir".equals(u.getEncodedAuthority());
    }
    private void external(Uri u) {
        if ("t.me".equalsIgnoreCase(u.getHost()) && u.getQueryParameter("text") != null) return;
        if (!"https".equals(u.getScheme()) || u.getHost() == null || u.getUserInfo() != null) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException ignored) {
            Toast.makeText(this, text("مرورگر پیدا نشد", "Browser unavailable"), Toast.LENGTH_SHORT).show();
        }
    }
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff081429);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        network = getSystemService(ConnectivityManager.class);
        web = new WebView(this);
        web.setBackgroundColor(0xff081429);
        root.addView(web);
        overlay(root);
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setGeolocationEnabled(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUserAgentString(settings.getUserAgentString() + " FJRoomAndroid/1.0.2");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                if (trusted(r.getUrl())) return false;
                if (r.hasGesture()) external(r.getUrl());
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (failed || !trusted(Uri.parse(url))) return;
                if (export != null) export.close();
                export = new Export(RoomActivity.this, v, HOME);
                if (billing != null) billing.close();
                billing = new Billing(RoomActivity.this,v,HOME);
            }
            @Override public void onPageCommitVisible(WebView v, String url) {
                if (failed || !trusted(Uri.parse(url))) return;
                ready = true;
                attempt = 0;
                main.removeCallbacks(reconnect);
                v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
                v.removeCallbacks(timeout);
                cover.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) error();
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                if (r.isForMainFrame() && e.getStatusCode() >= 400) error();
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail details) {
                ((ViewGroup)v.getParent()).removeView(v);
                v.destroy();
                web = null;
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                if (!trusted(r.getOrigin()) || pending != null ||
                        !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                    r.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    pending = r;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) {
                if (pending == r) pending = null;
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                                params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(pick, PICK); }
                catch (ActivityNotFoundException e) { chooser = null; cb.onReceiveValue(null); }
                return true;
            }
        });
        web.setDownloadListener((url, ua, content, mime, len) -> external(Uri.parse(url)));
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        start();
    }

    @Override public void onRequestPermissionsResult(int id, String[] names, int[] result) {
        super.onRequestPermissionsResult(id, names, result);
        if (id != MIC || pending == null) return;
        PermissionRequest r = pending;
        pending = null;
        if (result.length > 0 && result[0] == PackageManager.PERMISSION_GRANTED)
            r.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else r.deny();
    }
    @Override protected void onActivityResult(int id, int result, Intent data) {
        super.onActivityResult(id, result, data);
        if (id == Billing.REQUEST) { if (billing != null) billing.result(result,data); return; }
        if (id == Export.SAVE && export != null) {
            export.selected(result == RESULT_OK && data != null ? data.getData() : null);
            return;
        }
        if (id != PICK || chooser == null) return;
        List<Uri> files = new ArrayList<>();
        if (result == RESULT_OK && data != null) {
            ClipData clips = data.getClipData();
            if (clips != null) {
                for (int i = 0; i < clips.getItemCount(); i++) files.add(clips.getItemAt(i).getUri());
            } else files.add(data.getData());
        }
        files.removeIf(u -> u == null || !"content".equals(u.getScheme()));
        chooser.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
        chooser = null;
    }
    private void back() {
        if (web == null || failed) { finish(); return; }
        web.evaluateJavascript("(()=>{let d=document.querySelector('dialog[open]');if(!d)return false;d.close();return true})()",
                closed -> {
                    if (web == null || "true".equals(closed)) return;
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                });
    }
    @Override public void onBackPressed() { back(); }
    @Override protected void onStart() {
        super.onStart();
        network.registerDefaultNetworkCallback(changes);
        watching = true;
        if (network.getActiveNetwork() != null) networkReady();
    }
    @Override protected void onStop() {
        if (watching) network.unregisterNetworkCallback(changes);
        watching = false;
        main.removeCallbacks(reconnect);
        super.onStop();
    }
    @Override protected void onDestroy() {
        if (billing != null) billing.close();
        main.removeCallbacksAndMessages(null);
        if (export != null) export.close();
        if (pending != null) pending.deny();
        if (chooser != null) chooser.onReceiveValue(null);
        if (web != null) {
            web.removeCallbacks(timeout);
            ((ViewGroup)web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
