package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** A weather screen that behaves like one. Three taps on the temperature open the vault. */
public class WeatherActivity extends Activity {

    private static final String[] CITIES = {"القاهرة", "الجيزة", "الإسكندرية"};
    private static final String[] TEMPS = {"24", "23", "21"};
    private static final String[] CONDS = {"مشمس", "مشمس", "غائم جزئي"};
    private static final String[] HUM = {"٤٨٪", "٥٢٪", "٦٤٪"};
    private static final String[] WIND = {"١٢ كم/س", "١٤ كم/س", "١٨ كم/س"};

    private int taps = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Skins.ensure(this);
        setContentView(R.layout.activity_weather);
        findViewById(R.id.temp).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                taps++;
                if (taps >= 3) {
                    taps = 0;
                    startActivity(new Intent(WeatherActivity.this, VaultActivity.class));
                }
            }
        });
        findViewById(R.id.btnRefresh).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Toast.makeText(WeatherActivity.this, R.string.weather_refreshed, Toast.LENGTH_SHORT).show();
            }
        });
        View.OnClickListener pick = new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                int id = v.getId();
                show(id == R.id.city0 ? 0 : id == R.id.city1 ? 1 : 2);
            }
        };
        findViewById(R.id.city0).setOnClickListener(pick);
        findViewById(R.id.city1).setOnClickListener(pick);
        findViewById(R.id.city2).setOnClickListener(pick);
        show(0);
        fillForecast();
    }

    private void fillForecast() {
        LinearLayout forecast = (LinearLayout) findViewById(R.id.forecast);
        String[] days = {"الخميس", "الجمعة", "السبت", "الأحد", "الاتنين"};
        String[] temps = {"26°", "25°", "24°", "23°", "24°"};
        for (int i = 0; i < days.length; i++) {
            TextView t = new TextView(this);
            t.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            t.setGravity(android.view.Gravity.CENTER);
            t.setText(days[i] + "\n" + temps[i]);
            t.setTextColor(getColor(R.color.w_text));
            t.setTextSize(13f);
            forecast.addView(t);
        }
    }

    private void show(int i) {
        ((TextView) findViewById(R.id.cityName)).setText(CITIES[i]);
        ((TextView) findViewById(R.id.temp)).setText(TEMPS[i] + "°");
        ((TextView) findViewById(R.id.cond)).setText(CONDS[i]);
        ((TextView) findViewById(R.id.hum)).setText(HUM[i]);
        ((TextView) findViewById(R.id.wind)).setText(WIND[i]);
        int[] chips = {R.id.city0, R.id.city1, R.id.city2};
        for (int k = 0; k < chips.length; k++) {
            ((TextView) findViewById(chips[k])).setTextColor(getColor(k == i ? R.color.w_text : R.color.w_dim));
        }
    }
}
