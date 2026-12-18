package com.khazna.app;

import android.content.Context;
import android.content.SharedPreferences;

import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;

/** Everything the app remembers lives here. */
public final class Prefs {

    private static final String FILE = "khazna";
    private static final String K_PIN = "pin_hash";
    private static final String K_BIO = "biometric";
    private static final String K_AUTO = "auto_lock";
    private static final String K_APPS = "protected_apps";
    private static final String K_PINLEN = "pin_len";
    private static final String K_SKIN = "skin";

    public static final String DEFAULT_PIN = "1234";

    private Prefs() {}

    public static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    public static String hash(String pin) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] d = md.digest(("khazna|" + pin).getBytes("UTF-8"));
            StringBuilder sb = new StringBuilder(d.length * 2);
            for (byte b : d) {
                String h = Integer.toHexString(b & 0xff);
                if (h.length() == 1) sb.append('0');
                sb.append(h);
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    public static void setPin(Context c, String pin) {
        sp(c).edit().putString(K_PIN, hash(pin)).putInt(K_PINLEN, pin.length()).apply();
    }

    public static String skin(Context c) {
        String s = sp(c).getString(K_SKIN, Skins.NOTES);
        return s == null ? Skins.NOTES : s;
    }

    public static void setSkin(Context c, String skin) {
        sp(c).edit().putString(K_SKIN, skin).apply();
    }

    public static int pinLength(Context c) {
        return sp(c).getInt(K_PINLEN, 4);
    }

    public static boolean checkPin(Context c, String pin) {
        if (pin == null) return false;
        String stored = sp(c).getString(K_PIN, null);
        if (stored == null) return DEFAULT_PIN.equals(pin);
        return stored.equals(hash(pin));
    }

    public static boolean biometric(Context c) {
        return sp(c).getBoolean(K_BIO, true);
    }

    public static void setBiometric(Context c, boolean on) {
        sp(c).edit().putBoolean(K_BIO, on).apply();
    }

    public static boolean autoLock(Context c) {
        return sp(c).getBoolean(K_AUTO, true);
    }

    public static void setAutoLock(Context c, boolean on) {
        sp(c).edit().putBoolean(K_AUTO, on).apply();
    }

    public static Set<String> protectedApps(Context c) {
        Set<String> saved = sp(c).getStringSet(K_APPS, null);
        return saved == null ? new HashSet<String>() : new HashSet<String>(saved);
    }

    public static void setProtectedApps(Context c, Set<String> apps) {
        sp(c).edit().putStringSet(K_APPS, new HashSet<String>(apps)).apply();
    }

    public static boolean isProtected(Context c, String pkg) {
        return pkg != null && sp(c).getStringSet(K_APPS, null) != null
                && sp(c).getStringSet(K_APPS, null).contains(pkg);
    }
}
