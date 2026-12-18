package com.khazna.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

/** The disguise: a working calculator whose secret code opens the vault. */
public class CalculatorActivity extends Activity implements View.OnClickListener {

    private TextView display;
    private final StringBuilder buf = new StringBuilder();

    private static final int[] KEYS = {
            R.id.k0, R.id.k1, R.id.k2, R.id.k3, R.id.k4, R.id.k5, R.id.k6, R.id.k7, R.id.k8, R.id.k9,
            R.id.kDot, R.id.kPlus, R.id.kMinus, R.id.kMul, R.id.kDiv, R.id.kPct,
            R.id.kClear, R.id.kDel, R.id.kEq
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Skins.ensure(this);
        setContentView(R.layout.activity_calculator);
        display = (TextView) findViewById(R.id.display);
        for (int id : KEYS) {
            View v = findViewById(id);
            if (v != null) v.setOnClickListener(this);
        }
        render();
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
    }

    @Override
    public void onClick(View v) {
        int id = v.getId();
        if (id == R.id.kClear) {
            buf.setLength(0);
        } else if (id == R.id.kDel) {
            if (buf.length() > 0) buf.deleteCharAt(buf.length() - 1);
        } else if (id == R.id.kEq) {
            equalsPressed();
            return;
        } else {
            if (buf.length() >= 26) return;
            buf.append(((Button) v).getText().toString());
        }
        render();
    }

    private void equalsPressed() {
        String expr = buf.toString().trim();
        if (expr.isEmpty()) return;
        if (isDigits(expr) && Prefs.checkPin(this, expr)) {
            // no result is computed or shown: the screen goes straight to the vault
            buf.setLength(0);
            startActivity(new Intent(this, VaultActivity.class));
            return;
        }
        String result = Calc.eval(expr);
        buf.setLength(0);
        if (result != null) {
            buf.append(result);
            render();
        } else {
            display.setText(R.string.calc_error);
            display.setTextSize(30f);
        }
    }

    private static boolean isDigits(String s) {
        if (s.isEmpty()) return false;
        for (int i = 0; i < s.length(); i++) {
            if (!Character.isDigit(s.charAt(i))) return false;
        }
        return true;
    }

    private void render() {
        String s = buf.toString();
        display.setText(s.isEmpty() ? "0" : s);
        display.setTextSize(s.length() > 11 ? 28f : 44f);
    }
}
