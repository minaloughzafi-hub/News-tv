// الاستخدام:
//   node prepare-android.js www       -> ينسخ ملفات الواجهة إلى مجلد www
//   node prepare-android.js manifest  -> يضيف صلاحيات التشغيل في الخلفية
//   node prepare-android.js java      -> يضيف إضافة ملء الشاشة الكامل
const fs = require("fs");
const path = require("path");

const mode = process.argv[2];

if (mode === "www") {
  fs.mkdirSync("www", { recursive: true });
  for (const f of ["index.html", "manifest.json", "sw.js", "icon.png"]) {
    fs.copyFileSync(f, path.join("www", f));
  }
  // مكتبة تشغيل HLS (تُثبَّت عبر npm install)
  fs.copyFileSync("node_modules/hls.js/dist/hls.min.js", path.join("www", "hls.min.js"));
  console.log("www ready");
} else if (mode === "manifest") {
  const p = "android/app/src/main/AndroidManifest.xml";
  let s = fs.readFileSync(p, "utf8");

  const perms = [
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.WAKE_LOCK",
  ];
  let add = "";
  for (const perm of perms) {
    if (!s.includes(perm)) add += `    <uses-permission android:name="${perm}" />\n`;
  }
  if (add) s = s.replace("</manifest>", add + "</manifest>");

  const svc = "io.capawesome.capacitorjs.plugins.foregroundservice.AndroidForegroundService";
  if (!s.includes(svc)) {
    s = s.replace(
      "</application>",
      `    <service android:name="${svc}" android:foregroundServiceType="mediaPlayback" android:exported="false" />\n    </application>`
    );
  }
  // السماح ببث http (كثير من الإذاعات العالمية غير مشفّرة)
  if (!s.includes("usesCleartextTraffic")) {
    s = s.replace("<application", '<application android:usesCleartextTraffic="true"');
  }
  fs.writeFileSync(p, s, "utf8");
  console.log("Manifest patched");
} else if (mode === "java") {
  // إضافة وضع ملء الشاشة الكامل (إخفاء شريط الحالة وأزرار النظام)
  const appId = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8")).appId;
  const dir = path.join("android/app/src/main/java", ...appId.split("."));
  fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(dir, "ImmersivePlugin.java"), `package ${appId};

import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Immersive")
public class ImmersivePlugin extends Plugin {

    @PluginMethod
    public void enter(final PluginCall call) {
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window w = getActivity().getWindow();
                w.getDecorView().setBackgroundColor(Color.BLACK);
                WindowCompat.setDecorFitsSystemWindows(w, false);
                if (Build.VERSION.SDK_INT >= 28) {
                    WindowManager.LayoutParams lp = w.getAttributes();
                    lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                    w.setAttributes(lp);
                }
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsetsCompat.Type.systemBars());
                call.resolve();
            }
        });
    }

    @PluginMethod
    public void exit(final PluginCall call) {
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Window w = getActivity().getWindow();
                WindowCompat.setDecorFitsSystemWindows(w, true);
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                c.show(WindowInsetsCompat.Type.systemBars());
                call.resolve();
            }
        });
    }
}
`);

  fs.writeFileSync(path.join(dir, "MainActivity.java"), `package ${appId};

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmersivePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`);
  console.log("Immersive plugin written to " + dir);
} else {
  console.error("usage: node prepare-android.js www|manifest|java");
  process.exit(1);
}
