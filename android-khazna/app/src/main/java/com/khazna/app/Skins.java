package com.khazna.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;

/** The disguise: one launcher alias per look, exactly one enabled. */
public final class Skins {

    public static final String NOTES = "notes";
    public static final String CALC = "calc";
    public static final String WEATHER = "weather";
    public static final String CALENDAR = "calendar";

    public static final String[] KEYS = {NOTES, CALC, WEATHER, CALENDAR};
    private static final String[] ALIASES = {".SkinNotes", ".SkinCalc", ".SkinWeather", ".SkinCalendar"};

    private Skins() {}

    public static int labelRes(String key) {
        if (CALC.equals(key)) return R.string.skin_calc;
        if (WEATHER.equals(key)) return R.string.skin_weather;
        if (CALENDAR.equals(key)) return R.string.skin_calendar;
        return R.string.skin_notes;
    }

    public static int iconRes(String key) {
        if (CALC.equals(key)) return R.mipmap.ic_calc;
        if (WEATHER.equals(key)) return R.mipmap.ic_weather;
        if (CALENDAR.equals(key)) return R.mipmap.ic_calendar;
        return R.mipmap.ic_notes;
    }

    public static void apply(Context c, String key) {
        PackageManager pm = c.getPackageManager();
        String pkg = c.getPackageName();
        for (int i = 0; i < KEYS.length; i++) {
            int state = KEYS[i].equals(key)
                    ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                    : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            try {
                pm.setComponentEnabledSetting(new ComponentName(pkg, pkg + ALIASES[i]), state,
                        PackageManager.DONT_KILL_APP);
            } catch (Exception ignored) {
            }
        }
        Prefs.setSkin(c, key);
    }

    /** Keeps at least the chosen look on the launcher (self-heal). */
    public static void ensure(Context c) {
        String key = Prefs.skin(c);
        PackageManager pm = c.getPackageManager();
        String pkg = c.getPackageName();
        for (int i = 0; i < KEYS.length; i++) {
            if (!KEYS[i].equals(key)) continue;
            ComponentName cn = new ComponentName(pkg, pkg + ALIASES[i]);
            if (pm.getComponentEnabledSetting(cn) != PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                try {
                    pm.setComponentEnabledSetting(cn, PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                            PackageManager.DONT_KILL_APP);
                } catch (Exception ignored) {
                }
            }
        }
    }
}
