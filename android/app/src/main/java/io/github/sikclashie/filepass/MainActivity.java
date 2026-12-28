package io.github.sikclashie.filepass;

// fenster der android-app: eine webview mit derselben oberfläche wie unter windows und linux (src/index.html).
// grundregel wie in src/main.js: dieses programm löscht und überschreibt keine dateien des nutzers.

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";

    FrameLayout wurzel;
    WebView web;
    Bruecke bruecke;
    Lieferant lieferant;
    View vollbild;
    WebChromeClient.CustomViewCallback vollbildEnde;
    boolean geladen, gefragt, immersiv;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        wurzel = new FrameLayout(this);
        wurzel.setBackgroundColor(Color.parseColor("#16181c"));
        // die app läuft ohne status- und navigationsleiste (wischen vom rand holt sie kurz zurück). die webview weicht nur der tastatur und einer kamera-aussparung aus
        wurzel.setOnApplyWindowInsetsListener((v, in) -> {
            int l, t, r, u;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; u = i.bottom;
            } else {
                l = in.getSystemWindowInsetLeft(); t = in.getSystemWindowInsetTop(); r = in.getSystemWindowInsetRight(); u = in.getSystemWindowInsetBottom();
            }
            if (vollbild == null && !immersiv) v.setPadding(l, t, r, u); else v.setPadding(0, 0, 0, 0);
            return in;
        });

        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); // die schriftgröße des systems würde die tafeln sprengen
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        lieferant = new Lieferant(this);
        bruecke = new Bruecke(this, web);
        web.addJavascriptInterface(bruecke, "FP");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return lieferant.liefere(req);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return true; // das fenster verlässt die eigene seite nie
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // vollbild für bilder und videos (element.requestFullscreen)
            @Override
            public void onShowCustomView(View view, CustomViewCallback cb) {
                if (vollbild != null) { cb.onCustomViewHidden(); return; }
                vollbild = view; vollbildEnde = cb;
                wurzel.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                leisten(false);
            }

            @Override
            public void onHideCustomView() {
                if (vollbild == null) return;
                wurzel.removeView(vollbild);
                vollbild = null; vollbildEnde = null;
                leisten(false);
            }
        });
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        wurzel.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(wurzel);
        if (Build.VERSION.SDK_INT >= 30) getWindow().getAttributes().layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        else if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        schnell();
    }

    // die höchste bildrate des schirms bei gleicher auflösung (z. b. 144 statt 120 hz)
    @SuppressWarnings("deprecation")
    void schnell() {
        android.view.Display d = Build.VERSION.SDK_INT >= 30 ? getDisplay() : getWindowManager().getDefaultDisplay();
        if (d == null) return;
        android.view.Display.Mode best = d.getMode();
        for (android.view.Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == best.getPhysicalWidth() && m.getPhysicalHeight() == best.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
        android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.preferredDisplayModeId = best.getModeId();
        lp.preferredRefreshRate = best.getRefreshRate();
        getWindow().setAttributes(lp);
    }

    // vollbild für bilder und videos: die webview füllt den ganzen schirm, auch über einer aussparung
    void immersiv(boolean an) {
        if (immersiv == an) return;
        immersiv = an;
        leisten(false);
    }

    @Override
    public void onWindowFocusChanged(boolean fokus) {
        super.onWindowFocusChanged(fokus);
        if (fokus) leisten(false); // nach dialogen und dem app-wechsel bleiben die leisten weg
    }

    @Override
    protected void onResume() {
        super.onResume();
        leisten(false);
        if (darf()) { if (!geladen) { geladen = true; web.loadUrl(ORIGIN + "/index.html"); } }
        else fragen();
    }

    // ---------- speicherzugriff ----------
    boolean darf() {
        if (Build.VERSION.SDK_INT >= 30) return Environment.isExternalStorageManager();
        return checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    void fragen() {
        if (gefragt) return;
        gefragt = true;
        new AlertDialog.Builder(this)
            .setTitle(R.string.zugriff_titel)
            .setMessage(R.string.zugriff_text)
            .setCancelable(false)
            .setPositiveButton(R.string.zugriff_ja, (d, w) -> {
                gefragt = false;
                if (Build.VERSION.SDK_INT >= 30) {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getPackageName())));
                    } catch (Exception e) {
                        startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
                    }
                } else {
                    gefragt = true;
                    requestPermissions(new String[] { Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE }, 1);
                }
            })
            .setNegativeButton(R.string.zugriff_nein, (d, w) -> finish())
            .show();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        gefragt = false;
        if (darf()) onResume(); else fragen();
    }

    // ---------- leisten und zurück ----------
    void leisten(boolean zeigen) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            if (zeigen) c.show(WindowInsets.Type.systemBars());
            else { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(zeigen ? 0 : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
        wurzel.requestApplyInsets();
    }

    void nacht(boolean dunkel) {
        int c = Color.parseColor(dunkel ? "#041a20" : "#16181c");
        getWindow().setStatusBarColor(c);
        getWindow().setNavigationBarColor(c);
        wurzel.setBackgroundColor(c);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (vollbild != null) { web.evaluateJavascript("document.exitFullscreen && document.exitFullscreen()", null); if (vollbildEnde != null) vollbildEnde.onCustomViewHidden(); return; }
        if (!geladen) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.__fp ? __fp.back() : 'raus'", r -> { if ("\"raus\"".equals(r)) moveTaskToBack(true); });
    }

    @Override
    protected void onDestroy() {
        bruecke.ende();
        web.destroy();
        super.onDestroy();
    }
}
