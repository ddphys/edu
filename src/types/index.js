// Each question type in the registry has a folder at src/types/<id>/.
//   index.js handles split/merge, validate, check and reveal without React.
//   The optional sheet method adds content to the printed prompt.
//   views.js automatically loads View.jsx for students.
//   admin/typeEditors.js automatically loads Editor.jsx for the course editor.
// To add a type, create these three files in its folder and register it here.
import choice from './choice/index.js'
import number from './number/index.js'

export const types = { number, choice }

export const DEFAULT_TYPE = 'number'

// Legacy tasks without a type use the number type.
export const typeOf = (task) => types[task?.type ?? DEFAULT_TYPE] ?? null
