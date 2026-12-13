import type { Metadata, Viewport } from "next";
import { Questrial } from "next/font/google";
import { THEME_KEY } from "@/lib/theme";
import "./globals.css";

const jakarta = Questrial({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Loop",
  description: "Small daily wins that compound.",
  applicationName: "Loop",
  appleWebApp: { capable: true, title: "Loop", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF4D9" },
    { media: "(prefers-color-scheme: dark)", color: "#14102A" },
  ],
};

const themeScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
