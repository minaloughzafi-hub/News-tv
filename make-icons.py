# يولّد أيقونات أندرويد من icon.png مباشرة داخل مجلد android/app/src/main/res
import pathlib
from PIL import Image, ImageDraw

RES = pathlib.Path("android/app/src/main/res")
src = Image.open("icon.png").convert("RGBA")

LAUNCHER = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
STATUS = {"mdpi": 24, "hdpi": 36, "xhdpi": 48, "xxhdpi": 72, "xxxhdpi": 96}


def rounded(img, radius_ratio):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), int(s * radius_ratio), fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


def circle(img):
    s = img.size[0]
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, s - 1, s - 1), fill=255)
    out = img.copy()
    out.putalpha(mask)
    return out


# الرسمة بدون الخلفية البيضاء (للأيقونة التكيفية + أيقونة الإشعار)
rgb = src.convert("RGB")
alpha = rgb.convert("L").point(lambda v: 0 if v > 245 else 255)
art = src.copy()
art.putalpha(alpha)
art = art.crop(art.getbbox())

for d, size in LAUNCHER.items():
    folder = RES / f"mipmap-{d}"
    folder.mkdir(parents=True, exist_ok=True)
    base = src.resize((size, size), Image.LANCZOS)
    rounded(base, 0.18).save(folder / "ic_launcher.png")
    circle(base).save(folder / "ic_launcher_round.png")

for d, size in FOREGROUND.items():
    folder = RES / f"mipmap-{d}"
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    w = int(size * 0.56)
    h = round(art.height * w / art.width)
    a = art.resize((w, h), Image.LANCZOS)
    canvas.paste(a, ((size - w) // 2, (size - h) // 2), a)
    canvas.save(folder / "ic_launcher_foreground.png")

for d, size in STATUS.items():
    folder = RES / f"drawable-{d}"
    folder.mkdir(parents=True, exist_ok=True)
    w = int(size * 0.9)
    h = round(art.height * w / art.width)
    a = art.resize((w, h), Image.LANCZOS)
    white = Image.new("RGBA", a.size, (255, 255, 255, 255))
    white.putalpha(a.getchannel("A"))
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(white, ((size - w) // 2, (size - h) // 2), white)
    canvas.save(folder / "ic_stat_radio.png")

values = RES / "values"
values.mkdir(parents=True, exist_ok=True)
(values / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    '    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n',
    encoding="utf-8",
)
print("Icons generated")
