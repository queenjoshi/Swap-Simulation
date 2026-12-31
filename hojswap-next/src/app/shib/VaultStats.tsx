"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";

type Snapshot = { status: string; totals?: string[]; address?: string; block?: string; end?: number; firstBurn?: string };

export function VaultStats() {
  useEffect(() => {
    function repairGuideLink() {
      if (!/^(#burn-guide){2,}$/.test(window.location.hash)) return;
      window.history.replaceState(window.history.state, "", "#burn-guide");
      document.getElementById("burn-guide")?.scrollIntoView();
    }
    repairGuideLink();
    window.addEventListener("hashchange", repairGuideLink);
    return () => window.removeEventListener("hashchange", repairGuideLink);
  }, []);
  const [data, setData] = useState<Snapshot>({status:"Checking status"});
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/shib-vault", {cache:"no-store",signal:controller.signal});
        if (!response.ok) throw Error();
        setData(await response.json());
      } catch {
        if (!controller.signal.aborted) setData({status:"Unavailable"});
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  const message = data.status === "Awaiting deployment"
    ? "The vault is not live yet. Current swaps use standard fees and do not fund burns."
    : data.status === "Active"
      ? "Look for “1% to SHIB Burn Vault” on Ethereum swaps between SHIB and ETH, WETH, USDC or BONE."
      : data.end ? "This campaign has ended. The vault no longer accepts deposits."
      : "Check the fee label before signing. Standard House fees do not fund burns.";
  return (
        <div className="relative mt-7 overflow-hidden rounded-3xl border border-orange-300/20 bg-[radial-gradient(ellipse_at_top_right,#57200c,#181313_65%)] p-6">
          <Flame aria-hidden className="absolute -right-4 -top-4 size-36 text-orange-400/20" strokeWidth={1.2} />
          <p role="status" className="text-xs font-semibold uppercase tracking-widest text-orange-300">Vault · {data.status}</p>
          <h2 className="mt-4 text-3xl font-semibold">180-day burn campaign</h2>
          <p className="relative mt-3 text-sm leading-6 text-white/75">{message}</p>
          <dl className="mt-6 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
            {["Collected", "Pending burn", "Burned"].map((label,i) => (
              <div key={label} className="flex min-w-0 justify-between gap-2 sm:block">
                <dt className="text-xs text-white/60">{label}</dt>
                <dd className="break-all text-right text-sm tabular-nums sm:mt-1 sm:text-left">{data.totals?.[i] ?? "—"} <small>SHIB</small></dd>
              </div>
            ))}
          </dl>
          {data.totals && <div className="mt-4 border-t border-white/10 pt-3 text-sm text-orange-200">
            {data.firstBurn
              ? <a className="underline" href={`https://etherscan.io/tx/${data.firstBurn}#eventlog`} target="_blank" rel="noreferrer">First burn · View Ethereum receipt ↗</a>
              : data.totals[2] === "0" ? "Waiting for the first burn" : "First burn receipt not yet verified"}
            <p className="mt-1 text-xs text-white/55">All recorded deposits · Refreshes every minute</p>
          </div>}
          {data.address && data.end && <p className="mt-4 text-xs text-white/65">
            <a href={`https://etherscan.io/address/${data.address}`} className="text-amber-200 underline">Vault on Etherscan</a>
            {" · Block "}{data.block} · End date: {new Date(data.end).toLocaleDateString()}
          </p>}
        </div>
  );
}
