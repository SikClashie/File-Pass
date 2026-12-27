package io.github.sikclashie.filepass;

// die brücke zur oberfläche: src/android.js ruft FP.call(id, name, json), die antwort kommt über __fp.done zurück.
// entspricht den handle(...)-aufrufen in src/main.js

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.FileNotFoundException;
import java.nio.file.AccessDeniedException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.NoSuchFileException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class Bruecke {
    final MainActivity akt;
    final WebView web;
    final Dateien dateien;
    final ExecutorService pool = Executors.newCachedThreadPool();

    Bruecke(MainActivity akt, WebView web) {
        this.akt = akt;
        this.web = web;
        this.dateien = new Dateien(akt, this);
    }

    @JavascriptInterface
    public void call(int id, String name, String arg) {
        pool.execute(() -> {
            String out;
            try {
                Object a = arg == null ? null : new JSONTokener(arg).nextValue();
                if (a == JSONObject.NULL) a = null;
                Object r = dateien.rufe(name, a);
                out = new JSONObject().put("ok", r == null ? JSONObject.NULL : r).toString();
            } catch (Throwable e) {
                try { out = new JSONObject().put("error", fehler(e)).toString(); } catch (JSONException x) { out = "{\"error\":\"?\"}"; }
            }
            js("__fp.done(" + id + "," + out + ")");
        });
    }

    // dieselben meldungen wie in src/main.js, damit die übersetzungen in src/sprache.js greifen
    static String fehler(Throwable e) {
        String m = String.valueOf(e.getMessage());
        if (e instanceof Dateien.Fehler) return m;
        if (e instanceof FileAlreadyExistsException || m.contains("EEXIST")) return "den namen gibt es schon.";
        if (e instanceof NoSuchFileException || m.contains("ENOENT")) return "das gibt es nicht mehr.";
        if (e instanceof AccessDeniedException || e instanceof SecurityException || m.contains("EACCES") || m.contains("EPERM")) return "zugriff verweigert.";
        if (m.contains("ENOSPC") || m.contains("No space")) return "das laufwerk ist voll.";
        if (m.contains("EXDEV")) return "verschieben geht nur innerhalb eines laufwerks.";
        if (m.contains("EBUSY")) return "die datei ist gerade in benutzung.";
        if (e instanceof FileNotFoundException) return m.contains("Permission denied") ? "zugriff verweigert." : "das gibt es nicht mehr.";
        return m;
    }

    void js(String code) {
        web.post(() -> web.evaluateJavascript(code, null));
    }

    // ereignis an die oberfläche: progress, changed, found
    void melde(String name, Object v) {
        String w;
        if (v == null) w = "null";
        else if (v instanceof JSONObject || v instanceof JSONArray) w = v.toString();
        else w = JSONObject.quote(String.valueOf(v));
        js("__fp.emit(" + JSONObject.quote(name) + "," + w + ")");
    }

    void ende() {
        dateien.beobachte(null);
        pool.shutdownNow();
    }
}
