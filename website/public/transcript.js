export const sections = {
  strengths:'Strengths', gaps:'Knowledge gaps',
  incorrect:'Incorrect answers and corrections', recommendations:'Recommendations'
}

export function transcript({started, completed, history, feedback}) {
  return [
    'SDU · AI Job Interview Simulator',
    'Started: ' + started, 'Completed: ' + completed,
    ...history.map(({question, answer}, i) => 'Question ' + (i+1) + ': ' + question + '\nCandidate: ' + answer),
    'Final feedback',
    ...Object.entries(sections).map(([key,title]) => title + '\n' + feedback[key])
  ].join('\n\n')
}
