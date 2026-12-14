import { decodeCard } from "@/app/lib/pipeline";
import { renderCard } from "@/app/lib/render";

// 카드 한 장 PNG. 주소에 카드 명세가 들어 있어 같은 주소는 늘 같은 그림이다.
// AI를 부르지 않으므로 데모 코드 없이 열린다.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const d = url.searchParams.get("d") ?? "";
  const width = url.searchParams.get("w") === "540" ? 540 : 1080;
  if (!d || d.length > 4000) return new Response("bad card", { status: 400 });
  try {
    const card = decodeCard(d);
    if (card.title.length > 80 || card.body.length > 140 || card.chip.length > 30) {
      return new Response("card text too long", { status: 400 });
    }
    return await renderCard(card, width);
  } catch {
    return new Response("bad card", { status: 400 });
  }
}
