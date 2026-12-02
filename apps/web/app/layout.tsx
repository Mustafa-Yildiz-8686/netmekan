import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "netmekan",
    template: "%s · netmekan",
  },
  description: "netmekan — forum, sözlük, sohbet ve daha fazlası. İnternetin ortak mekânı.",
  applicationName: "netmekan",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
