import { ImageResponse } from "next/og";
import { ICONS, THEMES, type CardImage, type IconId } from "./pipeline";

// 카드 구현 단계의 도구: 카드 명세 → PNG. 에이전트가 아니라 정해진 코드가 그린다.

// 24×24 선 그림. 굵기·색은 그릴 때 정한다.
const ICON_PATHS: Record<IconId, string> = {
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  sparkles: "M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  cup: "M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M16 11h1.5a2.5 2.5 0 0 1 0 5H16 M8 3c-.8 1 .8 2 0 3 M12 3c-.8 1 .8 2 0 3 M3 21h16",
  lamp: "M8 3h8l3 7H5z M12 10v8 M8 21h8 M12 18v3",
  book: "M3 5a2 2 0 0 1 2-1h5a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H3z M21 5a2 2 0 0 0-2-1h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z",
  bed: "M3 18V6 M3 13h18v5 M21 13v-1a3 3 0 0 0-3-3h-8v4 M6 11h2",
  phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 18h2",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  heart: "M12 20s-7-4.4-9-9a4.5 4.5 0 0 1 9-2 4.5 4.5 0 0 1 9 2c-2 4.6-9 9-9 9z",
  leaf: "M5 19c0-9 6-14 15-14 0 9-5 15-14 15 M5 19l8-8",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4",
  drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  pencil: "M4 20l1-4L16 5l3 3L8 19z M14 7l3 3",
  check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 12l3 3 5-6",
  snow: "M12 2v20 M3.3 7l17.4 10 M3.3 17l17.4-10 M9 4l3 2 3-2 M9 20l3-2 3 2",
  bulb: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  walk: "M13 4.5a1.5 1.5 0 1 0 0-.01 M10 21l2-6 3 3v3 M12 15l-1-5 3 1 2 3 M11 10l-3 2v3",
};

// 구글 폰트에서 카드에 쓰인 글자만 담긴 TTF를 받아 온다(한글 전체 글꼴은 너무 커서).
const fontCache = new Map<string, Promise<ArrayBuffer>>();
function googleFont(family: string, weight: number, text: string) {
  const key = `${family}:${weight}:${text}`;
  let p = fontCache.get(key);
  if (!p) {
    p = (async () => {
      const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`;
      const css = await (await fetch(url)).text();
      const m = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
      if (!m) throw new Error(`글꼴을 받지 못했습니다: ${family}`);
      return (await fetch(m[1])).arrayBuffer();
    })();
    fontCache.set(key, p);
    p.catch(() => fontCache.delete(key));
    if (fontCache.size > 200) fontCache.delete(fontCache.keys().next().value!);
  }
  return p;
}

// 언어별 글꼴과 '넘겨 보기' 문구. 명조 글꼴에는 일본어 가나가 없어서 일본어는 Noto JP를 쓴다.
const LANG_STYLE = {
  ko: { serif: ["Nanum+Myeongjo", 800], sans: ["Noto+Sans+KR", 500], next: "넘겨 보기 →", keepAll: true },
  en: { serif: ["Noto+Serif", 700], sans: ["Noto+Sans", 500], next: "Swipe →", keepAll: true },
  ja: { serif: ["Noto+Serif+JP", 700], sans: ["Noto+Sans+JP", 500], next: "次へ →", keepAll: false },
} as const;

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export async function renderCard(card: CardImage, width = 1080) {
  const s = width / 1080;
  const ls = LANG_STYLE[card.lang] ?? LANG_STYLE.ko;
  const NEXT_LABEL = ls.next;
  const t = THEMES[card.theme] ?? THEMES.night;
  const icon = ICONS.includes(card.icon) ? card.icon : "sparkles";
  const last = card.index === card.total - 1;
  // 명조 글꼴에는 ①~⑨가 없어서, 맨 앞 동그라미 숫자는 따로 그린다.
  const circled = card.title.match(/^([\u2460-\u2468])\s*/);
  const badge = circled ? String(circled[1].charCodeAt(0) - 0x2460 + 1) : null;
  const titleLines = card.title.slice(circled ? circled[0].length : 0).split("\n").slice(0, 3);
  const titlePx = (card.lang === "en" ? (card.titleSize === "lg" ? 70 : 60) : card.titleSize === "lg" ? 82 : 68) * s;

  const [serif, sans] = await Promise.all([
    googleFont(ls.serif[0], ls.serif[1], card.title.replace(/\n/g, "")),
    googleFont(ls.sans[0], ls.sans[1], card.body + card.chip + NEXT_LABEL + "123456789"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          padding: 72 * s,
          color: t.text,
          backgroundImage: `linear-gradient(180deg, ${t.bgTop} 0%, ${t.bgBottom} 100%)`,
          fontFamily: "Sans",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 60 * s,
            width: 1080 * s,
            height: 900 * s,
            display: "flex",
            backgroundImage: `radial-gradient(circle at 50% 38%, ${rgba(t.accent, 0.2)} 0%, ${rgba(t.accent, 0.06)} 30%, ${rgba(t.accent, 0)} 55%)`,
          }}
        />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div
            style={{
              display: "flex",
              border: `${2 * s}px solid ${t.accent}`,
              borderRadius: 999,
              padding: `${10 * s}px ${26 * s}px`,
              fontSize: 26 * s,
              color: t.accent,
            }}
          >
            {card.chip}
          </div>
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            width={200 * s}
            height={200 * s}
            viewBox="0 0 24 24"
            fill="none"
            stroke={t.accent}
            strokeWidth={0.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={ICON_PATHS[icon]} />
          </svg>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              marginTop: 70 * s,
              fontFamily: "Serif",
              fontSize: titlePx,
              lineHeight: 1.35,
              textAlign: "center",
            }}
          >
            {titleLines.map((line, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center" }}>
                {i === 0 && badge ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: titlePx * 0.82,
                      height: titlePx * 0.82,
                      marginRight: titlePx * 0.25,
                      borderRadius: 999,
                      border: `${3 * s}px solid ${t.accent}`,
                      color: t.accent,
                      fontFamily: "Sans",
                      fontSize: titlePx * 0.5,
                    }}
                  >
                    {badge}
                  </div>
                ) : null}
                {line}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", width: 64 * s, height: 2 * s, margin: `${44 * s}px 0`, backgroundColor: t.accent, opacity: 0.6 }} />
          <div
            style={{
              display: "flex",
              maxWidth: 820 * s,
              fontSize: 34 * s,
              lineHeight: 1.6,
              textAlign: "center",
              color: t.muted,
              wordBreak: ls.keepAll ? "keep-all" : "normal",
            }}
          >
            {card.body}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 12 * s }}>
            {Array.from({ length: card.total }, (_, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  height: 10 * s,
                  width: (i === card.index ? 40 : 10) * s,
                  borderRadius: 999,
                  backgroundColor: i === card.index ? t.accent : t.muted,
                  opacity: i === card.index ? 1 : 0.4,
                }}
              />
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 24 * s, color: t.muted, opacity: last ? 0 : 1 }}>{NEXT_LABEL}</div>
        </div>
      </div>
    ),
    {
      width,
      height: Math.round(width * 1.25),
      fonts: [
        { name: "Serif", data: await serif, weight: ls.serif[1], style: "normal" },
        { name: "Sans", data: await sans, weight: ls.sans[1], style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
  );
}

export async function renderCardBase64(card: CardImage, width = 540) {
  const res = await renderCard(card, width);
  return Buffer.from(await res.arrayBuffer()).toString("base64");
}
