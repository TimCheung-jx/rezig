import type { Metadata, Viewport } from "next";
import "./globals.css";

import ConsentGate from "@/components/ConsentGate";

export const metadata: Metadata = {
  title: "Rezig 睿泽 · 读懂孩子的心",
  description:
    "装在口袋里的儿童心理分析师——帮爸妈看懂孩子行为背后的密码。",
};

// viewport-fit=cover 让页面能用到 iPhone 的安全区(刘海/Home 指示条)
export const viewport: Viewport = {
  themeColor: "#0a1729",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        {/* 水彩晕染底,内容浮在它上面 */}
        <div className="wc-wash" aria-hidden="true" />
        <div className="relative z-10 flex min-h-dvh flex-1 flex-col">
          <ConsentGate>{children}</ConsentGate>
        </div>
      </body>
    </html>
  );
}
