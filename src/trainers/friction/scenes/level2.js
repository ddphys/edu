// Level 2 uses a block on a stationary incline or wall.
// Do not change scenarios or answers from the key in docs/trainer-friction-tasks.md.
// Use the format and notation from level1.js. up and down follow the incline
// or the vertical wall. Mirroring the surface preserves these directions.
const slope = { level: 2, surface: 'incline', body: 'брусок', support: 'наклонной плоскости' }
const wall = { level: 2, surface: 'wall', body: 'брусок', support: 'стены' }

const F = { main: 'F' }
const v = { main: 'v' }
const MG = '$mg\\sin\\alpha$'

export const level2 = [
  {
    ...slope,
    id: '2.1',
    text: () => 'Брусок лежит на наклонной плоскости и не скользит.',
    figure: { arrows: [] },
    type: 'rest',
    dir: 'up',
    why: () => 'Без трения брусок соскользнул бы вниз. Трение покоя держит его.',
    motion: () => 'Без трения брусок соскользнул бы вниз по склону.',
  },
  {
    ...slope,
    id: '2.2',
    text: () => 'Брусок соскальзывает по склону вниз.',
    figure: { arrows: [{ kind: 'v', dir: 'down', label: v }] },
    type: 'slide',
    dir: 'up',
    why: () => 'Брусок едет вниз относительно склона — трение вверх.',
    motion: () => 'Относительно склона брусок едет вниз.',
  },
  {
    ...slope,
    id: '2.3',
    text: () => 'Брусок толкнули вверх по склону. Он едет вверх и замедляется.',
    figure: { arrows: [{ kind: 'v', dir: 'up', label: v }] },
    type: 'slide',
    dir: 'down',
    why: () => 'Брусок едет вверх — трение вниз, хотя тяжесть тоже тянет вниз.',
    motion: () => 'Относительно склона брусок едет вверх.',
    trap: 'на склоне трение всегда вверх',
  },
  {
    ...slope,
    id: '2.4',
    text: () => 'Брусок тянут вдоль склона вверх, он равномерно едет вверх.',
    figure: {
      arrows: [
        { kind: 'F', dir: 'up', mode: 'pull', label: F },
        { kind: 'v', dir: 'up', label: v },
      ],
    },
    type: 'slide',
    dir: 'down',
    why: () => 'Трение против скорости относительно склона: вниз.',
    motion: () => 'Относительно склона брусок едет вверх.',
    trap: 'на склоне трение всегда вверх',
  },
  {
    ...slope,
    id: '2.5',
    text: () => 'Брусок тянут вдоль склона вниз, но он не сдвигается.',
    figure: { arrows: [{ kind: 'F', dir: 'down', mode: 'pull', label: F }] },
    type: 'rest',
    dir: 'up',
    why: () => 'И сила, и тяжесть тянут вниз — трение покоя держит вверх.',
    motion: () => 'Сила и тяжесть тянут вниз: без трения брусок поехал бы вниз.',
  },
  {
    ...slope,
    id: '2.6',
    text: () => `Брусок удерживают силой $F$, направленной вверх вдоль склона. $F$ меньше, чем ${MG}. Брусок покоится.`,
    figure: { arrows: [{ kind: 'F', dir: 'up', mode: 'pull', label: F }] },
    type: 'rest',
    dir: 'up',
    why: () => 'F не хватает, чтобы удержать брусок: без трения он сполз бы вниз.',
    motion: () => `Сила $F$ меньше ${MG}: без трения брусок поехал бы вниз.`,
  },
  {
    ...slope,
    id: '2.7',
    text: () => `Брусок тянут силой $F$ вверх вдоль склона. $F$ больше, чем ${MG}. Брусок покоится.`,
    figure: { arrows: [{ kind: 'F', dir: 'up', mode: 'pull', label: F }] },
    type: 'rest',
    dir: 'down',
    why: () => 'F перетягивает: без трения брусок поехал бы вверх.',
    motion: () => `Сила $F$ больше ${MG}: без трения брусок поехал бы вверх.`,
    trap: 'на склоне трение всегда вверх',
  },
  {
    ...slope,
    id: '2.8',
    text: () => `Брусок удерживают силой $F$ вверх вдоль склона. $F$ равна ${MG}. Брусок покоится.`,
    figure: { arrows: [{ kind: 'F', dir: 'up', mode: 'pull', label: F }] },
    type: 'none',
    why: () => 'F ровно уравновешивает скатывающую силу — трение не нужно.',
    motion: () => `Сила $F$ равна ${MG}: вдоль склона силы уравновешены.`,
    trap: 'трение есть всегда',
  },
  {
    ...slope,
    id: '2.9',
    text: () => `Брусок удерживают силой $F$ вверх вдоль склона. Брусок покоится. Больше $F$ или меньше ${MG} — неизвестно.`,
    // A dashed arrow indicates an unknown force magnitude.
    figure: { arrows: [{ kind: 'F', dir: 'up', mode: 'pull', dash: true, label: F }] },
    type: 'unknown',
    why: () => `Всё зависит от того, больше F или меньше ${MG}.`,
    motion: () => `Больше $F$ или меньше ${MG}, неизвестно.`,
    trap: 'учит вариант «?»',
  },
  {
    ...wall,
    id: '2.10',
    text: () => 'Брусок прижали к вертикальной стене горизонтальной силой $F$. Брусок не падает.',
    figure: { arrows: [{ kind: 'F', dir: 'press', label: F }] },
    type: 'rest',
    dir: 'up',
    why: () => 'Без трения брусок упал бы. Трение покоя держит его вверх.',
    motion: () => 'Без трения брусок упал бы вниз.',
  },
  {
    ...wall,
    id: '2.11',
    text: () => 'Брусок прижат к стене силой $F$ и скользит по ней вниз.',
    figure: {
      arrows: [
        { kind: 'F', dir: 'press', label: F },
        { kind: 'v', dir: 'down', label: v },
      ],
    },
    type: 'slide',
    dir: 'up',
    why: () => 'Брусок едет вниз по стене — трение вверх.',
    motion: () => 'Относительно стены брусок едет вниз.',
  },
  {
    ...slope,
    id: '2.12',
    text: () => 'Брусок толкнули вниз по склону. Он едет вниз и замедляется.',
    figure: { arrows: [{ kind: 'v', dir: 'down', label: v }] },
    type: 'slide',
    dir: 'up',
    why: () => 'Брусок едет вниз — трение вверх. Поэтому он и тормозит.',
    motion: () => 'Относительно склона брусок едет вниз.',
  },
]
