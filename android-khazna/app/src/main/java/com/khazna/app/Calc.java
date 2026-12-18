package com.khazna.app;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;

/** Small expression evaluator for the disguised calculator. */
public final class Calc {

    private Calc() {}

    /** Returns the formatted result, or null when the expression is not valid. */
    public static String eval(String expr) {
        if (expr == null) return null;
        String s = expr.replace('\u00d7', '*')
                .replace('\u00f7', '/')
                .replace('\u2212', '-')
                .replace(" ", "");
        if (s.isEmpty()) return null;
        try {
            double v = new Parser(s).parse();
            if (Double.isNaN(v) || Double.isInfinite(v)) return null;
            return fmt(v);
        } catch (RuntimeException e) {
            return null;
        }
    }

    static String fmt(double v) {
        BigDecimal bd = new BigDecimal(v).setScale(8, RoundingMode.HALF_UP).stripTrailingZeros();
        String out = bd.toPlainString();
        if (out.replace("-", "").replace(".", "").length() > 14) {
            BigDecimal sci = new BigDecimal(v).round(new MathContext(10)).stripTrailingZeros();
            out = sci.toString();
        }
        return out;
    }

    private static final class Parser {
        private final String s;
        private int i;

        Parser(String s) {
            this.s = s;
        }

        double parse() {
            double v = expr();
            if (i < s.length()) throw new RuntimeException("trailing");
            return v;
        }

        private double expr() {
            double v = term();
            while (i < s.length()) {
                char c = s.charAt(i);
                if (c == '+') {
                    i++;
                    v += term();
                } else if (c == '-') {
                    i++;
                    v -= term();
                } else {
                    break;
                }
            }
            return v;
        }

        private double term() {
            double v = factor();
            while (i < s.length()) {
                char c = s.charAt(i);
                if (c == '*') {
                    i++;
                    v *= factor();
                } else if (c == '/') {
                    i++;
                    double d = factor();
                    if (d == 0) throw new ArithmeticException("div0");
                    v /= d;
                } else if (c == '%') {
                    i++;
                    v = v / 100.0;
                } else {
                    break;
                }
            }
            return v;
        }

        private double factor() {
            if (i < s.length() && s.charAt(i) == '-') {
                i++;
                return -factor();
            }
            if (i < s.length() && s.charAt(i) == '+') {
                i++;
                return factor();
            }
            int start = i;
            while (i < s.length() && (Character.isDigit(s.charAt(i)) || s.charAt(i) == '.')) i++;
            if (start == i) throw new RuntimeException("number");
            return Double.parseDouble(s.substring(start, i));
        }
    }
}
