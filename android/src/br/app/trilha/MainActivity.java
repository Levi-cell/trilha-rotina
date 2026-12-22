package br.app.trilha;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.text.InputType;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private static volatile WeakReference<MainActivity> current=new WeakReference<>(null);
    private WebView view;
    private String routine;
    private boolean connecting;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Runnable poll=new Runnable(){
        public void run(){
            if(!SyncJob.online||SyncJob.json(MainActivity.this,"queue").length()>0)syncNow();
            refresh(); handler.postDelayed(this,60000);
        }
    };
    private SharedPreferences prefs(){return SyncJob.prefs(this);}
    @Override public void onCreate(Bundle savedInstanceState){
        super.onCreate(savedInstanceState);
        current=new WeakReference<>(this);
        int ink=Color.rgb(11,19,30);
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(ink);
        if(Build.VERSION.SDK_INT>=35){
            frame.setOnApplyWindowInsetsListener((v,in)->{
                android.graphics.Insets i=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        try(InputStream input=getAssets().open("rotina.json")){
            routine=SyncJob.readAll(input);
        }catch(IOException e){throw new IllegalStateException(e);}
        view=new WebView(this);
        view.setBackgroundColor(ink);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings web=view.getSettings();
        web.setJavaScriptEnabled(true);
        web.setDomStorageEnabled(true);
        web.setAllowFileAccess(false);
        web.setAllowContentAccess(false);
        web.setAllowFileAccessFromFileURLs(false);
        web.setAllowUniversalAccessFromFileURLs(false);
        web.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setTextZoom(100);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
                String u=req.getUrl().toString();
                if(u.startsWith(ORIGIN)){
                    String file=u.substring(ORIGIN.length());
                    String mime=null;
                    if(file.equals("index.html"))mime="text/html";
                    if(file.equals("styles.css"))mime="text/css";
                    if(file.equals("app.js"))mime="application/javascript";
                    if(file.equals("serra.svg"))mime="image/svg+xml";
                    if(mime!=null)try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));}catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        view.addJavascriptInterface(new Bridge(),"Trilha");
        frame.addView(view,new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        view.loadUrl(ORIGIN+"index.html");
    }
    @Override public void onResume(){
        super.onResume();
        current=new WeakReference<>(this);
        Alarms.restore(this);
        syncNow();
        refresh();
        handler.removeCallbacks(poll);handler.postDelayed(poll,60000);
    }
    @Override public void onPause(){handler.removeCallbacks(poll);super.onPause();}
    @Override public void onDestroy(){
        if(current.get()==this)current.clear();
        if(view!=null){view.removeJavascriptInterface("Trilha");view.destroy();view=null;}
        super.onDestroy();
    }
    @Override public void onBackPressed(){
        if(view!=null)view.evaluateJavascript("!!(window.onTrilhaBack && window.onTrilhaBack())",handled->{
            if(!"true".equals(handled))moveTaskToBack(true);
        });
    }
    static void refresh(){
        MainActivity a=current.get();
        if(a!=null)a.runOnUiThread(()->{
            if(a.view!=null&&!a.isFinishing())a.view.evaluateJavascript("if(window.onTrilhaUpdate)window.onTrilhaUpdate()",null);
        });
    }
    private void syncNow(){
        Context app=getApplicationContext();
        if(!prefs().contains("access")){refresh();return;}
        SyncJob.worker.execute(()->{
            boolean ok=SyncJob.sync(app);
            if(!ok) SyncJob.retry(app);
            Alarms.schedule(app);refresh();
        });
    }
    public static boolean completed(Context c,String day,String id){
        synchronized(SyncJob.guard){
            JSONArray a=SyncJob.json(c,"done").optJSONArray(day);
            if(a!=null)for(int i=0;i<a.length();i++)if(a.optString(i).equals(id))return true;
            return false;
        }
    }
    private boolean hasPermission(){
        return (Build.VERSION.SDK_INT<33||checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)
            && getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    private void alerts(boolean enable){
        if(enable&&!hasPermission()){
            if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED
              &&(!prefs().getBoolean("asked",false)||shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))){
                prefs().edit().putBoolean("asked",true).apply();
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},81);return;
            }
            prefs().edit().putBoolean("notifications",true).apply();
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
            return;
        }
        prefs().edit().putBoolean("notifications",enable).apply();
        Alarms.restore(this);
        refresh();
    }
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] results){
        super.onRequestPermissionsResult(code,perms,results);
        if(code==81)alerts(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED);
    }
    private void setup(){
        if(connecting||isFinishing())return;
        int pad=(int)(getResources().getDisplayMetrics().density*22);
        EditText box=new EditText(this);
        box.setHint("Código de ativação");
        box.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        box.setSingleLine(true);
        box.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        box.setTextSize(16);
        FrameLayout area=new FrameLayout(this);
        area.setPadding(pad,0,pad,0);
        area.addView(box,new FrameLayout.LayoutParams(-1,-2));
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Conectar ao seu banco")
            .setMessage("Digite ou cole o código do arquivo Ativacao-Trilha.txt. Você só precisa fazer isso uma vez neste celular.")
            .setView(area).setNegativeButton("Voltar",null).setPositiveButton("Conectar",null).create();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
        Button btn=dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        btn.setOnClickListener(v->{
            String code=box.getText().toString().toUpperCase(Locale.ROOT).replaceAll("[-\\s]","");
            if(!code.matches("[A-Z2-9]{20}")){box.setError("Confira os 20 caracteres do código.");return;}
            connecting=true;
            btn.setEnabled(false);btn.setText("Conectando…");
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(false);dialog.setCancelable(false);
            Context ctx=getApplicationContext();
            SyncJob.worker.execute(()->{
                String error=null;
                try {
                    byte[] hash=MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.US_ASCII));
                    StringBuilder token=new StringBuilder();
                    for(byte b:hash)token.append(String.format(Locale.US,"%02x",b&255));
                    SyncJob.request(token.toString(),null).getJSONObject("done");
                    SyncJob.saveToken(ctx,token.toString());
                } catch(SyncJob.Invalid bad){error="Código inválido. Verifique o arquivo de ativação.";}
                catch(Exception e){error="Não foi possível conectar. Confira a internet e tente novamente.";}
                String msg=error;
                runOnUiThread(()->{
                    connecting=false;
                    if(isDestroyed())return;
                    if(msg==null){
                        dialog.dismiss();
                        Toast.makeText(ctx,"Acesso confirmado. Sincronizando…",Toast.LENGTH_SHORT).show();
                        SyncJob.retry(ctx);syncNow();
                    }else{
                        dialog.setCancelable(true);dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(true);
                        btn.setText("Conectar");btn.setEnabled(true);box.setError(msg);
                    }
                });
            });
        });
    }
    public final class Bridge {
        @JavascriptInterface public String routine(){return routine;}
        @JavascriptInterface public String state(){
            synchronized(SyncJob.guard){
                try {
                    boolean allow=hasPermission();
                    return new JSONObject().put("today",LocalDate.now().toString())
                        .put("done",SyncJob.json(MainActivity.this,"done")).put("pending",SyncJob.json(MainActivity.this,"queue").length())
                        .put("connected",SyncJob.online).put("configured",prefs().contains("access"))
                        .put("permission",allow).put("notifications",allow&&prefs().getBoolean("notifications",false)).toString();
                }catch(JSONException e){throw new IllegalStateException(e);}
            }
        }
        @JavascriptInterface public String check(String day,String id,boolean value){
            Context ctx=getApplicationContext();
            if(SyncJob.mark(ctx,day,id,value)){
                SyncJob.retry(ctx);
                syncNow();
                runOnUiThread(()->Alarms.schedule(ctx));
            }
            return state();
        }
        @JavascriptInterface public void sync(){syncNow();}
        @JavascriptInterface public void setup(){runOnUiThread(()->MainActivity.this.setup());}
        @JavascriptInterface public void notifications(boolean enabled){runOnUiThread(()->alerts(enabled));}
        @JavascriptInterface public void timer(long epoch){Alarms.timer(getApplicationContext(),epoch);}
    }
}
