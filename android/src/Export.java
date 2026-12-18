package ir.jx3.fjroom;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import java.util.concurrent.*;

// A single, origin-bound output channel. The web page never receives a path or a URI.
final class Export extends WebMessagePort.WebMessageCallback {
    static final int SAVE = 11;
    private final Activity activity;
    private final WebMessagePort port;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private OutputStream out;
    private volatile boolean closed;
    private boolean busy, writing;

    Export(Activity activity, WebView web, String origin) {
        this.activity = activity;
        WebMessagePort[] pair = web.createWebMessageChannel();
        port = pair[0];
        port.setWebMessageCallback(this);
        web.postWebMessage(new WebMessage("fjroom-save", new WebMessagePort[]{pair[1]}), Uri.parse(origin));
    }
    @Override public void onMessage(WebMessagePort p, WebMessage msg) {
        String data = msg.getData();
        if (closed || data == null || writing) return;
        if (!busy && data.startsWith("save:") && data.length() <= 256) {
            String name = data.substring(5).replaceAll("[^\\p{L}\\p{N}_. -]", "_");
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/octet-stream")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, name);
            busy = true;
            try { activity.startActivityForResult(intent, SAVE); }
            catch (android.content.ActivityNotFoundException e) { respond("error"); }
        } else if (busy && out != null) {
            writing = true;
            writer.execute(() -> {
                try {
                    if ("done".equals(data)) { out.close(); out = null; respond("saved"); }
                    else if (data.length() <= 131072 && data.startsWith("data:")) {
                        out.write(Base64.decode(data.substring(5), Base64.NO_WRAP));
                        respond("next");
                    } else throw new IOException();
                } catch (Exception e) { closeStream(); respond("error"); }
            });
        }
    }
    void selected(Uri uri) {
        if (closed || !busy) return;
        if (uri == null || !"content".equals(uri.getScheme())) { respond("cancel"); return; }
        writing = true;
        writer.execute(() -> {
            try {
                out = activity.getContentResolver().openOutputStream(uri, "wt");
                respond(out == null ? "error" : "next");
            } catch (Exception e) { respond("error"); }
        });
    }
    private void respond(String status) {
        activity.runOnUiThread(() -> {
            if (closed) return;
            writing = false;
            busy = "next".equals(status);
            port.postMessage(new WebMessage(status));
        });
    }
    private void closeStream() {
        if (out != null) try { out.close(); } catch (IOException ignored) {}
        out = null;
    }
    void close() {
        closed = true;
        port.close();
        writer.execute(this::closeStream);
        writer.shutdown();
    }
}
