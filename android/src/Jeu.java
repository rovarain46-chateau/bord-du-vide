package io.github.rovarain46chateau.borduvide;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.*;

/**
 * Le jeu en plein écran. La page est lue dans le téléphone, donc elle s'ouvre sans connexion.
 * La version en ligne est prise en arrière-plan, contrôlée fichier par fichier, et sert à l'ouverture suivante.
 */
public class Jeu extends Activity {
  static final String TAG = "BordDuVide", HOTE = "rovarain46-chateau.github.io", CHEMIN = "/bord-du-vide/", SITE = "https://" + HOTE + CHEMIN;
  static final Pattern FICHIER = Pattern.compile("(?:src|href)=\"(js/[\\w/-]+\\.js|style\\.css)\\?v=(\\w+)\"");
  static final Object VERROU = new Object();
  static final AtomicBoolean ENCOURS = new AtomicBoolean();
  static long vu = 0;
  static final Pattern NUMERO = Pattern.compile("<meta name=\"jeu\" content=\"(\\d+)\">");
  private WebView web;
  private Reseau reseau;
  private ValueCallback<Uri[]> choix;
  private final List<String> arrives = new ArrayList<>();

  @Override protected void onCreate(Bundle etat) {
    super.onCreate(etat);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    installer();
    web = new WebView(this);
    web.setBackgroundColor(0xffc5281e);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setUserAgentString(s.getUserAgentString() + " BordDuVideAPK");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return repondre(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOTE.equals(r.getUrl().getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { Log.i(TAG, "lien ignoré"); }
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { reseau.fermer(); recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> r, FileChooserParams p) {
        if (choix != null) choix.onReceiveValue(null);
        choix = r;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, 7); Log.i(TAG, "choix de musiques ouvert"); return true; } catch (Exception e) { choix = null; Log.w(TAG, "choix impossible", e); return false; }
      }
    });
    /* le service worker du site ferait double emploi avec les fichiers du téléphone */
    ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return absent(); }
    });
    reseau = new Reseau(getApplicationContext(), this::livrer);
    web.addJavascriptInterface(new Pont(), "Appli");
    setContentView(web);
    web.loadUrl(SITE);
  }

  /** Les musiques choisies vont à la page, qui les garde dans le téléphone. */
  @Override protected void onActivityResult(int n, int res, Intent d) {
    super.onActivityResult(n, res, d); if (n != 7 || choix == null) return;
    List<Uri> l = new ArrayList<>();
    if (res == RESULT_OK && d != null) { android.content.ClipData c = d.getClipData(); if (c != null) for (int i = 0; i < c.getItemCount(); i++) l.add(c.getItemAt(i).getUri()); else if (d.getData() != null) l.add(d.getData()); }
    choix.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0])); choix = null;
  }

  @Override protected void onResume() { super.onResume(); web.onResume(); pleinEcran(); chercher(); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onDestroy() { reseau.fermer(); WebView w = web; web = null; w.destroy(); super.onDestroy(); }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) pleinEcran(); }

  private void pleinEcran() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  /** Retour : pause en combat, accueil dans un menu, sortie depuis l'accueil. */
  @Override public void onBackPressed() {
    web.evaluateJavascript("(()=>{try{if(Game.screen==='home'&&!PadEdit.on&&!Keys.open)return 'sortir';dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true,cancelable:true}));return 'ok'}catch(e){return 'sortir'}})()",
      r -> { if (r == null || r.contains("sortir") || "null".equals(r)) finish(); });
  }

  /* ───── partie entre téléphones : la page parle au réseau par ici ───── */

  final class Pont {
    @JavascriptInterface public String heberger() { return reseau.heberger(); }
    @JavascriptInterface public void relier(String ip, int n) { reseau.relier(ip, n); }
    @JavascriptInterface public void envoyer(String t) { reseau.envoyer(1, t.getBytes(StandardCharsets.UTF_8)); }
    @JavascriptInterface public void envoyerB(String b) { reseau.envoyer(2, android.util.Base64.decode(b, android.util.Base64.DEFAULT)); }
    @JavascriptInterface public boolean fichiers() { return true; }
    @JavascriptInterface public void fermer() { reseau.fermer(); }
    @JavascriptInterface public void partager(String nom, String type, String b, String texte) { proposer(nom, type, android.util.Base64.decode(b, android.util.Base64.DEFAULT), texte); }
  }

  /** Ouvre la feuille de partage d'Android avec l'image ou le clip. */
  private void proposer(String nom, String type, byte[] b, String texte) {
    if (!nom.matches("bord-du-vide\\.(jpg|mp4|webm)")) return;
    try { ecrire(new File(new File(getCacheDir(), "partage"), nom), b); } catch (IOException e) { Log.w(TAG, "partage impossible", e); return; }
    Uri u = Uri.parse("content://" + Partage.AUTORITE + "/" + nom);
    Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, texte).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    i.setClipData(android.content.ClipData.newRawUri("", u));
    runOnUiThread(() -> { try { startActivity(Intent.createChooser(i, "Partager")); Log.i(TAG, "partage ouvert, " + b.length + " octets"); } catch (Exception e) { Log.w(TAG, "partage impossible", e); } });
  }

  /** Les messages arrivés entre deux images partent ensemble vers la page. */
  private void livrer(int n, String quoi, String d) {
    String m = "[" + n + ",\"" + quoi + "\"," + org.json.JSONObject.quote(d) + "]"; boolean seul;
    synchronized (arrives) { arrives.add(m); seul = arrives.size() == 1; }
    if (seul) runOnUiThread(() -> { String l; synchronized (arrives) { l = String.join(",", arrives); arrives.clear(); } if (web != null) web.evaluateJavascript("Fil.recu([" + l + "])", null); });
  }

  /* ───── fichiers du jeu ───── */

  private WebResourceResponse repondre(Uri u) {
    String h = u.getHost(), p = u.getPath();
    if (h == null || p == null || !"https".equals(u.getScheme())) return null;
    if (h.equals("fonts.googleapis.com")) return depuis("polices/polices.css", "text/css");
    if (h.equals("fonts.gstatic.com")) return depuis("polices/" + u.getLastPathSegment(), "font/woff2");
    if (!h.equals(HOTE)) return null;
    if (!p.startsWith(CHEMIN) || p.contains("..")) return absent();
    p = p.substring(CHEMIN.length());
    if (p.isEmpty()) p = "index.html";
    try { return reponse(200, "OK", type(p), ouvrir(this, p)); } catch (IOException e) { return absent(); }
  }

  private WebResourceResponse depuis(String f, String type) { try { return reponse(200, "OK", type, getAssets().open(f)); } catch (IOException e) { return absent(); } }
  static WebResourceResponse absent() { return reponse(404, "Absent", "text/plain", new ByteArrayInputStream(new byte[0])); }
  static WebResourceResponse reponse(int code, String mot, String type, InputStream in) {
    Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); h.put("Access-Control-Allow-Origin", "*");
    return new WebResourceResponse(type, type.startsWith("text/") || type.contains("javascript") || type.contains("json") ? "utf-8" : null, code, mot, h, in);
  }
  static String type(String p) {
    return p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "application/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".png") ? "image/png" : p.endsWith(".jpg") ? "image/jpeg" : p.endsWith(".webmanifest") ? "application/manifest+json" : "text/plain";
  }

  /** La version téléchargée si elle existe, sinon celle de l'APK. */
  static InputStream ouvrir(Context c, String p) throws IOException {
    File d = new File(c.getFilesDir(), "jeu"), f = new File(d, p);
    return new File(d, "index.html").exists() && f.isFile() ? new FileInputStream(f) : c.getAssets().open("jeu/" + p);
  }

  /* ───── mise à jour ───── */

  /** Met en place la version prête. Un APK plus récent repart de ses propres fichiers. */
  private void installer() {
    synchronized (VERROU) {
      File jeu = new File(getFilesDir(), "jeu"), pret = new File(getFilesDir(), "pret");
      try {
        SharedPreferences pr = getSharedPreferences("apk", 0); long t = getPackageManager().getPackageInfo(getPackageName(), 0).lastUpdateTime;
        if (pr.getLong("pose", 0) != t) { effacer(jeu); effacer(pret); pr.edit().putLong("pose", t).apply(); }
      } catch (Exception e) { Log.w(TAG, "version de l'APK inconnue", e); }
      if (new File(pret, "index.html").exists()) { effacer(jeu); if (pret.renameTo(jeu)) Log.i(TAG, "nouvelle version en place"); }
    }
  }

  private void chercher() {
    long t = SystemClock.elapsedRealtime(); if (vu != 0 && t - vu < 600000 || !ENCOURS.compareAndSet(false, true)) return; vu = t;
    final Context c = getApplicationContext();
    new Thread(() -> { try { Log.i(TAG, majour(c)); } catch (Exception e) { vu = 0; Log.i(TAG, "mise à jour reportée : " + e); } finally { ENCOURS.set(false); } }).start();
  }

  static String majour(Context c) throws Exception {
    File base = c.getFilesDir(), neuf = new File(base, "neuf"), pret = new File(base, "pret");
    byte[] page = prendre("?t=" + System.currentTimeMillis()); String html = new String(page, StandardCharsets.UTF_8);
    if (!html.contains("<title>Bord du vide</title>") || !html.contains("</html>")) throw new IOException("page inattendue");
    byte[] ici = lire(ouvrir(c, "index.html")); if (numero(html) < numero(new String(ici, StandardCharsets.UTF_8))) return "version du téléphone plus récente";
    if (Arrays.equals(page, ici)) { synchronized (VERROU) { effacer(pret); } return "déjà à jour"; }
    File pi = new File(pret, "index.html"); if (pi.exists() && Arrays.equals(page, lire(new FileInputStream(pi)))) return "nouvelle version déjà prête";
    effacer(neuf); int n = 0, pris = 0; Matcher m = FICHIER.matcher(html);
    while (m.find()) {
      String f = m.group(1), v = m.group(2); byte[] b = null;
      try { b = lire(ouvrir(c, f)); } catch (IOException e) { /* fichier nouveau */ }
      if (b == null || !empreinte(b).startsWith(v)) { b = prendre(f + "?v=" + v); pris++; if (!empreinte(b).startsWith(v)) throw new IOException("fichier abîmé : " + f); }
      ecrire(new File(neuf, f), b); n++;
    }
    if (n < 5) throw new IOException("liste incomplète");
    ecrire(new File(neuf, "index.html"), page);
    synchronized (VERROU) { effacer(pret); if (!neuf.renameTo(pret)) throw new IOException("rangement impossible"); }
    return "nouvelle version prête, " + pris + " fichiers pris sur " + n;
  }

  static int numero(String html) { Matcher m = NUMERO.matcher(html); return m.find() ? Integer.parseInt(m.group(1)) : 0; }

  static byte[] prendre(String p) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(SITE + p).openConnection(); h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setUseCaches(false);
    try { if (h.getResponseCode() != 200) throw new IOException("réponse " + h.getResponseCode()); return lire(h.getInputStream()); } finally { h.disconnect(); }
  }
  static byte[] lire(InputStream i) throws IOException {
    try (InputStream in = i) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 8 << 20) throw new IOException("trop gros"); } return o.toByteArray(); }
  }
  static void ecrire(File f, byte[] b) throws IOException { File d = f.getParentFile(); if (!d.isDirectory() && !d.mkdirs()) throw new IOException("dossier"); try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); o.getFD().sync(); } }
  static void effacer(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) effacer(x); f.delete(); }
  static String empreinte(byte[] b) throws Exception { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("MD5").digest(b)) s.append(String.format("%02x", x)); return s.toString(); }
}
