import { test, expect } from 'bun:test';
const url=process.env.VITE_SUPABASE_URL;
const key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!url||!key) throw new Error('The configured app connection is required');
for (const [name, body] of Object.entries({checkin_individual_keys:{_assignments:[{customer_id:crypto.randomUUID(),key_id:crypto.randomUUID()}]},checkin_visit_group:{_customers:[crypto.randomUUID()],_key_id:crypto.randomUUID()},checkout_visit_group:{_visit_ids:[crypto.randomUUID()],_payment_method:'cash'},visit_account:{_visit_ids:[crypto.randomUUID()]}})) {
 test(`anonymous callers cannot use ${name}`,async()=>{
  const r=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
  expect(r.ok).toBe(false);expect([401,403]).toContain(r.status);
 });
}
for (const [name, body] of Object.entries({
 checkin_visit_group:{_customers:[crypto.randomUUID()],_key_id:crypto.randomUUID(),_locker_id:null,_use_membership:true,_pay_now:true,_share_existing:false,_payment_method:'card',_discount:10},
 checkin_individual_keys:{_assignments:[{customer_id:crypto.randomUUID(),key_id:crypto.randomUUID()}],_use_membership:true,_pay_now:true,_payment_method:'card',_discount:10},
})) {
 test(`anonymous callers cannot apply entrance discounts with ${name}`,async()=>{
  const r=await fetch(`${url}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
  expect(r.ok).toBe(false);expect([401,403]).toContain(r.status);
 });
}
test('anonymous callers cannot apply visit-account discounts',async()=>{
 const r=await fetch(`${url}/rest/v1/rpc/checkout_visit_group`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({_visit_ids:[crypto.randomUUID()],_payment_method:'cash',_discount:10})});
 expect(r.ok).toBe(false);expect([401,403]).toContain(r.status);
});
