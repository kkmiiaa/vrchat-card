// Integration tests against disposable local Supabase only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const config = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const phase = process.argv[3];
assert(['baseline','fixed'].includes(phase), 'expected baseline or fixed');
const base = new URL(config.API_URL);
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname), 'refusing non-local Supabase');
const anon = config.ANON_KEY, service = config.SERVICE_ROLE_KEY;
assert(anon && service, 'local keys not found');
async function request(path, { method='GET', token=anon, key=anon, body, expect=200 }={}) {
  const headers = {apikey:key, Authorization:'Bearer '+token, 'Content-Type':'application/json', Prefer:'return=representation'};
  const response = await fetch(new URL(path,base), {method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const raw = await response.text();
  let data; try { data=JSON.parse(raw); } catch { data=raw; }
  if (!(Array.isArray(expect)?expect:[expect]).includes(response.status)) {
    throw new Error(method+' '+path.split('?')[0]+': expected '+expect+', received '+response.status+' code='+String(data?.code??data?.error_code??'unknown'));
  }
  return data;
}
async function createUser() {
  const email='fixture-'+randomUUID()+'@example.test';
  const password='Local-only-'+randomUUID();
  const user=await request('/auth/v1/admin/users',{method:'POST',token:service,key:service,body:{email,password,email_confirm:true},expect:[200,201]});
  const session=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
  assert.equal(session.user.id,user.id);
  assert(session.access_token);
  return {id:user.id,token:session.access_token};
}
const a=await createUser(), b=await createUser();
const userPath=id=>'/rest/v1/users?id=eq.'+id;
const profilePath=id=>'/rest/v1/profiles?user_id=eq.'+id;
const aRow=await request(userPath(a.id));
assert.equal(aRow.length,1);
assert(aRow[0].username_slug);
assert.equal((await request(profilePath(a.id))).length,1);
if (phase==='baseline') {
  // Negative control only in the disposable local project.
  const changed=await request(userPath(a.id),{method:'PATCH',token:a.token,body:{plan:'pro',role:'admin'}});
  assert.equal(changed[0].plan,'pro'); assert.equal(changed[0].role,'admin');
  await request(userPath(a.id),{method:'PATCH',token:service,key:service,body:{plan:'free',role:'user'}});
  console.log('PASS synthetic baseline reproduces privilege gap through real Auth/Data API');
} else {
  const slug='fixture-'+randomUUID();
  const edited=await request(userPath(a.id),{method:'PATCH',token:a.token,body:{username_slug:slug}});
  assert.equal(edited[0].username_slug,slug);
  const foreign=await request(userPath(b.id),{method:'PATCH',token:a.token,body:{username_slug:'forbidden-'+randomUUID()}});
  assert.deepEqual(foreign,[]);
  for (const body of [{plan:'pro'},{role:'admin'},{plan_expires_at:'2099-01-01T00:00:00Z'},{free_explore_count:999},{free_explore_reset_month:'2099-01'}]) {
    await request(userPath(a.id),{method:'PATCH',token:a.token,body,expect:403});
  }
  await request(userPath(a.id),{method:'PATCH',body:{username_slug:'forbidden-anon'},expect:401});
  const publicRow=await request(userPath(a.id));
  assert.equal(publicRow[0].username_slug,slug);
  assert.equal(publicRow[0].role,'user'); assert.equal(publicRow[0].plan,'free');
  assert.equal(publicRow[0].free_explore_count,0);
  const profile=await request(profilePath(a.id),{method:'PATCH',token:a.token,body:{display_name:'Local fixture'}});
  assert.equal(profile[0].display_name,'Local fixture');
  assert.equal((await request(profilePath(a.id)))[0].display_name,'Local fixture');
  const serverChanged=await request(userPath(a.id),{method:'PATCH',token:service,key:service,body:{plan:'pro',role:'admin',free_explore_count:2}});
  assert.equal(serverChanged[0].plan,'pro'); assert.equal(serverChanged[0].role,'admin'); assert.equal(serverChanged[0].free_explore_count,2);
  console.log('PASS real Auth signup/sign-in, profile bootstrap, anonymous lookup, owner slug and profile update, foreign/anonymous/protected update denial, service management');
}
