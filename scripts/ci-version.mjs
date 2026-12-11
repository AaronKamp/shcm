// CI only: stamps the build's version as <major>.<minor>.<run number> (from
// tauri.conf.json's major.minor) so every push to main is a newer update, and
// drops the local Authenticode certificate, which the build machine doesn't have.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const path = 'src-tauri/tauri.conf.json';
const conf = JSON.parse(readFileSync(path, 'utf8'));
const run = process.env.GITHUB_RUN_NUMBER;
if (!run) throw new Error('GITHUB_RUN_NUMBER is not set');
const [major, minor] = String(conf.version).split('.');
conf.version = `${major}.${minor}.${run}`;
delete conf.bundle?.windows?.certificateThumbprint;
writeFileSync(path, `${JSON.stringify(conf, null, 2)}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${conf.version}\n`);
console.log(`Building version ${conf.version}`);
