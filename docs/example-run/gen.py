import os, math, re, subprocess, json, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

TXT = {
 "ko": [
  ("겨울 밤, 잠이 안 올 때", "오늘 밤부터 해 보는 5가지 루틴 🌙"),
  ("① 자기 1~2시간 전, 따뜻한 샤워", "데워진 몸이 천천히 식을 때 졸음이 오기 쉬워요"),
  ("② 방은 서늘하게, 이불은 포근하게", "난방을 너무 세게 틀면 오히려 뒤척일 수 있어요"),
  ("③ 불빛은 낮고 따뜻하게", "자기 30분 전엔 큰 조명 대신 스탠드, 폰은 멀리"),
  ("④ 오후엔 커피 대신 따뜻한 보리차", "카페인은 생각보다 오래 남아요"),
  ("⑤ 머릿속 걱정은 종이에 내려놓기", "내일 할 일 3줄 쓰고 노트 덮기 ✍️"),
  ("잘 자는 것도 연습이에요", "저장해 두고 오늘 밤 하나만 해 봐요"),
 ],
 "en": [
  ("Can't sleep on winter nights?", "5 small routines to try tonight 🌙"),
  ("① A warm shower 1–2 hours before bed", "Sleepiness often comes as your body cools down"),
  ("② Keep the room a little cool, the blanket cozy", "Too much heating can make you toss and turn"),
  ("③ Low, warm light", "30 min before bed: lamp on, big lights off, phone away"),
  ("④ Swap afternoon coffee for warm barley tea", "Caffeine lingers longer than you think"),
  ("⑤ Put your worries on paper", "Jot down 3 things to do tomorrow, then close the notebook ✍️"),
  ("Good sleep takes practice", "Save this and try just one tonight"),
 ],
 "ja": [
  ("冬の夜、眠れないときに", "今夜からできる5つのルーティン 🌙"),
  ("① 寝る1〜2時間前に、ぬるめのお風呂かシャワー", "温まった体がゆっくり冷えていくと、眠気が訪れやすくなります"),
  ("② 部屋は少しひんやり、布団はふかふかに", "暖房が強すぎると、かえって寝返りが増えることも"),
  ("③ 明かりは低く、あたたかい色に", "寝る30分前は大きな照明を消してスタンドだけ。スマホは遠くへ"),
  ("④ 午後はコーヒーより、あたたかい麦茶", "カフェインは思ったより長く残ります"),
  ("⑤ 心配ごとは紙に書き出す", "明日やることを3行書いて、ノートを閉じる ✍️"),
  ("よく眠るのも練習のうち", "保存して、今夜ひとつだけ試してみて"),
 ],
}
FOOT = {"ko": "잠 문제가 오래가면 전문가와 상담해 보세요",
        "en": "If sleep trouble lasts, talk to a professional",
        "ja": "眠れない日が続くなら専門家に相談を"}
PILL = {"ko": "겨울 밤 수면 루틴", "en": "WINTER SLEEP ROUTINE", "ja": "冬の夜の睡眠ルーティン"}
SWIPE = {"ko": "넘겨 보기 →", "en": "Swipe →", "ja": "スワイプ →"}
START = {  # 장별 큰 글씨 시작 크기
 "ko": [104, 80, 80, 84, 80, 80, 96],
 "en": [92, 74, 66, 88, 70, 80, 96],
 "ja": [96, 68, 76, 80, 76, 84, 92],
}
MIN = {"ko": 64, "en": 56, "ja": 60}
LH = {"ko": 1.28, "en": 1.15, "ja": 1.32}

# ---------- SVG ----------
def star(x, y, s, op=1):
    return (f'<path d="M{x},{y-s} Q{x},{y} {x+s},{y} Q{x},{y} {x},{y+s} Q{x},{y} {x-s},{y} Q{x},{y} {x},{y-s} Z" '
            f'fill="#f3d79a" stroke="none" opacity="{op}"/>')
G = '<g stroke="#d9b876" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="rgba(244,236,220,.06)">'
def svg(inner, extra=""):
    return f'<svg class="art" viewBox="0 0 600 440" width="600" height="440" xmlns="http://www.w3.org/2000/svg">{inner}</svg>'
def steam(x, y0, y1, op):
    h = (y1 - y0)
    return (f'<path d="M{x},{y1} C{x-22},{y1-h*.25} {x+22},{y1-h*.5} {x},{y1-h*.75} S{x-10},{y0+4} {x},{y0}" '
            f'fill="none" stroke="#f4ecdc" stroke-width="5" stroke-linecap="round" opacity="{op}"/>')
def snowflake(cx, cy, r):
    out = ""
    for k in range(6):
        a = math.radians(60 * k - 90)
        x2, y2 = cx + r * math.cos(a), cy + r * math.sin(a)
        out += f'<line x1="{cx}" y1="{cy}" x2="{x2:.1f}" y2="{y2:.1f}"/>'
        bx, by = cx + r * .62 * math.cos(a), cy + r * .62 * math.sin(a)
        for d in (-40, 40):
            b = a + math.radians(d)
            out += f'<line x1="{bx:.1f}" y1="{by:.1f}" x2="{bx+14*math.cos(b):.1f}" y2="{by+14*math.sin(b):.1f}"/>'
    return f'<g fill="none" stroke-width="4">{out}</g>'

def crescent(cx, cy, r, mid, filt=""):
    return (f'<defs><mask id="{mid}"><rect width="600" height="440" fill="#fff"/>'
            f'<circle cx="{cx+r*.4}" cy="{cy-r*.2}" r="{r}" fill="#000"/></mask></defs>'
            f'<g {filt}><circle cx="{cx}" cy="{cy}" r="{r}" fill="#f3d79a" mask="url(#{mid})"/></g>')

def art(n):
    if n == 1:
        stars = [(60,60,14),(520,50,18),(150,370,12),(540,330,16),(470,150,10),(70,200,12),(250,40,10),(400,400,12)]
        dots = [(110,120),(200,420),(330,410),(560,230),(500,390),(40,330)]
        s = crescent(300, 220, 150, "m1", 'style="filter:drop-shadow(0 0 40px rgba(243,215,154,.6))"')
        s += "".join(star(*t) for t in stars)
        s += "".join(f'<circle cx="{x}" cy="{y}" r="4" fill="#f4ecdc" opacity=".5"/>' for x, y in dots)
        return svg(s)
    if n == 2:
        s = G
        s += '<path d="M420,30 L420,90 L330,90" fill="none"/>'
        s += '<path d="M230,120 A70,70 0 0 1 370,120 Z" fill="rgba(244,236,220,.12)"/>'
        s += '</g>'
        for x, y0, l, o in zip(range(240, 361, 20), (165,200,170,215,175,205,168), (60,45,70,40,65,50,55), (.8,.5,.7,.4,.8,.55,.6)):
            s += f'<line x1="{x}" y1="{y0}" x2="{x}" y2="{y0+l}" stroke="#f3d79a" stroke-width="5" stroke-linecap="round" opacity="{o}"/>'
        s += steam(220, 310, 420, .45) + steam(300, 320, 425, .45) + steam(380, 310, 420, .45)
        return svg(s)
    if n == 3:
        s = G
        s += '<rect x="110" y="160" width="130" height="60" rx="24" fill="rgba(244,236,220,.12)"/>'
        s += '<rect x="90" y="200" width="420" height="180" rx="40" fill="rgba(244,236,220,.08)"/>'
        s += '<line x1="130" y1="265" x2="470" y2="265" stroke-width="4" stroke-dasharray="4 14"/>'
        s += '<line x1="130" y1="320" x2="470" y2="320" stroke-width="4" stroke-dasharray="4 14"/>'
        s += '<rect x="60" y="120" width="30" height="280" rx="14" fill="rgba(244,236,220,.1)"/>'
        s += '<rect x="60" y="380" width="480" height="20" rx="6" fill="rgba(244,236,220,.08)"/>'
        s += '<line x1="80" y1="400" x2="80" y2="430" stroke-width="8"/><line x1="520" y1="400" x2="520" y2="430" stroke-width="8"/>'
        s += snowflake(120, 70, 46)
        s += '<rect x="400" y="30" width="120" height="110" rx="8"/><line x1="460" y1="30" x2="460" y2="140" stroke-width="4"/><line x1="400" y1="85" x2="520" y2="85" stroke-width="4"/>'
        s += '</g>'
        for x, y in [(425,55),(485,60),(430,112),(490,115)]:
            s += f'<circle cx="{x}" cy="{y}" r="5" fill="#f4ecdc" opacity=".8"/>'
        return svg(s)
    if n == 4:
        s = ('<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d79a" stop-opacity=".35"/>'
             '<stop offset=".7" stop-color="#ffb35c" stop-opacity=".1"/><stop offset="1" stop-color="#ff9f43" stop-opacity="0"/></linearGradient></defs>')
        s += '<polygon points="200,190 400,190 500,420 100,420" fill="url(#lg)" stroke="none"/>'
        s += G
        s += '<polygon points="230,90 370,90 410,190 190,190" fill="rgba(243,215,154,.18)"/>'
        s += '<line x1="300" y1="190" x2="300" y2="360"/>'
        s += '<ellipse cx="300" cy="370" rx="90" ry="18" fill="rgba(244,236,220,.1)"/>'
        s += '</g>'
        s += '<rect x="500" y="20" width="90" height="40" rx="8" fill="none" stroke="#d9b876" stroke-width="4" opacity=".2"/>'
        return svg(s)
    if n == 5:
        s = G
        s += '<ellipse cx="300" cy="395" rx="150" ry="22" fill="rgba(244,236,220,.08)"/>'
        s += '<path d="M397,230 A55,55 0 0 1 388,335" fill="none"/>'
        s += '<path d="M200,190 L400,190 L380,380 L220,380 Z" fill="rgba(244,236,220,.1)"/>'
        s += '<ellipse cx="300" cy="190" rx="100" ry="20" fill="#b98a4e" fill-opacity=".85"/>'
        s += '</g>'
        s += steam(260, 40, 160, .5) + steam(300, 50, 170, .5) + steam(340, 40, 160, .5)
        return svg(s)
    if n == 6:
        s = G
        s += '<rect x="110" y="80" width="185" height="300" rx="6" fill="rgba(244,236,220,.1)"/>'
        s += '<rect x="305" y="80" width="185" height="300" rx="6" fill="rgba(244,236,220,.1)"/>'
        s += '<line x1="300" y1="80" x2="300" y2="380" stroke-width="4"/>'
        for y in (150, 210, 270):
            s += f'<rect x="312" y="{y-8}" width="16" height="16" rx="3" stroke-width="3" fill="none"/>'
            s += f'<line x1="340" y1="{y}" x2="465" y2="{y}" stroke-width="4"/>'
        s += ('<g transform="translate(495,350) rotate(-35)"><rect x="-70" y="-13" width="110" height="26" rx="3" fill="rgba(244,236,220,.12)"/>'
              '<polygon points="-70,-13 -70,13 -102,0" fill="#d9b876"/></g>')
        s += '</g>'
        return svg(s)
    if n == 7:
        s = '<defs><filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter></defs>'
        s += '<circle cx="300" cy="250" r="140" fill="#f3d79a" opacity=".18" filter="url(#bl)"/>'
        s += crescent(110, 80, 40, "m7")
        s += "".join(star(x, y, r) for x, y, r in [(500,60,14),(545,170,10),(60,190,10),(450,30,10),(230,50,12)])
        s += '<line x1="220" y1="372" x2="380" y2="372" stroke="#d9b876" stroke-width="6" stroke-linecap="round"/>'
        s += '<rect x="250" y="330" width="100" height="40" rx="12" fill="rgba(244,236,220,.1)" stroke="#d9b876" stroke-width="6"/>'
        s += '<circle cx="300" cy="250" r="80" fill="#f3d79a" fill-opacity=".55" stroke="#d9b876" stroke-width="6"/>'
        return svg(s)

def H(n, lang, fs, body_extra=""):
    t1, t2 = TXT[lang][n-1]
    if lang == "ko": t1 = t1.replace("1~2시간 전,", '<span style="white-space:nowrap">1~2시간 전,</span>')
    if lang == "ja" and n == 2: t2 = t2.replace("冷えていくと、", '<span style="white-space:nowrap">冷えていくと、</span>')
    t1 = re.sub("([①②③④⑤])", r'<span class="num">\1</span>', t1)
    t1 = t1.replace("1–2", '<span style="white-space:nowrap">1–2</span>')
    dots = "".join('<span class="on"></span>' if i == n else '<span></span>' for i in range(1, 8))
    top = 660 if n == 7 else 680
    glow = "#f3d79a;opacity:.28" if n == 7 else "#d9b876;opacity:.22"
    foot = ""
    if n == 7:
        foot = f'<div class="rule"></div><p class="legal">{FOOT[lang]}</p>'
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"></head><body>
<div class="top"><span class="acct">@account</span><span class="pill">{PILL[lang]}</span></div>
<div class="glow" style="background:{glow}"></div>
{art(n)}
<div class="txt" style="top:{top}px"><h1 style="font-size:{fs}px">{t1}</h1><div class="gl"></div><p class="sub">{t2}</p></div>
{foot}
<div class="bot"><span class="dots">{dots}</span><span class="swipe">{(SWIPE[lang][:-1] + "<span style=\"font-family:'Avenir Next'\">→</span>") if n < 7 else ""}</span></div>
{body_extra}</body></html>'''


CSS = r"""*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;overflow:hidden}
body{position:relative;color:#f4ecdc;font-family:"Apple SD Gothic Neo","Apple Color Emoji",sans-serif;
 background:
  radial-gradient(620px 520px at 50% 30%, rgba(217,184,118,.18), transparent 65%),
  radial-gradient(800px 700px at 100% 0%, rgba(42,16,32,.85), transparent 60%),
  radial-gradient(800px 800px at 0% 100%, rgba(42,16,32,.65), transparent 60%),
  linear-gradient(170deg,#161b3d 0%,#0e0d24 50%,#07040f 100%);}
body:before{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;
 background:radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(7,4,15,.75) 100%)}
body:after{content:"";position:absolute;inset:0;opacity:.12;pointer-events:none;z-index:6;
 background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/></filter><rect width='200' height='200' filter='url(%23n)' opacity='.5'/></svg>");}
.top{position:absolute;top:64px;left:80px;right:80px;height:56px;display:flex;justify-content:space-between;align-items:center;z-index:7}
.acct{font-family:"Avenir Next","Apple Color Emoji",sans-serif;font-weight:600;font-size:28px;color:#d9b876;letter-spacing:.02em}
.pill{border:2px solid rgba(217,184,118,.6);border-radius:999px;padding:10px 26px;font-size:26px;color:#d9b876;background:rgba(217,184,118,.08)}
.bot{position:absolute;bottom:64px;left:80px;right:80px;height:40px;display:flex;justify-content:space-between;align-items:center;z-index:7}
.dots{display:flex;align-items:center}
.dots span{display:block;width:14px;height:14px;border-radius:50%;background:rgba(217,184,118,.30);margin-right:10px}
.dots span.on{width:44px;border-radius:999px;background:#d9b876}
.swipe{font-size:26px;color:#a99f8c}
.glow{position:absolute;left:290px;top:220px;width:500px;height:380px;border-radius:50%;filter:blur(70px)}
.art{position:absolute;left:240px;top:190px}
.txt{position:absolute;left:80px;right:80px;display:flex;flex-direction:column;align-items:center;text-align:center;z-index:3}
h1{max-width:920px;font-weight:400;text-wrap:balance;overflow-wrap:break-word;color:#f4ecdc}
.gl{width:80px;height:2px;background:#d9b876;opacity:.7;margin:34px 0}
.sub{max-width:860px;color:#e3d9c6;text-wrap:balance;overflow-wrap:break-word}
.rule{position:absolute;left:390px;width:300px;bottom:200px;height:1px;background:#d9b876;opacity:.45;z-index:3}
.legal{position:absolute;left:80px;right:80px;bottom:150px;text-align:center;font-size:26px;line-height:1.4;color:#a99f8c;z-index:3}
.num{font-family:"Apple SD Gothic Neo","Hiragino Sans",sans-serif;font-weight:600;color:#d9b876;-webkit-text-stroke:0}
html[lang=ko] h1{font-family:"AppleMyungjo","Apple SD Gothic Neo","Apple Color Emoji",serif;-webkit-text-stroke:2px currentColor;line-height:1.28;letter-spacing:-.02em;word-break:keep-all}
html[lang=ko] .sub{font-family:"Apple SD Gothic Neo","Apple Color Emoji",sans-serif;font-weight:500;font-size:38px;line-height:1.5;word-break:keep-all}
html[lang=ko] .pill,html[lang=ko] .swipe{font-family:"Apple SD Gothic Neo","Apple Color Emoji",sans-serif}
html[lang=ko] .pill{font-weight:600}
html[lang=ko] .swipe{font-weight:500}
html[lang=ko] .legal{font-family:"Apple SD Gothic Neo","Apple Color Emoji",sans-serif;font-weight:400}
html[lang=en] h1{font-family:"Baskerville","Hiragino Mincho ProN","Apple Color Emoji",serif;font-weight:600;line-height:1.15;letter-spacing:0;hyphens:none}
html[lang=en] .sub{font-family:"Avenir Next","Apple Color Emoji",sans-serif;font-weight:500;font-size:36px;line-height:1.42}
html[lang=en] .pill,html[lang=en] .swipe,html[lang=en] .legal{font-family:"Avenir Next","Apple Color Emoji",sans-serif}
html[lang=en] .pill{font-weight:600;letter-spacing:.12em}
html[lang=en] .swipe{font-weight:500}
html[lang=en] .legal{font-weight:400}
html[lang=ja] h1{font-family:"Hiragino Mincho ProN","Apple Color Emoji",serif;font-weight:600;line-height:1.32;letter-spacing:0;word-break:auto-phrase}
html[lang=ja] .sub{font-family:"Hiragino Sans","Apple Color Emoji",sans-serif;font-weight:400;font-size:34px;line-height:1.62;word-break:auto-phrase}
html[lang=ja] .pill,html[lang=ja] .swipe,html[lang=ja] .legal{font-family:"Hiragino Sans","Apple Color Emoji",sans-serif}
html[lang=ja] .pill{font-weight:600}
html[lang=ja] .swipe{font-weight:400}
html[lang=ja] .legal{font-weight:300}
"""
MEASURE = """<script>addEventListener('load',()=>{const h=document.querySelector('h1'),p=document.querySelector('.sub'),t=document.querySelector('.txt');
const lh=s=>parseFloat(getComputedStyle(s).lineHeight);
const o={h:Math.round(h.offsetHeight/lh(h)),p:Math.round(p.offsetHeight/lh(p)),bottom:Math.round(t.getBoundingClientRect().bottom),
 top:Math.round(t.getBoundingClientRect().top),w:Math.round(h.scrollWidth)};
document.title=JSON.stringify(o);const e=document.createElement('pre');e.id='M';e.textContent=JSON.stringify(o);document.body.appendChild(e)})</script>"""

def measure(path):
    html = open(path).read().replace("</body>", MEASURE + "</body>")
    tmp = path + ".m.html"
    open(tmp, "w").write(html)
    out = subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--window-size=1080,1350", "--virtual-time-budget=3000", "--dump-dom", "file://" + tmp],
                         capture_output=True, text=True).stdout
    os.remove(tmp)
    m = re.search(r'<pre id="M">(.*?)</pre>', out)
    return json.loads(m.group(1)) if m else None

if __name__ == "__main__":
    report = []
    for lang in ("ko", "en", "ja"):
        d = os.path.join(ROOT, lang); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "style.css"), "w").write(CSS)
        for n in range(1, 8):
            fs = START[lang][n-1]; p = os.path.join(d, f"s{n}.html")
            while True:
                open(p, "w").write(H(n, lang, fs))
                m = measure(p)
                limit = 1100 if n == 7 else 1180
                if m and m["h"] <= 2 and m["bottom"] <= limit: break
                if fs - 4 < MIN[lang]: break
                fs -= 4
            report.append((lang, n, START[lang][n-1], fs, m))
            print(lang, n, START[lang][n-1], "->", fs, m, flush=True)
