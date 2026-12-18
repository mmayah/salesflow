package com.khazna.app;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import java.util.concurrent.Executor;

/** The lock screen that stands in front of a protected app. */
public class LockActivity extends FragmentActivity implements View.OnClickListener {

    public static final String EXTRA_PKG = "pkg";
    public static volatile boolean visible = false;

    private String pkg;
    private TextView dots;
    private TextView error;
    private final StringBuilder entered = new StringBuilder();
    private boolean launching = false;
    private boolean prompting = false;

    private static final int[] KEYS = {
            R.id.k0, R.id.k1, R.id.k2, R.id.k3, R.id.k4, R.id.k5, R.id.k6, R.id.k7, R.id.k8, R.id.k9,
            R.id.kDel, R.id.kBio
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        pkg = getIntent().getStringExtra(EXTRA_PKG);
        if (pkg == null) {
            finish();
            return;
        }
        setContentView(R.layout.activity_lock);
        dots = (TextView) findViewById(R.id.dots);
        error = (TextView) findViewById(R.id.err);
        for (int id : KEYS) {
            View v = findViewById(id);
            if (v != null) v.setOnClickListener(this);
        }
        showAppInfo();
        render();
        findViewById(R.id.kBio).setVisibility(Prefs.biometric(this) ? View.VISIBLE : View.GONE);
        if (Prefs.biometric(this)) {
            dots.postDelayed(new Runnable() {
                @Override
                public void run() {
                    askBiometric();
                }
            }, 250);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String p = intent.getStringExtra(EXTRA_PKG);
        if (p != null) {
            pkg = p;
            entered.setLength(0);
            error.setVisibility(View.GONE);
            showAppInfo();
            render();
            if (Prefs.biometric(this)) askBiometric();
        }
    }

    private void showAppInfo() {
        ImageView icon = (ImageView) findViewById(R.id.appIcon);
        TextView name = (TextView) findViewById(R.id.appName);
        try {
            PackageManager pm = getPackageManager();
            icon.setImageDrawable(pm.getApplicationIcon(pkg));
            name.setText(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)));
        } catch (Exception e) {
            name.setText(R.string.lock_unknown_app);
        }
    }

    private void askBiometric() {
        if (prompting) return;
        BiometricManager bm = BiometricManager.from(this);
        if (bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                != BiometricManager.BIOMETRIC_SUCCESS) {
            return;
        }
        prompting = true;
        Executor exec = ContextCompat.getMainExecutor(this);
        BiometricPrompt prompt = new BiometricPrompt(this, exec, new BiometricPrompt.AuthenticationCallback() {
            @Override
            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                openApp();
            }

            @Override
            public void onAuthenticationFailed() {
                showError();
            }

            @Override
            public void onAuthenticationError(int errorCode, CharSequence errString) {
                prompting = false;
            }
        });
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(getString(R.string.lock_title))
                .setSubtitle(getString(R.string.lock_subtitle))
                .setNegativeButtonText(getString(R.string.lock_use_pin))
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                .build();
        prompt.authenticate(info);
    }

    @Override
    public void onClick(View v) {
        int id = v.getId();
        if (id == R.id.kBio) {
            askBiometric();
            return;
        }
        if (id == R.id.kDel) {
            if (entered.length() > 0) entered.deleteCharAt(entered.length() - 1);
            error.setVisibility(View.GONE);
            render();
            return;
        }
        Button b = (Button) v;
        if (entered.length() >= 8) return;
        entered.append(b.getText().toString());
        render();
        if (entered.length() == Prefs.pinLength(this)) {
            if (Prefs.checkPin(this, entered.toString())) {
                openApp();
            } else {
                entered.setLength(0);
                showError();
                render();
            }
        }
    }

    private void showError() {
        error.setVisibility(View.VISIBLE);
    }

    private void render() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < entered.length(); i++) sb.append("\u25cf ");
        dots.setText(sb.toString());
    }

    private void openApp() {
        launching = true;
        LockState.unlock(pkg);
        Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
        if (i != null) {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        }
        finish();
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        prompting = false;
    }

    @Override
    protected void onPause() {
        super.onPause();
        visible = false;
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!launching && Prefs.autoLock(this)) LockState.lockAll();
    }

    @Override
    public void onBackPressed() {
        // the lock stays until the right code or fingerprint comes in
    }
}
