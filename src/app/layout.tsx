import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BloomSugar — GDM Screening, MNT Diet & Home Glucose Companion",
  description:
    "A warm, reassuring clinical companion for Gestational Diabetes Mellitus (GDM) OGTT screening, 2-week Medical Nutrition Therapy (MNT), and home blood glucose charting.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#faf7f2] text-[#1e292b] antialiased">
        {children}
      </body>
    </html>
  );
}
