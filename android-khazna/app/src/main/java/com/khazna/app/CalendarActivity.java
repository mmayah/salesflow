package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.GridLayout;
import android.widget.TextView;

import java.util.Calendar;

/** A month calendar. Tapping the same day three times opens the vault. */
public class CalendarActivity extends Activity {

    private static final String[] MONTHS = {"يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
            "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"};

    private final Calendar shown = Calendar.getInstance();
    private int lastDay = -1;
    private int taps = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Skins.ensure(this);
        setContentView(R.layout.activity_calendar);
        shown.set(Calendar.DAY_OF_MONTH, 1);
        findViewById(R.id.prev).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                shown.add(Calendar.MONTH, -1);
                build();
            }
        });
        findViewById(R.id.next).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                shown.add(Calendar.MONTH, 1);
                build();
            }
        });
        build();
    }
    // build()

    private void build() {
        ((TextView) findViewById(R.id.monthTitle))
                .setText(MONTHS[shown.get(Calendar.MONTH)] + " " + shown.get(Calendar.YEAR));

        GridLayout grid = (GridLayout) findViewById(R.id.grid);
        grid.removeAllViews();
        grid.setColumnCount(7);

        Calendar first = (Calendar) shown.clone();
        first.set(Calendar.DAY_OF_MONTH, 1);
        int column = (first.get(Calendar.DAY_OF_WEEK) + 5) % 7;
        int days = first.getActualMaximum(Calendar.DAY_OF_MONTH);

        Calendar today = Calendar.getInstance();
        boolean sameMonth = today.get(Calendar.MONTH) == shown.get(Calendar.MONTH)
                && today.get(Calendar.YEAR) == shown.get(Calendar.YEAR);

        for (int i = 0; i < column; i++) grid.addView(cell(null, false, 0));
        for (int d = 1; d <= days; d++) {
            grid.addView(cell(Integer.valueOf(d), sameMonth && today.get(Calendar.DAY_OF_MONTH) == d, d));
        }
    }

    private TextView cell(Integer day, boolean isToday, final int value) {
        TextView cell = new TextView(this);
        GridLayout.LayoutParams lp = new GridLayout.LayoutParams();
        lp.width = 0;
        lp.height = dp(46);
        lp.columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f);
        lp.setMargins(dp(2), dp(2), dp(2), dp(2));
        cell.setLayoutParams(lp);
        cell.setGravity(Gravity.CENTER);
        cell.setTextSize(16f);
        if (day == null) return cell;
        cell.setText(String.valueOf(day.intValue()));
        if (isToday) {
            cell.setTextColor(getColor(R.color.white));
            cell.setBackgroundResource(R.drawable.cal_today);
        } else {
            cell.setTextColor(getColor(R.color.text));
        }
        cell.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (value == lastDay) {
                    taps++;
                } else {
                    lastDay = value;
                    taps = 1;
                }
                if (taps >= 3) {
                    taps = 0;
                    lastDay = -1;
                    startActivity(new Intent(CalendarActivity.this, VaultActivity.class));
                }
            }
        });
        return cell;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
