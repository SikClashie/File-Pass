package io.github.sikclashie.filepass;

// liefert der webview alles unter https://appassets.androidplatform.net:
//   /index.html usw.  die oberfläche aus den assets (beim bau aus ../src kopiert)
//   /dm/thumb/?p=…&s=…&v=…  vorschaubild als jpeg, ersatz für dm://thumb unter electron
//   /dm/file/?p=…  bilder, ton und video zum abspielen, mit range-anfragen, ersatz für dm://file
// fremde adressen bekommen nichts: File-Pass sendet nichts ins netz

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.pdf.PdfRenderer;
import android.media.MediaMetadataRetriever;
import android.media.ThumbnailUtils;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.util.Size;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Semaphore;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class Lieferant {
    final Context c;

    Lieferant(Context c) { this.c = c; }

    static final Map<String, String> MIME = new HashMap<>();
    static final Map<String, String> WEB = new HashMap<>();
    static final Set<String> VIDEO = new HashSet<>(Arrays.asList("mp4", "m4v", "mov", "mkv", "webm", "3gp", "avi", "mts", "m2ts", "ts", "wmv", "mpg", "mpeg"));
    static final Set<String> TON = new HashSet<>(Arrays.asList("mp3", "flac", "m4a", "ogg", "opus", "wav", "aac", "wma", "aiff"));
    static {
        String[] m = { "jpg", "image/jpeg", "jpeg", "image/jpeg", "png", "image/png", "gif", "image/gif", "webp", "image/webp", "bmp", "image/bmp", "avif", "image/avif",
            "mp3", "audio/mpeg", "wav", "audio/wav", "flac", "audio/flac", "ogg", "audio/ogg", "opus", "audio/ogg", "m4a", "audio/mp4", "aac", "audio/aac",
            "mp4", "video/mp4", "m4v", "video/mp4", "webm", "video/webm", "mov", "video/mp4", "mkv", "video/x-matroska", "pdf", "application/pdf" };
        for (int i = 0; i < m.length; i += 2) MIME.put(m[i], m[i + 1]);
        for (String e : new String[] { "docx", "docm", "doc", "pptx", "pptm", "ppsx", "xlsx", "xlsm", "xlsb", "xls", "ods" }) MIME.put(e, "application/octet-stream"); // dokumentvorschau (src/akten.js)
        String[] w = { "html", "text/html", "js", "text/javascript", "css", "text/css", "png", "image/png", "json", "application/json", "mjs", "text/javascript", "bcmap", "application/octet-stream", "pfb", "application/octet-stream", "ttf", "font/ttf" };
        for (int i = 0; i < w.length; i += 2) WEB.put(w[i], w[i + 1]);
    }

    static String endung(String p) { int i = p.lastIndexOf('.'), s = p.lastIndexOf('/'); return i <= s ? "" : p.substring(i + 1).toLowerCase(Locale.ROOT); }

    static Map<String, String> kopf() {
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        return h;
    }

    static WebResourceResponse nichts(int status) {
        return new WebResourceResponse("text/plain", "utf-8", status, status == 416 ? "Range Not Satisfiable" : status == 403 ? "Forbidden" : "Not Found", kopf(), new ByteArrayInputStream(new byte[0]));
    }

    WebResourceResponse liefere(WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!"https".equals(u.getScheme()) || !"appassets.androidplatform.net".equals(u.getHost())) return nichts(403);
        String p = u.getPath() == null ? "/" : u.getPath();
        try {
            if (p.startsWith("/dm/thumb")) return vorschau(u);
            if (p.startsWith("/dm/file")) return datei(u, req.getRequestHeaders());
            Matcher lib = Pattern.compile("^/dm/lib/(cmaps|fonts)/([\\w-]+\\.\\w+)$").matcher(p); // schriften und zeichentabellen der pdf-anzeige, wie dm://lib/ unter electron
            if (lib.matches()) return asset("/lib/pdf/" + lib.group(1) + "/" + lib.group(2));
            return asset(p);
        } catch (Exception e) {
            return nichts(404);
        }
    }

    WebResourceResponse asset(String p) throws IOException {
        if (p.equals("/")) p = "/index.html";
        if (p.contains("..")) return nichts(404);
        String t = WEB.get(endung(p));
        if (t == null) return nichts(404);
        InputStream in = c.getAssets().open("web" + p);
        Map<String, String> h = kopf();
        h.put("Cache-Control", "no-cache");
        return new WebResourceResponse(t, t.startsWith("text/") || t.endsWith("json") ? "utf-8" : null, 200, "OK", h, in);
    }

    // ---------- medien ----------
    WebResourceResponse datei(Uri u, Map<String, String> anfrage) throws IOException {
        String p = u.getQueryParameter("p");
        if (p == null) return nichts(404);
        String type = MIME.get(endung(p));
        if (type == null) return nichts(404);
        File f = new File(p);
        if (!f.isFile()) return nichts(404);
        long size = f.length(), start = 0, end = size - 1;
        String range = null;
        for (Map.Entry<String, String> e : anfrage.entrySet()) if (e.getKey().equalsIgnoreCase("range")) range = e.getValue();
        Matcher m = range == null ? null : Pattern.compile("bytes=(\\d*)-(\\d*)").matcher(range);
        boolean teil = m != null && m.find();
        if (teil) {
            if (!m.group(1).isEmpty()) { start = Long.parseLong(m.group(1)); if (!m.group(2).isEmpty()) end = Math.min(Long.parseLong(m.group(2)), end); }
            else if (!m.group(2).isEmpty()) start = Math.max(0, size - Long.parseLong(m.group(2)));
            if (start > end) { WebResourceResponse r = nichts(416); r.getResponseHeaders().put("Content-Range", "bytes */" + size); return r; }
        }
        Map<String, String> h = kopf();
        h.put("Accept-Ranges", "bytes");
        h.put("Content-Length", String.valueOf(Math.max(0, end - start + 1)));
        if (teil) h.put("Content-Range", "bytes " + start + "-" + end + "/" + size);
        // der strom beginnt immer am dateianfang: bei einer range-anfrage überspringt die webview selbst bis start (skip).
        // wäre er schon dort, käme der bereich doppelt versetzt an und die wiedergabe bräche nach dem ersten stück ab
        return new WebResourceResponse(type, null, teil ? 206 : 200, teil ? "Partial Content" : "OK", h, new Stueck(new FileInputStream(f), end + 1));
    }

    // liest höchstens n bytes
    static class Stueck extends FilterInputStream {
        long rest;
        Stueck(InputStream in, long n) { super(in); rest = n; }
        @Override public int read() throws IOException { if (rest <= 0) return -1; int b = super.read(); if (b >= 0) rest--; return b; }
        @Override public int read(byte[] b, int o, int n) throws IOException {
            if (rest <= 0) return -1;
            int r = super.read(b, o, (int) Math.min(n, rest));
            if (r > 0) rest -= r;
            return r;
        }
        @Override public long skip(long n) throws IOException { long k = super.skip(Math.min(n, Math.max(0, rest))); rest -= k; return k; } // auch übersprungenes zählt zum bereich
        @Override public int available() throws IOException { return (int) Math.min(super.available(), Math.max(0, rest)); }
    }

    // ---------- vorschaubilder ----------
    final LinkedHashMap<String, byte[]> cache = new LinkedHashMap<>(64, .75f, true);
    long cacheBytes = 0;
    final Semaphore slots = new Semaphore(6);

    WebResourceResponse vorschau(Uri u) throws Exception {
        String p = u.getQueryParameter("p");
        if (p == null) return nichts(404);
        int s = 400;
        try { s = Math.min(2560, Integer.parseInt(u.getQueryParameter("s"))); } catch (Exception ignored) {}
        String key = p + "|" + s + "|" + u.getQueryParameter("v");
        byte[] buf;
        synchronized (cache) { buf = cache.get(key); }
        if (buf == null) {
            slots.acquire();
            try { buf = jpeg(mach(new File(p), s)); } finally { slots.release(); }
            synchronized (cache) {
                cache.put(key, buf);
                cacheBytes += buf.length;
                for (Iterator<Map.Entry<String, byte[]>> it = cache.entrySet().iterator(); it.hasNext() && (cacheBytes > 48 << 20 || cache.size() > 600); ) {
                    cacheBytes -= it.next().getValue().length;
                    it.remove();
                }
            }
        }
        Map<String, String> h = kopf();
        h.put("Cache-Control", "max-age=3600");
        return new WebResourceResponse("image/jpeg", null, 200, "OK", h, new ByteArrayInputStream(buf));
    }

    static byte[] jpeg(Bitmap b) {
        if (b.hasAlpha()) { // durchsichtiges auf weiß, jpeg kennt keine durchsicht
            Bitmap w = Bitmap.createBitmap(b.getWidth(), b.getHeight(), Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(w);
            cv.drawColor(Color.WHITE);
            cv.drawBitmap(b, 0, 0, null);
            b = w;
        }
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 85, o);
        return o.toByteArray();
    }

    static Bitmap passend(Bitmap b, int s) {
        int w = b.getWidth(), h = b.getHeight();
        double k = (double) s / Math.max(w, h);
        if (k >= 1) return b;
        return Bitmap.createScaledBitmap(b, Math.max(1, (int) Math.round(w * k)), Math.max(1, (int) Math.round(h * k)), true);
    }

    // erst die werkzeuge des systems (auch heic, raw-fotos mit eingebettetem bild, videos, cover von liedern), dann einfache wege
    static Bitmap mach(File f, int s) throws IOException {
        String e = endung(f.getName());
        boolean video = VIDEO.contains(e), ton = TON.contains(e), pdf = e.equals("pdf");
        Bitmap b = null;
        if (Build.VERSION.SDK_INT >= 29 && !pdf) {
            Size z = new Size(s, s);
            try {
                if (video) b = ThumbnailUtils.createVideoThumbnail(f, z, null);
                else if (ton) b = ThumbnailUtils.createAudioThumbnail(f, z, null);
                else b = ThumbnailUtils.createImageThumbnail(f, z, null);
            } catch (IOException | RuntimeException ignored) {}
        }
        if (b == null && pdf) b = pdfSeite(f, s);
        if (b == null && !video && !ton && !pdf && Build.VERSION.SDK_INT >= 28) {
            try {
                b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(f), (d, info, src) -> {
                    Size g = info.getSize();
                    double k = Math.min(1, (double) s / Math.max(g.getWidth(), g.getHeight()));
                    d.setTargetSize(Math.max(1, (int) (g.getWidth() * k)), Math.max(1, (int) (g.getHeight() * k)));
                    d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                });
            } catch (IOException | RuntimeException ignored) {}
        }
        if (b == null && !video && !ton && !pdf) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(f.getPath(), o);
            int n = 1;
            while (Math.max(o.outWidth, o.outHeight) / (n * 2) >= s) n *= 2;
            o = new BitmapFactory.Options();
            o.inSampleSize = n;
            b = BitmapFactory.decodeFile(f.getPath(), o);
        }
        if (b == null && video) {
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try { r.setDataSource(f.getPath()); b = r.getFrameAtTime(); } catch (RuntimeException ignored) {} finally { try { r.release(); } catch (Exception ignored) {} }
        }
        if (b == null) throw new IOException("leer");
        return passend(b, s);
    }

    static Bitmap pdfSeite(File f, int s) {
        try (ParcelFileDescriptor fd = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY); PdfRenderer r = new PdfRenderer(fd)) {
            if (r.getPageCount() < 1) return null;
            try (PdfRenderer.Page pg = r.openPage(0)) {
                double k = (double) s / Math.max(pg.getWidth(), pg.getHeight());
                Bitmap b = Bitmap.createBitmap(Math.max(1, (int) (pg.getWidth() * k)), Math.max(1, (int) (pg.getHeight() * k)), Bitmap.Config.ARGB_8888);
                b.eraseColor(Color.WHITE);
                pg.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                return b;
            }
        } catch (Exception e) { return null; }
    }
}
