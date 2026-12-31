import type { Metadata } from "next";
import { TransactionsPageClient } from "@/components/TransactionsPageClient";

export const metadata: Metadata = {
  title: "Transactions - House of Joshi",
  description:
    "View Hojswap transaction history across supported chains with direct explorer links.",
};

export default function TransactionsPage() {
  return <>
    <a className="mx-auto mt-4 block max-w-5xl px-5 text-sm text-orange-200 underline" href="/shib#burn-guide">How to verify a SHIB burn in your Ethereum receipt →</a>
    <TransactionsPageClient />
  </>;
}
