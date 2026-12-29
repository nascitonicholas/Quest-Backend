import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import test from 'node:test'
import {io} from 'socket.io-client'

function docker(...args) {
  return execFileSync('docker',args,{encoding:'utf8',maxBuffer:4*1024*1024}).trim()
}

test('imagem final Quest Backend sem root em porta efêmera', async t => {
  const image='quest-backend:2.0.0'
  docker('build','-t',image,'.')
  const port='8787'
  const id=docker('run','-d','--rm','--read-only','--tmpfs','/tmp','--cap-drop=ALL','--security-opt=no-new-privileges:true','-p',`127.0.0.1::${port}`,image)
  assert.match(id,/^[a-f0-9]{64}$/)
  t.after(()=>docker('stop','-t','3',id))
  const url=`http://${docker('port',id,`${port}/tcp`)}`
  const path='/health'
  let response
  for (let n=0;n<60;n++) {
    response=await fetch(url+path,{signal:AbortSignal.timeout(10000)}).catch(()=>undefined)
    if(response?.ok) break
    await sleep(250)
  }
  assert.equal(response?.status,200)
  assert.notEqual(docker('exec',id,'id','-u'),'0')
  assert.deepEqual(await response.json(),{ok:true})
  const socket=io(url,{transports:['websocket'],reconnection:false})
  try {
    const result=await socket.timeout(5000).emitWithAck('command',{type:'create',avatar:1,name:'Lia',seconds:20})
    assert.equal(result.ok,true)
    assert.match(result.code,/^[A-Z0-9]{5}$/)
  } finally { socket.close() }
})
