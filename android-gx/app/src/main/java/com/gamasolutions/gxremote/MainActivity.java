package com.gamasolutions.gxremote;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * GX Remote — WebView shell with a native bridge for the G-MScreen protocol.
 *
 * The web UI is the same code served online (docs/gx). The bridge adds what a
 * browser cannot do: a raw TCP socket to the receiver (port 20000) and the UDP
 * discovery broadcast (port 25860).
 */
public class MainActivity extends Activity {

    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Socket socket;
    private OutputStream out;
    private Thread reader;
    private volatile boolean closing = false;
    private long lastBackAt = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);   // lets the file:// page fetch IPTV lists and version.json
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " GXRemote/1.0");

        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.setBackgroundColor(0xFF0F1520);
        web.addJavascriptInterface(new Bridge(), "GXBridge");
        web.loadUrl("file:///android_asset/www/index.html");

        setContentView(web);
    }

    /* ------------------------------------------------------------------ */
    /*  Back button: let the page handle it screen by screen.              */
    /* ------------------------------------------------------------------ */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__androidBack ? window.__androidBack() : 'false')", value -> {
            boolean handled = value != null && value.contains("true");
            if (!handled) {
                long now = System.currentTimeMillis();
                if (now - lastBackAt < 2000) {
                    finish();
                } else {
                    lastBackAt = now;
                    web.evaluateJavascript("window.__showExitHint && window.__showExitHint()", null);
                }
            }
        });
    }

    @Override
    protected void onDestroy() {
        closeSocket();
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void js(final String code) {
        ui.post(() -> {
            if (web != null) web.evaluateJavascript(code, null);
        });
    }

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
    }

    /* ------------------------------------------------------------------ */
    /*  TCP socket                                                        */
    /* ------------------------------------------------------------------ */
    private void closeSocket() {
        closing = true;
        try { if (out != null) out.close(); } catch (Exception ignored) {}
        try { if (socket != null) socket.close(); } catch (Exception ignored) {}
        socket = null; out = null;
    }

    private void startReader() {
        reader = new Thread(() -> {
            byte[] buf = new byte[8192];
            try {
                InputStream in = socket.getInputStream();
                while (!closing) {
                    int n = in.read(buf);
                    if (n < 0) break;
                    String b64 = Base64.encodeToString(buf, 0, n, Base64.NO_WRAP);
                    js("window.__gxOnData && window.__gxOnData('" + b64 + "')");
                }
            } catch (Exception e) {
                // idle timeout / reset / broken pipe: the page reconnects on the next command
            } finally {
                js("window.__gxOnClose && window.__gxOnClose()");
            }
        });
        reader.setDaemon(true);
        reader.start();
    }

    /* ------------------------------------------------------------------ */
    /*  Discovery: the receiver broadcasts a 108-byte identity block       */
    /* ------------------------------------------------------------------ */
    private void discover(final int timeoutMs) {
        new Thread(() -> {
            Map<String, JSONObject> found = new LinkedHashMap<>();
            DatagramSocket ds = null;
            try {
                ds = new DatagramSocket(null);
                ds.setReuseAddress(true);
                ds.bind(new InetSocketAddress(25860));
                ds.setSoTimeout(500);
                long until = System.currentTimeMillis() + timeoutMs;
                byte[] buf = new byte[256];
                while (System.currentTimeMillis() < until) {
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    try {
                        ds.receive(p);
                    } catch (SocketTimeoutException te) {
                        continue;
                    }
                    if (p.getLength() != 108) continue;
                    JSONObject info = decodeLoginBlock(p.getData(), p.getLength());
                    if (info == null) continue;
                    String ip = p.getAddress().getHostAddress();
                    info.put("ip", ip);
                    found.put(ip, info);
                }
            } catch (Exception e) {
                js("window.__gxDiscoverErr && window.__gxDiscoverErr('io')");
                return;
            } finally {
                if (ds != null) ds.close();
            }
            JSONArray arr = new JSONArray();
            for (JSONObject o : found.values()) arr.put(o);
            js("window.__gxDiscoverOk && window.__gxDiscoverOk(" + arr.toString() + ")");
        }).start();
    }

    /** 108 raw bytes: reverse the buffer, XOR every byte with 0x5B, then read the struct. */
    private static JSONObject decodeLoginBlock(byte[] raw, int len) {
        try {
            byte[] p = new byte[len];
            for (int i = 0; i < len; i++) p[i] = (byte) (raw[len - 1 - i] ^ 0x5B);
            String magic = new String(p, 0, 12, StandardCharsets.US_ASCII);
            if (!"39WwijOog54a".equals(magic)) return null;
            int i0 = ((p[12] & 0xff) << 16) | ((p[13] & 0xff) << 8) | (p[14] & 0xff);
            int i1 = ((p[15] & 0xff) << 16) | ((p[16] & 0xff) << 8) | (p[17] & 0xff);
            String serial = String.format("%06d%06d", i0, i1);
            StringBuilder model = new StringBuilder();
            for (int i = 20; i < 52; i++) {
                if (p[i] == 0) break;
                char c = (char) (p[i] & 0xff);
                if (c >= 32) model.append(c);
            }
            String ip = (p[71] & 0xff) + "." + (p[70] & 0xff) + "." + (p[69] & 0xff) + "." + (p[68] & 0xff);
            JSONObject o = new JSONObject();
            o.put("model", model.toString().trim());
            o.put("serial", serial);
            o.put("receiverIp", ip);
            o.put("platformId", p[72] & 0xff);
            o.put("swVersion", ((p[73] & 0xff) << 8) | (p[74] & 0xff));
            o.put("useJson", ((p[84] & 0x40) != 0));
            o.put("busy", ((p[84] & 0x01) != 0));
            return o;
        } catch (Exception e) {
            return null;
        }
    }

    /* ------------------------------------------------------------------ */
    /*  JS bridge                                                          */
    /* ------------------------------------------------------------------ */
    private class Bridge {

        @JavascriptInterface
        public void connect(String ip, int port) {
            closeSocket();
            closing = false;
            new Thread(() -> {
                try {
                    Socket s = new Socket();
                    s.connect(new InetSocketAddress(ip, port), 6000);
                    s.setTcpNoDelay(true);
                    socket = s;
                    out = s.getOutputStream();
                    js("window.__gxConnectOk && window.__gxConnectOk()");
                    startReader();
                } catch (Exception e) {
                    js("window.__gxConnectErr && window.__gxConnectErr('io')");
                }
            }).start();
        }

        /** Returns false when the socket is gone, so the page can reconnect and retry once. */
        @JavascriptInterface
        public boolean write(String b64) {
            try {
                if (out == null) return false;
                out.write(Base64.decode(b64, Base64.NO_WRAP));
                out.flush();
                return true;
            } catch (Exception e) {
                closeSocket();
                js("window.__gxOnClose && window.__gxOnClose()");
                return false;
            }
        }

        @JavascriptInterface
        public void close() {
            closeSocket();
        }

        @JavascriptInterface
        public void discover() {
            MainActivity.this.discover(4000);
        }

        @JavascriptInterface
        public String appVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "1.0.0";
            }
        }

        @JavascriptInterface
        public String appVersionCode() {
            try {
                return String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).versionCode);
            } catch (Exception e) {
                return "1";
            }
        }

        @JavascriptInterface
        public void exitApp() {
            ui.post(MainActivity.this::finish);
        }

        @JavascriptInterface
        public void toast(final String message) {
            ui.post(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show());
        }

        /** Download an update APK and hand it to the system installer (keeps app data). */
        @JavascriptInterface
        public void installUpdate(final String url) {
            ui.post(() -> {
                try {
                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    req.setTitle("GX Remote update");
                    req.setMimeType("application/vnd.android.package-archive");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, "gx-remote-update.apk");
                    final long id = dm.enqueue(req);
                    Toast.makeText(MainActivity.this, "بيحمّل التحديث…", Toast.LENGTH_SHORT).show();

                    BroadcastReceiver done = new BroadcastReceiver() {
                        @Override
                        public void onReceive(Context context, Intent intent) {
                            long got = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                            if (got != id) return;
                            try { unregisterReceiver(this); } catch (Exception ignored) {}
                            Uri apkUri = ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).getUriForDownloadedFile(id);
                            if (apkUri == null) return;
                            Intent install = new Intent(Intent.ACTION_VIEW);
                            install.setDataAndType(apkUri, "application/vnd.android.package-archive");
                            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(install);
                        }
                    };
                    IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
                    if (Build.VERSION.SDK_INT >= 33) {
                        registerReceiver(done, f, Context.RECEIVER_EXPORTED);
                    } else {
                        registerReceiver(done, f);
                    }
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "التحديث فشل: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
