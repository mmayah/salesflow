package com.khazna.app;

/** Which app (if any) is open and already unlocked. Reset on screen off or app switch. */
public final class LockState {

    private static volatile String unlockedPkg = null;

    private LockState() {}

    public static void unlock(String pkg) {
        unlockedPkg = pkg;
    }

    public static boolean isUnlocked(String pkg) {
        return pkg != null && pkg.equals(unlockedPkg);
    }

    public static void lockAll() {
        unlockedPkg = null;
    }
}
