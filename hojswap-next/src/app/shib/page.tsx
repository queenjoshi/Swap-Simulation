import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { SwapCard } from "@/components/SwapCard";
import { SHIB_ETHEREUM } from "@/lib/tokens";
import { VaultStats } from "./VaultStats";
import { ShibGuide } from "@/components/ShibGuide";
import { router, vault } from "@/lib/shib-route";

export const metadata = { title: "SHIB Burn Vault | HOJSWAP" };

const dead = "0x000000000000000000000000000000000000dEaD";

export default function ShibPage() {
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-9 px-5 py-10 lg:grid-cols-[1fr_480px] lg:gap-16 lg:py-16">
      <section className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[.22em] text-amber-300">House of Joshi · Ethereum</p>
        <h1 className="mt-5 text-5xl font-semibold tracking-tight sm:text-6xl">SHIB Burn Vault</h1>
        <p className="mt-5 max-w-lg leading-7 text-white/70">The vault burns SHIB collected through deposits. Eligible Ethereum swaps send 1% to SHIB Burn Vault. There’s no extra burn charge.</p>
        <VaultStats />
        <a className="mt-4 block text-sm text-amber-200 underline" href="#security">View fork tests · No independent SHIB audit report provided</a>
        <div className="mt-5 flex flex-wrap gap-5 text-sm text-amber-200">
          {([["SHIB contract", SHIB_ETHEREUM], ["Vault", vault], ["Router", router], ["Burn address", dead]] as const).map(([label, address]) => address && (
            <a key={label} className="flex items-center gap-1 hover:underline" href={`https://etherscan.io/address/${address}#code`} target="_blank" rel="noopener noreferrer">{["0x21604e3C4487AAD795ccCC35f13B6C27a363eD16","0x4939Ee4Dc1bb235d63881bD818E6D29Dc138199f"].includes(address) ? label+" · Verified source" : label}<ArrowUpRight size={15}/></a>
          ))}
        </div>
      </section>
      <div className="mx-auto w-full min-w-0 max-w-[480px] lg:row-span-2">
        <Suspense fallback={<p>Loading swap…</p>}><SwapCard shibHome /></Suspense>
      </div>
      <section className="min-w-0 text-sm leading-6 text-white/65">
        <ShibGuide />
        <section id="security" className="mt-6 scroll-mt-24 rounded-2xl border border-white/10 p-5">
          <h2 className="font-semibold text-white">Security &amp; audit status</h2>
          <p className="mt-2">No independent audit report has been published here for the SHIB router or vault. Ethereum fork tests are development checks, not an audit.</p>
          <div className="mt-3 flex flex-wrap gap-4 text-amber-200 underline">
            <a href="https://github.com/queenjoshi/Swap-Simulation/blob/f5c66f2/scripts/shib-fork.cjs">Contract test code</a>
            <a href="https://github.com/queenjoshi/Swap-Simulation/blob/f5c66f2/scripts/shib-ui-fork.cjs">Browser test code</a>
            <a href="https://github.com/queenjoshi/Swap-Simulation/tree/f5c66f2/contracts">Contract source</a>
          </div>
        </section>
        <h2 className="mb-3 mt-7 text-xl font-semibold text-white">How the vault works</h2>
        {[
          ["Where does the SHIB come from?", "When you sell SHIB, the router takes 1% from the SHIB you send before swapping the rest. When you buy SHIB, it takes 1% from the SHIB received before paying you. The entire fee goes to the vault in SHIB."],
          ["What counts as collected?", "The vault records SHIB received through depositFee(), including deposits from anyone who calls it. Pending burn equals collected SHIB minus SHIB already burned. Never transfer tokens directly to the vault. Direct transfers are not counted, cannot be burned by the vault and cannot be recovered."],
          ["When does SHIB burn?", "The deployed threshold is one smallest SHIB unit. Each positive recorded deposit goes to the dead address in the same transaction. This transfer does not reduce the token contract’s reported total supply."],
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
