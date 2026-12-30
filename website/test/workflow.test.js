// OFFLINE AUTOMATED TESTS ONLY. Mock AI and storage never write interviews.
import test from 'node:test'
import assert from 'node:assert/strict'
import worker, {Interview} from '../worker.js'
import {transcript, sections} from '../public/transcript.js'
import {readFileSync} from 'node:fs'

const feedback = Object.fromEntries(Object.keys(sections).map(k => [k,'TEST-' + k]))
function fixture(...outputs) {
  const calls = []
  const storage = {
    async get() { return structuredClone(this.data) },
    async put(key,data) { this.data = structuredClone(data) },
    async setAlarm(at) { this.at = at },
    async deleteAll() { this.data = undefined }
  }
  const AI = {async run(name,params) {
    calls.push({name,params})
    const response = outputs.shift()
    if (response instanceof Error) throw response
    return {response:await response}
  }}
  const obj = new Interview({storage},{AI})
  const id = crypto.randomUUID()
  const env = {SESSIONS:{idFromName:v=>v, get:() => ({
    fetch:(url,init) => obj.fetch(new Request(url,init))
  })}}
  async function send(turn,answer,extra={},headers={}) {
    const req = new Request('https://test.invalid/api/interview',{
      method:'POST', headers:{'Content-Type':'application/json',...headers},
      body:JSON.stringify({id,turn,answer,...extra})
    })
    const res = await worker.fetch(req,env)
    return {status:res.status,data:await res.json()}
  }
  return {calls,storage,obj,send}
}

test('mock AI: two real input turns, grounded follow-up and complete in-memory export',async()=>{
  const {send,calls} = fixture('TEST A?', 'TEST B?', JSON.stringify(feedback))
  const a = 'TEST <user>\næøå', b = 'TEST second'
  assert.deepEqual((await send(0)).data,{turn:0,question:'TEST A?'})
  assert.equal(calls.length,1)
  assert.deepEqual((await send(1,a)).data,{turn:1,question:'TEST B?'})
  assert.equal(calls.length,2)
  assert.deepEqual(JSON.parse(calls[1].params.messages[1].content).history,[{question:'TEST A?',answer:a}])
  const final = await send(2,b)
  assert.equal(final.status,200)
  assert.deepEqual(final.data.feedback, feedback)
  assert.deepEqual(JSON.parse(calls[2].params.messages[1].content).history,final.data.history)
  const text = transcript(final.data)
  for(const str of ['TEST A?',a,'TEST B?',b,...Object.values(feedback),final.data.started,final.data.completed])
    assert.ok(text.includes(str))
  assert.equal((await send(3,'TEST')).status,400)
  assert.equal((await send(2,'changed')).status,409)
  assert.equal(calls.length,3)
})

test('mock AI: out of order, empty, oversized and forged inputs never advance state',async()=>{
  const {send,calls} = fixture('TEST A?')
  assert.equal((await send(1,'TEST')).status,410)
  await send(0)
  assert.equal((await send(2,'TEST')).status,409)
  for (const value of [' ',null,[],42,'x'.repeat(1501),'x'.repeat(13000)])
    assert.equal((await send(1,value)).status,400)
  assert.equal((await send(1,'ok',{history:[]})).status,400)
  assert.equal((await send(1,'ok',{}, {Origin:'https://other.invalid'})).status,403)
  assert.equal(calls.length,1)
})

test('mock AI: identical retries of all three stages are idempotent',async()=>{
  const {send,calls} = fixture('A?','B?',feedback)
  for(const args of [[0],[1,'a'],[2,'b']]) {
    const first = await send(...args)
    assert.equal(first.status,200)
    assert.deepEqual(await send(...args),first)
  }
  assert.equal(calls.length,3)
})

test('mock AI: concurrent clicks cannot launch a second generation',async()=>{
  let resolve
  const {send,calls} = fixture(new Promise(r=>{resolve=r}))
  const pending = send(0)
  assert.equal((await send(0)).status,409)
  resolve('TEST?')
  assert.equal((await pending).status,200)
  assert.equal(calls.length,1)
})

test('mock AI: quota, outage and malformed output keep the prior step retryable',async()=>{
  const {send} = fixture(new Error('3036'),Error('internal detail'),'A?','A?','B? C?',
    'X'.repeat(350)+'?', 'B?', {}, {...feedback,gaps:''},feedback)
  assert.equal((await send(0)).status,429)
  const outage = await send(0)
  assert.equal(outage.status,502)
  assert.ok(!outage.data.error.includes('internal detail'))
  assert.equal((await send(0)).status,200)
  for(let i=0;i<3;i++) assert.equal((await send(1,'a')).status,502)
  assert.equal((await send(1,'a')).status,200)
  for(let i=0;i<2;i++) assert.equal((await send(2,'b')).status,502)
  assert.equal((await send(2,'b')).status,200)
})

test('mock AI: session expiry and alarm cleanup',async()=>{
  const {send,storage,obj} = fixture('TEST?')
  await send(0)
  assert.ok(storage.at > Date.now())
  storage.data.expires = 0
  assert.equal((await send(1,'TEST')).status,410)
  await obj.alarm()
  assert.equal(storage.data,undefined)
})

test('configuration: public assets isolated from Worker and offline fixtures',()=>{
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url)))
  assert.equal(config.assets.directory,'./public')
  assert.equal(config.ai.binding,'AI')
  assert.deepEqual(config.migrations[0].new_sqlite_classes,['Interview'])
  assert.equal(config.durable_objects.bindings[0].name,'SESSIONS')
})
