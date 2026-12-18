package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.view.View.MeasureSpec;

import androidx.test.core.app.ApplicationProvider;
import android.content.Context;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

import java.io.FileOutputStream;
import java.util.HashSet;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 34, qualifiers = "w411dp-h891dp-xxhdpi")
public class ScreenshotTest {

    private Context context;

    @Before
    public void setUp() {
        context = ApplicationProvider.getApplicationContext();
        Prefs.setPin(context, "1234");
        Prefs.setBiometric(context, true);
        HashSet<String> apps = new HashSet<String>();
        apps.add(context.getPackageName());
        apps.add("com.android.chrome");
        Prefs.setProtectedApps(context, apps);
    }

    private void shoot(Activity a, String name) throws Exception {
        View root = a.getWindow().getDecorView();
        int w = 1080, h = 2340;
        root.measure(MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY));
        root.layout(0, 0, w, h);
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        root.draw(canvas);
        FileOutputStream out = new FileOutputStream("/tmp/shot-" + name + ".png");
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out);
        out.close();
    }

    @Test
    public void calculator() throws Exception {
        try (ActivityController<CalculatorActivity> c = Robolectric.buildActivity(CalculatorActivity.class).setup()) {
            for (int id : new int[]{R.id.k1, R.id.k2, R.id.kPlus, R.id.k4, R.id.k0}) {
                c.get().findViewById(id).performClick();
            }
            shoot(c.get(), "calc");
        }
    }

    @Test
    public void vault() throws Exception {
        try (ActivityController<VaultActivity> c = Robolectric.buildActivity(VaultActivity.class).setup()) {
            shoot(c.get(), "vault");
        }
    }

    @Test
    public void vaultEmpty() throws Exception {
        Prefs.setProtectedApps(context, new HashSet<String>());
        try (ActivityController<VaultActivity> c = Robolectric.buildActivity(VaultActivity.class).setup()) {
            shoot(c.get(), "vault-empty");
        }
    }

    @Test
    public void settings() throws Exception {
        try (ActivityController<SettingsActivity> c = Robolectric.buildActivity(SettingsActivity.class).setup()) {
            shoot(c.get(), "settings");
        }
    }

    @Test
    public void lock() throws Exception {
        Intent i = new Intent(context, LockActivity.class).putExtra(LockActivity.EXTRA_PKG, context.getPackageName());
        try (ActivityController<LockActivity> c = Robolectric.buildActivity(LockActivity.class, i).setup()) {
            c.get().findViewById(R.id.k1).performClick();
            c.get().findViewById(R.id.k2).performClick();
            shoot(c.get(), "lock");
        }
    }
}
