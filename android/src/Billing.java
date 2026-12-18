package ir.jx3.fjroom;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import com.android.vending.billing.IInAppBillingService;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

// Only the top-level production origin receives the channel. No JavaScriptInterface.
final class Billing extends WebMessagePort.WebMessageCallback implements ServiceConnection {
    static final int REQUEST=147;
    private static final String MARKET="ir.mservices.market";
    private final Activity app;
    private final WebMessagePort port;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private boolean closed,bound,busy;
    private String pending;
    private IInAppBillingService service;

    Billing(Activity app, WebView view, String origin) {
        this.app=app;
        WebMessagePort[] pair=view.createWebMessageChannel();
        port=pair[0];
        port.setWebMessageCallback(this);
        try (Scanner in=new Scanner(app.getAssets().open("shop.js"),"UTF-8")) {
            view.evaluateJavascript(in.useDelimiter("\\A").next(),ignored->{
                if (!closed) view.postWebMessage(new WebMessage("fj-myket",new WebMessagePort[]{pair[1]}),Uri.parse(origin));
            });
        } catch (Exception e) { close(); }
    }
    public void onMessage(WebMessagePort p, WebMessage m) {
        String s=m.getData();
        if (closed||busy||s==null||!s.matches("restore|(1|3|6|12|20):[a-f0-9]{48}")) return;
        busy=true;
        pending=s;
        if (service!=null) dispatch();
        else if (!bound) {
            try { bound=app.bindService(new Intent(MARKET+".InAppBillingService.BIND").setPackage(MARKET),this,Context.BIND_AUTO_CREATE); }
            catch (RuntimeException ignored) {}
            if (!bound) finish("unavailable");
        }
    }
    public void onServiceConnected(ComponentName n,IBinder b) {
        service=IInAppBillingService.Stub.asInterface(b);
        if (pending!=null) dispatch();
    }
    public void onServiceDisconnected(ComponentName n) { service=null; if(pending!=null) finish("unavailable"); }
    public void onNullBinding(ComponentName n) { finish("unavailable"); }
    private void finish(String data) {
        app.runOnUiThread(()->{
            busy=false;pending=null;
            if (!closed) port.postMessage(new WebMessage(data));
        });
    }
    private void dispatch() {
        String cmd=pending; pending=null;
        IInAppBillingService store=service;
        worker.execute(()->{
            try {
                String pkg=app.getPackageName();
                if (store.isBillingSupported(3,pkg,"inapp")!=0) {finish("unavailable");return;}
                if (cmd.equals("restore")) {
                    Bundle b=store.getPurchases(3,pkg,"inapp",null);
                    ArrayList<String> data=b.getStringArrayList("INAPP_PURCHASE_DATA_LIST");
                    ArrayList<String> sig=b.getStringArrayList("INAPP_DATA_SIGNATURE_LIST");
                    JSONArray rows=new JSONArray();
                    for(int j=0;j<data.size();j++) rows.put(new JSONObject().put("raw",data.get(j)).put("signature",sig.get(j)));
                    finish(rows.toString());return;
                }
                String[] parts=cmd.split(":");
                Bundle cfg=store.getPurchaseConfig(3);
                boolean v2=cfg!=null&&cfg.getBoolean("INTENT_V2_SUPPORT");
                Bundle b=v2?store.getBuyIntentV2(3,pkg,parts[0],"inapp",parts[1]):store.getBuyIntent(3,pkg,parts[0],"inapp",parts[1]);
                if (b.getInt("RESPONSE_CODE",0)!=0) {finish("error");return;}
                app.runOnUiThread(()->{
                    if(closed)return;
                    try {
                        if(v2) {
                            Intent intent=b.getParcelable("BUY_INTENT");
                            intent.setPackage(MARKET);
                            if(intent.getComponent()!=null&&!MARKET.equals(intent.getComponent().getPackageName())) throw new SecurityException();
                            app.startActivityForResult(intent,REQUEST);
                        } else {
                            PendingIntent pi=b.getParcelable("BUY_INTENT");
                            if(!MARKET.equals(pi.getCreatorPackage())) throw new SecurityException();
                            app.startIntentSenderForResult(pi.getIntentSender(),REQUEST,null,0,0,0);
                        }
                    }catch(Exception e){finish("error");}
                });
            }catch(Exception e){finish("error");}
        });
    }
    void result(int code,Intent data) {
        if(code!=Activity.RESULT_OK||data==null){finish("cancel");return;}
        try {
            finish(new JSONArray().put(new JSONObject().put("raw",data.getStringExtra("INAPP_PURCHASE_DATA"))
                .put("signature",data.getStringExtra("INAPP_DATA_SIGNATURE"))).toString());
        } catch(Exception e){finish("error");}
    }
    void close() {
        if (closed)return;
        closed=true;port.close();worker.shutdownNow();
        if(bound)app.unbindService(this);
    }
}
