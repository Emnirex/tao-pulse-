import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TAO Pulse — Daily crypto read powered by Bittensor",
  description: "Plain-English daily market reads for BTC, ETH and SOL, written by decentralized AI on Bittensor subnets.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
