import {sections, transcript} from './transcript.js'

const el = id => document.getElementById(id)
const form = document.querySelector('form')
const answer = el('answer')
let id, turn = 0, busy = false, result

function controls() {
  el('start').disabled = el('restart').disabled = answer.disabled = busy
  el('submit').disabled = busy || !answer.value.trim()
  el('count').textContent = answer.value.length + ' / 1,500'
}
answer.oninput = controls

function add(target, title, text) {
  const block = document.createElement('article')
  const heading = document.createElement('h3')
  const content = document.createElement('p')
  heading.textContent = title
  content.textContent = text
  block.append(heading, content)
  el(target).append(block)
}

function render(data) {
  const done = data.turn === 2
  el('steps').hidden = el('intro').hidden = true
  el('session').hidden = false
  el('step').textContent = done ? 'Interview complete' : 'Question ' + (turn + 1) + ' of 2'
  document.querySelectorAll('.progress i').forEach((bar,i) => bar.classList.toggle('active', i <= turn))
  el('question').textContent = done ? 'Your feedback' : data.question
  form.hidden = done
  el('review').hidden = !done
  answer.value = ''
  if (done) {
    result = data
    for (const [key,title] of Object.entries(sections)) add('feedback', title, data.feedback[key])
    for (const item of data.history) add('history', item.question, item.answer)
  } else {
    turn++
    el('submit').textContent = turn === 1 ? 'Submit answer →' : 'Get feedback →'
  }
  el('question').focus()
}

async function submit() {
  if (busy || result || (turn && !answer.value.trim())) return
  busy = true
  controls()
  id ??= crypto.randomUUID()
  el('error').textContent = ''
  el('status').textContent = turn === 2 ? 'Preparing your feedback…' : 'Preparing your question…'
  try {
    const response = await fetch('/api/interview', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(turn ? {id,turn,answer:answer.value} : {id,turn}),
      signal:AbortSignal.timeout(60000)
    })
    const data = await response.json()
    if (!response.ok) {
      el('error').textContent = data.error || 'Service unavailable. Try again.'
      return
    }
    if (data.turn !== turn) throw Error()
    render(data)
  } catch {
    el('error').textContent = 'Could not confirm submission. Retry with the same answer or restart.'
  } finally {
    busy = false
    controls()
    el('status').textContent = ''
  }
}

el('start').onclick = submit
form.onsubmit = event => { event.preventDefault(); submit() }
el('restart').onclick = () => {
  if (confirm('Restart and clear this screen? Download any completed interview first.')) location.reload()
}
el('download').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([transcript(result)], {type:'text/plain;charset=utf-8'}))
  link.download = 'interview-' + result.started.replace(/[:.]/g,'-') + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
controls()
