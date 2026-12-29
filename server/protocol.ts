export type Command = { command:string; value?:number|string; requestId?:string };
export const ALLOWED = new Set(['play','pause','toggle','next','previous','seek','volume','mute','shuffle','repeat','like','search','playResult','queue','playQueueItem']);
export function validCommand(x:unknown): x is Command { if(!x||typeof x!=='object')return false;const c=x as any;if(!ALLOWED.has(c.command))return false;if(c.command==='seek')return Number.isFinite(c.value)&&c.value>=0&&c.value<=86400;if(c.command==='volume')return Number.isFinite(c.value)&&c.value>=0&&c.value<=100;return true; }
