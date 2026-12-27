package io.github.sikclashie.filepass;

// dateizugriff der android-app, dieselben befehle wie in src/main.js.
// grundregel: dieses programm löscht und überschreibt keine dateien des nutzers.
// statt laufwerken gibt es den internen speicher und die sd-karte (alles, was android als speicher eingehängt hat)

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.FileObserver;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.provider.DocumentsContract;
import android.system.Os;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.Charset;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CoderResult;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.AccessDeniedException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.FutureTask;
import java.util.regex.Pattern;

public class Dateien {
    // fehler, deren text schon die meldung für die oberfläche ist
    static class Fehler extends Exception { Fehler(String m) { super(m); } }

    final MainActivity akt;
    final Bruecke br;
    final File einstellungsDatei;
    JSONObject settings = new JSONObject();
    volatile String copyWord = "kopie";

    static final Pattern HIDDEN = Pattern.compile("^(\\$recycle\\.bin|system volume information|desktop\\.ini|thumbs\\.db|ntuser.*|pagefile\\.sys|hiberfil\\.sys|swapfile\\.sys|dumpstack\\.log.*)$", Pattern.CASE_INSENSITIVE);

    Dateien(MainActivity akt, Bruecke br) {
        this.akt = akt;
        this.br = br;
        einstellungsDatei = new File(akt.getFilesDir(), "einstellungen.json");
        try {
            settings = new JSONObject(new String(Files.readAllBytes(einstellungsDatei.toPath()), StandardCharsets.UTF_8));
        } catch (Exception e) { settings = new JSONObject(); }
        try {
            if (!settings.has("pins")) settings.put("pins", new JSONArray());
            if (!settings.has("seen")) settings.put("seen", new JSONArray());
        } catch (JSONException ignored) {}
    }

    Object rufe(String name, Object a) throws Exception {
        switch (name) {
            case "home": return home();
            case "list": { // beobachtet wird der zuletzt gefragte ordner, nicht der zuletzt fertig gelesene
                String d = (String) a, alt = beobachtet;
                beobachte(d);
                try { return liste(d); } catch (Exception e) { if (d.equals(beobachtet)) beobachte(alt); throw e; }
            }
            case "peek": return peek((String) a);
            case "unwatch": beobachte(null); return null;
            case "text": return text((String) a);
            case "drop": return drop((JSONObject) a);
            case "cancel": { Job j = job; if (j != null) j.cancel = true; return null; }
            case "mkdir": {
                JSONObject o = (JSONObject) a;
                File p = new File(o.getString("dir"), checkName(o.getString("name")));
                Files.createDirectory(p.toPath());
                return p.getPath();
            }
            case "rename": return umbenennen((JSONObject) a);
            case "open": oeffne((String) a); return null;
            case "reveal": zeige((String) a); return null;
            case "settings": return einstellungen((JSONObject) a);
            case "visit": besucht((String) a); return null;
            case "fullsoon": return new JSONObject();
            case "full": { boolean an = Boolean.TRUE.equals(a); aufUi(() -> { akt.immersiv(an); return null; }); return null; } // vollbild ohne die fullscreen-schnittstelle der webview
            case "night": { boolean d = Boolean.TRUE.equals(a); akt.runOnUiThread(() -> akt.nacht(d)); return null; }
            case "tongue": copyWord = "en".equals(a) ? "copy" : "ja".equals(a) ? "コピー" : "kopie"; return null;
            case "search": suche((JSONObject) a); return null;
            case "unsearch": jagd = 0; return null;
            case "kofi": // feste adresse, die oberfläche kann keine andere öffnen
                starte(new Intent(Intent.ACTION_VIEW, Uri.parse("https://ko-fi.com/clashie")));
                return null;
        }
        throw new Fehler("unbekannter befehl: " + name);
    }

    // ---------- einträge ----------
    static JSONObject eintrag(File f, String name) throws Exception {
        BasicFileAttributes at = Files.readAttributes(f.toPath(), BasicFileAttributes.class);
        return new JSONObject().put("name", name).put("path", f.getPath()).put("dir", at.isDirectory()).put("size", at.size()).put("mtime", at.lastModifiedTime().toMillis());
    }

    static boolean weg(String n) { return HIDDEN.matcher(n).matches() || n.startsWith("~$"); }

    static String[] namen(File d) throws Exception {
        String[] n = d.list();
        if (n != null) return n;
        if (!d.exists()) throw new NoSuchFileException(d.getPath());
        if (!d.isDirectory()) throw new Fehler("das ist kein ordner.");
        throw new AccessDeniedException(d.getPath());
    }

    // versteckt ist unter android wie unter linux, was mit einem punkt beginnt
    JSONArray liste(String dir) throws Exception {
        File d = new File(dir);
        List<String> todo = new ArrayList<>();
        for (String n : namen(d)) if (!weg(n)) todo.add(n);
        Object[] out = todo.parallelStream().map(n -> {
            File f = new File(d, n);
            JSONObject e;
            try { e = eintrag(f, n); }
            catch (Exception x) {
                try { e = new JSONObject().put("name", n).put("path", f.getPath()).put("dir", f.isDirectory()).put("size", 0).put("mtime", 0).put("locked", true); }
                catch (JSONException j) { return null; }
            }
            try { if (n.startsWith(".")) e.put("hidden", true); } catch (JSONException ignored) {}
            return e;
        }).filter(Objects::nonNull).toArray();
        JSONArray r = new JSONArray();
        for (Object o : out) r.put(o);
        return r;
    }

    // kurzer blick in einen ordner, ohne ihn zu öffnen
    JSONObject peek(String dir) throws Exception {
        File d = new File(dir);
        boolean alle = zeigtVersteckte();
        int dirs = 0, files = 0;
        for (String n : namen(d)) {
            if (weg(n) || (!alle && n.startsWith("."))) continue;
            if (new File(d, n).isDirectory()) dirs++; else files++;
        }
        return new JSONObject().put("dirs", dirs).put("files", files);
    }

    synchronized boolean zeigtVersteckte() { return settings.optBoolean("hidden"); }

    // ---------- home ----------
    JSONObject home() throws Exception {
        JSONArray places = new JSONArray();
        String[][] orte = { { "downloads", Environment.DIRECTORY_DOWNLOADS }, { "dokumente", Environment.DIRECTORY_DOCUMENTS }, { "bilder", Environment.DIRECTORY_PICTURES },
            { "kamera", Environment.DIRECTORY_DCIM }, { "musik", Environment.DIRECTORY_MUSIC }, { "videos", Environment.DIRECTORY_MOVIES } };
        for (String[] o : orte) {
            File f = Environment.getExternalStoragePublicDirectory(o[1]);
            if (f != null && f.isDirectory()) places.put(new JSONObject().put("name", o[0]).put("path", f.getPath()).put("dir", true));
        }
        JSONArray pins = new JSONArray(), seen;
        JSONArray gemerkt;
        synchronized (this) { gemerkt = liste(settings, "pins"); seen = liste(settings, "seen"); }
        for (int i = 0; i < gemerkt.length(); i++) {
            File f = new File(gemerkt.getString(i));
            try { pins.put(eintrag(f, f.getName().isEmpty() ? f.getPath() : f.getName())); } catch (Exception ignored) {}
        }
        // android führt keine gemeinsame liste zuletzt benutzter dateien: es zählt, was in File-Pass geöffnet wurde
        JSONArray recent = new JSONArray();
        for (int i = 0; i < seen.length() && recent.length() < 24; i++) {
            JSONObject s = seen.getJSONObject(i);
            File f = new File(s.getString("path"));
            try { JSONObject e = eintrag(f, f.getName()); if (!e.getBoolean("dir")) recent.put(e.put("used", s.optLong("t"))); } catch (Exception ignored) {}
        }
        return new JSONObject().put("places", places).put("drives", laufwerke()).put("recent", recent).put("pins", pins);
    }

    static JSONArray liste(JSONObject o, String k) throws JSONException {
        JSONArray a = o.optJSONArray(k);
        return a == null ? new JSONArray() : new JSONArray(a.toString());
    }

    // interner speicher, sd-karte, usb-sticks: was android gerade eingehängt hat
    List<Object[]> speicher() {
        List<Object[]> out = new ArrayList<>();
        StorageManager sm = akt.getSystemService(StorageManager.class);
        if (sm == null) return out;
        for (StorageVolume v : sm.getStorageVolumes()) {
            String st = v.getState();
            if (!Environment.MEDIA_MOUNTED.equals(st) && !Environment.MEDIA_MOUNTED_READ_ONLY.equals(st)) continue;
            File dir = verzeichnis(v);
            if (dir != null) out.add(new Object[] { v, dir });
        }
        return out;
    }

    static File verzeichnis(StorageVolume v) {
        if (Build.VERSION.SDK_INT >= 30) return v.getDirectory();
        try { return new File((String) StorageVolume.class.getMethod("getPath").invoke(v)); } catch (Exception e) { return null; }
    }

    JSONArray laufwerke() throws JSONException {
        JSONArray out = new JSONArray();
        for (Object[] s : speicher()) {
            StorageVolume v = (StorageVolume) s[0];
            File dir = (File) s[1];
            long total, free;
            try { StatFs fs = new StatFs(dir.getPath()); total = fs.getTotalBytes(); free = fs.getAvailableBytes(); } catch (Exception e) { continue; }
            if (total <= 0) continue;
            String label = v.getDescription(akt); // vom system, in der sprache des geräts
            out.put(new JSONObject().put("letter", label).put("path", dir.getPath()).put("total", total).put("free", free).put("label", label));
        }
        return out;
    }

    // auf welchem speicher etwas liegt. verschieben geht nur innerhalb eines speichers
    String laufwerk(File f) {
        String p = f.getAbsolutePath(), best = "/";
        for (Object[] s : speicher()) {
            String r = ((File) s[1]).getAbsolutePath();
            if ((p.equals(r) || p.startsWith(r + "/")) && r.length() > best.length()) best = r;
        }
        return best;
    }

    // ---------- text ----------
    JSONObject text(String file) throws Exception {
        final int MAX = 300 * 1024;
        byte[] b;
        long size;
        try (FileInputStream in = new FileInputStream(file)) {
            size = in.getChannel().size();
            b = new byte[(int) Math.min(size, MAX)];
            int n = 0;
            while (n < b.length) { int r = in.read(b, n, b.length - n); if (r < 0) break; n += r; }
            if (n < b.length) b = Arrays.copyOf(b, n);
        }
        boolean cut = size > MAX;
        String text;
        if (b.length >= 2 && (b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xfe) text = new String(b, 2, (b.length - 2) & ~1, StandardCharsets.UTF_16LE);
        else {
            int start = b.length >= 3 && (b[0] & 0xff) == 0xef && (b[1] & 0xff) == 0xbb && (b[2] & 0xff) == 0xbf ? 3 : 0;
            text = utf8(b, start, cut);
            if (text == null) {
                Charset cs;
                try { cs = Charset.forName("windows-1252"); } catch (Exception e) { cs = StandardCharsets.ISO_8859_1; }
                text = new String(b, cs);
            }
        }
        return new JSONObject().put("text", text).put("cut", cut);
    }

    // streng nach utf-8. ist die datei abgeschnitten, darf das letzte zeichen unvollständig sein
    static String utf8(byte[] b, int start, boolean cut) {
        CharsetDecoder dec = StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT);
        CharBuffer out = CharBuffer.allocate(b.length + 1);
        CoderResult r = dec.decode(ByteBuffer.wrap(b, start, b.length - start), out, !cut);
        if (r.isError()) return null;
        if (!cut && dec.flush(out).isError()) return null;
        out.flip();
        return out.toString();
    }

    // ---------- kopieren, verschieben, umbenennen (nie überschreiben) ----------
    static boolean existiert(File f) throws Exception {
        Path p = f.toPath();
        if (Files.notExists(p, LinkOption.NOFOLLOW_LINKS)) return false;
        if (Files.exists(p, LinkOption.NOFOLLOW_LINKS)) return true;
        throw new AccessDeniedException(f.getPath());
    }

    static String checkName(String name) throws Fehler {
        String n = name.trim();
        if (n.isEmpty() || n.equals(".") || n.equals("..") || n.contains("/") || n.contains("\0")) throw new Fehler("dieser name geht nicht.");
        return n;
    }

    static String endung(String name) { int i = name.lastIndexOf('.'); return i <= 0 ? "" : name.substring(i); }

    File freiName(File dir, String name, boolean isDir) throws Exception {
        File p = new File(dir, name);
        if (!existiert(p)) return p;
        String ext = isDir ? "" : endung(name), base = name.substring(0, name.length() - ext.length());
        for (int i = 1; ; i++) {
            File q = new File(dir, base + " - " + copyWord + (i > 1 ? " " + i : "") + ext);
            if (!existiert(q)) return q;
        }
    }

    static boolean innen(File child, File parent) throws Exception {
        String c = child.getCanonicalPath(), p = parent.getCanonicalPath();
        return c.equals(p) || c.startsWith(p.endsWith("/") ? p : p + "/");
    }

    String umbenennen(JSONObject a) throws Exception {
        File from = new File(a.getString("from")), to = new File(from.getParentFile(), checkName(a.getString("name")));
        if (to.getPath().equals(from.getPath())) return to.getPath();
        // auf der sd-karte sind groß und klein oft dasselbe: dann ist das ziel die datei selbst
        if (existiert(to) && !Files.isSameFile(from.toPath(), to.toPath())) throw new Fehler("den namen gibt es schon.");
        Os.rename(from.getPath(), to.getPath()); // reines umbenennen. java würde über speichergrenzen kopieren und löschen
        return to.getPath();
    }

    static class Job { volatile boolean cancel; }
    volatile Job job;

    static class Schritt {
        final File src; final String rel; final int top; final boolean dir;
        Schritt(File src, String rel, int top, boolean dir) { this.src = src; this.rel = rel; this.top = top; this.dir = dir; }
    }

    JSONObject drop(JSONObject a) throws Exception {
        Job j;
        synchronized (this) {
            if (job != null) throw new Fehler("es läuft schon ein kopiervorgang.");
            j = job = new Job();
        }
        JSONArray made = new JSONArray();
        int[] skipped = { 0 };
        try {
            JSONArray l = a.getJSONArray("sources");
            File dest = new File(a.getString("dest"));
            List<File> sources = new ArrayList<>();
            for (int i = 0; i < l.length(); i++) {
                File s = new File(l.getString(i));
                if (!s.exists()) throw new NoSuchFileException(s.getPath());
                if (s.isDirectory() && innen(dest, s)) throw new Fehler("ein ordner passt nicht in sich selbst.");
                sources.add(s);
            }
            if ("move".equals(a.optString("mode"))) {
                // verschieben ist nur umbenennen. über speichergrenzen hieße das kopieren und löschen, und gelöscht wird hier nichts
                String dv = laufwerk(dest);
                for (File s : sources) if (!laufwerk(s).equals(dv)) throw new Fehler("verschieben geht nur innerhalb eines laufwerks.");
                for (File s : sources) {
                    if (s.getAbsoluteFile().getParentFile().getAbsolutePath().equals(dest.getAbsolutePath())) continue;
                    File t = freiName(dest, s.getName(), s.isDirectory());
                    Os.rename(s.getPath(), t.getPath());
                    made.put(t.getPath());
                }
                return ergebnis(made, 0, false);
            }
            // erst zählen, dann kopieren
            List<Schritt> plan = new ArrayList<>();
            long[] total = { 0 };
            for (int i = 0; i < sources.size(); i++) walk(j, sources.get(i), "", i, plan, total, skipped);
            File[] roots = new File[sources.size()];
            long[] bytes = { 0 }, last = { 0 };
            for (Schritt p : plan) {
                if (j.cancel) break;
                if (p.rel.isEmpty()) { roots[p.top] = freiName(dest, p.src.getName(), p.dir); made.put(roots[p.top].getPath()); }
                File t = p.rel.isEmpty() ? roots[p.top] : new File(roots[p.top], p.rel);
                if (p.dir) Files.createDirectory(t.toPath());
                else kopiere(j, p.src, t, n -> {
                    bytes[0] += n;
                    long now = System.currentTimeMillis();
                    if (now - last[0] >= 80) { last[0] = now; fortschritt(p.src.getName(), bytes[0], total[0]); }
                });
            }
            fortschritt("", bytes[0], total[0]);
            return ergebnis(made, skipped[0], j.cancel);
        } catch (Exception e) {
            if (j.cancel) return ergebnis(made, skipped[0], true);
            throw e;
        } finally {
            synchronized (this) { job = null; }
        }
    }

    static JSONObject ergebnis(JSONArray made, int skipped, boolean cancelled) throws JSONException {
        return new JSONObject().put("made", made).put("skipped", skipped).put("cancelled", cancelled);
    }

    void fortschritt(String name, long done, long total) {
        try { br.melde("progress", new JSONObject().put("name", name).put("done", done).put("total", total)); } catch (JSONException ignored) {}
    }

    static void walk(Job j, File src, String rel, int top, List<Schritt> plan, long[] total, int[] skipped) throws Exception {
        if (j.cancel) return;
        if (Files.isSymbolicLink(src.toPath())) { skipped[0]++; return; }
        if (src.isDirectory()) {
            plan.add(new Schritt(src, rel, top, true));
            for (String n : namen(src)) walk(j, new File(src, n), rel.isEmpty() ? n : rel + "/" + n, top, plan, total, skipped);
        } else { plan.add(new Schritt(src, rel, top, false)); total[0] += src.length(); }
    }

    interface Zaehler { void add(int n); }

    static void kopiere(Job j, File src, File dest, Zaehler z) throws Exception {
        // CREATE_NEW scheitert, falls es das ziel schon gibt. erst danach ist die datei unsere eigene
        OutputStream out = Files.newOutputStream(dest.toPath(), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        boolean done = false;
        try (InputStream in = new FileInputStream(src); OutputStream o = out) {
            byte[] buf = new byte[1 << 20];
            int r;
            while ((r = in.read(buf)) > 0) {
                if (j.cancel) throw new Fehler("abgebrochen");
                o.write(buf, 0, r);
                z.add(r);
            }
            done = true;
        } finally {
            // nur die eigene, unfertige kopie wird weggeräumt, nie ein original
            if (!done) //noinspection ResultOfMethodCallIgnored
                dest.delete();
        }
        //noinspection ResultOfMethodCallIgnored
        dest.setLastModified(src.lastModified());
    }

    // ---------- öffnen ----------
    void starte(Intent i) throws Exception {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        aufUi(() -> { akt.startActivity(i); return null; });
    }

    void aufUi(Callable<Object> c) throws Exception {
        FutureTask<Object> t = new FutureTask<>(c);
        akt.runOnUiThread(t);
        try { t.get(); } catch (java.util.concurrent.ExecutionException e) { throw e.getCause() instanceof Exception ? (Exception) e.getCause() : e; }
    }

    // mit einer anderen app öffnen. sie bekommt nur lesezugriff auf genau diese datei
    void oeffne(String p) throws Exception {
        File f = new File(p);
        if (!f.exists()) throw new NoSuchFileException(p);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(Teilen.adresse(akt, f), Teilen.art(f.getName())).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { starte(i); }
        catch (ActivityNotFoundException e) {
            try { starte(Intent.createChooser(i, f.getName()).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }
            catch (ActivityNotFoundException x) { throw new Fehler("keine app kann diese datei öffnen."); }
        }
    }

    // „im dateimanager zeigen“: die dateien-app des systems an dieser stelle
    void zeige(String p) throws Exception {
        File f = new File(p), d = f.isDirectory() ? f : f.getParentFile();
        StorageManager sm = akt.getSystemService(StorageManager.class);
        StorageVolume v = sm == null || d == null ? null : sm.getStorageVolume(d);
        if (v == null) throw new Fehler("kein dateimanager gefunden.");
        String root = laufwerk(d), rel = d.getAbsolutePath().length() > root.length() ? d.getAbsolutePath().substring(root.length() + 1) : "";
        String id = (v.isPrimary() ? "primary" : v.getUuid()) + ":" + rel;
        Uri u = DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", id);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, DocumentsContract.Document.MIME_TYPE_DIR).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { starte(i); }
        catch (ActivityNotFoundException e) { throw new Fehler("kein dateimanager gefunden."); }
    }

    // ---------- einstellungen ----------
    synchronized Object einstellungen(JSONObject s) throws Exception {
        if (s != null) {
            for (java.util.Iterator<String> k = s.keys(); k.hasNext(); ) { String n = k.next(); settings.put(n, s.get(n)); }
            speichern();
        }
        return new JSONObject(settings.toString());
    }

    synchronized void besucht(String p) throws Exception {
        JSONArray alt = settings.optJSONArray("seen"), neu = new JSONArray();
        neu.put(new JSONObject().put("path", p).put("t", System.currentTimeMillis()));
        for (int i = 0; alt != null && i < alt.length() && neu.length() < 24; i++) { JSONObject o = alt.getJSONObject(i); if (!p.equals(o.optString("path"))) neu.put(o); }
        settings.put("seen", neu);
        speichern();
    }

    // die einstellungsdatei gehört der app selbst, nicht dem nutzer
    void speichern() throws Exception {
        File tmp = new File(einstellungsDatei.getPath() + ".neu");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(settings.toString(2).getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); }
        Os.rename(tmp.getPath(), einstellungsDatei.getPath());
    }

    // ---------- ordner beobachten ----------
    static class Beob extends FileObserver {
        final Runnable r;
        static final int MASKE = CREATE | DELETE | MOVED_FROM | MOVED_TO | CLOSE_WRITE | ATTRIB | DELETE_SELF | MOVE_SELF;
        @SuppressWarnings("deprecation")
        Beob(String p, Runnable r) { super(p, MASKE); this.r = r; }
        Beob(File p, Runnable r) { super(p, MASKE); this.r = r; }
        @Override public void onEvent(int e, String p) { r.run(); }
    }

    final Handler h = new Handler(Looper.getMainLooper());
    Beob beob;
    volatile String beobachtet;
    Runnable tick;

    synchronized void beobachte(String dir) {
        if (beob != null) { beob.stopWatching(); beob = null; }
        if (tick != null) h.removeCallbacks(tick);
        beobachtet = dir;
        if (dir == null) return;
        Runnable melden = () -> br.melde("changed", dir);
        tick = melden;
        Runnable bald = () -> { h.removeCallbacks(melden); h.postDelayed(melden, 500); };
        beob = Build.VERSION.SDK_INT >= 29 ? new Beob(new File(dir), bald) : new Beob(dir, bald);
        beob.startWatching();
    }

    // ---------- suche ----------
    // in die tiefe, flache ordner zuerst. treffer kommen häppchenweise, eine neue suche beendet die alte
    volatile int jagd = 0;

    void suche(JSONObject a) throws Exception {
        int id = a.getInt("id");
        String q = a.getString("q").toLowerCase(Locale.ROOT);
        boolean deep = a.optBoolean("deep"), alle = zeigtVersteckte();
        JSONArray dirs = a.getJSONArray("dirs");
        jagd = id;
        Set<String> skip = new HashSet<>();
        ArrayDeque<Object[]> queue = new ArrayDeque<>();
        for (int i = 0; i < dirs.length(); i++) {
            String d = dirs.getString(i);
            queue.add(new Object[] { new File(d), 0 });
            skip.add(new File(d, "Android/data").getPath()); skip.add(new File(d, "Android/obb").getPath()); // dort darf auch ein dateimanager nicht hinein
        }
        int total = 0, seen = 0;
        JSONArray[] items = { new JSONArray() };
        long last = System.currentTimeMillis();
        while (jagd == id && total < 300 && !queue.isEmpty()) {
            Object[] n = queue.poll();
            File dir = (File) n[0];
            int l = (int) n[1];
            seen++;
            String[] names = dir.list();
            if (names == null) continue;
            for (String name : names) {
                if (jagd != id || total >= 300) break;
                if (weg(name) || (!alle && name.startsWith("."))) continue;
                File f = new File(dir, name);
                if (Files.isSymbolicLink(f.toPath())) continue;
                boolean isDir = f.isDirectory();
                if (isDir && !skip.contains(f.getPath())) queue.add(new Object[] { f, l + 1 });
                if ((deep && l == 0) || !name.toLowerCase(Locale.ROOT).contains(q)) continue;
                total++;
                items[0].put(new JSONObject().put("name", name).put("path", f.getPath()).put("dir", isDir));
                if (System.currentTimeMillis() - last > 150) { funde(id, items, false, seen); last = System.currentTimeMillis(); }
            }
            if (System.currentTimeMillis() - last > 150) { funde(id, items, false, seen); last = System.currentTimeMillis(); }
        }
        funde(id, items, true, seen);
    }

    void funde(int id, JSONArray[] items, boolean done, int seen) throws JSONException {
        if (jagd != id) return;
        br.melde("found", new JSONObject().put("id", id).put("items", items[0]).put("done", done).put("seen", seen));
        items[0] = new JSONArray();
    }
}
