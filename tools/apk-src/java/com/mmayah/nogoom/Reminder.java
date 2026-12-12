package com.mmayah.nogoom;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/* تذكير المذاكرة اليومي: إشعار حقيقي على الموبايل، بوقت يختاره المستخدم، وبيفضل شغال بعد إعادة التشغيل */
public class Reminder {
    static final String PREFS = "nogoom_reminder";
    static final String CHANNEL = "nogoom_daily";
    static final int NOTIF_ID = 4201;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean enabled(Context c) { return prefs(c).getBoolean("on", false); }
    static int hour(Context c) { return prefs(c).getInt("h", 19); }
    static int minute(Context c) { return prefs(c).getInt("m", 0); }

    static void save(Context c, boolean on, int h, int m) {
        prefs(c).edit().putBoolean("on", on).putInt("h", h).putInt("m", m).apply();
    }

    static void setPlan(Context c, String json) {
        if (json == null) json = "{}";
        prefs(c).edit().putString("plan", json).apply();
    }

    /* نص إشعار النهاردة: بنجيب خطة اليوم من الخريطة اللي الصفحة بيبعتـها كل مرة تفتح */
    static String planToday(Context c) {
        String raw = prefs(c).getString("plan", "");
        String key = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        if (raw != null && raw.length() > 2) {
            try {
                JSONObject o = new JSONObject(raw);
                String t = o.optString(key, "");
                if (t != null && t.trim().length() > 0) return t;
            } catch (Throwable e) { }
        }
        return "افتح نجّوم وكمّل مرحلة النهاردة — كل يوم مرحلة صغيرة بتفرق.";
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(CHANNEL, "تذكير المذاكرة اليومي", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("إشعار يومي بخطة مذاكرة النهاردة");
            ch.setShowBadge(true);
            nm.createNotificationChannel(ch);
        } catch (Throwable t) { }
    }

    static boolean canNotify(Context c) {
        if (Build.VERSION.SDK_INT < 33) return true;
        try { return c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED; }
        catch (Throwable t) { return true; }
    }

    static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, ReminderReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, NOTIF_ID, i, flags);
    }

    static long nextFireMillis(int h, int m) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, h);
        cal.set(Calendar.MINUTE, m);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) cal.add(Calendar.DAY_OF_YEAR, 1);
        return cal.getTimeInMillis();
    }

    /* منبّه يومي: بنضبطه مرة، والمستقبِل بيعيد ضبطه بعد كل إشعار وكمان بعد إعادة تشغيل الموبايل */
    static void schedule(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = alarmIntent(c);
            am.cancel(pi);
            am.setRepeating(AlarmManager.RTC_WAKEUP, nextFireMillis(hour(c), minute(c)), AlarmManager.INTERVAL_DAY, pi);
        } catch (Throwable t) { }
    }

    static void cancel(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) am.cancel(alarmIntent(c));
        } catch (Throwable t) { }
    }

    static void show(Context c) {
        ensureChannel(c);
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            String text = planToday(c);
            Intent open = new Intent(c, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getActivity(c, NOTIF_ID + 1, open, flags);
            int icon = c.getApplicationInfo().icon;
            if (icon == 0) icon = android.R.drawable.ic_dialog_info;
            Notification.Builder b = (Build.VERSION.SDK_INT >= 26)
                ? new Notification.Builder(c, CHANNEL)
                : new Notification.Builder(c);
            b.setSmallIcon(icon)
             .setContentTitle("نجّوم — خطة النهاردة")
             .setContentText(text)
             .setStyle(new Notification.BigTextStyle().bigText(text))
             .setAutoCancel(true)
             .setContentIntent(pi);
            if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_DEFAULT);
            nm.notify(NOTIF_ID, b.build());
        } catch (Throwable t) { }
    }

    static String info(Context c) {
        String s = "{\"on\":" + enabled(c) + ",\"h\":" + hour(c) + ",\"m\":" + minute(c) +
            ",\"can\":" + canNotify(c) + ",\"next\":" + (enabled(c) ? nextFireMillis(hour(c), minute(c)) : 0) + "}";
        return s;
    }
}
