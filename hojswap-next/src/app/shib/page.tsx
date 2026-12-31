import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { SwapCard } from "@/components/SwapCard";
import { SHIB_ETHEREUM } from "@/lib/tokens";
import { VaultStats } from "./VaultStats";

export const metadata = { title: "SHIB Burn Vault | HOJSWAP" };

const dead = "0x000000000000000000000000000000000000dEaD";

export default function ShibPage() {
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-9 px-5 py-10 lg:grid-cols-[1fr_480px] lg:gap-16 lg:py-16">
      <section className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[.22em] text-amber-300">House of Joshi · Ethereum</p>
        <h1 className="mt-5 text-5xl font-semibold tracking-tight sm:text-6xl">SHIB Burn Vault</h1>
        <p className="mt-5 max-w-lg leading-7 text-white/70">The vault burns SHIB collected through deposits. On eligible Ethereum swaps, the 1% House fee funds the burn. There’s no extra burn charge.</p>
        <VaultStats />
        <div className="mt-5 flex flex-wrap gap-5 text-sm text-amber-200">
          {([["SHIB contract", SHIB_ETHEREUM], ["Burn address", dead]] as const).map(([label, address]) => (
            <a key={label} className="flex items-center gap-1 hover:underline" href={`https://etherscan.io/address/${address}`} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={15}/></a>
          ))}
        </div>
      </section>
      <div className="mx-auto w-full min-w-0 max-w-[480px] lg:row-span-2">
        <Suspense fallback={<p>Loading swap…</p>}><SwapCard shibHome /></Suspense>
      </div>
      <section className="min-w-0 text-sm leading-6 text-white/65">
        <h2 className="mb-3 text-xl font-semibold text-white">How the vault works</h2>
        {[
          ["Where does the SHIB come from?", "When you sell SHIB, the router takes 1% from the SHIB you send before swapping the rest. When you buy SHIB, it takes 1% from the SHIB received before paying you. The entire fee goes to the vault in SHIB."],
          ["What counts as collected?", "The vault records SHIB received through depositFee(), including deposits from anyone who calls it. Pending burn equals collected SHIB minus SHIB already burned. Never transfer tokens directly to the vault. Direct transfers are not counted, cannot be burned by the vault and cannot be recovered."],
          ["When does SHIB burn?", "Each deposit checks the burn threshold and time interval. If either enabled condition is met, the vault sends all pending SHIB to the dead address. A threshold of one smallest unit burns every deposit. Time alone does not trigger a burn."],
          ["What happens after 180 days?", "Deposits close 180 days after deployment. Anyone can call finalize() once to burn the remaining recorded deposits. No one can withdraw them. Continuing requires a new vault and router."],
        ].map(([question, answer]) => (
          <details key={question} className="border-t border-white/10 py-3">
            <summary className="cursor-pointer font-medium text-white/90">{question}</summary>
            <p className="mt-2">{answer}</p>
          </details>
        ))}
        <p className="mt-4 text-xs leading-5">House of Joshi is independent of Shiba. This page cannot recover bridged assets or replace Shibarium.</p>
      </section>
    </div>
  );
}
