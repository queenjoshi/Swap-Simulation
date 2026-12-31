import Link from "next/link";

export function ShibGuide() {
  return <section id="burn-guide" className="mt-6 scroll-mt-24 rounded-2xl border border-orange-300/20 bg-orange-400/5 p-5 text-sm leading-6 text-white/75">
    <h2 className="text-xl font-semibold text-orange-200">How to fund a SHIB burn</h2>
    <ol className="mt-3 list-decimal space-y-2 pl-5 marker:text-orange-200">
      <li>Open the <Link href="/shib" className="underline">SHIB vault</Link>. Check that it’s active, connect on Ethereum and keep ETH for gas.</li>
      <li>Choose SHIB and ETH, WETH, USDC or BONE in either direction. Enter the amount. Bridges and SHIB on other networks don’t qualify.</li>
      <li>Look for <strong className="text-orange-200">1% to SHIB Burn Vault</strong>. This replaces the standard House fee. If you see “House fee” instead, the swap won’t fund a burn.</li>
      <li>Review the minimum received, fees and token addresses. Approve the exact amount if needed, then confirm the swap.</li>
      <li>Open the confirmed receipt on Etherscan. Under ERC-20 transfers, match the SHIB sent from the router to the vault with the SHIB sent from the vault to the dead address ending in dEaD.</li>
    </ol>
    <p className="mt-4 border-t border-white/10 pt-3">Sell 1,000,000 SHIB: 990,000 goes to the swap and 10,000 to the burn. Buy 1,000,000 SHIB before the fee: you receive 990,000 and 10,000 goes to the burn.</p>
    <p className="mt-3 text-orange-200">Never send tokens directly to the vault or router. Direct transfers can be permanently locked.</p>
  </section>;
}
