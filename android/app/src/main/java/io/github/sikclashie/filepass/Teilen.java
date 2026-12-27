package io.github.sikclashie.filepass;

// gibt einer anderen app eine datei zum öffnen, nur zum lesen.
// der anbieter ist nicht exportiert: hinein kommt nur, wer von File-Pass für genau eine adresse die erlaubnis bekommen hat

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.Locale;

public class Teilen extends ContentProvider {
    static Uri adresse(Context c, File f) {
        return new Uri.Builder().scheme("content").authority(c.getPackageName() + ".dateien").path(f.getAbsolutePath()).build();
    }

    static String art(String name) {
        int i = name.lastIndexOf('.');
        String t = i < 0 ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(i + 1).toLowerCase(Locale.ROOT));
        return t == null ? "*/*" : t;
    }

    static File datei(Uri u) { return new File(u.getPath()); }

    @Override public boolean onCreate() { return true; }

    @Override
    public String getType(Uri u) { return art(datei(u).getName()); }

    @Override
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        // nur lesen: keine andere app überschreibt über File-Pass eine datei des nutzers
        if (!"r".equals(mode)) throw new SecurityException("nur lesen");
        return ParcelFileDescriptor.open(datei(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri u, String[] spalten, String sel, String[] args, String sort) {
        File f = datei(u);
        if (spalten == null) spalten = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(spalten, 1);
        Object[] z = new Object[spalten.length];
        for (int i = 0; i < spalten.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(spalten[i])) z[i] = f.getName();
            else if (OpenableColumns.SIZE.equals(spalten[i])) z[i] = f.length();
        }
        c.addRow(z);
        return c;
    }

    @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
