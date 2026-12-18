package com.khazna.app;

import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** Wipes notifications of protected apps the moment they arrive. */
public class NotifListener extends NotificationListenerService {

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        if (Prefs.isProtected(this, pkg)) {
            try {
                cancelNotification(sbn.getKey());
            } catch (Exception ignored) {
                // listener revoked mid-flight: nothing to do
            }
        }
    }
}
