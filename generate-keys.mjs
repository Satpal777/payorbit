// Run only on the owner's device. Never print secret material to CI or stdout.
import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
if (process.env.CI) throw new Error('Key generation is local only')
const {privateKey} = generateKeyPairSync('ec', {namedCurve:'prime256v1'})
const {x,y,d}=privateKey.export({format:'jwk'})
const publicKey=Buffer.concat([Buffer.from([4]),Buffer.from(x,'base64url'),Buffer.from(y,'base64url')]).toString('base64url')
const destination=join(homedir(),'.payorbit-keys')
writeFileSync(destination,[
  'VAULT_KEY='+randomBytes(32).toString('base64'),
  'VAPID_PUBLIC_KEY='+publicKey,
  'VAPID_PRIVATE_KEY='+d,
  ''
].join('\n'),{flag:'wx',mode:0o600})
console.log('Created ~/.payorbit-keys. Store a backup securely. Never upload or share this file.')
