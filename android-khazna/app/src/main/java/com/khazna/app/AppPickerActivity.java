package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.CheckBox;
import android.widget.ImageView;
import android.widget.ListView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Pick which installed apps get locked. */
public class AppPickerActivity extends Activity {

    private final List<AppEntry> apps = new ArrayList<AppEntry>();
    private final Set<String> selected = new HashSet<String>();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private ListView list;
    private AppAdapter adapter;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_app_picker);
        selected.addAll(Prefs.protectedApps(this));
        list = (ListView) findViewById(R.id.list);
        adapter = new AppAdapter();
        list.setAdapter(adapter);
        findViewById(R.id.btnDone).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        loadApps();
    }

    private void loadApps() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final PackageManager pm = getPackageManager();
                Intent main = new Intent(Intent.ACTION_MAIN, null);
                main.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> found = pm.queryIntentActivities(main, 0);
                final List<AppEntry> loaded = new ArrayList<AppEntry>();
                Set<String> seen = new HashSet<String>();
                for (ResolveInfo ri : found) {
                    if (ri.activityInfo == null) continue;
                    String pkg = ri.activityInfo.packageName;
                    if (pkg == null || pkg.equals(getPackageName()) || seen.contains(pkg)) continue;
                    seen.add(pkg);
                    try {
                        String label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
                        loaded.add(new AppEntry(pkg, label, pm.getApplicationIcon(pkg)));
                    } catch (Exception ignored) {
                    }
                }
                Collections.sort(loaded, new Comparator<AppEntry>() {
                    @Override
                    public int compare(AppEntry a, AppEntry b) {
                        return a.label.compareToIgnoreCase(b.label);
                    }
                });
                ui.post(new Runnable() {
                    @Override
                    public void run() {
                        apps.clear();
                        apps.addAll(loaded);
                        adapter.notifyDataSetChanged();
                    }
                });
            }
        }).start();
    }

    private void toggle(String pkg) {
        if (selected.contains(pkg)) {
            selected.remove(pkg);
        } else {
            selected.add(pkg);
        }
        Prefs.setProtectedApps(this, selected);
        adapter.notifyDataSetChanged();
    }

    private class AppAdapter extends BaseAdapter {
        @Override
        public int getCount() {
            return apps.size();
        }

        @Override
        public Object getItem(int position) {
            return apps.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            View row = convertView;
            if (row == null) row = getLayoutInflater().inflate(R.layout.row_app, parent, false);
            final AppEntry e = apps.get(position);
            ImageView icon = (ImageView) row.findViewById(R.id.rowIcon);
            TextView name = (TextView) row.findViewById(R.id.rowName);
            CheckBox check = (CheckBox) row.findViewById(R.id.rowCheck);
            icon.setImageDrawable(e.icon);
            name.setText(e.label);
            check.setChecked(selected.contains(e.pkg));
            row.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    toggle(e.pkg);
                }
            });
            return row;
        }
    }
}
