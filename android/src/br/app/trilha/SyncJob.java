package br.app.trilha;

import android.app.job.*;
import android.content.*;
import android.security.keystore.*;
import android.util.Base64;
import java.io.*;
import java.net.*;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.util.*;
import java.util.concurrent.*;
import java.time.LocalDate;
import org.json.*;

/** Single-writer queue. A successful response only acknowledges the exact version sent. */
public final class SyncJob extends JobService {
    static final String SERVER = "https://trilha-18-229-43-133.sslip.io";
    static final ExecutorService worker = Executors.newSingleThreadExecutor();
    static final Object guard = new Object();
    static volatile boolean online;
    private static final int JOB = 105;
    private static final String ALIAS = "trilha-auth-v1";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("trilha",MODE_PRIVATE); }

    static SecretKey deviceKey() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS,null);
        KeyGenerator gen = KeyGenerator.getInstance("AES","AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return gen.generateKey();
    }
    static void saveToken(Context c, String token) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,deviceKey());
        String enc=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+"."+
            Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.US_ASCII)),Base64.NO_WRAP);
        if(!prefs(c).edit().putString("access",enc).commit()) throw new IOException();
    }
    static String token(Context c) throws Exception {
        String[] pair=prefs(c).getString("access","").split("\\.");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,deviceKey(),new GCMParameterSpec(128, Base64.decode(pair[0],Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(pair[1],Base64.NO_WRAP)),StandardCharsets.US_ASCII);
    }
    static class Invalid extends IOException {}
    static JSONObject request(String token, JSONObject payload) throws Exception {
        URL url=new URL(SERVER+(payload==null?"/api/state":"/api/check"));
        HttpsURLConnection con=(HttpsURLConnection)url.openConnection();
        try {
            con.setConnectTimeout(8000); con.setReadTimeout(12000); con.setInstanceFollowRedirects(false);
            con.setRequestProperty("Authorization","Bearer "+token);
            con.setRequestProperty("Accept","application/json");
            con.setUseCaches(false);
            if(payload!=null) {
                con.setRequestMethod("POST"); con.setDoOutput(true);
                con.setRequestProperty("Content-Type","application/json");
                byte[] data=payload.toString().getBytes(StandardCharsets.UTF_8);
                con.setFixedLengthStreamingMode(data.length);
                try(OutputStream stream=con.getOutputStream()){stream.write(data);}
            }
            int status=con.getResponseCode();
            if(status==401)throw new Invalid();
            if(status!=200)throw new IOException("HTTP "+status);
            try(InputStream stream=con.getInputStream()){
                return new JSONObject(readAll(stream));
            }
        } finally {con.disconnect();}
    }
    static String readAll(InputStream in) throws IOException {
        byte[] block=new byte[8192];int n;
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        while((n=in.read(block))!=-1){out.write(block,0,n);if(out.size()>8000000)throw new IOException();}
        return out.toString("UTF-8");
    }
    static JSONObject json(Context c,String key) {
        try {return new JSONObject(prefs(c).getString(key,"{}"));}
        catch(JSONException e){throw new IllegalStateException(e);}
    }
    static void set(JSONObject done,String date,String id,boolean value) throws JSONException {
        JSONArray items=done.optJSONArray(date);if(items==null)items=new JSONArray();
        for(int i=0;i<items.length();i++)if(id.equals(items.optString(i))){
            if(!value){items.remove(i); if(items.length()==0)done.remove(date);}
            return;
        }
        if(value){items.put(id);done.put(date,items);}
    }
    static boolean mark(Context c,String date,String id,boolean value) {
        try {
            if(LocalDate.parse(date).isAfter(LocalDate.now())||!id.matches("[a-z0-9-]{1,80}"))return false;
            synchronized(guard){
                JSONObject done=json(c,"done"),queue=json(c,"queue");
                set(done,date,id,value);
                queue.put(date+"/"+id,new JSONObject().put("date",date).put("id",id).put("done",value).put("v",UUID.randomUUID().toString()));
                return prefs(c).edit().putString("done",done.toString()).putString("queue",queue.toString()).commit();
            }
        }catch(Exception ex){return false;}
    }
    static void retry(Context c){
        if(!prefs(c).contains("access"))return;
        JobInfo info=new JobInfo.Builder(JOB,new ComponentName(c,SyncJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(25000)
            .setPersisted(true).setBackoffCriteria(30000,JobInfo.BACKOFF_POLICY_EXPONENTIAL).build();
        c.getSystemService(JobScheduler.class).schedule(info);
    }
    static boolean sync(Context c) {
        if(!prefs(c).contains("access"))return true;
        try {
            String key=token(c);
            while(true){
                JSONObject batch;
                synchronized(guard){batch=json(c,"queue");}
                if(batch.length()==0)break;
                Iterator<String> names=batch.keys();
                while(names.hasNext()){
                    String name=names.next();
                    JSONObject entry=batch.getJSONObject(name);
                    String version=(String)entry.remove("v");
                    if(!request(key,entry).getBoolean("ok"))throw new IOException();
                    synchronized(guard){
                        JSONObject pending=json(c,"queue"), current=pending.optJSONObject(name);
                        if(current!=null && version.equals(current.optString("v"))){
                            pending.remove(name);
                            prefs(c).edit().putString("queue",pending.toString()).commit();
                        }
                    }
                }
            }
            JSONObject latest=request(key,null).getJSONObject("done");
            synchronized(guard){
                // A check-in performed during the read wins over an older server snapshot.
                JSONObject q=json(c,"queue");Iterator<String> names=q.keys();
                while(names.hasNext()){
                    JSONObject item=q.getJSONObject(names.next());
                    set(latest,item.getString("date"),item.getString("id"),item.getBoolean("done"));
                }
                if(!prefs(c).edit().putString("done",latest.toString()).commit())throw new IOException();
                online=true;
            }
            return true;
        } catch(Exception e){online=false;return false;}
    }
    @Override public boolean onStartJob(JobParameters p) {
        worker.execute(()->{
            boolean ok=sync(getApplicationContext());
            MainActivity.refresh();
            jobFinished(p,!ok);
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p){return true;}
}

