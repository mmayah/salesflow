package com.mmayah.nogoom;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.RenderProcessGoneDetail;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;

public class MainActivity extends Activity {
    private static final int REQ_GALLERY = 3001;
    private static final int REQ_CAMERA = 3002;
    private static final int REQ_PERM_MEDIA = 3003;
    private static final int REQ_PERM_NOTIF = 3004;

    private WebView web;
    private volatile boolean ready = false;
    private boolean everReady = false;
    private int watchdogRuns = 0;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraUri;
    private boolean pendingCamera = false;
    private final Handler ui = new Handler(Looper.getMainLooper());

    /* ================== الجسر بين الصفحة والموبايل ================== */
    public class Bridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(new Runnable() { public void run() { doPrint(); } });
        }
        /* ---------- تحديث التطبيق من جوه البرنامج ---------- */
        @JavascriptInterface
        public void installUpdate(final String url, final String fileName) {
            if (url == null || !url.startsWith("https://")) { showToast("لينك التحديث غير صالح"); return; }
            final String name = (fileName == null || fileName.length() == 0) ? "nogoom-update.apk" : fileName.replaceAll("[^A-Za-z0-9._-]", "_");
            new Thread(new Runnable() { public void run() {
                java.io.InputStream in = null;
                java.io.FileOutputStream out = null;
                java.net.HttpURLConnection c = null;
                try {
                    java.net.URL u = new java.net.URL(url);
                    c = (java.net.HttpURLConnection) u.openConnection();
                    c.setInstanceFollowRedirects(true);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    c.connect();
                    int code = c.getResponseCode();
                    if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
                    File apk = new File(getCacheDir(), name);
                    in = c.getInputStream();
                    out = new FileOutputStream(apk);
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    out.flush();
                    out.close(); out = null;
                    in.close(); in = null;
                    final File ready = apk;
                    runOnUiThread(new Runnable() { public void run() { startInstall(ready); } });
                } catch (final Exception e) {
                    showToast("فشل تنزيل التحديث — اتأكد من الإنترنت وحاول تاني");
                } finally {
                    try { if (out != null) out.close(); } catch (Throwable t) {}
                    try { if (in != null) in.close(); } catch (Throwable t) {}
                    try { if (c != null) c.disconnect(); } catch (Throwable t) {}
                }
            } }).start();
        }

        @JavascriptInterface
        public boolean canInstall() {
            try {
                if (Build.VERSION.SDK_INT >= 26) return getPackageManager().canRequestPackageInstalls();
                return true;
            } catch (Throwable t) { return true; }
        }

        @JavascriptInterface
        public void openInstallPermission() {
            try {
                if (Build.VERSION.SDK_INT >= 26) {
                    Intent i = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                }
            } catch (Throwable t) {}
        }

        @JavascriptInterface
        public String appVersion() {
            try {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                return pi.versionName == null ? "" : pi.versionName;
            } catch (Throwable t) { return ""; }
        }
        /* الصفحة بتقول لنا إنها فتحت فعلًا */
        @JavascriptInterface
        public void ready() { ready = true; everReady = true; }

        /* ---------- الإشعارات والتذكير ---------- */
        @JavascriptInterface
        public String notifyState() {
            if (Build.VERSION.SDK_INT < 33) return "granted";
            return Reminder.canNotify(MainActivity.this) ? "granted" : "ask";
        }
        @JavascriptInterface
        public void askNotify() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= 33 && !Reminder.canNotify(MainActivity.this)) {
                            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, REQ_PERM_NOTIF);
                        }
                    } catch (Throwable t) { }
                }
            });
        }
        @JavascriptInterface
        public void setPlan(String json) { Reminder.setPlan(MainActivity.this, json); }
        @JavascriptInterface
        public String setReminder(int h, int m) {
            Reminder.save(MainActivity.this, true, h, m);
            Reminder.ensureChannel(MainActivity.this);
            if (Build.VERSION.SDK_INT >= 33 && !Reminder.canNotify(MainActivity.this)) askNotify();
            Reminder.schedule(MainActivity.this);
            return Reminder.info(MainActivity.this);
        }
        @JavascriptInterface
        public String clearReminder() {
            Reminder.save(MainActivity.this, false, Reminder.hour(MainActivity.this), Reminder.minute(MainActivity.this));
            Reminder.cancel(MainActivity.this);
            return Reminder.info(MainActivity.this);
        }
        @JavascriptInterface
        public String reminderInfo() { return Reminder.info(MainActivity.this); }
        @JavascriptInterface
        public void notifyTest() {
            runOnUiThread(new Runnable() { public void run() { Reminder.show(MainActivity.this); } });
        }

        /* ---------- نسخة احتياطية كملف في التنزيلات ---------- */
        @JavascriptInterface
        public String saveBackup(String name, String data) {
            if (name == null || name.length() == 0) name = "nogoom-backup.json";
            if (data == null) data = "";
            try {
                byte[] bytes = data.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u != null) {
                        OutputStream os = getContentResolver().openOutputStream(u);
                        if (os != null) { os.write(bytes); os.close(); return "التنزيلات/" + name; }
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (dir != null) {
                        if (!dir.exists()) dir.mkdirs();
                        File f = new File(dir, name);
                        FileOutputStream fo = new FileOutputStream(f);
                        fo.write(bytes); fo.close();
                        return f.getAbsolutePath();
                    }
                }
            } catch (Throwable t) { }
            try {
                File dir = getExternalFilesDir(null);
                if (dir == null) dir = getFilesDir();
                File f = new File(dir, name);
                FileOutputStream fo = new FileOutputStream(f);
                fo.write(data.getBytes("UTF-8")); fo.close();
                return f.getAbsolutePath();
            } catch (Throwable t) { }
            return "";
        }
    }

    private boolean hasPerm(String p) {
        try {
            if (Build.VERSION.SDK_INT < 23) return true;
            return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) { return true; }
    }

    /* ================== اختيار الصورة (كاميرا/معرض) ================== */
    private String[] pendingPerms(boolean camera) {
        ArrayList<String> out = new ArrayList<String>();
        if (Build.VERSION.SDK_INT < 23) return new String[0];
        if (camera && !hasPerm(Manifest.permission.CAMERA)) out.add(Manifest.permission.CAMERA);
        if (Build.VERSION.SDK_INT >= 33) {
            if (!hasPerm(Manifest.permission.READ_MEDIA_IMAGES)) out.add(Manifest.permission.READ_MEDIA_IMAGES);
        } else {
            if (!hasPerm(Manifest.permission.READ_EXTERNAL_STORAGE)) out.add(Manifest.permission.READ_EXTERNAL_STORAGE);
        }
        return out.toArray(new String[out.size()]);
    }

    private void startChooser(boolean camera) {
        pendingCamera = camera;
        String[] need = pendingPerms(camera);
        if (need.length > 0 && Build.VERSION.SDK_INT >= 23) {
            try { requestPermissions(need, REQ_PERM_MEDIA); return; }
            catch (Throwable t) { }
        }
        launchChooser(camera && hasPerm(Manifest.permission.CAMERA));
    }

    private void launchChooser(boolean camera) {
        if (camera) {
            try {
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, "nogoom_" + System.currentTimeMillis() + ".jpg");
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                Uri out = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (out != null) {
                    cameraUri = out;
                    cam.putExtra(MediaStore.EXTRA_OUTPUT, out);
                    cam.putExtra("outputFormat", "JPEG");
                    cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
                startActivityForResult(cam, REQ_CAMERA);
                return;
            } catch (Throwable t) {
                try { Toast.makeText(getApplicationContext(), "مش قادر أفتح الكاميرا — هفتح المعرض", Toast.LENGTH_SHORT).show(); } catch (Throwable t2) { }
            }
        }
        try {
            Intent g = new Intent(Intent.ACTION_GET_CONTENT);
            g.addCategory(Intent.CATEGORY_OPENABLE);
            g.setType("image/*");
            g.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(g, REQ_GALLERY);
        } catch (Throwable t) {
            deliver(null);
        }
    }

    private void deliver(Uri[] uris) {
        ValueCallback<Uri[]> cb = fileCb;
        fileCb = null;
        if (cb != null) {
            try { cb.onReceiveValue(uris); } catch (Throwable t) { }
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_GALLERY) {
            Uri u = null;
            if (res == RESULT_OK && data != null) {
                u = data.getData();
                if (u == null && data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                    u = data.getClipData().getItemAt(0).getUri();
                }
            }
            deliver(u == null ? null : new Uri[] { u });
            return;
        }
        if (req == REQ_CAMERA) {
            Uri u = null;
            if (res == RESULT_OK) {
                if (data != null && data.getData() != null) u = data.getData();
                else u = cameraUri;
            }
            deliver(u == null ? null : new Uri[] { u });
            cameraUri = null;
        }
    }

    @Override
    private void showToast(final String msg) {
        runOnUiThread(new Runnable() { public void run() {
            try { Toast.makeText(getApplicationContext(), msg, Toast.LENGTH_LONG).show(); } catch (Throwable t) {}
        } });
    }

    private void startInstall(File apk) {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                showToast("اسمح لنجّوم بتثبيت التطبيقات، وبعدها اضغط «تحقق من التحديث» تاني");
                Intent s = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(s);
                return;
            }
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(ApkProvider.uriFor(apk.getName()), "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable t) {
            showToast("تعذّر فتح شاشة التثبيت — نزّل النسخة الجديدة من صفحة التحديثات");
        }
    }

    public void onRequestPermissionsResult(int req, String[] perms, int[] results) {
        super.onRequestPermissionsResult(req, perms, results);
        if (req == REQ_PERM_MEDIA) {
            launchChooser(pendingCamera && hasPerm(Manifest.permission.CAMERA));
        }
    }

    /* ================== الطباعة ================== */
    private void doPrint() {
        if (web == null) return;
        try {
            PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
            PrintDocumentAdapter adapter = web.createPrintDocumentAdapter("nogoom-cert");
            pm.print("نجوم المذاكرة - شهادة", adapter, new PrintAttributes.Builder().build());
        } catch (Throwable t) {
            try {
                PrintManager pm2 = (PrintManager) getSystemService(PRINT_SERVICE);
                pm2.print("نجوم المذاكرة - شهادة", web.createPrintDocumentAdapter(), new PrintAttributes.Builder().build());
            } catch (Throwable t2) { }
        }
    }

    /* ================== الويب فيو ================== */
    private void buildWeb() {
        ready = false;
        watchdogRuns = 0;
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#EEF1FB"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        try { s.setAllowFileAccessFromFileURLs(true); } catch (Throwable t) { }
        try { s.setAllowUniversalAccessFromFileURLs(true); } catch (Throwable t) { }
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                /* كروم قتل عملية العرض: منسيبش شاشة ميتة، بنعيد بناء الصفحة — من غير أي مسح للبيانات */
                try { ViewGroup parent = (ViewGroup) view.getParent(); if (parent != null) parent.removeView(view); } catch (Throwable t) { }
                try { web.destroy(); } catch (Throwable t) { }
                web = null;
                buildWeb();
                setContentView(web);
                return true;
            }
            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                /* مفيش أي مسح — إعادة تحميل بس */
                ui.postDelayed(new Runnable() { public void run() { reloadPage(); } }, 800);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) { try { fileCb.onReceiveValue(null); } catch (Throwable t) { } }
                fileCb = cb;
                boolean wantCam = false;
                try { wantCam = params != null && params.isCaptureEnabled(); } catch (Throwable t) { }
                startChooser(wantCam);
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        if (Build.VERSION.SDK_INT >= 19) WebView.setWebContentsDebuggingEnabled(false);
        web.loadUrl("file:///android_asset/index.html");
    }

    /* إعادة تحميل بس — عمرنا ما بنمسح بيانات التلميذ */
    private void reloadPage() {
        try {
            if (web != null) web.loadUrl("file:///android_asset/index.html");
        } catch (Throwable t) { }
    }

    private void showRetry() {
        try {
            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setGravity(Gravity.CENTER);
            box.setBackgroundColor(Color.parseColor("#EEF1FB"));
            TextView tv = new TextView(this);
            tv.setText("الصفحة ما فتحتش. دوس حاول تاني.");
            tv.setTextColor(Color.parseColor("#2B3350"));
            tv.setGravity(Gravity.CENTER);
            tv.setPadding(40, 40, 40, 24);
            Button b = new Button(this);
            b.setText("حاول تاني");
            b.setOnClickListener(new View.OnClickListener() {
                public void onClick(View v) {
                    buildWeb();
                    setContentView(web);
                }
            });
            box.addView(tv);
            box.addView(b);
            setContentView(box);
        } catch (Throwable t) { }
    }

    /* لو الصفحة ما قالتش إنها فتحت: إعادة تحميل مرة واحدة، وبعدها زرار محاولة — بدون مسح */
    private void armWatchdog() {
        ui.postDelayed(new Runnable() {
            public void run() {
                if (ready || everReady) return;
                watchdogRuns++;
                if (watchdogRuns == 1) {
                    /* إعادة تحميل صامتة: مفيش أي رسالة ومفيش أي لمس للبيانات */
                    reloadPage();
                    ui.postDelayed(new Runnable() {
                        public void run() { if (!ready && !everReady) showRetry(); }
                    }, 15000);
                } else {
                    showRetry();
                }
            }
        }, 20000);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try { Reminder.ensureChannel(this); } catch (Throwable t) { }
        buildWeb();
        setContentView(web);
        armWatchdog();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        /* مفيش أي مؤقّت هنا: الرجوع من الكاميرا أو من قفل الشاشة مش سبب لإعادة التحميل ولا للمسح */
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.App && App.apkBack) ? App.apkBack() : 'exit'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String value) {
                if (value == null || value.contains("exit")) { finish(); }
            }
        });
    }
}
