import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "All-Clad Operations Suite",
  description: "Training & Development and Clad Department Cut Sheet Tracking",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('ac.theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
