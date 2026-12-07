import { describe, expect, test } from 'bun:test';
import { splitDividend, validatePartners, dividendSummary, canPayDividend } from '../src/lib/partners/model';
import { shouldDehydrateQuery } from '../src/lib/queryPersister';
const fifty=[{id:'a',share:50},{id:'b',share:50}];
describe('partner dividends',()=>{
 test('two partners share 10000 profit after expenses equally',()=>{const summary=dividendSummary(14000,4000,0,0,0);expect(summary.profit).toBe(10000);expect(splitDividend(summary.distributed,fifty)).toEqual([{id:'a',amount:5000},{id:'b',amount:5000}]);});
 test('a 20 percent reserve retains 2000 and distributes 4000 per partner',()=>{const summary=dividendSummary(14000,4000,0,0,20);expect(summary.closing).toBe(2000);expect(splitDividend(summary.distributed,fifty)).toEqual([{id:'a',amount:4000},{id:'b',amount:4000}]);});
 test('additional costs reduce distributable profit',()=>{expect(dividendSummary(14000,4000,2000,0,0).distributed).toBe(8000);});
 test('a prior loss must be recovered before distributing new profit',()=>{expect(dividendSummary(1000,0,0,-2000,0)).toEqual({profit:1000,distributed:0,closing:-1000});});
 test('retained reserves are available in the next period',()=>{expect(dividendSummary(0,0,0,2000,0).distributed).toBe(2000);});
 test('two cents split among four partners never create a negative allocation',()=>{const rows=splitDividend(.02,['a','b','c','d'].map(id=>({id,share:25})));expect(rows.map(r=>r.amount)).toEqual([.01,.01,0,0]);expect(rows.reduce((s,r)=>s+r.amount,0)).toBe(.02);});
 test('shares must total exactly 100 percent',()=>{expect(validatePartners([{full_name:'Partner A',phone:'',share_percentage:50,initial_capital:0}])).toBe('partner_shares_total');});
 test('50/50 setup with capital is valid',()=>{expect(validatePartners(['A','B'].map(full_name=>({full_name,phone:'',share_percentage:50,initial_capital:10000})))).toBe(null);});
 test('recorded capital is not available for dividends',()=>{expect(canPayDividend(1,0,0)).toBe(false);});
 test('cash-out is limited to earned dividends less previous cash-outs',()=>{expect(canPayDividend(1000,5000,4000)).toBe(true);expect(canPayDividend(1000.01,5000,4000)).toBe(false);});
 test('negative and sub-cent payouts are rejected',()=>{expect(canPayDividend(-1,1000,0)).toBe(false);expect(canPayDividend(.001,1000,0)).toBe(false);});
 test('partner financial data is never persisted to disk',()=>{expect(shouldDehydrateQuery({queryKey:['partners','overview','tenant'],state:{status:'success',data:{balance:5000}}})).toBe(false);});
});
const url=process.env.VITE_SUPABASE_URL;const key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
describe('partner live access controls',()=>{
 for (const name of ['partner_overview','save_tenant_partners','preview_partner_distribution','record_partner_payout']) test(`anonymous callers cannot execute ${name}`,async()=>{
  if(!url||!key) throw new Error('Supabase test configuration missing');
  const body=name==='save_tenant_partners'?{_partners:[]}:name==='preview_partner_distribution'?{_start:'2026-11-01',_end:'2026-11-30'}:name==='record_partner_payout'?{_partner_id:crypto.randomUUID(),_amount:1,_method:'bank',_reference:'test',_notes:'',_request_id:crypto.randomUUID()}:{};
  const response=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body)});expect([401,403]).toContain(response.status);expect((await response.json()).code).toBe('42501');
 });
});
