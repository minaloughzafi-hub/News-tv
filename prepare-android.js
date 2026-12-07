// الاستخدام:
//   node prepare-android.js www       -> ينسخ ملفات الواجهة إلى مجلد www
//   node prepare-android.js manifest  -> يضيف صلاحيات التشغيل في الخلفية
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
} else {
  console.error("usage: node prepare-android.js www|manifest");
  process.exit(1);
}
