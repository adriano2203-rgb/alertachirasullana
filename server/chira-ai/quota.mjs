export const dayOf=now=>Math.floor(now/86_400_000);
const lease=90_000;

export async function reserve(db,{id,now,session,network,estimate,budget}){
  // One serialized SQLite write. Every predicate is evaluated in the same statement as the reservation.
  const day=dayOf(now);
  const result=await db.prepare(`INSERT INTO ai_reservations
    (id,day,started,lease_until,session_key,network_key,reserved)
    SELECT ?,?,?,?,?,?,?
    WHERE (SELECT COALESCE(SUM(reserved),0) FROM ai_reservations WHERE day=?) + ? <= ?
      AND (SELECT COUNT(*) FROM ai_reservations WHERE day=? AND session_key=?) < 8
      AND (SELECT COUNT(*) FROM ai_reservations WHERE day=? AND network_key=?) < 24
      AND (SELECT COUNT(*) FROM ai_reservations WHERE lease_until>?) < 2
      AND NOT EXISTS(SELECT 1 FROM ai_reservations WHERE day=? AND session_key=? AND lease_until>?)`)
    .bind(id,day,now,now+lease,session,network,estimate,day,estimate,budget,day,session,day,network,now,day,session,now).run();
  return result.meta.changes===1;
}

export async function settle(db,id,{outcome,elapsed,input=null,output=null,citations=0,release=true}){
  await db.prepare(`UPDATE ai_reservations SET outcome=?, duration_ms=?, input_tokens=?, output_tokens=?, citations=?,
    lease_until=CASE WHEN ?=1 THEN 0 ELSE lease_until END WHERE id=?`)
    .bind(outcome,elapsed,input,output,citations,release?1:0,id).run();
}

export async function ageReservations(db,now){
  const day=dayOf(now);
  // Keep the totals for seven days and unlink source identities when their limits expire.
  await db.batch([
    db.prepare("UPDATE ai_reservations SET session_key='', network_key='' WHERE day<? AND session_key<>''").bind(day),
    db.prepare('DELETE FROM ai_reservations WHERE day<?').bind(day-7),
  ]);
}

export async function hashedIdentity(secret,day,value){
  const bytes=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=await crypto.subtle.sign('HMAC',key,bytes.encode(day+'/'+value));
  return Array.from(new Uint8Array(signature),byte=>byte.toString(16).padStart(2,'0')).join('');
}
