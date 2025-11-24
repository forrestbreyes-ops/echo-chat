import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "Echo - Team Communication",
    description: "Modern team communication platform with permanent message history",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body className="antialiased">
                {children}
            </body>
        </html>
    );
}
