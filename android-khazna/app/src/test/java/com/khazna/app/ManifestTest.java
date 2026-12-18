package com.khazna.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;

import androidx.test.core.app.ApplicationProvider;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class ManifestTest {

    @Test
    public void declaresTheLockAndNotificationServices() throws Exception {
        Context context = ApplicationProvider.getApplicationContext();
        PackageManager pm = context.getPackageManager();
        PackageInfo info = pm.getPackageInfo(context.getPackageName(),
                PackageManager.GET_SERVICES | PackageManager.GET_ACTIVITIES);

        boolean accessibility = false;
        boolean notif = false;
        for (ServiceInfo s : info.services) {
            if (s.name.endsWith("AppLockAccessibilityService")) {
                accessibility = true;
                assertEquals("android.permission.BIND_ACCESSIBILITY_SERVICE", s.permission);
            }
            if (s.name.endsWith("NotifListener")) {
                notif = true;
                assertEquals("android.permission.BIND_NOTIFICATION_LISTENER_SERVICE", s.permission);
            }
        }
        assertTrue("accessibility service declared", accessibility);
        assertTrue("notification listener declared", notif);
        assertNotNull(info.activities);
        assertTrue(info.activities.length >= 4);
    }
}
