import type { Metadata } from "next";
import { Inter, Noto_Sans_SC } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { LingoProvider } from "@/components/LingoProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansSC = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-noto-sc",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lingo — Tự học tiếng Trung đa luồng",
  description:
    "Website tự học tiếng Trung theo từng phiên 10 phút: Luyện thi HSK 1–6 và tiếng Trung theo 8 ngành nghề, tích hợp SRS, gõ Pinyin-to-Hanzi và AI Roleplay.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${notoSansSC.variable}`}>
      <body className="bg-blush-paper text-ink antialiased">
        <LingoProvider>
          <AppHeader />
          <div className="min-h-[calc(100dvh-64px)]">{children}</div>
        </LingoProvider>
      </body>
    </html>
  );
}

