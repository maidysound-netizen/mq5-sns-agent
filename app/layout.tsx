import type { Metadata } from "next";
import { Nanum_Myeongjo, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

// 카드 결과물과 같은 명조(제목)와 읽기 쉬운 고딕(본문) 두 가지만 쓴다.
const myeongjo = Nanum_Myeongjo({
  variable: "--font-myeongjo",
  weight: ["400", "700", "800"],
  subsets: ["latin"],
  preload: false,
});

const notoSans = Noto_Sans_KR({
  variable: "--font-noto",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "SNS 캐러셀 에이전트 팀 · MQ5",
  description: "주제 한 줄로 인스타그램·스레드용 카드 일곱 장의 문안을 만드는 에이전트 팀",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${myeongjo.variable} ${notoSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
