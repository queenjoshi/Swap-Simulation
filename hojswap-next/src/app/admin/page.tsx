"use client";

import { useEffect, useState } from "react";
import { useAccount, useSignMessage, useSwitchChain } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { HOUSE_WALLET } from "@/lib/swap-fee";
import { explorerAddressUrl } from "@/lib/chains";

type Snapshot = {
  vault: { status:string; totals?:string[]; address?:string; block?:string; end?:number };
  router:string | null;
  quotesConfigured:boolean;
  networks:{id:number; name:string; tokens:number; router:string|null}[];
};

const button = "rounded-xl bg-amber-200 px-4 py-2 text-sm font-semibold text-neutral-950 disabled:opacity-50";
const panel = "mt-6 rounded-3xl border border-white/10 bg-white/[.035] p-5 sm:p-7";

async function request(body:object) {
  const result = await fetch("/api/admin", {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body), cache:"no-store",
  });
  if (!result.ok) throw Error();
  return result.json();
}

export default function AdminPage() {
  const {address,chainId,isConnected} = useAccount();
  const {switchChain} = useSwitchChain();
  const house = isConnected && address?.toLowerCase() === HOUSE_WALLET.toLowerCase();
  return <main className="mx-auto max-w-5xl px-4 py-12 sm:px-8">
    <p className="text-xs uppercase tracking-[.22em] text-amber-200">House of Joshi · Admin</p>
    <h1 className="hoj-display mt-3 text-4xl">House dashboard</h1>
    {!house || chainId !== 1 ? <section className={panel}>
      <p className="mb-4 text-white/75">{!isConnected ? "Connect the House wallet to continue." :
        !house ? "Access restricted. Switch to the House wallet." : "Switch to Ethereum to verify your wallet."}</p>
      {house ? <button className={button} onClick={()=>switchChain({chainId:1})}>Switch to Ethereum</button> : <ConnectButton />}
    </section> : <Dashboard />}
  </main>;
}

function Dashboard() {
  const {signMessageAsync} = useSignMessage();
  const [data,setData] = useState<Snapshot|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  useEffect(()=>{
    if (!data) return;
    const timer = setTimeout(()=>setData(null),300000);
    return ()=>clearTimeout(timer);
  },[data]);
  async function unlock() {
    setBusy(true);
    setError(false);
    try {
      const {message} = await request({action:"challenge"});
      const signature = await signMessageAsync({message});
      setData(await request({action:"view",signature}));
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <>
    <section className={panel}>
      <p className="break-all font-mono text-sm text-amber-200">{HOUSE_WALLET}</p>
      <p className="my-4 text-sm text-white/70">Sign to view a read-only snapshot for five minutes. No gas or token approval required.</p>
      <button className={button} disabled={busy} onClick={unlock}>{busy ? "Verifying…" : data ? "Sign to refresh" : "Verify House wallet"}</button>
      {data && <button className="ml-4 text-sm" onClick={()=>setData(null)} disabled={busy}>Lock</button>}
      {error && <p role="alert" className="mt-3 text-orange-200">Signature canceled, expired or rejected. Please try again.</p>}
    </section>
    {data && <>
      <section className={panel}>
        <h2 className="text-xl font-semibold">SHIB vault · {data.vault.status}</h2>
        <p className="mt-2 text-sm text-white/70">Totals include all recorded deposits. For swap-only reporting, match the deposit source to the dedicated router. <a href="/shib#burn-guide" className="text-orange-200 underline">Verify a burn</a></p>
        <p className="mt-2 text-sm text-white/60">Ethereum · Ownerless contract · No withdrawals or rule changes</p>
        {data.vault.totals && <dl className="my-5 grid gap-4 sm:grid-cols-3">
          {["Collected","Pending burn","Burned"].map((label,i)=><div key={label}>
            <dt className="text-sm text-white/60">{label}</dt>
            <dd className="break-all tabular-nums">{data.vault.totals?.[i]} SHIB</dd>
          </div>)}
        </dl>}
        {data.vault.end && <p className="text-sm">Block {data.vault.block} · Ends {new Date(data.vault.end).toUTCString()}</p>}
        {Object.entries({Vault:data.vault.address,Router:data.router,House:HOUSE_WALLET}).map(([label,value])=>value &&
          <a key={label} className="mt-3 block break-all text-sm text-amber-200 underline" href={explorerAddressUrl(1,value)} target="_blank" rel="noreferrer">{label} · {value}</a>)}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold">Swap configuration</h2>
        <p className="my-3 text-sm text-white/70">0x API key: {data.quotesConfigured ? "configured" : "missing"} · Static catalog counts exclude discovered tokens.</p>
        {data.networks.map(n=><div key={n.id} className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-3 text-sm">
          <span>{n.name} · {n.tokens} tokens</span>
          {n.router ? <a className="break-all text-amber-200" href={explorerAddressUrl(n.id,n.router)} target="_blank" rel="noreferrer">{n.router}</a> : "No House router"}
        </div>)}
      </section>
    </>}
  </>;
}
