import {validateRegistry} from './registry.js';
export const SHARED_KEY='silvercore.registry.shared.v1';
export async function sharedRegistry(operation='read',payload={},fetcher=globalThis.fetch){
 const headers={...globalThis.SillyTavern?.getContext?.()?.getRequestHeaders?.(),'Content-Type':'application/json'};
 const response=await fetcher('/api/plugins/silvercore-registry/'+(operation==='lock'?'lock':'registry'),{method:operation==='read'?'GET':'POST',headers,credentials:'same-origin',cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(15000),...(operation==='read'?{}:{body:JSON.stringify(payload)})});
 if(!response.ok){let msg;try{msg=(await response.json()).error}catch{}throw new Error(msg||'Shared registry unavailable (HTTP '+response.status+'). Check the PC server plugin.');}
 return validateRegistry(await response.json());
}
