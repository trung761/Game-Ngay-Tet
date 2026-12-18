import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Góc Tết · Chơi Tết cùng hội bạn",
  description: "Tính điểm, vòng quay lì xì, xin quẻ đầu năm: chơi chung một máy hoặc mỗi người một điện thoại.",
  applicationName: "Góc Tết",
  appleWebApp: { capable: true, title: "Góc Tết", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f1f5f9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
