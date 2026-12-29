import {readFileSync,writeFileSync} from 'node:fs'
const {D1_DATABASE_ID,APP_ORIGIN,VITE_CLERK_PUBLISHABLE_KEY,VITE_VAPID_PUBLIC_KEY}=process.env
if(!/^pk_live_[\w-]+$/.test(VITE_CLERK_PUBLISHABLE_KEY||'')||!/^B[\w-]{86}$/.test(VITE_VAPID_PUBLIC_KEY||''))throw Error('Missing or invalid Clerk production publishable key or VAPID public key')
if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(D1_DATABASE_ID||'')||/^0{8}-0000-0000-0000-000000000000$/.test(D1_DATABASE_ID))throw Error('Invalid D1 database ID')
if(!APP_ORIGIN?.startsWith('https://')||new URL(APP_ORIGIN).origin!==APP_ORIGIN)throw Error('Set the exact HTTPS origin without trailing slash')
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
config.d1_databases[0].database_id=D1_DATABASE_ID
config.vars.APP_ORIGIN=APP_ORIGIN
writeFileSync('wrangler.jsonc',JSON.stringify(config,null,2))
