package com.homensai.laedle;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.database.Cursor;
import android.os.Bundle;
import android.os.SystemClock;
import org.json.JSONObject;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Device-only native integration tests. Run on an emulator or an expendable test device.
 * The database tests use a separate database. The UI test only opens the debug app; image tests use synthetic pixels.
 * The default run never touches the app's own database. The phases "acceptance" and "verify" operate the real screens:
 * they refuse to start unless the app is freshly installed and empty, and remove what they created.
 */
public final class DeviceTests extends Instrumentation {
    private int passed,failed,current,planned=27;
    private String phase="";
    @Override public void onCreate(Bundle arguments){super.onCreate(arguments);if(arguments!=null)phase=arguments.getString("phase","");start();}
    private interface Check { void run() throws Exception; }
    private void test(String name,Check check) {
        Bundle status=new Bundle(); status.putString("class",getClass().getName());status.putString("test",name);
        status.putInt("numtests",planned);status.putInt("current",++current);sendStatus(1,status);
        try{check.run();passed++;status.putString("stream","PASS "+name+"\n");sendStatus(0,status);}
        catch(Throwable ex){failed++;status.putString("stack",ex.toString());status.putString("stream","FAIL "+name+": "+ex+"\n");sendStatus(-2,status);}
    }
    private static void require(boolean condition){if(!condition)throw new AssertionError("Assertion failed");}
    private static JSONObject json(String text) throws Exception{return new JSONObject(text);}
    private static String state() {
        return "{\"schemaVersion\":1,\"shop\":{\"name\":\"Instrumented test shop\",\"owner\":\"\",\"street\":\"\",\"zip\":\"\",\"city\":\"\",\"phone\":\"\",\"email\":\"\",\"hours\":\"\",\"currency\":\"EUR\",\"language\":\"de\",\"skin\":\"light\"},\"events\":[],\"customers\":[],\"orders\":[]}";
    }
    private static String catalogState() throws Exception {
        JSONObject root=json(state());root.put("schemaVersion",2);
        root.put("catalog",new org.json.JSONArray("[{\"id\":\"tpl-beef-1\",\"category\":\"beef\",\"names\":{\"de\":\"Rind\",\"en\":\"Beef\",\"ru\":\"Говядина\"},\"imageKey\":\"steak\",\"defaultPrice\":null,\"active\":true,\"archived\":false}]"));
        return root.toString();
    }
    private String fixture() throws Exception {
        try(java.io.InputStream input=getContext().getAssets().open("mini-fixture.json")){
            java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();byte[] b=new byte[4096];int n;
            while((n=input.read(b))!=-1)out.write(b,0,n);
            return new String(out.toByteArray(),java.nio.charset.StandardCharsets.UTF_8);
        }
    }
    private static void rejected(String payload) throws Exception {
        boolean rejected=false;
        try { SnapshotValidator.validate(payload); } catch (IllegalArgumentException | org.json.JSONException ex) { rejected=true; }
        require(rejected);
    }
    @Override public void onStart() {
        super.onStart();
        if("acceptance".equals(phase)){acceptance();complete();return;}
        if("verify".equals(phase)){verify();complete();return;}
        String name="instrumentation-only-"+System.currentTimeMillis()+".db";
        AppDatabase db=new AppDatabase(getTargetContext(),name);
        test("fresh SQLite database",()->{JSONObject x=json(db.load());require(x.getBoolean("ok")&&x.getInt("revision")==0&&x.isNull("state"));});
        test("atomic native save and read",()->{require(json(db.save(0,state())).getInt("revision")==1);require(json(db.load()).getJSONObject("state").getJSONObject("shop").getString("name").equals("Instrumented test shop"));});
        test("stale revision is rejected",()->{require(json(db.save(0,state())).getString("error").equals("conflict"));require(json(db.load()).getInt("revision")==1);});
        test("bad snapshot cannot overwrite",()->{require(!json(db.save(1,"{bad")).getBoolean("ok"));require(json(db.load()).getInt("revision")==1);});
        test("native history is bounded",()->{for(int n=1;n<=7;n++)require(json(db.save(n,state())).getBoolean("ok"));try(Cursor c=db.getReadableDatabase().rawQuery("SELECT COUNT(*) FROM history",null)){require(c.moveToFirst()&&c.getInt(0)==5);}});
        test("reopen persists committed snapshot",()->{db.close();try(AppDatabase reopened=new AppDatabase(getTargetContext(),name)){require(json(reopened.load()).getInt("revision")==8);}});
        try { db.close(); getTargetContext().deleteDatabase(name); } catch(Exception ignored) { }
        test("legacy schema remains accepted",()->{require(SnapshotValidator.validate(state()).getInt("schemaVersion")==1);});
        test("schema two catalog validates in Android org.json",()->{require(SnapshotValidator.validate(catalogState()).getJSONArray("catalog").length()==1);});
        test("catalog schema persists in actual SQLite",()->{
            String catalogDbName="instrumentation-catalog-only-"+System.currentTimeMillis()+".db";
            try(AppDatabase catalogDb=new AppDatabase(getTargetContext(),catalogDbName)) {
                require(json(catalogDb.save(0,catalogState())).getBoolean("ok"));
                require(json(catalogDb.load()).getJSONObject("state").getInt("schemaVersion")==2);
            } finally { getTargetContext().deleteDatabase(catalogDbName); }
        });
        test("untrusted image key rejected by native validator",()->{JSONObject root=json(catalogState());root.getJSONArray("catalog").getJSONObject(0).put("imageKey","<svg onload=alert(1)>");rejected(root.toString());});
        test("catalog price key required even when nullable",()->{JSONObject root=json(catalogState());root.getJSONArray("catalog").getJSONObject(0).remove("defaultPrice");rejected(root.toString());});
        test("active archived catalog state rejected",()->{JSONObject root=json(catalogState());root.getJSONArray("catalog").getJSONObject(0).put("archived",true);rejected(root.toString());});
        test("schema three units, partial sale, extra item and payment validate",()->{
            JSONObject x=SnapshotValidator.validate(fixture());require(x.getInt("schemaVersion")==3);
            require(x.getJSONArray("orders").getJSONObject(0).getJSONObject("sale").getJSONArray("lines").length()==3);
        });
        test("native rejects fractional pieces",()->{
            JSONObject x=json(fixture());x.getJSONArray("orders").getJSONObject(0).getJSONArray("lines").getJSONObject(1).put("grams",500);rejected(x.toString());
        });
        test("native rejects mismatched order unit",()->{
            JSONObject x=json(fixture());x.getJSONArray("orders").getJSONObject(0).getJSONArray("lines").getJSONObject(1).put("unit","kg");rejected(x.toString());
        });
        test("native rejects closing a partial collection",()->{
            JSONObject x=json(fixture());x.getJSONArray("events").getJSONObject(0).put("closed",true);rejected(x.toString());
        });
        test("native rejects payment above actual sale",()->{
            JSONObject x=json(fixture());x.getJSONArray("orders").getJSONObject(0).getJSONObject("payment").put("amount",999999);rejected(x.toString());
        });
        test("native rejects remote catalog image URI",()->{
            JSONObject x=json(fixture());x.getJSONArray("catalog").getJSONObject(0).put("photo","https://example.com/photo.jpg");rejected(x.toString());
        });
        test("draft persists across actual SQLite reopen without confirming an order",()->{
            String n="instrumentation-draft-"+System.nanoTime()+".db";
            try{
                try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                    require(json(d.save(0,fixture())).getBoolean("ok"));
                    require(json(d.saveDraft("{\"version\":1,\"revision\":1,\"ui\":{\"screen\":\"orderForm\"}}")).getBoolean("ok"));
                }
                try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                    require(!json(d.readDraft()).getString("text").isEmpty());require(json(d.load()).getInt("revision")==1);
                    require(json(d.saveDraft("")).getBoolean("ok"));require(json(d.readDraft()).getString("text").isEmpty());
                }
            }finally{getTargetContext().deleteDatabase(n);}
        });
        test("database v1 migration preserves state and creates draft table",()->{
            String n="instrumentation-migration-"+System.nanoTime()+".db";
            try{
                try(android.database.sqlite.SQLiteDatabase legacy=getTargetContext().openOrCreateDatabase(n,0,null)){
                    legacy.execSQL("CREATE TABLE state (id INTEGER PRIMARY KEY, revision INTEGER, payload TEXT, updated_at INTEGER)");
                    legacy.execSQL("CREATE TABLE history (revision INTEGER PRIMARY KEY, payload TEXT, updated_at INTEGER)");
                    legacy.execSQL("INSERT INTO state VALUES(1,7,?,1)",new Object[]{state()});legacy.setVersion(1);
                }
                try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                    require(json(d.load()).getInt("revision")==7);require(json(d.readDraft()).getString("text").isEmpty());
                    require(d.getReadableDatabase().getVersion()==2);
                }
            }finally{getTargetContext().deleteDatabase(n);}
        });
        test("corrupted head can recover valid history with revision guard",()->{
            String n="instrumentation-recovery-"+System.nanoTime()+".db";
            try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                require(json(d.save(0,state())).getBoolean("ok"));require(json(d.save(1,fixture())).getBoolean("ok"));
                d.getWritableDatabase().execSQL("UPDATE state SET payload='broken' WHERE id=1");
                require(!json(d.load()).getBoolean("ok"));require(json(d.recoveryList()).getJSONArray("history").getJSONObject(0).getBoolean("valid"));
                require(json(d.restoreHistory(1,1)).getString("error").equals("conflict"));
                require(json(d.restoreHistory(2,1)).getInt("revision")==3);require(json(d.load()).getBoolean("ok"));
            }finally{getTargetContext().deleteDatabase(n);}
        });
        test("snapshot larger than one cursor window saves, reloads and recovers",()->{
            String n="instrumentation-large-"+System.nanoTime()+".db";
            JSONObject root=json(catalogState());JSONObject product=root.getJSONArray("catalog").getJSONObject(0);
            StringBuilder pixels=new StringBuilder("data:image/jpeg;base64,");while(pixels.length()<179996)pixels.append("AAAA");
            org.json.JSONArray catalog=new org.json.JSONArray();
            for(int i=0;i<30;i++)catalog.put(json(product.toString()).put("id","photo-"+i).put("photo",pixels.toString()));
            root.put("catalog",catalog);String large=root.toString();require(large.length()>4*1024*1024);
            try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                require(json(d.save(0,large)).getInt("revision")==1);
                require(json(d.load()).getJSONObject("state").getJSONArray("catalog").length()==30);
                require(json(d.save(1,large)).getInt("revision")==2);
                require(json(d.recoveryList()).getJSONArray("history").getJSONObject(0).getBoolean("valid"));
                require(json(d.restoreHistory(2,1)).getInt("revision")==3);
                require(json(d.load()).getJSONObject("state").getJSONArray("catalog").getJSONObject(29).getString("photo").equals(pixels.toString()));
            }finally{getTargetContext().deleteDatabase(n);}
        });
        test("full storage reports failure and keeps the previous snapshot",()->{
            String n="instrumentation-full-"+System.nanoTime()+".db";
            JSONObject root=json(catalogState());root.getJSONArray("catalog").getJSONObject(0).put("photo","data:image/jpeg;base64,"+new String(new char[170000]).replace('\0','A'));
            try(AppDatabase d=new AppDatabase(getTargetContext(),n)){
                require(json(d.save(0,state())).getInt("revision")==1);
                android.database.sqlite.SQLiteDatabase raw=d.getWritableDatabase();long free=raw.getMaximumSize();
                raw.setMaximumSize(new java.io.File(raw.getPath()).length()+8192);
                require(json(d.save(1,root.toString())).getString("error").equals("storage"));
                require(json(d.load()).getInt("revision")==1&&json(d.load()).getJSONObject("state").getInt("schemaVersion")==1);
                raw.setMaximumSize(free);require(json(d.save(1,root.toString())).getInt("revision")==2);
            }finally{getTargetContext().deleteDatabase(n);}
        });
        test("native photo importer creates bounded JPEG",()->{
            android.graphics.Bitmap bitmap=android.graphics.Bitmap.createBitmap(1600,1200,android.graphics.Bitmap.Config.ARGB_8888);
            java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
            try{bitmap.eraseColor(0xff808080);require(bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out));}finally{bitmap.recycle();}
            String photo=PhotoImporter.read(new java.io.ByteArrayInputStream(out.toByteArray()));
            require(photo.startsWith("data:image/jpeg;base64,")&&photo.length()<=180000);
            byte[] bytes=android.util.Base64.decode(photo.substring(photo.indexOf(',')+1),android.util.Base64.DEFAULT);
            android.graphics.BitmapFactory.Options options=new android.graphics.BitmapFactory.Options();options.inJustDecodeBounds=true;
            android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);require(options.outWidth==512&&options.outHeight==384&&"image/jpeg".equals(options.outMimeType));
            android.media.ExifInterface exif=new android.media.ExifInterface(new java.io.ByteArrayInputStream(bytes));
            require(exif.getAttribute(android.media.ExifInterface.TAG_GPS_LATITUDE)==null);
        });
        test("native image importer rejects malformed bytes",()->{
            boolean rejected=false;try{PhotoImporter.read(new java.io.ByteArrayInputStream(new byte[]{1,2,3}));}catch(java.io.IOException ex){rejected=true;}require(rejected);
        });
        test("native importer bounds large input stream",()->{
            boolean rejected=false;try{PhotoImporter.read(new java.io.ByteArrayInputStream(new byte[10*1024*1024+1]));}catch(java.io.IOException ex){rejected=true;}require(rejected);
        });
        test("packaged WebView boot and restricted bridge",()->{
            Intent intent=new Intent(getTargetContext(),MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            MainActivity activity=(MainActivity)startActivitySync(intent);
            try{
                boolean ready=false;
                for(int n=0;n<80&&!ready;n++){
                    CountDownLatch done=new CountDownLatch(1);AtomicReference<String> result=new AtomicReference<>();
                    runOnMainSync(()->{if(activity.getWebViewForTesting()==null){done.countDown();return;}activity.getWebViewForTesting().evaluateJavascript("Boolean(window.LadleAppReady && window.LadleNative && document.querySelector('h1'))",value->{result.set(value);done.countDown();});});
                    require(done.await(5,TimeUnit.SECONDS));ready="true".equals(result.get());if(!ready)SystemClock.sleep(100);
                }
                require(ready);require(!AssetPolicy.canNavigate("https://example.com"));
            }finally{runOnMainSync(activity::finish);}
        });
        complete();
    }
    private void complete() {
        Bundle result=new Bundle();result.putString("RESULTS_OK",failed==0&&current==planned?"true":"false");
        result.putString("stream","\nNative device tests: "+passed+" passed, "+failed+" failed\n");
        finish(Activity.RESULT_OK,result);
    }

    // ---- Acceptance through the real screens, WebView bridge and the app's own SQLite file ----
    private static final String[] FIRST={"setup","catalog","dates","plan","invalid","partial","prepare","payment","close","cancel","lists","looks",
        "backup-cancel","backup","restore-damaged","restore-foreign","restore","photo-cancel","photo","journal","mark","draft","rotated"};
    private MainActivity screen;private volatile String picker="ok";
    private java.io.File own(String name){return new java.io.File(getTargetContext().getFilesDir(),name);}
    private static void write(java.io.File f,String text) throws Exception{try(java.io.FileOutputStream o=new java.io.FileOutputStream(f)){o.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));}}
    private static String read(java.io.InputStream input) throws Exception{
        try(java.io.InputStream in=input){java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);return new String(out.toByteArray(),java.nio.charset.StandardCharsets.UTF_8);}
    }
    private String js(String code) throws Exception{
        CountDownLatch done=new CountDownLatch(1);AtomicReference<String> value=new AtomicReference<>();
        runOnMainSync(()->screen.getWebViewForTesting().evaluateJavascript(code,v->{value.set(v);done.countDown();}));
        if(!done.await(60,TimeUnit.SECONDS))throw new AssertionError("WebView does not answer");
        Object x=new org.json.JSONArray("["+value.get()+"]").get(0);return x==JSONObject.NULL?null:String.valueOf(x);
    }
    private void inject() throws Exception{
        for(int n=0;n<300&&!"true".equals(js("Boolean(document.querySelector('main:not(.boot) h1') && !window.Acceptance)"));n++)SystemClock.sleep(100);
        js(read(getContext().getAssets().open("acceptance.js")));require("true".equals(js("Boolean(window.Acceptance)")));
    }
    private void open() throws Exception{screen=(MainActivity)startActivitySync(new Intent(getTargetContext(),MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));inject();}
    private void shut() throws Exception{runOnMainSync(screen::finish);for(int n=0;n<100&&!screen.isDestroyed();n++)SystemClock.sleep(100);require(screen.isDestroyed());}
    private String step(String name) throws Exception{
        js("Acceptance.run('"+name+"')");String result=null;
        for(int n=0;n<1800&&result==null;n++){SystemClock.sleep(100);result=js("window.Acceptance ? Acceptance.result : JSON.stringify({ok:true,info:'reload'})");}
        if(result==null)throw new AssertionError("No result");JSONObject r=json(result);
        if(!r.getBoolean("ok"))throw new AssertionError(r.getString("error"));return r.getString("info");
    }
    private void shot(String name){
        try{waitForIdleSync();SystemClock.sleep(700);android.graphics.Bitmap full=getUiAutomation().takeScreenshot();if(full==null)return;
            android.graphics.Bitmap soft=full.copy(android.graphics.Bitmap.Config.ARGB_8888,false);int longest=Math.max(soft.getWidth(),soft.getHeight());
            android.graphics.Bitmap small=android.graphics.Bitmap.createScaledBitmap(soft,soft.getWidth()*800/longest,soft.getHeight()*800/longest,true);
            try(java.io.FileOutputStream o=new java.io.FileOutputStream(own("shot-"+name+".jpg"))){small.compress(android.graphics.Bitmap.CompressFormat.JPEG,60,o);}
        }catch(Exception ignored){/* A missing picture must not hide a test result. */}
    }
    /** Answers the system file dialogs, so the app's own export, import and photo code runs on real files. */
    private void answerPickers() throws Exception{
        java.io.File jpeg=own("acceptance.jpg");android.graphics.Bitmap b=android.graphics.Bitmap.createBitmap(1600,1200,android.graphics.Bitmap.Config.ARGB_8888);b.eraseColor(0xff996644);
        try(java.io.FileOutputStream o=new java.io.FileOutputStream(jpeg)){b.compress(android.graphics.Bitmap.CompressFormat.JPEG,90,o);}b.recycle();
        android.media.ExifInterface exif=new android.media.ExifInterface(jpeg.getPath());exif.setAttribute(android.media.ExifInterface.TAG_ORIENTATION,"6");exif.saveAttributes();
        addMonitor(new ActivityMonitor(){
            @Override public ActivityResult onStartActivity(Intent intent){
                String action=intent.getAction();
                if(!Intent.ACTION_CREATE_DOCUMENT.equals(action)&&!Intent.ACTION_OPEN_DOCUMENT.equals(action))return null;
                if("cancel".equals(picker))return new ActivityResult(Activity.RESULT_CANCELED,null);
                String file="image/*".equals(intent.getType())?"acceptance.jpg":"ok".equals(picker)?"acceptance.ladle":"acceptance-"+picker+".ladle";
                return new ActivityResult(Activity.RESULT_OK,new Intent().setData(android.net.Uri.fromFile(own(file))));
            }
        });
    }
    private void acceptance() {
        planned=FIRST.length+1;
        test("acceptance starts only on an empty, freshly installed app",()->{
            try(AppDatabase d=new AppDatabase(getTargetContext())){if(json(d.load()).getInt("revision")!=0)throw new AssertionError("The app already holds data; refusing to continue");}
            answerPickers();open();
        });
        if(failed>0)return;
        for(String name:FIRST)test("acceptance: "+name,()->{
            picker=name.endsWith("-cancel")?"cancel":name.endsWith("-damaged")?"damaged":name.endsWith("-foreign")?"foreign":"ok";
            if(name.equals("rotated")){
                shot("form");getUiAutomation().setRotation(android.app.UiAutomation.ROTATION_FREEZE_90);
                for(int n=0;n<100&&!"true".equals(js("innerWidth>innerHeight"));n++)SystemClock.sleep(100);
                try{require("true".equals(js("innerWidth>innerHeight"))&&!screen.isDestroyed());step(name);shot("rotated");}finally{getUiAutomation().setRotation(android.app.UiAutomation.ROTATION_FREEZE_0);}
                return;
            }
            String info=step(name);
            if(name.equals("mark"))write(own("acceptance-mark.json"),info);
            if(name.equals("backup")){
                String text=read(new java.io.FileInputStream(own("acceptance.ladle")));require(!text.contains("Testkunde")&&!text.contains("Hofladen"));
                int at=text.indexOf("\"data\":\"")+48;write(own("acceptance-damaged.ladle"),text.substring(0,at)+(text.charAt(at)=='A'?'B':'A')+text.substring(at+1));write(own("acceptance-foreign.ladle"),"hello");
            }
            if(java.util.Arrays.asList("setup","partial","prepare","lists","photo").contains(name))shot(name);
        });
        // Leave the unfinished form open on purpose: the process is killed next.
    }
    private void verify() {
        planned=7;
        test("orders survive a killed process and an app update",()->{open();require(step("mark").equals(read(new java.io.FileInputStream(own("acceptance-mark.json")))));shot("draft-offered");});
        test("the unfinished form is offered again and can be saved",()->step("resume"));
        test("a damaged database is recovered from history on screen",()->{
            shut();try(AppDatabase d=new AppDatabase(getTargetContext())){d.getWritableDatabase().execSQL("UPDATE state SET payload=substr(payload,1,length(payload)/2) WHERE id=1");}
            open();shot("damaged");js("Acceptance.run('recover')");
            for(int n=0;n<300&&!"true".equals(js("Boolean(!window.Acceptance && window.LadleAppReady)"));n++){
                String r=js("window.Acceptance ? Acceptance.result : null");if(r!=null&&!json(r).getBoolean("ok"))throw new AssertionError(json(r).getString("error"));SystemClock.sleep(100);
            }
            inject();step("recovered");
        });
        test("400 more orders and 30 photos are stored in one snapshot",()->{Bundle b=new Bundle();b.putString("stream","INFO "+step("bulk")+"\n");sendStatus(0,b);});
        test("a large database opens after restart and takes orders",()->{
            shut();long start=SystemClock.elapsedRealtime();open();long ready=SystemClock.elapsedRealtime()-start;Bundle b=new Bundle();b.putString("stream","INFO start "+ready+" ms, "+step("big")+"\n");sendStatus(0,b);
        });
        test("no order was lost on the way",()->{JSONObject before=json(read(new java.io.FileInputStream(own("acceptance-mark.json"))));shut();
            try(AppDatabase d=new AppDatabase(getTargetContext())){org.json.JSONArray was=before.getJSONArray("orders"),now=json(d.load()).getJSONObject("state").getJSONArray("orders");require(now.length()==was.length()+401);for(int i=0;i<was.length();i++)require(was.get(i).toString().equals(now.get(i).toString()));}});
        test("test data is removed",()->{getTargetContext().deleteDatabase("laedle.db");for(String f:new String[]{"acceptance.jpg","acceptance.ladle","acceptance-damaged.ladle","acceptance-foreign.ladle","acceptance-mark.json"})own(f).delete();});
    }
}
