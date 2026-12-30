// Explicit setup for synthetic gateway only. No init API and no overwrite.
import {githubStore} from './store.mjs';
import {seed} from './gateway.mjs';
import {vault,keyFromEnv} from './vault.mjs';
if(process.env.CONFIRM_VIRTUAL_INIT!=='CREATE-VIRTUAL-ONLY')throw Error('Explicit virtual-only initialization required');
const s=githubStore(process.env.GITHUB_SERVER_TOKEN,vault(keyFromEnv(process.env.DATA_KEY)));
if(await s.read())throw Error('Existing encrypted virtual ledger: not overwritten');
if(!await s.write(seed(),null))throw Error('Initialization conflict, not overwritten');
const d=await s.read();
if(!d||d.doc.rev!==1||d.doc.schema!=='chundai-rbac-virtual-v1')throw Error('Initialization not confirmed');
console.log('Confirmed isolated virtual ledger v1');
