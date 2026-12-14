package com.gamapharm.clinic;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.ArrayList;

import androidx.webkit.WebViewAssetLoader;

import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView web;
    private boolean exitConfirmed = false;
    private ValueCallback<Uri[]> fileCallback = null;
    private static final int REQ_FILE = 4201;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // البرنامج بيتحمّل من أصل https داخلي (مش file://) عشان التخزين المحلي والتشفير يشتغلوا زي الموقع بالظبط
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);          // لازم لبعض منتقيات الملفات
        s.setAllowContentAccess(true);       // لازم عشان ملفات content:// ترجع للبرنامج
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);                 // حجم خط النظام مايكبرش الواجهة ويبوّظها
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        // السيرفر المحلي بيبقى http على شبكة العيادة، والبرنامج بيتحمّل من أصل https داخلي،
        // فمن غير ده المتصفح بيمنع أي طلب للسيرفر (mixed content).
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
        });

        // dialogs + الطباعة + حفظ الملفات
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView v, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                        .setPositiveButton("تمام", (d, w) -> result.confirm()).setCancelable(false).show();
                return true;
            }

            /* اختيار ملف/صورة من داخل البرنامج (لوجو العيادة، مرفقات الأشعة والتحاليل).
               من غير ده أي <input type="file"> مش بيعمل حاجة في WebView. */
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) { fileCallback.onReceiveValue(null); }
                fileCallback = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    String[] accept = params != null ? params.getAcceptTypes() : null;
                    String type = "*/*";
                    if (accept != null) {
                        for (String a : accept) {
                            if (a != null && a.trim().length() > 0 && !a.contains(",")) { type = a.trim(); break; }
                        }
                    }
                    i.setType(type);
                    if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                    startActivityForResult(Intent.createChooser(i, "اختار ملف"), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    Toast.makeText(MainActivity.this, "مفيش تطبيق بيفتح الملفات على الجهاز ده", Toast.LENGTH_LONG).show();
                    return false;
                }
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView v, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                        .setPositiveButton("أيوه", (d, w) -> result.confirm())
                        .setNegativeButton("إلغاء", (d, w) -> result.cancel()).setCancelable(false).show();
                return true;
            }
        });

        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
        setContentView(web);
    }

    /** جسر بسيط بين البرنامج وأندرويد: طباعة + حفظ ملف. */
    private class Bridge {
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                try {
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    String job = getString(R.string.app_name) + " — طباعة";
                    PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(job);
                    pm.print(job, adapter, new PrintAttributes.Builder()
                            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                            .build());
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "الطباعة مش متاحة على الجهاز ده", Toast.LENGTH_LONG).show();
                }
            });
        }

        /** حفظ ملف (نسخة احتياطية JSON) في مجلد التنزيلات. */
        @JavascriptInterface
        public void saveFile(String name, String base64) {
            runOnUiThread(() -> {
                try {
                    byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                    if (Build.VERSION.SDK_INT >= 29) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                        cv.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (uri == null) throw new Exception("no uri");
                        OutputStream os = getContentResolver().openOutputStream(uri);
                        os.write(bytes);
                        os.close();
                    } else {
                        java.io.File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                        java.io.File f = new java.io.File(dir, name);
                        java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                        fo.write(bytes);
                        fo.close();
                    }
                    Toast.makeText(MainActivity.this, "اتحفظ في التنزيلات: " + name, Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "مش قادر أحفظ الملف: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        /** فتح لينك برّه التطبيق (صفحة الانضمام QR مثلًا). */
        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                catch (Exception e) { Toast.makeText(MainActivity.this, "مش قادر أفتح اللينك", Toast.LENGTH_LONG).show(); }
            });
        }

        @JavascriptInterface
        public String info() {
            return Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")";
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_FILE) { super.onActivityResult(requestCode, resultCode, data); return; }
        if (fileCallback == null) return;
        Uri[] out = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                ArrayList<Uri> list = new ArrayList<>();
                for (int k = 0; k < n; k++) list.add(data.getClipData().getItemAt(k).getUri());
                out = list.toArray(new Uri[0]);
            } else if (data.getData() != null) {
                out = new Uri[]{ data.getData() };
            }
        }
        fileCallback.onReceiveValue(out);
        fileCallback = null;
    }

    // الرجوع: الأول يتنقل جوه البرنامج، ولما يوصل لأول صفحة يطلب تأكيد الخروج
    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        if (exitConfirmed) {
            finish();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("تأكيد الخروج")
                .setMessage("هل تريد الخروج من برنامج إدارة العيادة؟")
                .setPositiveButton("خروج", (d, w) -> {
                    exitConfirmed = true;
                    finish();
                })
                .setNegativeButton("رجوع للبرنامج", (d, w) -> d.cancel())
                .setCancelable(true)
                .show();
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            onBackPressed();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
