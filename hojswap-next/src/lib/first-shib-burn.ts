import { parseAbiItem, parseEventLogs, type Address, type Hash, type PublicClient } from "viem";
import { SHIB_ETHEREUM } from "./tokens";

const deployment = 26750313n;
const burned = parseAbiItem("event Burned(uint256 amount,uint256 totalBurned,uint256 timestamp)");
const transfer = parseAbiItem("event Transfer(address indexed from,address indexed to,uint256 value)");
const dead = "0x000000000000000000000000000000000000dead";
let confirmed: Hash | undefined;
let cursor = deployment;

export async function firstShibBurn(client: PublicClient, address: Address, head: bigint) {
  if (address.toLowerCase() !== "0x21604e3c4487aad795cccc35f13b6c27a363ed16") return;
  if (confirmed) return confirmed;
  // Bound each refresh. Never infer the first burn from a recent transfer.
  for (let i=0; i<4 && cursor<=head; i++) {
    const fromBlock = cursor;
    const toBlock = fromBlock+1999n < head ? fromBlock+1999n : head;
    const logs = await client.getLogs({address,event:burned,fromBlock,toBlock,strict:true});
    const first = logs.find(l=>l.args.amount>0n && l.args.amount===l.args.totalBurned);
    if (!first) {
      if (logs.length) { cursor=deployment; return; }
      if (toBlock===head) return;
      cursor=toBlock+1n;
      continue;
    }
    const receipt = await client.getTransactionReceipt({hash:first.transactionHash});
    if (receipt.status !== "success" || receipt.blockHash !== first.blockHash) return;
    const paid = parseEventLogs({abi:[transfer],logs:receipt.logs}).some(log =>
      log.address.toLowerCase()===SHIB_ETHEREUM.toLowerCase() &&
      log.args.from.toLowerCase()===address.toLowerCase() &&
      log.args.to.toLowerCase()===dead && log.args.value===first.args.amount);
    if (!paid) return;
    if (head-first.blockNumber>=64n) confirmed=first.transactionHash;
    return first.transactionHash;
  }
}
