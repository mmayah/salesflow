package com.khazna.app;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.view.accessibility.AccessibilityEvent;

/** Watches which app comes to the front and puts the lock in front of protected ones. */
public class AppLockAccessibilityService extends AccessibilityService {

    private BroadcastReceiver screenReceiver;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        if (screenReceiver == null) {
            screenReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent != null && Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) {
                        LockState.lockAll();
                    }
                }
            };
            registerReceiver(screenReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence cs = event.getPackageName();
        if (cs == null) return;
        String pkg = cs.toString();
        if (pkg.isEmpty()) return;
        if (pkg.equals(getPackageName())) return;
        if (pkg.equals("com.android.systemui")) return;

        if (Prefs.isProtected(this, pkg)) {
            if (!LockState.isUnlocked(pkg) && !LockActivity.visible) {
                Intent i = new Intent(this, LockActivity.class);
                i.putExtra(LockActivity.EXTRA_PKG, pkg);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                try {
                    startActivity(i);
                } catch (Exception ignored) {
                    // some builds refuse a background start; the next window event retries
                }
            }
        } else if (Prefs.autoLock(this)) {
            LockState.lockAll();
        }
    }

    @Override
    public void onInterrupt() {
    }

    @Override
    public void onDestroy() {
        if (screenReceiver != null) {
            try {
                unregisterReceiver(screenReceiver);
            } catch (Exception ignored) {
            }
            screenReceiver = null;
        }
        super.onDestroy();
    }
}
