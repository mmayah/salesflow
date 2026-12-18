package com.khazna.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.EditText;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class SettingsActivity extends Activity {

    private TextView countText;
    private TextView accStatus;
    private TextView notifStatus;
    private TextView versionText;
    private Switch swBio;
    private Switch swAuto;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_settings);

        countText = (TextView) findViewById(R.id.countText);
        accStatus = (TextView) findViewById(R.id.accStatus);
        notifStatus = (TextView) findViewById(R.id.notifStatus);
        versionText = (TextView) findViewById(R.id.versionText);
        swBio = (Switch) findViewById(R.id.swBio);
        swAuto = (Switch) findViewById(R.id.swAuto);

        findViewById(R.id.rowPin).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showPinDialog();
            }
        });
        findViewById(R.id.rowApps).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(SettingsActivity.this, AppPickerActivity.class));
            }
        });
        findViewById(R.id.btnAccessibility).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(SettingsActivity.this, R.string.settings_missing, Toast.LENGTH_SHORT).show();
                }
            }
        });
        findViewById(R.id.btnNotif).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(SettingsActivity.this, R.string.settings_missing, Toast.LENGTH_SHORT).show();
                }
            }
        });

        swBio.setChecked(Prefs.biometric(this));
        swBio.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(android.widget.CompoundButton buttonView, boolean isChecked) {
                Prefs.setBiometric(SettingsActivity.this, isChecked);
            }
        });
        swAuto.setChecked(Prefs.autoLock(this));
        swAuto.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(android.widget.CompoundButton buttonView, boolean isChecked) {
                Prefs.setAutoLock(SettingsActivity.this, isChecked);
            }
        });

        String version = "";
        try {
            version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception ignored) {
        }
        versionText.setText(getString(R.string.version_label, version));
    }

    @Override
    protected void onResume() {
        super.onResume();
        int n = Prefs.protectedApps(this).size();
        countText.setText(getString(R.string.apps_count, String.valueOf(n)));
        boolean acc = isAccessibilityOn();
        accStatus.setText(acc ? R.string.on : R.string.off);
        accStatus.setTextColor(getColor(acc ? R.color.teal : R.color.danger));
        boolean notif = isNotificationAccessOn();
        notifStatus.setText(notif ? R.string.on : R.string.off);
        notifStatus.setTextColor(getColor(notif ? R.color.teal : R.color.danger));
    }

    private boolean isAccessibilityOn() {
        String enabled = Settings.Secure.getString(getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (enabled == null) return false;
        String flat = getPackageName() + "/" + AppLockAccessibilityService.class.getName();
        String shortForm = getPackageName() + "/.AppLockAccessibilityService";
        return enabled.contains(flat) || enabled.contains(shortForm);
    }

    private boolean isNotificationAccessOn() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        return flat != null && flat.contains(getPackageName());
    }

    private void showPinDialog() {
        View view = getLayoutInflater().inflate(R.layout.dialog_pin, null);
        final EditText first = (EditText) view.findViewById(R.id.pin1);
        final EditText second = (EditText) view.findViewById(R.id.pin2);
        final TextView err = (TextView) view.findViewById(R.id.pinErr);
        final AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(R.string.pin_change_title)
                .setView(view)
                .setPositiveButton(R.string.save, null)
                .setNegativeButton(R.string.cancel, null)
                .create();
        dialog.setOnShowListener(new android.content.DialogInterface.OnShowListener() {
            @Override
            public void onShow(android.content.DialogInterface d) {
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        String a = first.getText().toString().trim();
                        String b = second.getText().toString().trim();
                        if (a.length() < 4 || a.length() > 8) {
                            err.setText(R.string.pin_len_error);
                            err.setVisibility(View.VISIBLE);
                            return;
                        }
                        if (!a.equals(b)) {
                            err.setText(R.string.pin_mismatch);
                            err.setVisibility(View.VISIBLE);
                            return;
                        }
                        Prefs.setPin(SettingsActivity.this, a);
                        Toast.makeText(SettingsActivity.this, R.string.pin_saved, Toast.LENGTH_SHORT).show();
                        dialog.dismiss();
                    }
                });
            }
        });
        dialog.show();
    }
}
