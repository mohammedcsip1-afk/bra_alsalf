import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "برة السالفة - لعبة الغموض والذكاء",
    description: "لعبة اجتماعية ممتعة تتطلب الذكاء والتمثيل. هل يمكنك كشف من هو برة السالفة؟",
    appleWebApp: {
        capable: true,
        statusBarStyle: "default",
        title: "برة السالفة",
    },
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="ar" dir="rtl">
            <body className={inter.className}>{children}</body>
        </html>
    );
}
