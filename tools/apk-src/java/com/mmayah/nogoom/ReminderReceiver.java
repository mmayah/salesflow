package com.mmayah.nogoom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try { Reminder.show(c); } catch (Throwable t) { }
        try { if (Reminder.enabled(c)) Reminder.schedule(c); } catch (Throwable t) { }
    }
}
