import { checkedVault, router, vault } from "@/lib/shib-route";
import { formatUnits } from "viem";
import { firstShibBurn } from "@/lib/first-shib-burn";

export async function GET() {
  const options = { headers: { "Cache-Control": "no-store" } };
  if (!router && !vault) return Response.json({status:"Awaiting deployment"}, options);
  try {
    const {client, abi, vault: address, blockNumber, active} = await checkedVault();
    const read = {address, abi, blockNumber};
    const [collected, pending, burned, balance, end, finalized] = await Promise.all([
      client.readContract({...read,functionName:"totalCollected"}),
      client.readContract({...read,functionName:"pendingBurn"}),
      client.readContract({...read,functionName:"totalBurned"}),
      client.readContract({...read,functionName:"vaultBalance"}),
      client.readContract({...read,functionName:"endTime"}),
      client.readContract({...read,functionName:"finalized"}),
    ]);
    if (pending + burned !== collected || balance < pending) throw Error("Inconsistent vault totals");
    const firstBurn = burned > 0n ? await firstShibBurn(client,address,blockNumber).catch(()=>undefined) : undefined;
    return Response.json({
      firstBurn,
      status: active ? "Active" : finalized ? "Finalized" : "Deposits closed",
      totals: [collected,pending,burned].map(value => formatUnits(value,18)),
      address, block: String(blockNumber), end: Number(end)*1000,
    }, options);
  } catch {
    return Response.json({status:"Unavailable"}, {...options,status:503});
  }
}
