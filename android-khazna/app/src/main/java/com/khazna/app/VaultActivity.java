package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.ImageView;
import android.widget.ListView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** The real app: the list of protected apps. */
public class VaultActivity extends Activity {

    private ListView list;
    private View emptyHint;
    private final List<AppEntry> items = new ArrayList<AppEntry>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_vault);
        list = (ListView) findViewById(R.id.list);
        emptyHint = (View) findViewById(R.id.emptyHint);
        findViewById(R.id.btnPick).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(VaultActivity.this, AppPickerActivity.class));
            }
        });
        findViewById(R.id.btnSettings).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(VaultActivity.this, SettingsActivity.class));
            }
        });
        list.setAdapter(new VaultAdapter());
        list.setOnItemClickListener(new android.widget.AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(android.widget.AdapterView<?> parent, View view, int position, long id) {
                open(items.get(position).pkg);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        loadApps();
    }

    private void loadApps() {
        items.clear();
        PackageManager pm = getPackageManager();
        for (String pkg : Prefs.protectedApps(this)) {
            try {
                Intent launch = pm.getLaunchIntentForPackage(pkg);
                if (launch == null) continue;
                String label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
                items.add(new AppEntry(pkg, label, pm.getApplicationIcon(pkg)));
            } catch (Exception ignored) {
                // app uninstalled or unreadable: just leave it out
            }
        }
        Collections.sort(items, new Comparator<AppEntry>() {
            @Override
            public int compare(AppEntry a, AppEntry b) {
                return a.label.compareToIgnoreCase(b.label);
            }
        });
        ((BaseAdapter) list.getAdapter()).notifyDataSetChanged();
        emptyHint.setVisibility(items.isEmpty() ? View.VISIBLE : View.GONE);
        list.setVisibility(items.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private void open(String pkg) {
        Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
        if (i == null) return;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        LockState.unlock(pkg);
        startActivity(i);
    }

    private class VaultAdapter extends BaseAdapter {
        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public Object getItem(int position) {
            return items.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            View row = convertView;
            if (row == null) row = getLayoutInflater().inflate(R.layout.row_vault, parent, false);
            AppEntry e = items.get(position);
            ImageView icon = (ImageView) row.findViewById(R.id.rowIcon);
            TextView name = (TextView) row.findViewById(R.id.rowName);
            icon.setImageDrawable(e.icon);
            name.setText(e.label);
            return row;
        }
    }
}
