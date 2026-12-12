package com.mmayah.nogoom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/* بعد إعادة تشغيل الموبايل أو تحديث التطبيق: المنبّه اليومي بيرجع زي ما هو */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try {
            if (Reminder.enabled(c)) {
                Reminder.ensureChannel(c);
                Reminder.schedule(c);
            }
        } catch (Throwable t) { }
    }
}
