package com.khazna.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.widget.EditText;
import android.widget.GridLayout;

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
public class SkinsTest {

    private Context ctx;

    @Before
    public void setUp() {
        ctx = ApplicationProvider.getApplicationContext();
        Prefs.setPin(ctx, "1234");
        Prefs.setBiometric(ctx, false);
    }

    @Test
    public void notesIsTheDefaultLook() {
        assertEquals(Skins.NOTES, Prefs.skin(ctx));
    }

    @Test
    public void switchingKeepsExactlyOneLauncherEntry() {
        Skins.apply(ctx, Skins.WEATHER);
        PackageManager pm = ctx.getPackageManager();
        String pkg = ctx.getPackageName();
        assertEquals(Skins.WEATHER, Prefs.skin(ctx));
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                pm.getComponentEnabledSetting(new ComponentName(pkg, pkg + ".SkinWeather")));
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                pm.getComponentEnabledSetting(new ComponentName(pkg, pkg + ".SkinNotes")));
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                pm.getComponentEnabledSetting(new ComponentName(pkg, pkg + ".SkinCalc")));
    }

    @Test
    public void notesSearchOpensTheVault() {
        try (ActivityController<NotesActivity> c = Robolectric.buildActivity(NotesActivity.class).setup()) {
            EditText search = c.get().findViewById(R.id.search);
            assertNotNull(search);
            search.setText("1234");
            Intent next = Shadows.shadowOf(c.get()).getNextStartedActivity();
            assertNotNull("secret code in search opens the vault", next);
            assertEquals(VaultActivity.class.getName(), next.getComponent().getClassName());
        }
    }

    @Test
    public void calendarTripleTapOpensTheVault() {
        try (ActivityController<CalendarActivity> c = Robolectric.buildActivity(CalendarActivity.class).setup()) {
            GridLayout grid = c.get().findViewById(R.id.grid);
            assertTrue(grid.getChildCount() > 20);
            int cell = grid.getChildCount() - 1;
            grid.getChildAt(cell).performClick();
            grid.getChildAt(cell).performClick();
            assertEquals(null, Shadows.shadowOf(c.get()).getNextStartedActivity());
            grid.getChildAt(cell).performClick();
            Intent next = Shadows.shadowOf(c.get()).getNextStartedActivity();
            assertNotNull("third tap on the same day opens the vault", next);
            assertEquals(VaultActivity.class.getName(), next.getComponent().getClassName());
        }
    }

    @Test
    public void weatherTripleTapOpensTheVault() {
        try (ActivityController<WeatherActivity> c = Robolectric.buildActivity(WeatherActivity.class).setup()) {
            c.get().findViewById(R.id.temp).performClick();
            c.get().findViewById(R.id.temp).performClick();
            c.get().findViewById(R.id.temp).performClick();
            Intent next = Shadows.shadowOf(c.get()).getNextStartedActivity();
            assertNotNull(next);
            assertEquals(VaultActivity.class.getName(), next.getComponent().getClassName());
        }
    }
}
