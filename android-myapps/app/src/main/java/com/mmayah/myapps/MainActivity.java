package com.mmayah.myapps;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentUris;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.util.Locale;

/**
 * تطبيقاتي — غلاف أندرويد لدليل البرامج.
 * الصفحة بتتحمّل من النت في كل فتحة (عشان القائمة تتحدث لوحدها)، ولو مفيش نت
 * بيفتح نسخة محفوظة جوّه التطبيق. أي لينك تحميل بيتحول لـDownloadManager
 * عشان الملف ينزل في مجلد Downloads ويبان في مدير الملفات، وبعدها زرار «تثبيت».
 */
public class MainActivity extends Activity {

    private static final String HOME = "https://mmayah.github.io/salesflow/apps/";
    private static final String SUBDIR = "تطبيقاتي";
    private static final int REQ_WRITE = 4101;
    private static final String APK_MIME = "application/vnd.android.package-archive";

    private WebView web;
    private ProgressBar bar;
    private TextView barText;
    private Button installBtn;
    private LinearLayout bottom;

    private DownloadManager dm;
    private long activeId = -1L;
    private String activeName = "";
    private String pendingUrl, pendingUa, pendingMime;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private long lastBackPress = 0L;
    private boolean offlineShown = false;

    /* ===================== الجسر بين الصفحة والتطبيق ===================== */
    public class Bridge {
        @JavascriptInterface
        public String appVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean isDownloaded(String name) {
            if (name == null || name.length() == 0) return false;
            return findDownloadedUri(safeName(name)) != null || plainFile(safeName(name)).exists();
        }

        @JavascriptInterface
        public void install(final String name) {
            if (name == null || name.length() == 0) return;
            final String n = safeName(name);
            runOnUiThread(new Runnable() {
                public void run() { doInstall(n); }
            });
        }

        @JavascriptInterface
        public void openDownloads() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));
                    } catch (Exception e) {
                        toast("افتح مدير الملفات وشوف مجلد التنزيلات");
                    }
                }
            });
        }

        @JavascriptInterface
        public void reload() {
            runOnUiThread(new Runnable() {
                public void run() { web.reload(); }
            });
        }
    }

    /* ============================ دورة الحياة ============================ */
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        web = new WebView(this);
        web.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        bottom.setPadding(dp(12), dp(8), dp(12), dp(8));
        bottom.setBackgroundColor(0xFFF1F5F9);
        bottom.setVisibility(View.GONE);

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        barText = new TextView(this);
        barText.setTextSize(13);
        barText.setPadding(dp(10), 0, dp(10), 0);

        installBtn = new Button(this);
        installBtn.setText("تثبيت");
        installBtn.setVisibility(View.GONE);
        installBtn.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) { doInstall(activeName); }
        });

        bottom.addView(bar);
        bottom.addView(barText);
        bottom.addView(installBtn);

        root.addView(web);
        root.addView(bottom);
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }
        web.addJavascriptInterface(new Bridge(), "MyAppsBridge");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                if (Build.VERSION.SDK_INT >= 21) return handleUrl(req.getUrl().toString());
                return false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (Build.VERSION.SDK_INT >= 21 && req != null && req.isForMainFrame()) openOffline();
            }

            @Override
            public void onReceivedError(WebView view, int code, String desc, String failingUrl) {
                if (Build.VERSION.SDK_INT < 21) openOffline();
            }
        });

        web.setDownloadListener(new DownloadListener() {
            public void onDownloadStart(String url, String ua, String cd, String mime, long len) {
                requestDownload(url, ua, mime, cd);
            }
        });

        web.loadUrl(HOME);
    }

    private int dp(int v) {
        return Math.round(getResources().getDisplayMetrics().density * v);
    }

    private void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    /* ============================ التنقل والتحميل ============================ */
    /** بيرجع true لو التطبيق اتعامل مع اللينك بنفسه. */
    private boolean handleUrl(String url) {
        if (url == null) return false;
        String low = url.toLowerCase(Locale.US);
        int cut = low.indexOf('?');
        if (cut > 0) low = low.substring(0, cut);
        if (low.endsWith(".apk") || low.endsWith(".exe") || low.endsWith(".zip")
                || low.endsWith(".msi") || low.endsWith(".pdf") || low.endsWith(".docx")
                || low.endsWith(".xlsx")) {
            requestDownload(url, null, null, null);
            return true;
        }
        if (low.startsWith("mailto:") || low.startsWith("tel:") || low.startsWith("whatsapp:")) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (Exception ignored) { }
            return true;
        }
        return false;
    }

    private String safeName(String name) {
        String n = name.replace('\\', '_').replace('/', '_').trim();
        if (n.length() == 0) n = "file";
        return n;
    }

    private String guessName(String url, String cd, String mime) {
        String name = null;
        if (cd != null) {
            String[] parts = cd.split(";");
            for (String p : parts) {
                String t = p.trim();
                if (t.toLowerCase(Locale.US).startsWith("filename=")) {
                    name = t.substring(9).trim().replace("\"", "");
                }
            }
        }
        if (name == null || name.length() == 0) {
            String path = url;
            int q = path.indexOf('?');
            if (q > 0) path = path.substring(0, q);
            int slash = path.lastIndexOf('/');
            name = slash >= 0 ? path.substring(slash + 1) : path;
            try {
                name = URLDecoder.decode(name, "UTF-8");
            } catch (Exception ignored) { }
        }
        if (name == null || name.length() == 0) name = "download";
        name = safeName(name);
        if (name.indexOf('.') < 0) {
            if (mime != null && mime.contains("android.package")) name += ".apk";
            else if (mime != null && mime.contains("zip")) name += ".zip";
        }
        return name;
    }

    private void requestDownload(String url, String ua, String mime, String cd) {
        final String name = guessName(url, cd, mime);
        if (findDownloadedUri(name) != null || plainFile(name).exists()) {
            activeName = name;
            toast("الملف موجود في التنزيلات");
            showBottom("تم التنزيل: " + name, 100, name.toLowerCase(Locale.US).endsWith(".apk"));
            return;
        }
        if (Build.VERSION.SDK_INT < 29
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            pendingUrl = url; pendingUa = ua; pendingMime = mime;
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_WRITE);
            return;
        }
        enqueue(url, ua, mime, name);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_WRITE && pendingUrl != null) {
            String u = pendingUrl, ua = pendingUa, m = pendingMime;
            pendingUrl = null;
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) {
                enqueue(u, ua, m, guessName(u, null, m));
            } else {
                toast("محتاج إذن التخزين عشان الملف ينزل في التنزيلات");
            }
        }
    }

    private void enqueue(String url, String ua, String mime, String name) {
        try {
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle(name);
            req.setDescription("تطبيقاتي");
            req.setMimeType(mime != null ? mime : guessMime(name));
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, SUBDIR + "/" + name);
            if (ua != null && ua.length() > 0) req.addRequestHeader("User-Agent", ua);
            activeId = dm.enqueue(req);
            activeName = name;
            showBottom("جارٍ التنزيل: " + name, 0, false);
            poll();
        } catch (Exception e) {
            toast("مش قادر أبدأ التنزيل: " + e.getMessage());
        }
    }

    private String guessMime(String name) {
        String n = name.toLowerCase(Locale.US);
        if (n.endsWith(".apk")) return APK_MIME;
        if (n.endsWith(".exe") || n.endsWith(".msi")) return "application/octet-stream";
        if (n.endsWith(".zip")) return "application/zip";
        if (n.endsWith(".pdf")) return "application/pdf";
        return "application/octet-stream";
    }

    private void showBottom(String text, int progress, boolean install) {
        bottom.setVisibility(View.VISIBLE);
        barText.setText(text);
        bar.setProgress(progress);
        bar.setVisibility(progress >= 100 ? View.GONE : View.VISIBLE);
        installBtn.setVisibility(install ? View.VISIBLE : View.GONE);
    }

    private void poll() {
        if (activeId < 0) return;
        ui.postDelayed(new Runnable() {
            public void run() {
                DownloadManager.Query q = new DownloadManager.Query().setFilterById(activeId);
                Cursor c = null;
                try {
                    c = dm.query(q);
                    if (c != null && c.moveToFirst()) {
                        int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                        long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                        int pct = total > 0 ? (int) (done * 100 / total) : 0;
                        if (status == DownloadManager.STATUS_SUCCESSFUL) {
                            activeId = -1L;
                            toast("تم تنزيل " + activeName);
                            showBottom("تم التنزيل: " + activeName, 100,
                                    activeName.toLowerCase(Locale.US).endsWith(".apk"));
                            return;
                        }
                        if (status == DownloadManager.STATUS_FAILED) {
                            int reason = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                            activeId = -1L;
                            showBottom("التنزيل فشل (" + reason + ")", 0, false);
                            toast("التنزيل فشل — جرّب تاني");
                            return;
                        }
                        showBottom("جارٍ التنزيل: " + activeName + " — " + pct + "%", pct, false);
                    }
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.close();
                }
                ui.postDelayed(this, 600);
            }
        }, 600);
    }

    /* ============================ التثبيت ============================ */
    private void doInstall(String name) {
        if (name == null || name.length() == 0) return;
        final String n = safeName(name);
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(this)
                    .setTitle("السماح بالتثبيت")
                    .setMessage("عشان تثبت التطبيق، لازم تسمح لتطبيقاتي إنها تثبت تطبيقات على الجهاز. " +
                            "هحوّلك للإعدادات، فعّل «السماح من هذا المصدر» وبعدها ارجع واضغط تثبيت تاني.")
                    .setPositiveButton("افتح الإعدادات", new DialogInterface.OnClickListener() {
                        public void onClick(DialogInterface d, int w) {
                            try {
                                Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + getPackageName()));
                                startActivity(i);
                            } catch (Exception e) {
                                toast("افتح الإعدادات › التطبيقات › تطبيقاتي › تثبيت تطبيقات غير معروفة");
                            }
                        }
                    })
                    .setNegativeButton("بعدين", null)
                    .show();
            return;
        }
        Uri direct = findDownloadedUri(n);
        if (direct != null && tryInstall(direct)) return;
        File copy = copyToCache(n);
        if (copy != null && tryInstall(ApkProvider.uriFor(copy.getName()))) return;
        toast("مش لاقي الملف في التنزيلات — نزّله تاني");
    }

    private boolean tryInstall(Uri uri) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, APK_MIME);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException e) {
            toast("مفيش مثبت تطبيقات على الجهاز");
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** بيرجع Uri الملف من مدير التنزيلات (أندرويد ١٠+). */
    private Uri findDownloadedUri(String name) {
        if (Build.VERSION.SDK_INT < 29) return null;
        Cursor c = null;
        try {
            Uri col = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            String[] proj = {MediaStore.Downloads._ID, MediaStore.Downloads.DISPLAY_NAME};
            String sel = MediaStore.Downloads.DISPLAY_NAME + "=?";
            c = getContentResolver().query(col, proj, sel, new String[]{name},
                    MediaStore.Downloads.DATE_ADDED + " DESC");
            if (c != null && c.moveToFirst()) {
                long id = c.getLong(0);
                return ContentUris.withAppendedId(col, id);
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        return null;
    }

    private File plainFile(String name) {
        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), SUBDIR);
        return new File(dir, name);
    }

    /** نسخة في الكاش عشان مزوّد الملفات الصغير يفتح شاشة التثبيت. */
    private File copyToCache(String name) {
        File out = new File(getCacheDir(), name);
        InputStream in = null;
        OutputStream os = null;
        try {
            Uri uri = findDownloadedUri(name);
            if (uri != null) {
                in = getContentResolver().openInputStream(uri);
            } else {
                File src = plainFile(name);
                if (!src.exists()) return null;
                in = new java.io.FileInputStream(src);
            }
            if (in == null) return null;
            os = new FileOutputStream(out);
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            os.flush();
            return out;
        } catch (Exception e) {
            return null;
        } finally {
            try { if (in != null) in.close(); } catch (Exception ignored) { }
            try { if (os != null) os.close(); } catch (Exception ignored) { }
        }
    }

    /* ============================ الرجوع ============================ */
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBackPress < 2200) {
            super.onBackPressed();
        } else {
            lastBackPress = now;
            toast("اضغط رجوع مرة أخرى للخروج");
        }
    }

    private void openOffline() {
        if (offlineShown) return;
        offlineShown = true;
        web.loadUrl("file:///android_asset/index.html");
        toast("مفيش نت — دي آخر قائمة محفوظة");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }
}
