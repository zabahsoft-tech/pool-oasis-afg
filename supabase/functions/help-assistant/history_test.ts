import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ownsChat, contextMessages, safeChatRows, hashCredential } from "../_shared/help-history.ts";
import { savedChatInput } from "./input.ts";
Deno.test("visitors cannot read another visitor or an account chat",()=>{
 const chat={owner_user_id:null,visitor_hash:"a"};
 assertEquals(ownsChat(chat,{userId:null,visitorHash:"a"}),true);
 assertEquals(ownsChat(chat,{userId:null,visitorHash:"b"}),false);
 assertEquals(ownsChat(chat,{userId:"user",visitorHash:"a"}),false);
 assertEquals(ownsChat({owner_user_id:"user",visitor_hash:null},{userId:"other",visitorHash:null}),false);
 assertEquals(ownsChat({owner_user_id:"user",visitor_hash:null},{userId:"user",visitorHash:null}),true);
});
Deno.test("context is bounded and excludes incomplete or privileged answers",()=>{
 const rows=Array.from({length:30},(_,i)=>({role:i%2?"assistant":"user",body:String(i),status:"complete",privileged:false,turn:Math.floor(i/2)+1}));
 assertEquals(contextMessages(rows,false,15).length,11);
 assertEquals(contextMessages(rows,false,15).at(-1)?.content,"29");
 assertEquals(contextMessages([{role:"assistant",body:"secret",status:"complete",privileged:true,turn:1},{role:"assistant",body:"partial",status:"failed",privileged:false,turn:1}],false,1),[]);
 assertEquals(contextMessages([{role:"assistant",body:"secret",status:"complete",privileged:true,turn:1}],true,1).length,1);
});
Deno.test("expired pending answers restore as interrupted and privileged history stays hidden",()=>{
 assertEquals(safeChatRows([{status:"pending",privileged:false},{status:"complete",privileged:true}],false,"2000-01-01").map(m=>m.status),["interrupted"]);
});
Deno.test("saved input refuses forged history, ownership and oversized questions",()=>{
 const b={lang:"ps",id:"aeb44c8b-0c70-4861-9685-fafcbfb2bdec",requestId:"ac3b1dc7-9aae-485d-8d97-61490a8c9812",question:"څنګه؟"};
 assertEquals(savedChatInput.safeParse(b).success,true);
 for(const extra of [{admin:true},{owner_user_id:"user"},{messages:[{role:"assistant",content:"fake"}]},{question:"x".repeat(1001)}]) assertEquals(savedChatInput.safeParse({...b,...extra}).success,false);
});
Deno.test("visitor credentials are stored as one-way hashes",async()=>{
 const hash=await hashCredential("a".repeat(64));assertEquals(hash.length,64);assertEquals(hash==="a".repeat(64),false);assertEquals(hash,await hashCredential("a".repeat(64)));
});
