package com.khazna.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.widget.TextView;

import androidx.test.core.app.ApplicationProvider;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.Shadows;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class ScreenFlowTest {

    private Context context;

    @Before
    public void setUp() {
        context = ApplicationProvider.getApplicationContext();
        Prefs.setPin(context, "1234");
        Prefs.setBiometric(context, false);
    }

    private void tap(ActivityController<?> c, int... ids) {
        for (int id : ids) {
            c.get().findViewById(id).performClick();
        }
    }

    @Test
    public void calculatorOpensAndComputes() {
        try (ActivityController<CalculatorActivity> c = Robolectric.buildActivity(CalculatorActivity.class).setup()) {
            TextView display = c.get().findViewById(R.id.display);
            assertNotNull(display);
            tap(c, R.id.k2, R.id.kPlus, R.id.k3, R.id.kEq);
            assertEquals("5", display.getText().toString());
        }
    }

    @Test
    public void secretCodeOpensTheVault() {
        try (ActivityController<CalculatorActivity> c = Robolectric.buildActivity(CalculatorActivity.class).setup()) {
            tap(c, R.id.k1, R.id.k2, R.id.k3, R.id.k4, R.id.kEq);
            Intent next = Shadows.shadowOf(c.get()).getNextStartedActivity();
            assertNotNull(next);
            assertEquals(VaultActivity.class.getName(), next.getComponent().getClassName());
            // the secret code must not be evaluated and shown as a result
            TextView shown = c.get().findViewById(R.id.display);
            assertEquals("1234", shown.getText().toString());
        }
    }

    @Test
    public void wrongCodeStaysInTheCalculator() {
        try (ActivityController<CalculatorActivity> c = Robolectric.buildActivity(CalculatorActivity.class).setup()) {
            tap(c, R.id.k9, R.id.k9, R.id.k9, R.id.k9, R.id.kEq);
            assertNull(Shadows.shadowOf(c.get()).getNextStartedActivity());
        }
    }

    @Test
    public void lockScreenOnlyUnlocksWithTheRightPin() {
        String pkg = "com.example.secretapp";
        Intent intent = new Intent(context, LockActivity.class).putExtra(LockActivity.EXTRA_PKG, pkg);
        try (ActivityController<LockActivity> c = Robolectric.buildActivity(LockActivity.class, intent).setup()) {
            LockState.lockAll();
            tap(c, R.id.k1, R.id.k1, R.id.k1, R.id.k1);
            assertFalse("wrong pin must not unlock", LockState.isUnlocked(pkg));
            tap(c, R.id.k1, R.id.k2, R.id.k3, R.id.k4);
            assertTrue("right pin unlocks", LockState.isUnlocked(pkg));
        }
    }

    @Test
    public void vaultOpensAndSettingsInflate() {
        Prefs.setProtectedApps(context, new java.util.HashSet<String>());
        try (ActivityController<VaultActivity> v = Robolectric.buildActivity(VaultActivity.class).setup()) {
            assertNotNull(v.get().findViewById(R.id.list));
            assertNotNull(v.get().findViewById(R.id.btnSettings));
        }
        try (ActivityController<SettingsActivity> s = Robolectric.buildActivity(SettingsActivity.class).setup()) {
            assertNotNull(s.get().findViewById(R.id.swBio));
            assertNotNull(s.get().findViewById(R.id.rowApps));
            assertNotNull(s.get().findViewById(R.id.versionText));
        }
        try (ActivityController<AppPickerActivity> p = Robolectric.buildActivity(AppPickerActivity.class).setup()) {
            assertNotNull(p.get().findViewById(R.id.list));
        }
    }
}
