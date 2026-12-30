// OFFLINE AUTOMATED TEST ONLY. Minimal DOM and mocked HTTP responses.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('browser controls wait for input, block duplicates, retain failed answers and restart',async t=>{
  const html = readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
  function node() {
    return {value:'',children:[],append(...items){this.children.push(...items)},focus(){}}
  }
  const elements = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],node()]))
  const form = node()
  const sent = []
  let reload = false
  globalThis.document = {getElementById:k=>elements[k],createElement:node,
    querySelector:()=>form,querySelectorAll:()=>[]}
  globalThis.confirm = ()=>true
  globalThis.location = {reload(){reload = true}}
  const original = globalThis.fetch
  t.after(()=>{
    globalThis.fetch = original
    for(const key of ['document','confirm','location']) delete globalThis[key]
  })
  const responses = [
    {turn:0,question:'TEST A?'}, {error:'TEST quota'}, {turn:1,question:'TEST B?'},
    {turn:2,history:[],feedback:{strengths:'S',gaps:'G',incorrect:'I',recommendations:'R'}}
  ]
  globalThis.fetch = async (_,init)=>{
    sent.push(JSON.parse(init.body))
    const data = responses.shift()
    return Response.json(data,{status:data.error?429:200})
  }
  await import('../public/app.js')
  const submit = async value=>{
    elements.answer.value = value
    elements.answer.oninput()
    form.onsubmit({preventDefault(){}})
    await new Promise(resolve=>setImmediate(resolve))
  }
  assert.equal(sent.length,0)
  const pending = elements.start.onclick()
  assert.equal(elements.start.disabled,true)
  await elements.start.onclick()
  await pending
  assert.equal(elements.question.textContent,'TEST A?')
  await submit('   ')
  assert.equal(sent.length,1)
  await submit('TEST input')
  assert.equal(elements.answer.value,'TEST input')
  assert.equal(elements.error.textContent,'TEST quota')
  await submit('TEST input')
  assert.equal(elements.question.textContent,'TEST B?')
  assert.equal(elements.feedback.children.length,0)
  await submit('TEST other')
  assert.equal(elements.feedback.children.length,4)
  assert.equal(form.hidden,true)
  assert.deepEqual(sent.map(r=>r.turn),[0,1,1,2])
  assert.equal(new Set(sent.map(r=>r.id)).size,1)
  elements.restart.onclick()
  assert.ok(reload)
})
