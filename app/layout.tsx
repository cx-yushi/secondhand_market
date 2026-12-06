import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "丽院小集市",
  description: "丽院校园二手交易：按宿舍楼找闲置，当面验货，宿舍楼下自提",
  applicationName: "丽院小集市",
  openGraph: {
    title: "丽院小集市",
    description: "丽院校园二手交易：按宿舍楼找闲置，当面验货，宿舍楼下自提",
    type: "website",
    locale: "zh_CN",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#D9F5A6",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body className="bg-[#F0F3EE] text-[#1F2937] antialiased">
        <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-white shadow-[0_0_60px_rgba(31,41,55,0.10)]">
          <AuthProvider>{children}</AuthProvider>
        </div>
      </body>
    </html>
  );
}
