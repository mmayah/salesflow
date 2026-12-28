/* 0.36.391: طلبات HTTP غلط ما تقتلش السيرفر — // و /% و %zz ومسار طويل */
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import net from 'node:net';
const PORT=+(process.env.NH_PORT||8093), APP=process.env.NH_APP||'/tmp/srvtest/app', D=APP+'/data', K='/tmp/nh-cr-keep';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const raw=(p)=>new Promise(res=>{const s=net.connect(PORT,'127.0.0.1',()=>{s.write('GET '+p+' HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')});let b='';s.on('data',d=>b+=d);s.on('end',()=>res(b.split('\r\n')[0]));s.on('error',e=>res('ERR '+e.code));setTimeout(()=>{try{s.destroy()}catch(e){}},3000)});
const alive=async()=>{try{const r=await fetch('http://127.0.0.1:'+PORT+'/api/ping');return r.status}catch(e){return 'DEAD'}};
if(fs.existsSync(D))fs.renameSync(D,K); fs.mkdirSync(D,{recursive:true});
const p=spawn(process.execPath,['server.js'],{cwd:APP,env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
const out={before:null,after:[],alive:null,ok:false};
try{
 for(let i=0;i<50;i++){await sleep(400);const a=await alive();if(a!=='DEAD')break}
 out.before=await alive();
 for(const bad of ['//','/%','/%zz','/'+'a'.repeat(3000),'/api/%','/..%2f..%2fetc%2fpasswd']){
  const line=await raw(bad); const a=await alive();
  out.after.push({req:bad.slice(0,24),res:line,alive:a});
 }
 out.alive=await alive();
 out.ok = out.before!=='DEAD' && out.alive!=='DEAD' && out.after.every(x=>x.alive!=='DEAD');
}catch(e){out.err=String(e&&e.message)}finally{p.kill('SIGKILL');await sleep(400);try{fs.rmSync(D,{recursive:true,force:true})}catch(e){};if(fs.existsSync(K))fs.renameSync(K,D)}
console.log(JSON.stringify(out,null,1));process.exit(out.ok?0:1);
