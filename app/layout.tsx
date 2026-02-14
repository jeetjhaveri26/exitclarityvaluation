import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/session-provider";
import { CompanyProvider } from "@/components/providers/company-provider";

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
      <body>
        <SessionProvider>
          <CompanyProvider>{children}</CompanyProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
