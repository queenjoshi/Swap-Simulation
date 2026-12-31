// Run against a fresh disposable local Anvil Ethereum fork only.
const e=require('ethers'),assert=require('node:assert/strict'),fs=require('node:fs')
const live=process.argv.includes('--live')
if(live && fs.existsSync('hojswap-next/.env.local')) process.loadEnvFile('hojswap-next/.env.local')
if(live && !process.env.ZEROX_API_KEY) throw Error('Missing ZEROX_API_KEY')
const ui=process.argv.includes('--ui')
const reuse=process.argv.includes('--reuse-ui-fork')
const p=new e.JsonRpcProvider('http://127.0.0.1:'+(ui||reuse?18549:live?18547:18546),undefined,{cacheTimeout:-1})
const sources=Object.fromEntries(['ShibSwapRouter','ShibBurnVault'].map(n=>[n,{content:fs.readFileSync('contracts/'+n+'.sol','utf8')}]))
const out=JSON.parse(require('solc').compile(JSON.stringify({language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode']}}}}))).contracts
async function run(){
assert.match(await p.send('web3_clientVersion',[]),/anvil/i)
const s=await p.getSigner(reuse?2:0),a=await s.getAddress(),z=e.ZeroAddress
async function deploy(n,...args){let c=out[n][n];return (await new e.ContractFactory(c.abi,c.evm.bytecode.object,s).deploy(...args)).waitForDeployment()}
const sh='0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE',w='0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',eth='0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'
const t=new e.Contract(sh,['function balanceOf(address) view returns(uint)','function approve(address,uint) returns(bool)','function allowance(address,address) view returns(uint)'],s)
const v=await deploy('ShibBurnVault',sh,live||ui?1:0,3600),r=await deploy('ShibSwapRouter',v.target)
if(ui){console.log(v.target,r.target);return}
const h=await r.HOLDER(),settler=await new e.Contract('0x00000000000004533Fe15556B1E086BB1A72cEae',['function ownerOf(uint) view returns(address)'],p).ownerOf(2)
console.log(await p.send('anvil_nodeInfo',[]).then(x=>x.forkConfig?.forkBlockNumber),settler)
const d=(await p.getBlock('latest')).timestamp+9000
const enc=(sig,...args)=>new e.Interface(['function '+sig]).encodeFunctionData(sig.split('(')[0],args)
function route(sell,buy,n,recipient=r.target,target=settler){
const actions=[],basic=(token,pool,offset,data)=>actions.push(enc('BASIC(address,uint256,address,uint256,bytes)',token,1000000,pool,offset,data))
if(sell===z) basic(eth,w,0,'0x')
else actions.push(enc('TRANSFER_FROM(address,((address,uint256),uint256,uint256),bytes)',settler,[[sell,n],0,d],'0x'))
const path=[sell,buy].map(x=>x===z?w:x)
if(!path.includes(w))path.splice(1,0,w)
basic(path[0],'0x7a250d5630b4cf539739df2c5dacb4c659f2488d',4,enc('swapExactTokensForTokens(uint256,uint256,address[],address,uint256)',n,1,path,settler,d))
if(buy===z)basic(w,w,4,enc('withdraw(uint256)',1))
const payload=enc('execute((address,address,uint256),bytes[],bytes32)',[recipient,buy===z?eth:buy,1],actions,e.ZeroHash)
return enc('exec(address,address,uint256,address,bytes)',target,sell,n,target,payload)
}
const n=e.parseEther('0.01'),b=route(z,sh,n)
const send=async tx=>await (await tx).wait()
async function swap(sell,buy,input,min,deadline,data){
 const params=[sell,buy,input,min,deadline,data]
 const value=sell===z?input:0n
 const estimate=await r.swap.estimateGas(...params,{value})
 const gasLimit=(estimate*130n+99n)/100n+100000n
 await r.swap.staticCall(...params,{value,gasLimit})
 const receipt=await send(r.swap(...params,{value,gasLimit}))
 console.log('estimate / limit / used',estimate,gasLimit,receipt.gasUsed)
}
if(live){
 const trade=async(sell,buy,input)=>{
  const asset=x=>x===z?eth:x
  const amount=sell===sh?input-await r.fee(input):input
  if(sell!==z) await send(t.attach(sell).approve(r.target,input))
  const params=new URLSearchParams({chainId:'1',sellToken:asset(sell),buyToken:asset(buy),
   sellAmount:String(amount),taker:r.target,recipient:r.target,txOrigin:a,slippageBps:'100',skipValidation:'true'})
  if(process.env.EXCLUDE_SOURCES)params.set('excludedSources',process.env.EXCLUDE_SOURCES)
  const response=await fetch('https://api.0x.org/swap/allowance-holder/quote?'+params,{
   redirect:'error',signal:AbortSignal.timeout(20000),headers:{'0x-api-key':process.env.ZEROX_API_KEY,'0x-version':'v2'}})
  if(!response.ok)throw Error('0x HTTP '+response.status)
  const q=await response.json()
  assert(q.liquidityAvailable)
  console.log(sell,buy,q.route.fills.map(x=>x.source))
  assert.equal(e.getAddress(q.transaction.to),h)
  assert.equal(BigInt(q.sellAmount),amount)
  assert.equal(BigInt(q.transaction.value),sell===z?input:0n)
  const gross=BigInt(q.minBuyAmount),min=buy===sh?gross-await r.fee(gross):gross
  assert(min>0n)
  const before=await v.totalBurned()
  await swap(sell,buy,input,min,d,q.transaction.data)
  assert(await v.totalBurned()>before)
  assert.equal(await t.allowance(r.target,v.target),0n)
  if(sell!==z)assert.equal(await t.attach(sell).allowance(r.target,h),0n)
 }
 for(const x of [z,w,'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48','0x9813037ee2218799597d83D4a5B6F3b6778218d9']){
  await trade(z,sh,n)
  const before=x===z?0n:await t.attach(x).balanceOf(a)
  await trade(sh,x,await t.balanceOf(a))
  if(x!==z)await trade(x,sh,(await t.attach(x).balanceOf(a))-before)
  console.log('0x round trip',x)
 }
 console.log('LIVE PASS')
 return
}
await swap(z,sh,n,1,d,b)
const got=await t.balanceOf(a),f=await v.totalCollected()
assert(got>0n && f===(got+f+99n)/100n)
console.log('buy',got,f)
await send(t.approve(r.target,got))
const c=(got+99n)/100n,args=[sh,z,got,1,d,route(sh,z,got-c)]
await assert.rejects(r.swap.staticCall(...args.map((x,i)=>i===3?e.MaxUint256:x)),/Minimum/)
await assert.rejects(r.swap.staticCall(z,sh,n,1,d,route(z,sh,n,a),{value:n}),/Route output/)
await assert.rejects(r.swap.staticCall(z,sh,n,1,d,route(z,sh,n,a,a),{value:n}),/Settler/)
await p.send('evm_increaseTime',[3601])
await swap(...args)
assert.equal(await v.totalBurned(),f+c)
assert.equal(await t.allowance(r.target,h),0n)
assert.equal(await t.allowance(r.target,v.target),0n)
for(const token of [w,'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48','0x9813037ee2218799597d83D4a5B6F3b6778218d9']){
 const other=t.attach(token)
 await swap(z,sh,n,1,d,b)
 const input=await t.balanceOf(a),cost=await r.fee(input),before=await other.balanceOf(a)
 await send(t.approve(r.target,input))
 await swap(sh,token,input,1,d,route(sh,token,input-cost))
 const amount=(await other.balanceOf(a))-before
 assert(amount>0n)
 await send(other.approve(r.target,amount))
 await swap(token,sh,amount,1,d,route(token,sh,amount))
 assert(await t.balanceOf(a)>0n)
 assert.equal(await other.allowance(r.target,h),0n)
 console.log('round trip',token,amount)
}
const extreme=await deploy('ShibBurnVault',sh,1,e.MaxUint256)
await send(t.approve(extreme.target,1))
await extreme.depositFee.staticCall(1,a,e.ZeroHash)
async function vaultTx(method,...args){
 const now=(await p.getBlock('latest')).timestamp
 await p.send('evm_setNextBlockTimestamp',[now+1])
 const estimate=await method.estimateGas(...args)
 const snap=await p.send('evm_snapshot',[])
 try{
  await p.send('evm_setNextBlockTimestamp',[now+13])
  const receipt=await send(method(...args,{gasLimit:estimate}))
  console.log(method.name,'raw',estimate,receipt.gasUsed)
 }catch(err){
  if(!err.receipt || err.receipt.status!==0)throw err
  console.log(method.name,'raw failed',estimate,err.receipt.gasUsed)
 }finally{assert(await p.send('evm_revert',[snap]))}
 await p.send('evm_setNextBlockTimestamp',[now+13])
 const gasLimit=(estimate*130n+99n)/100n+100000n
 await method.staticCall(...args,{gasLimit})
 const receipt=await send(method(...args,{gasLimit}))
 console.log(method.name,'buffered',gasLimit,receipt.gasUsed)
}
await vaultTx(extreme.depositFee,1,a,e.ZeroHash)
assert.equal(await extreme.totalBurned(),1n)
// Estimate before the interval expires; mine after it, triggering a burn.
const boundary=await deploy('ShibBurnVault',sh,0,12)
await send(t.approve(boundary.target,1))
await vaultTx(boundary.depositFee,1,a,e.ZeroHash)
assert.equal(await boundary.totalBurned(),1n)
const remainder=await v.pendingBurn()
const direct=new e.Contract(sh,['function transfer(address,uint) returns(bool)'],s)
await send(direct.transfer(v.target,123n))
assert.equal(await v.pendingBurn(),remainder)
assert.equal(await v.vaultBalance(),remainder+123n)
await send(direct.transfer(extreme.target,123n))
await send(t.approve(extreme.target,5))
await vaultTx(extreme.depositFee,5,a,e.ZeroHash)
assert.equal(await extreme.totalBurned(),6n)
assert.equal(await extreme.vaultBalance(),123n)
assert(remainder>0n)
await p.send('evm_increaseTime',[180*86400])
await p.send('evm_mine',[])
await assert.rejects(r.swap.staticCall(z,sh,n,1,d,b,{value:n}),/Expired/)
await vaultTx(v.connect(await p.getSigner(1)).finalize)
assert.equal(await v.totalBurned(),f+c+remainder)
assert(await v.finalized())
assert.equal(await v.pendingBurn(),0n)
assert.equal(await v.vaultBalance(),123n)
assert.equal(await v.totalCollected(),await v.totalBurned())
console.log('PASS')
}
async function test(){
 const snapshot=reuse?await p.send('evm_snapshot',[]):null
 try {await run()} finally {if(reuse)assert(await p.send('evm_revert',[snapshot]))}
}
test().catch(x=>{console.error(x.shortMessage||x.message,x.data?.slice?.(0,120));process.exitCode=1})
