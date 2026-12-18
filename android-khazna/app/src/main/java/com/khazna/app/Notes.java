package com.khazna.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Notes kept on the phone, so the notes skin is a real notes app. */
public final class Notes {

    public static class Note {
        public String title;
        public String body;
        public long ts;
    }

    private static final String KEY = "notes_json";

    private Notes() {}

    public static List<Note> load(Context c) {
        List<Note> out = new ArrayList<Note>();
        String raw = Prefs.sp(c).getString(KEY, null);
        if (raw == null) return out;
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Note n = new Note();
                n.title = o.optString("t");
                n.body = o.optString("b");
                n.ts = o.optLong("ts");
                out.add(n);
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    public static void save(Context c, List<Note> notes) {
        JSONArray arr = new JSONArray();
        for (Note n : notes) {
            try {
                JSONObject o = new JSONObject();
                o.put("t", n.title == null ? "" : n.title);
                o.put("b", n.body == null ? "" : n.body);
                o.put("ts", n.ts);
                arr.put(o);
            } catch (Exception ignored) {
            }
        }
        Prefs.sp(c).edit().putString(KEY, arr.toString()).apply();
    }
}
