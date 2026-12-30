// Input through a non-echoing terminal/stdin. Never pass the password as an argument.
import {adminVerifier} from './auth.mjs';
const chunks=[];let len=0;for await(const c of process.stdin){len+=c.length;if(len>2048)throw Error('Input too long');chunks.push(c)}
const pass=Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/,'');
process.stdout.write(await adminVerifier(pass)+'\n');
