import { createPublicClient, fallback, http, isAddress, parseAbi, zeroAddress } from "viem";
import { getRpcUrl } from "./rpc";
import { calculateHouseFeeAmount } from "./swap-fee";
import { SHIB_ETHEREUM } from "./tokens";

const shib = SHIB_ETHEREUM.toLowerCase();
const eth = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
const pairs = [eth, "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "0x9813037ee2218799597d83d4a5b6f3b6778218d9"];
export const exclusions = "Blockzen,Uniswap_V4,Angstrom,0x_RFQ";
const holder = "0x0000000000001ff3684f28c67538d4d072c22734";
// Ethereum mainnet deployments. Only override as a pair (e.g. on a fork).
const configuredRouter = process.env.SHIB_SWAP_ROUTER?.trim();
const configuredVault = process.env.SHIB_BURN_VAULT?.trim();
const useMainnetDefaults = !configuredRouter && !configuredVault;
export const router = useMainnetDefaults ? "0x4939Ee4Dc1bb235d63881bD818E6D29Dc138199f" : configuredRouter;
export const vault = useMainnetDefaults ? "0x21604e3C4487AAD795ccCC35f13B6C27a363eD16" : configuredVault;
const abi = parseAbi(["function vault() view returns(address)", "function isActive() view returns(bool)",
  "function shib() view returns(address)", "function HOLDER() view returns(address)",
  "function totalCollected() view returns(uint256)", "function totalBurned() view returns(uint256)",
  "function pendingBurn() view returns(uint256)", "function endTime() view returns(uint256)",
  "function finalized() view returns(bool)", "function vaultBalance() view returns(uint256)"]);

export async function shibRoute(chain: number, from: string, to: string) {
  const sell = from.toLowerCase(), buy = to.toLowerCase();
  if (chain !== 1 || !(router || vault) || ![sell,buy].includes(shib) ||
      !pairs.includes(sell === shib ? buy : sell)) return null;
  const state = await checkedVault();
  if (!state.active) throw Error("Inactive SHIB vault");
  return { router:state.router, vault:state.vault, buying: buy === shib, native: sell === eth, sell, buy };
}

export async function checkedVault() {
  if (!router || !vault || !isAddress(router) || !isAddress(vault) ||
      router === zeroAddress || vault === zeroAddress) throw Error("Invalid vault configuration");
  // Keep explicit RPCs isolated (including local forks). Batch reads at one block.
  const transport = (url:string) => http(url, {batch:true,timeout:4000,retryCount:0});
  const client = createPublicClient({ transport: process.env.SHIB_ETHEREUM_RPC
    ? transport(process.env.SHIB_ETHEREUM_RPC)
    : fallback([getRpcUrl(1), "https://eth.drpc.org", "https://ethereum.publicnode.com"].map(transport), {retryCount:0}) });
  const blockNumber = await client.getBlockNumber();
  const [id, linked, target, token, active] = await Promise.all([
    client.getChainId(),
    client.readContract({address:router, abi, blockNumber, functionName:"vault"}),
    client.readContract({address:router, abi, blockNumber, functionName:"HOLDER"}),
    client.readContract({address:vault, abi, blockNumber, functionName:"shib"}),
    client.readContract({address:vault, abi, blockNumber, functionName:"isActive"}),
  ]);
  if (id !== 1 || linked.toLowerCase() !== vault.toLowerCase() || target.toLowerCase() !== holder ||
      token.toLowerCase() !== shib) throw Error("Mismatched SHIB vault");
  return {router,vault,active,blockNumber,client,abi};
}

export function prepareShib(data: {
  buyAmount?: string; minBuyAmount?: string; sellAmount?: string; buyToken?: string; sellToken?: string;
  transaction?: {to:string; value:string; data:string};
  route?: {fills?: {source:string}[]};
}, route: NonNullable<Awaited<ReturnType<typeof shibRoute>>>, amount:string, firm:boolean) {
  if (!data.buyAmount || data.sellAmount !== amount || data.sellToken?.toLowerCase() !== route.sell ||
      data.buyToken?.toLowerCase() !== route.buy ||
      data.route?.fills?.some(f => exclusions.split(",").includes(f.source))) throw Error("Invalid SHIB route");
  const tx = data.transaction;
  if (firm && (!tx || tx.to.toLowerCase() !== holder || !tx.data.startsWith("0x2213bc0b") ||
      BigInt(tx.value) !== (route.native ? BigInt(amount) : 0n) || !data.minBuyAmount)) throw Error("Invalid 0x transaction");
  const gross = BigInt(data.buyAmount);
  const fee = route.buying ? calculateHouseFeeAmount(gross) : 0n;
  const minimum = BigInt(data.minBuyAmount ?? data.buyAmount);
  const netMin = minimum - (route.buying ? calculateHouseFeeAmount(minimum) : 0n);
  if (netMin <= 0n || minimum > gross) throw Error("Invalid minimum");
  return {...data, buyAmount:String(gross-fee), minBuyAmount:String(netMin), totalNetworkFee:null,
    shibVault:route.vault, shibOutputFee:String(fee), shibDeadline:Math.floor(Date.now()/1000)+300};
}
