package io.github.rovarain46chateau.borduvide;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Prête aux autres applications l'image ou le clip que le joueur vient de partager, et rien d'autre. */
public class Partage extends ContentProvider {
  static final String AUTORITE = "io.github.rovarain46chateau.borduvide.partage";
  private File fichier(Uri u) throws FileNotFoundException {
    String n = u.getLastPathSegment(); if (n == null || !n.matches("bord-du-vide\\.(jpg|mp4|webm)")) throw new FileNotFoundException();
    File f = new File(new File(getContext().getCacheDir(), "partage"), n); if (!f.isFile()) throw new FileNotFoundException(); return f;
  }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { String n = String.valueOf(u.getLastPathSegment()); return n.endsWith(".jpg") ? "image/jpeg" : n.endsWith(".mp4") ? "video/mp4" : "video/webm"; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(fichier(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] c, String s, String[] a, String o) {
    if (c == null) c = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }; MatrixCursor m = new MatrixCursor(c, 1);
    try { File f = fichier(u); Object[] l = new Object[c.length]; for (int i = 0; i < c.length; i++) l[i] = OpenableColumns.DISPLAY_NAME.equals(c[i]) ? f.getName() : OpenableColumns.SIZE.equals(c[i]) ? (Object) f.length() : null; m.addRow(l); } catch (FileNotFoundException e) { /* rien à montrer */ }
    return m;
  }
  @Override public Uri insert(Uri u, ContentValues v) { throw new UnsupportedOperationException(); }
  @Override public int delete(Uri u, String s, String[] a) { throw new UnsupportedOperationException(); }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { throw new UnsupportedOperationException(); }
}
