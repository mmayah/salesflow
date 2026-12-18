package com.khazna.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.view.ViewGroup;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.ListView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** The default disguise: a working notes app. Typing the secret code in search opens the vault. */
public class NotesActivity extends Activity {

    private final List<Notes.Note> all = new ArrayList<Notes.Note>();
    private final List<Notes.Note> shown = new ArrayList<Notes.Note>();
    private NoteAdapter adapter;
    private EditText search;
    private TextView empty;
    private boolean quiet = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Skins.ensure(this);
        setContentView(R.layout.activity_notes);
        search = (EditText) findViewById(R.id.search);
        empty = (TextView) findViewById(R.id.empty);
        ListView list = (ListView) findViewById(R.id.list);
        adapter = new NoteAdapter();
        list.setAdapter(adapter);

        findViewById(R.id.btnAdd).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                editNote(null);
            }
        });
        list.setOnItemClickListener(new android.widget.AdapterView.OnItemClickListener() {
            @Override
            public void onItemClick(android.widget.AdapterView<?> parent, View view, int position, long id) {
                editNote(shown.get(position));
            }
        });
        list.setOnItemLongClickListener(new android.widget.AdapterView.OnItemLongClickListener() {
            @Override
            public boolean onItemLongClick(android.widget.AdapterView<?> parent, View view, int position, long id) {
                askDelete(shown.get(position));
                return true;
            }
        });
        search.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void onTextChanged(CharSequence s, int a, int b, int c) {
            }

            @Override
            public void afterTextChanged(Editable e) {
                if (quiet) return;
                String q = e.toString().trim();
                if (q.length() >= 4 && q.length() <= 8 && isDigits(q) && Prefs.checkPin(NotesActivity.this, q)) {
                    quiet = true;
                    search.setText("");
                    quiet = false;
                    openVault();
                    return;
                }
                filter(q);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        Skins.ensure(this);
        all.clear();
        all.addAll(Notes.load(this));
        filter(search == null ? "" : search.getText().toString().trim());
    }

    private static boolean isDigits(String s) {
        if (s.isEmpty()) return false;
        for (int i = 0; i < s.length(); i++) {
            if (!Character.isDigit(s.charAt(i))) return false;
        }
        return true;
    }

    private void openVault() {
        startActivity(new Intent(this, VaultActivity.class));
    }

    private void filter(String q) {
        shown.clear();
        if (q.isEmpty()) {
            shown.addAll(all);
        } else {
            String low = q.toLowerCase(Locale.ROOT);
            for (Notes.Note n : all) {
                String t = n.title == null ? "" : n.title.toLowerCase(Locale.ROOT);
                String b = n.body == null ? "" : n.body.toLowerCase(Locale.ROOT);
                if (t.contains(low) || b.contains(low)) shown.add(n);
            }
        }
        adapter.notifyDataSetChanged();
        empty.setVisibility(shown.isEmpty() ? View.VISIBLE : View.GONE);
        empty.setText(all.isEmpty() ? R.string.notes_empty : R.string.notes_no_match);
    }

    private void editNote(final Notes.Note existing) {
        View view = getLayoutInflater().inflate(R.layout.dialog_note, null);
        final EditText title = (EditText) view.findViewById(R.id.noteTitle);
        final EditText body = (EditText) view.findViewById(R.id.noteBody);
        if (existing != null) {
            title.setText(existing.title);
            body.setText(existing.body);
        }
        final AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(existing == null ? R.string.note_new : R.string.note_edit)
                .setView(view)
                .setPositiveButton(R.string.save, null)
                .setNegativeButton(R.string.cancel, null)
                .create();
        dialog.setOnShowListener(new DialogInterface.OnShowListener() {
            @Override
            public void onShow(DialogInterface d) {
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        String t = title.getText().toString().trim();
                        String b = body.getText().toString().trim();
                        if (t.isEmpty() && b.isEmpty()) {
                            dialog.dismiss();
                            return;
                        }
                        boolean secret = (isDigits(t) && Prefs.checkPin(NotesActivity.this, t))
                                || (isDigits(b) && Prefs.checkPin(NotesActivity.this, b));
                        if (secret) {
                            dialog.dismiss();
                            openVault();
                            return;
                        }
                        if (existing == null) {
                            Notes.Note n = new Notes.Note();
                            n.title = t;
                            n.body = b;
                            n.ts = System.currentTimeMillis();
                            all.add(0, n);
                        } else {
                            existing.title = t;
                            existing.body = b;
                            existing.ts = System.currentTimeMillis();
                        }
                        Notes.save(NotesActivity.this, all);
                        filter(search.getText().toString().trim());
                        dialog.dismiss();
                    }
                });
            }
        });
        dialog.show();
    }

    private void askDelete(final Notes.Note note) {
        new AlertDialog.Builder(this)
                .setMessage(R.string.note_delete)
                .setPositiveButton(R.string.delete, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        all.remove(note);
                        Notes.save(NotesActivity.this, all);
                        filter(search.getText().toString().trim());
                    }
                })
                .setNegativeButton(R.string.cancel, null)
                .show();
    }

    private class NoteAdapter extends BaseAdapter {
        private final SimpleDateFormat fmt = new SimpleDateFormat("d MMM، h:mm a", new Locale("ar"));

        @Override
        public int getCount() {
            return shown.size();
        }

        @Override
        public Object getItem(int position) {
            return shown.get(position);
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public View getView(int position, View convertView, ViewGroup parent) {
            View row = convertView;
            if (row == null) row = getLayoutInflater().inflate(R.layout.row_note, parent, false);
            Notes.Note n = shown.get(position);
            TextView title = (TextView) row.findViewById(R.id.noteTitle);
            TextView body = (TextView) row.findViewById(R.id.noteBody);
            TextView date = (TextView) row.findViewById(R.id.noteDate);
            String t = n.title == null ? "" : n.title;
            String b = n.body == null ? "" : firstLine(n.body);
            title.setText(t.isEmpty() ? b : t);
            body.setText(t.isEmpty() ? "" : b);
            body.setVisibility(body.getText().length() == 0 ? View.GONE : View.VISIBLE);
            date.setText(fmt.format(new Date(n.ts == 0 ? System.currentTimeMillis() : n.ts)));
            return row;
        }

        private String firstLine(String s) {
            int nl = s.indexOf('\n');
            return nl < 0 ? s : s.substring(0, nl);
        }
    }
}
