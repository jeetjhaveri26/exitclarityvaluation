import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "@/components/providers/session-provider";
import { CompanyProvider } from "@/components/providers/company-provider";

const inter = Inter({
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ExitClarity - M&A Narrative Copilot",
  description: "Turn your business reality into a buyer-ready story and strategic roadmap",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <SessionProvider>
          <CompanyProvider>{children}</CompanyProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
