import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "QuickSeat - Real-Time Event Ticketing",
  description: "Book seats without overselling",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
