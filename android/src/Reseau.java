package io.github.rovarain46chateau.borduvide;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.util.Base64;
import android.util.Log;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.LinkedBlockingQueue;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Partie entre téléphones du même Wi-Fi, sans ordinateur ni Internet.
 * Le téléphone qui crée la partie fait le travail de serveur.js : il donne le jeu aux navigateurs et relaie les messages.
 */
final class Reseau {
  static final int PORT = 8471, MAX = 4;
  static final String PRIVEE = "(127\\.0\\.0\\.1|192\\.168\\.\\d{1,3}\\.\\d{1,3}|10(\\.\\d{1,3}){3}|172\\.(1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3})";
  interface Sortie { void recu(int n, String quoi, String d); }

  private final Context ctx; private final Sortie sortie;
  private Serveur serveur; private Lien lien; private int num; private WifiManager.WifiLock verrou;
  Reseau(Context c, Sortie s) { ctx = c; sortie = s; }

  /** Ouvre la partie. Rend l'adresse du téléphone, ou rien sans Wi-Fi ni partage de connexion. */
  synchronized String heberger() {
    fermer(); String ip = adresse(); if (ip.isEmpty()) return "";
    try { serveur = new Serveur(ctx); return ip; } catch (IOException e) { Log.w(Jeu.TAG, "partie impossible", e); return ""; }
  }

  synchronized void relier(String ip, int n) {
    if (lien != null) lien.couper(); lien = null; num = n; if (!ip.matches(PRIVEE)) { sortie.recu(n, "c", ""); return; } tenir(true);
    new Thread(() -> {
      try {
        Lien l = new Lien(brancher(ip), true); saluer(l, ip);
        synchronized (this) { if (num != n) { l.couper(); return; } lien = l; }
        sortie.recu(n, "o", "");
        l.suivre((op, d) -> { if (op == 1) sortie.recu(n, "t", new String(d, StandardCharsets.UTF_8)); else if (op == 2) sortie.recu(n, "b", Base64.encodeToString(d, Base64.NO_WRAP)); });
      } catch (Exception e) { Log.i(Jeu.TAG, "liaison finie : " + e); }
      sortie.recu(n, "c", "");
    }, "liaison").start();
  }
  synchronized void envoyer(int op, byte[] d) { if (lien != null) lien.envoyer(op, d); }
  synchronized void fermer() { num = -1; if (lien != null) lien.couper(); lien = null; if (serveur != null) serveur.fermer(); serveur = null; tenir(false); }

  /** Garde le Wi-Fi réactif pendant la partie. */
  private void tenir(boolean oui) {
    try {
      if (verrou == null) { WifiManager w = (WifiManager) ctx.getSystemService(Context.WIFI_SERVICE); verrou = w.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "borduvide"); verrou.setReferenceCounted(false); }
      if (oui) verrou.acquire(); else if (verrou.isHeld()) verrou.release();
    } catch (Exception e) { Log.i(Jeu.TAG, "Wi-Fi non tenu"); }
  }

  /** Le partage de connexion d'abord, puis le Wi-Fi. Jamais le réseau mobile, qui a parfois aussi une adresse en 10. */
  static String adresse() {
    String mieux = ""; int note = 0;
    try {
      for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
        String nom = i.getName(); if (!i.isUp() || i.isLoopback()) continue;
        int k = nom.matches("(ap|swlan|softap|wlan1|wigig).*") ? 3 : nom.startsWith("wlan") ? 2 : nom.matches("(eth|rndis|usb|bt-pan).*") ? 1 : 0; if (k <= note) continue;
        for (InetAddress a : Collections.list(i.getInetAddresses())) if (a instanceof Inet4Address && a.getHostAddress().matches(PRIVEE)) { mieux = a.getHostAddress(); note = k; }
      }
    } catch (Exception e) { Log.w(Jeu.TAG, "adresse inconnue", e); }
    return mieux;
  }

  /** Passe par le Wi-Fi même s'il n'a pas Internet : sinon Android peut choisir le réseau mobile. */
  private Socket brancher(String ip) throws IOException {
    InetSocketAddress but = new InetSocketAddress(ip, PORT);
    if (!ip.startsWith("127.")) try {
      ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
      for (Network r : cm.getAllNetworks()) {
        NetworkCapabilities c = cm.getNetworkCapabilities(r); if (c == null || !c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) continue;
        Socket s = new Socket(); try { r.bindSocket(s); s.connect(but, 3000); return s; } catch (IOException e) { s.close(); }
      }
    } catch (RuntimeException e) { Log.i(Jeu.TAG, "réseaux illisibles"); }
    Socket s = new Socket(); try { s.connect(but, 3000); return s; } catch (IOException e) { s.close(); throw e; }
  }

  private static void saluer(Lien l, String ip) throws IOException {
    byte[] k = new byte[16]; new SecureRandom().nextBytes(k); String h = ip + ":" + PORT; l.s.setSoTimeout(5000);
    l.out.write(("GET /salon HTTP/1.1\r\nHost: " + h + "\r\nOrigin: http://" + h + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + Base64.encodeToString(k, Base64.NO_WRAP) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); l.out.flush();
    if (!entete(l.in).startsWith("HTTP/1.1 101")) throw new IOException("partie pleine ou fermée");
  }
  static String entete(InputStream in) throws IOException {
    StringBuilder b = new StringBuilder(); int c; while ((c = in.read()) >= 0) { b.append((char) c); if (b.length() > 8192) throw new IOException("demande trop longue"); if (c == '\n' && b.length() > 3 && b.substring(b.length() - 4).equals("\r\n\r\n")) return b.toString(); } throw new EOFException();
  }

  /* ───── un fil WebSocket, d'un côté ou de l'autre ───── */
  interface Oreille { void message(int op, byte[] d) throws Exception; }
  static final class Lien {
    final Socket s; final DataInputStream in; final OutputStream out; final boolean client; private final LinkedBlockingQueue<byte[]> file = new LinkedBlockingQueue<>(); private final Random hasard = new Random();
    Lien(Socket s, boolean client) throws IOException { this(s, client, new DataInputStream(new BufferedInputStream(s.getInputStream()))); }
    Lien(Socket s, boolean client, DataInputStream in) throws IOException { this.s = s; this.client = client; this.in = in; s.setTcpNoDelay(true); out = new BufferedOutputStream(s.getOutputStream()); }

    void suivre(Oreille o) throws Exception {
      s.setSoTimeout(40000); Thread t = new Thread(this::ecrire, "envoi"); t.start();
      try {
        for (;;) {
          int op = in.readUnsignedByte() & 15, b = in.readUnsignedByte(), n = b & 127; boolean m = (b & 128) != 0; if (n == 126) n = in.readUnsignedShort(); if (n == 127 || n > 65000 || m == client) throw new IOException("trame inattendue");
          byte[] k = new byte[4], d = new byte[n]; if (m) in.readFully(k); in.readFully(d); if (m) for (int i = 0; i < n; i++) d[i] ^= k[i & 3];
          if (op == 8) return; if (op == 9) envoyer(10, d); else if (op == 1 || op == 2) o.message(op, d);
        }
      } finally { couper(); t.interrupt(); }
    }
    /** Une image en retard ne sert plus à rien : elle est sautée si l'envoi prend du retard. */
    void envoyer(int op, byte[] d) {
      if (op == 2 && file.size() > 6 || d.length > 65000) return; if (file.size() > 500) { couper(); return; }
      int n = d.length, h = n < 126 ? 2 : 4; byte[] t = new byte[h + (client ? 4 : 0) + n]; t[0] = (byte) (128 | op); t[1] = (byte) ((client ? 128 : 0) | (n < 126 ? n : 126)); if (n >= 126) { t[2] = (byte) (n >> 8); t[3] = (byte) n; }
      if (client) { byte[] k = new byte[4]; hasard.nextBytes(k); System.arraycopy(k, 0, t, h, 4); for (int i = 0; i < n; i++) t[h + 4 + i] = (byte) (d[i] ^ k[i & 3]); } else System.arraycopy(d, 0, t, h, n); file.add(t);
    }
    private void ecrire() { try { while (!s.isClosed()) { byte[] t = file.take(); do out.write(t); while ((t = file.poll()) != null); out.flush(); } } catch (Exception e) { couper(); } }
    void couper() { try { s.close(); } catch (IOException e) { /* déjà fermé */ } }
  }

  /* ───── le téléphone qui crée la partie ───── */
  static final class Joueur { int id, couleur, tenue; String style = "boxe"; Lien l; }
  static final class Serveur {
    private final Context ctx; private final ServerSocket ss; private final List<Joueur> joueurs = new ArrayList<>(); private final Set<Socket> ouverts = Collections.synchronizedSet(new HashSet<>()); private int suivant = 1;
    Serveur(Context c) throws IOException { ctx = c; ss = new ServerSocket(); ss.setReuseAddress(true); ss.bind(new InetSocketAddress(PORT)); new Thread(this::accueillir, "partie").start(); new Thread(this::battre, "pouls").start(); }

    private void accueillir() {
      while (!ss.isClosed()) try {
        Socket s = ss.accept(); if (ouverts.size() > 24 || !s.getInetAddress().getHostAddress().replace("::ffff:", "").matches(PRIVEE)) { s.close(); continue; }
        ouverts.add(s); new Thread(() -> { try { servir(s); } catch (Exception e) { /* départ d'un appareil */ } finally { ouverts.remove(s); try { s.close(); } catch (IOException e) { /* fermé */ } } }, "appareil").start();
      } catch (IOException e) { if (!ss.isClosed()) Log.i(Jeu.TAG, "accueil : " + e); }
    }
    private void battre() { while (!ss.isClosed()) { try { Thread.sleep(10000); } catch (InterruptedException e) { return; } synchronized (joueurs) { for (Joueur j : joueurs) j.l.envoyer(9, new byte[0]); } } }
    void fermer() { try { ss.close(); } catch (IOException e) { /* fermé */ } synchronized (ouverts) { for (Socket s : ouverts) try { s.close(); } catch (IOException e) { /* fermé */ } } }

    private void servir(Socket s) throws Exception {
      s.setSoTimeout(10000); DataInputStream in = new DataInputStream(new BufferedInputStream(s.getInputStream())); String[] l = entete(in).split("\r\n"); Map<String, String> h = new HashMap<>();
      for (int i = 1; i < l.length; i++) { int p = l[i].indexOf(':'); if (p > 0) h.put(l[i].substring(0, p).trim().toLowerCase(Locale.ROOT), l[i].substring(p + 1).trim()); }
      String[] q = l[0].split(" "); String hote = h.containsKey("host") ? h.get("host") : ""; if (q.length < 2 || !q[0].equals("GET") || !hote.matches("[\\d.]+(:\\d+)?")) { page(s, 403, "text/plain", new byte[0]); return; }
      String p = q[1].split("\\?")[0], cle = h.get("sec-websocket-key");
      if (p.equals("/salon")) { if (cle == null || !("http://" + hote).equals(h.get("origin"))) { page(s, 403, "text/plain", new byte[0]); return; } jouer(s, in, cle); return; }
      if (p.equals("/")) p = "/index.html";
      if (p.equals("/salon.json")) { page(s, 200, "application/json", new JSONObject().put("urls", new JSONArray().put("http://" + adresse() + ":" + PORT)).toString().getBytes(StandardCharsets.UTF_8)); return; }
      if (!p.matches("/(index\\.html|style\\.css|manifest\\.webmanifest|js/(moteur|app)/[a-z]+\\.js|icones/[a-z0-9-]+\\.png)")) { page(s, 404, "text/plain", new byte[0]); return; }
      page(s, 200, Jeu.type(p), Jeu.lire(Jeu.ouvrir(ctx, p.substring(1))));
    }
    private static void page(Socket s, int code, String type, byte[] d) throws IOException {
      OutputStream o = new BufferedOutputStream(s.getOutputStream()); o.write(("HTTP/1.1 " + code + (code == 200 ? " OK" : " Refus") + "\r\nContent-Type: " + type + (type.startsWith("text/") || type.contains("javascript") ? "; charset=utf-8" : "") + "\r\nContent-Length: " + d.length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); o.write(d); o.flush();
    }

    private void jouer(Socket s, DataInputStream in, String cle) throws Exception {
      Joueur j = new Joueur(); j.l = new Lien(s, false, in);
      synchronized (joueurs) {
        /* l'hôte est toujours le téléphone lui-même */
        if (joueurs.size() >= MAX || joueurs.isEmpty() && !s.getInetAddress().isLoopbackAddress()) { page(s, 403, "text/plain", new byte[0]); return; }
        String a = Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest((cle + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)), Base64.NO_WRAP);
        j.l.out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + a + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); j.l.out.flush();
        j.id = suivant++; j.couleur = libre(0, j); joueurs.add(j); dire();
      }
      try { j.l.suivre((op, d) -> { synchronized (joueurs) { message(j, op, d); } }); } finally { synchronized (joueurs) { if (joueurs.remove(j)) dire(); } }
    }
    private int libre(int c, Joueur moi) { for (int n = 0; n < 10; n++, c = (c + 1) % 10) { boolean pris = false; for (Joueur j : joueurs) if (j != moi && j.couleur == c) pris = true; if (!pris) return c; } return 0; }
    private static void texte(Joueur j, String t) { j.l.envoyer(1, t.getBytes(StandardCharsets.UTF_8)); }
    private void dire() throws Exception { JSONArray l = new JSONArray(); for (Joueur j : joueurs) l.put(new JSONObject().put("id", j.id).put("style", j.style).put("color", j.couleur).put("skin", j.tenue)); for (Joueur j : joueurs) texte(j, new JSONObject().put("t", "salon").put("id", j.id).put("host", joueurs.get(0).id).put("peers", l).toString()); }
    private void message(Joueur j, int op, byte[] d) throws Exception {
      if (joueurs.isEmpty()) return; boolean hote = joueurs.get(0) == j;
      if (op == 2) { if (hote) for (Joueur k : joueurs) if (k != j) k.l.envoyer(2, d); return; }
      String t = new String(d, StandardCharsets.UTF_8); JSONObject m; try { m = new JSONObject(t); } catch (Exception e) { return; } String quoi = m.optString("t");
      if (quoi.equals("me")) { String s = m.optString("style"); if (s.matches("boxe|tkd|lutte|capo")) j.style = s; int k = m.optInt("skin", 0); j.tenue = k >= 0 && k < 32 ? k : 0; int c = m.optInt("color", 0); j.couleur = libre(c >= 0 && c < 10 ? c : 0, j); dire(); return; }
      if (hote) { for (Joueur k : joueurs) if (k != j) texte(k, t); }
      else if (quoi.equals("i")) { String e = m.optString("e"); double x = m.optDouble("x", 0), y = m.optDouble("y", 0); texte(joueurs.get(0), new JSONObject().put("t", "i").put("from", j.id).put("x", Double.isNaN(x) ? 0 : x).put("y", Double.isNaN(y) ? 0 : y).put("G", m.optBoolean("G")).put("e", e.substring(0, Math.min(6, e.length()))).toString()); }
    }
  }
}
