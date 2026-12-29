(() => {
'use strict'
// DDPHYS demo. Retain the native MathML and original diagrams, omit duplicate KaTeX layout.
const TASKS = [
  {
    "id": "throw-time",
    "type": "number",
    "level": 2,
    "title": "Время полёта",
    "text": "<p>Тело бросили с поверхности земли со скоростью <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mn>0</mn></msub><mo>=</mo><mn>20</mn><mtext> м/с</mtext></mrow><annotation encoding=\"application/x-tex\">v_0 = 20\\ \\text{м/с}</annotation></semantics></math></span> под углом <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>α</mi><mo>=</mo><msup><mn>30</mn><mo>∘</mo></msup></mrow><annotation encoding=\"application/x-tex\">\\alpha = 30^\\circ</annotation></semantics></math></span> к горизонту. Сопротивлением воздуха можно пренебречь, <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi><mo>=</mo><mn>10</mn><mtext> </mtext><msup><mtext>м/с</mtext><mn>2</mn></msup></mrow><annotation encoding=\"application/x-tex\">g = 10\\ \\text{м/с}^2</annotation></semantics></math>.</span></p><figure class=\"figure\" style=\"--fig-w:480px\"><img width=\"480\" height=\"220\" alt=\"Бросок под углом α к горизонту\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0ODAiIGhlaWdodD0iMjIwIiB2aWV3Qm94PSIwIDAgNDgwIDIyMCI+DQo8cmVjdCB3aWR0aD0iNDgwIiBoZWlnaHQ9IjIyMCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPGxpbmUgeDE9IjIwIiB5MT0iMTYwIiB4Mj0iNDYwIiB5Mj0iMTYwIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMiIvPg0KPHBhdGggZD0iTTUwIDE2MCBRMjQwIDUwLjMgNDMwIDE2MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNGE2Y2Q0IiBzdHJva2Utd2lkdGg9IjIuNSIgc3Ryb2tlLWRhc2hhcnJheT0iNyA1Ii8+DQo8bGluZSB4MT0iMjQwIiB5MT0iMTA1LjIiIHgyPSIyNDAiIHkyPSIxNjAiIHN0cm9rZT0iIzhiOGZhMCIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1kYXNoYXJyYXk9IjQgNCIvPg0KPGxpbmUgeDE9IjUwIiB5MT0iMTYwIiB4Mj0iMTIyLjciIHkyPSIxMTguMCIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjIuNSIgbWFya2VyLWVuZD0idXJsKCNhKSIvPg0KPHBhdGggZD0iTTkwIDE2MCBBNDAgNDAgMCAwIDAgODQuNiAxNDAuMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjEuNSIvPg0KPGxpbmUgeDE9IjUwIiB5MT0iMTg2IiB4Mj0iNDMwIiB5Mj0iMTg2IiBzdHJva2U9IiM4YjhmYTAiIHN0cm9rZS13aWR0aD0iMS41IiBtYXJrZXItc3RhcnQ9InVybCgjbSkiIG1hcmtlci1lbmQ9InVybCgjbSkiLz4NCjxjaXJjbGUgY3g9IjUwIiBjeT0iMTYwIiByPSI1IiBmaWxsPSIjNGE2Y2Q0Ii8+PGNpcmNsZSBjeD0iMjQwIiBjeT0iMTA1LjIiIHI9IjUiIGZpbGw9IiM0YTZjZDQiLz48Y2lyY2xlIGN4PSI0MzAiIGN5PSIxNjAiIHI9IjUiIGZpbGw9IiM0YTZjZDQiLz4NCjxnIGZvbnQtZmFtaWx5PSJHZW9yZ2lhLCAnVGltZXMgTmV3IFJvbWFuJywgc2VyaWYiIGZvbnQtc3R5bGU9Iml0YWxpYyIgZm9udC1zaXplPSIyMCIgZmlsbD0iIzJhMmMzNSI+DQo8dGV4dCB4PSIxMTkiIHk9IjEwOCI+djx0c3BhbiBmb250LXNpemU9IjEzIiBkeT0iNSI+MDwvdHNwYW4+PC90ZXh0Pg0KPHRleHQgeD0iOTgiIHk9IjE1MiI+zrE8L3RleHQ+DQo8dGV4dCB4PSIyNTAiIHk9IjEzOSI+SDwvdGV4dD4NCjx0ZXh0IHg9IjIzNCIgeT0iMjA4Ij5MPC90ZXh0Pg0KPC9nPg0KPGcgZm9udC1mYW1pbHk9InN5c3RlbS11aSwgLWFwcGxlLXN5c3RlbSwgJ1NlZ29lIFVJJywgUm9ib3RvLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjE2IiBmb250LXdlaWdodD0iNjAwIiBmaWxsPSIjNGE2Y2Q0Ij4NCjx0ZXh0IHg9IjI4IiB5PSIxNTIiPkE8L3RleHQ+PHRleHQgeD0iMjM0IiB5PSI5MyI+QjwvdGV4dD48dGV4dCB4PSI0NDAiIHk9IjE1MiI+QzwvdGV4dD4NCjwvZz4NCjwvc3ZnPg0K\"><figcaption>Бросок под углом <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>α</mi></mrow><annotation encoding=\"application/x-tex\">\\alpha</annotation></semantics></math></span> к горизонту</figcaption></figure><p>Найдите время полёта тела. Ответ выразите в секундах.</p>",
    "hintCount": 2,
    "lessonId": "throw",
    "options": [],
    "multiple": false,
    "attach": false,
    "hints": [
      "<p>По вертикали тело движется с ускорением <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi></mrow><annotation encoding=\"application/x-tex\">g</annotation></semantics></math>,</span> направленным вниз: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi><mo>−</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup></mrow><mn>2</mn></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">y(t) = v_0 \\sin\\alpha \\cdot t - \\dfrac{gt^2}{2}</annotation></semantics></math>.</span></p>",
      "<p>В момент падения <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo>=</mo><mn>0</mn></mrow><annotation encoding=\"application/x-tex\">y = 0</annotation></semantics></math>,</span> поэтому <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>t</mi><mo>=</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><mn>2</mn><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi></mrow><mi>g</mi></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">t = \\dfrac{2 v_0 \\sin\\alpha}{g}</annotation></semantics></math>.</span></p>"
    ],
    "solution": "<p>Движение по вертикали:<span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi><mo>−</mo><mfrac><mrow><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup></mrow><mn>2</mn></mfrac><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">y(t) = v_0 \\sin\\alpha \\cdot t - \\frac{gt^2}{2}.</annotation></semantics></math></span>В момент падения <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo>=</mo><mn>0</mn></mrow><annotation encoding=\"application/x-tex\">y = 0</annotation></semantics></math>,</span> поэтому<span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>t</mi><mo>=</mo><mfrac><mrow><mn>2</mn><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi></mrow><mi>g</mi></mfrac><mo>=</mo><mfrac><mrow><mn>2</mn><mo>⋅</mo><mn>20</mn><mo>⋅</mo><mn>0,5</mn></mrow><mn>10</mn></mfrac><mo>=</mo><mn>2</mn><mtext> с</mtext><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">t = \\frac{2 v_0 \\sin\\alpha}{g} = \\frac{2 \\cdot 20 \\cdot 0{,}5}{10} = 2\\ \\text{с}.</annotation></semantics></math></span></p>",
    "rubric": [],
    "key": {
      "answer": 2,
      "hints": [
        "По вертикали тело движется с ускорением $g$, направленным вниз: $y(t) = v_0 \\sin\\alpha \\cdot t - \\dfrac{gt^2}{2}$.",
        "В момент падения $y = 0$, поэтому $t = \\dfrac{2 v_0 \\sin\\alpha}{g}$."
      ],
      "solution": "Движение по вертикали:\n$$y(t) = v_0 \\sin\\alpha \\cdot t - \\frac{gt^2}{2}.$$\nВ момент падения $y = 0$, поэтому\n$$t = \\frac{2 v_0 \\sin\\alpha}{g} = \\frac{2 \\cdot 20 \\cdot 0{,}5}{10} = 2\\ \\text{с}.$$"
    },
    "max": 10
  },
  {
    "id": "throw-height-range",
    "type": "number",
    "level": 3,
    "title": "Высота и дальность",
    "text": "<p>Для того же броска (<span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mn>0</mn></msub><mo>=</mo><mn>20</mn><mtext> м/с</mtext></mrow><annotation encoding=\"application/x-tex\">v_0 = 20\\ \\text{м/с}</annotation></semantics></math>,</span> <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>α</mi><mo>=</mo><msup><mn>30</mn><mo>∘</mo></msup></mrow><annotation encoding=\"application/x-tex\">\\alpha = 30^\\circ</annotation></semantics></math>,</span> <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi><mo>=</mo><mn>10</mn><mtext> </mtext><msup><mtext>м/с</mtext><mn>2</mn></msup></mrow><annotation encoding=\"application/x-tex\">g = 10\\ \\text{м/с}^2</annotation></semantics></math>)</span> найдите максимальную высоту подъёма <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>H</mi></mrow><annotation encoding=\"application/x-tex\">H</annotation></semantics></math></span> и дальность полёта <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>L</mi></mrow><annotation encoding=\"application/x-tex\">L</annotation></semantics></math>.</span></p><p>Дальность округлите до десятых.</p>",
    "parts": [
      {
        "label": "Высота H, м"
      },
      {
        "label": "Дальность L, м"
      }
    ],
    "hintCount": 2,
    "lessonId": "throw",
    "options": [],
    "multiple": false,
    "attach": false,
    "hints": [
      "<p>Высота подъёма: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>H</mi><mo>=</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><mo stretchy=\"false\">(</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><msup><mo stretchy=\"false\">)</mo><mn>2</mn></msup></mrow><mrow><mn>2</mn><mi>g</mi></mrow></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">H = \\dfrac{(v_0 \\sin\\alpha)^2}{2g}</annotation></semantics></math>.</span></p>",
      "<p>Дальность: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>L</mi><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>cos</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi></mrow><annotation encoding=\"application/x-tex\">L = v_0 \\cos\\alpha \\cdot t</annotation></semantics></math>,</span> где <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>t</mi><mo>=</mo><mn>2</mn><mtext> с</mtext></mrow><annotation encoding=\"application/x-tex\">t = 2\\ \\text{с}</annotation></semantics></math></span> — время полёта.</p>"
    ],
    "solution": "<p><span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>H</mi><mo>=</mo><mfrac><mrow><mo stretchy=\"false\">(</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><msup><mo stretchy=\"false\">)</mo><mn>2</mn></msup></mrow><mrow><mn>2</mn><mi>g</mi></mrow></mfrac><mo>=</mo><mfrac><msup><mn>10</mn><mn>2</mn></msup><mrow><mn>2</mn><mo>⋅</mo><mn>10</mn></mrow></mfrac><mo>=</mo><mn>5</mn><mtext> м</mtext><mo separator=\"true\">,</mo></mrow><annotation encoding=\"application/x-tex\">H = \\frac{(v_0\\sin\\alpha)^2}{2g} = \\frac{10^2}{2 \\cdot 10} = 5\\ \\text{м},</annotation></semantics></math></span><span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>L</mi><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>cos</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi><mo>=</mo><mn>20</mn><mo>⋅</mo><mfrac><msqrt><mn>3</mn></msqrt><mn>2</mn></mfrac><mo>⋅</mo><mn>2</mn><mo>≈</mo><mn>34,6</mn><mtext> м</mtext><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">L = v_0\\cos\\alpha\\cdot t = 20\\cdot\\frac{\\sqrt3}{2}\\cdot 2 \\approx 34{,}6\\ \\text{м}.</annotation></semantics></math></span></p>",
    "rubric": [],
    "key": {
      "parts": [
        {
          "answer": 5
        },
        {
          "answer": 34.6,
          "tolerance": 0.1
        }
      ],
      "hints": [
        "Высота подъёма: $H = \\dfrac{(v_0 \\sin\\alpha)^2}{2g}$.",
        "Дальность: $L = v_0 \\cos\\alpha \\cdot t$, где $t = 2\\ \\text{с}$ — время полёта."
      ],
      "solution": "$$H = \\frac{(v_0\\sin\\alpha)^2}{2g} = \\frac{10^2}{2 \\cdot 10} = 5\\ \\text{м},$$\n$$L = v_0\\cos\\alpha\\cdot t = 20\\cdot\\frac{\\sqrt3}{2}\\cdot 2 \\approx 34{,}6\\ \\text{м}.$$"
    },
    "max": 20
  },
  {
    "id": "throw-double-speed",
    "type": "choice",
    "level": 1,
    "title": "Скорость вдвое больше",
    "text": "<p>Начальную скорость тела увеличили в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>2</mn></mrow><annotation encoding=\"application/x-tex\">2</annotation></semantics></math></span> раза, а угол броска оставили прежним. Как изменилась дальность полёта?</p>",
    "options": [
      "<p>Не изменилась</p>",
      "<p>Увеличилась в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msqrt><mn>2</mn></msqrt></mrow><annotation encoding=\"application/x-tex\">\\sqrt{2}</annotation></semantics></math></span> раза</p>",
      "<p>Увеличилась в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>2</mn></mrow><annotation encoding=\"application/x-tex\">2</annotation></semantics></math></span> раза</p>",
      "<p>Увеличилась в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>4</mn></mrow><annotation encoding=\"application/x-tex\">4</annotation></semantics></math></span> раза</p>"
    ],
    "hintCount": 1,
    "lessonId": "throw",
    "multiple": false,
    "attach": false,
    "hints": [
      "<p>Дальность полёта: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>L</mi><mo>=</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><msubsup><mi>v</mi><mn>0</mn><mn>2</mn></msubsup><mi>sin</mi><mo>⁡</mo><mn>2</mn><mi>α</mi></mrow><mi>g</mi></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">L = \\dfrac{v_0^2 \\sin 2\\alpha}{g}</annotation></semantics></math>.</span></p>"
    ],
    "solution": "<p>Дальность <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>L</mi><mo>=</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><msubsup><mi>v</mi><mn>0</mn><mn>2</mn></msubsup><mi>sin</mi><mo>⁡</mo><mn>2</mn><mi>α</mi></mrow><mi>g</mi></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">L = \\dfrac{v_0^2 \\sin 2\\alpha}{g}</annotation></semantics></math></span> пропорциональна квадрату начальной скорости: при увеличении <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mn>0</mn></msub></mrow><annotation encoding=\"application/x-tex\">v_0</annotation></semantics></math></span> в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>2</mn></mrow><annotation encoding=\"application/x-tex\">2</annotation></semantics></math></span> раза она вырастет в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>4</mn></mrow><annotation encoding=\"application/x-tex\">4</annotation></semantics></math></span> раза.</p>",
    "rubric": [],
    "key": {
      "correct": [
        3
      ],
      "hints": [
        "Дальность полёта: $L = \\dfrac{v_0^2 \\sin 2\\alpha}{g}$."
      ],
      "solution": "Дальность $L = \\dfrac{v_0^2 \\sin 2\\alpha}{g}$ пропорциональна квадрату начальной скорости: при увеличении $v_0$ в $2$ раза она вырастет в $4$ раза."
    },
    "max": 5
  },
  {
    "id": "throw-graph",
    "type": "choice",
    "level": 2,
    "title": "График скорости",
    "text": "<p>Тело брошено под углом к горизонту вверх, ось <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi></mrow><annotation encoding=\"application/x-tex\">y</annotation></semantics></math></span> направлена вертикально вверх. Какой график показывает зависимость проекции скорости <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mi>y</mi></msub></mrow><annotation encoding=\"application/x-tex\">v_y</annotation></semantics></math></span> от времени <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>t</mi></mrow><annotation encoding=\"application/x-tex\">t</annotation></semantics></math>?</span></p>",
    "options": [
      "<figure class=\"figure\" style=\"--fig-w:220px\"><img width=\"240\" height=\"180\" alt=\"График А\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNDAiIGhlaWdodD0iMTgwIiB2aWV3Qm94PSIwIDAgMjQwIDE4MCI+DQo8cmVjdCB3aWR0aD0iMjQwIiBoZWlnaHQ9IjE4MCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPGxpbmUgeDE9IjQwIiB5MT0iMTY4IiB4Mj0iNDAiIHkyPSIxNCIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjIiIG1hcmtlci1lbmQ9InVybCgjYSkiLz4NCjxsaW5lIHgxPSIyOCIgeTE9IjkwIiB4Mj0iMjI2IiB5Mj0iOTAiIHN0cm9rZT0iIzJhMmMzNSIgc3Ryb2tlLXdpZHRoPSIyIiBtYXJrZXItZW5kPSJ1cmwoI2EpIi8+DQo8bGluZSB4MT0iNDAiIHkxPSI5MCIgeDI9IjIwMCIgeTI9IjI4IiBzdHJva2U9IiM0YTZjZDQiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+DQo8ZyBmb250LWZhbWlseT0iR2VvcmdpYSwgJ1RpbWVzIE5ldyBSb21hbicsIHNlcmlmIiBmb250LXN0eWxlPSJpdGFsaWMiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiMyYTJjMzUiPjx0ZXh0IHg9IjQ4IiB5PSIyNCI+djx0c3BhbiBmb250LXNpemU9IjEyIiBkeT0iNSI+eTwvdHNwYW4+PC90ZXh0Pjx0ZXh0IHg9IjIxNCIgeT0iMTEyIj50PC90ZXh0Pjx0ZXh0IHg9IjI0IiB5PSIxMDgiIGZvbnQtc3R5bGU9Im5vcm1hbCIgZm9udC1zaXplPSIxNSI+MDwvdGV4dD48L2c+DQo8L3N2Zz4NCg==\"><figcaption>График А</figcaption></figure>",
      "<figure class=\"figure\" style=\"--fig-w:220px\"><img width=\"240\" height=\"180\" alt=\"График Б\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNDAiIGhlaWdodD0iMTgwIiB2aWV3Qm94PSIwIDAgMjQwIDE4MCI+DQo8cmVjdCB3aWR0aD0iMjQwIiBoZWlnaHQ9IjE4MCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPGxpbmUgeDE9IjQwIiB5MT0iMTY4IiB4Mj0iNDAiIHkyPSIxNCIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjIiIG1hcmtlci1lbmQ9InVybCgjYSkiLz4NCjxsaW5lIHgxPSIyOCIgeTE9IjkwIiB4Mj0iMjI2IiB5Mj0iOTAiIHN0cm9rZT0iIzJhMmMzNSIgc3Ryb2tlLXdpZHRoPSIyIiBtYXJrZXItZW5kPSJ1cmwoI2EpIi8+DQo8bGluZSB4MT0iNDAiIHkxPSIzNCIgeDI9IjIwMCIgeTI9IjE0NiIgc3Ryb2tlPSIjNGE2Y2Q0IiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPg0KPGcgZm9udC1mYW1pbHk9Ikdlb3JnaWEsICdUaW1lcyBOZXcgUm9tYW4nLCBzZXJpZiIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjE4IiBmaWxsPSIjMmEyYzM1Ij48dGV4dCB4PSI0OCIgeT0iMjQiPnY8dHNwYW4gZm9udC1zaXplPSIxMiIgZHk9IjUiPnk8L3RzcGFuPjwvdGV4dD48dGV4dCB4PSIyMTQiIHk9IjExMiI+dDwvdGV4dD48dGV4dCB4PSIyNCIgeT0iMTA4IiBmb250LXN0eWxlPSJub3JtYWwiIGZvbnQtc2l6ZT0iMTUiPjA8L3RleHQ+PC9nPg0KPC9zdmc+DQo=\"><figcaption>График Б</figcaption></figure>",
      "<figure class=\"figure\" style=\"--fig-w:220px\"><img width=\"240\" height=\"180\" alt=\"График В\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNDAiIGhlaWdodD0iMTgwIiB2aWV3Qm94PSIwIDAgMjQwIDE4MCI+DQo8cmVjdCB3aWR0aD0iMjQwIiBoZWlnaHQ9IjE4MCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPGxpbmUgeDE9IjQwIiB5MT0iMTY4IiB4Mj0iNDAiIHkyPSIxNCIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjIiIG1hcmtlci1lbmQ9InVybCgjYSkiLz4NCjxsaW5lIHgxPSIyOCIgeTE9IjkwIiB4Mj0iMjI2IiB5Mj0iOTAiIHN0cm9rZT0iIzJhMmMzNSIgc3Ryb2tlLXdpZHRoPSIyIiBtYXJrZXItZW5kPSJ1cmwoI2EpIi8+DQo8cGF0aCBkPSJNNDAgOTAgUTEyMCAtMzAgMjAwIDkwIiBmaWxsPSJub25lIiBzdHJva2U9IiM0YTZjZDQiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+DQo8ZyBmb250LWZhbWlseT0iR2VvcmdpYSwgJ1RpbWVzIE5ldyBSb21hbicsIHNlcmlmIiBmb250LXN0eWxlPSJpdGFsaWMiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiMyYTJjMzUiPjx0ZXh0IHg9IjQ4IiB5PSIyNCI+djx0c3BhbiBmb250LXNpemU9IjEyIiBkeT0iNSI+eTwvdHNwYW4+PC90ZXh0Pjx0ZXh0IHg9IjIxNCIgeT0iMTEyIj50PC90ZXh0Pjx0ZXh0IHg9IjI0IiB5PSIxMDgiIGZvbnQtc3R5bGU9Im5vcm1hbCIgZm9udC1zaXplPSIxNSI+MDwvdGV4dD48L2c+DQo8L3N2Zz4NCg==\"><figcaption>График В</figcaption></figure>"
    ],
    "hintCount": 1,
    "lessonId": "throw",
    "multiple": false,
    "attach": false,
    "hints": [
      "<p>Ускорение постоянно и направлено вниз: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mi>y</mi></msub><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>−</mo><mi>g</mi><mi>t</mi></mrow><annotation encoding=\"application/x-tex\">v_y(t) = v_0\\sin\\alpha - gt</annotation></semantics></math>.</span></p>"
    ],
    "solution": "<p>Проекция скорости <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mi>y</mi></msub><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>−</mo><mi>g</mi><mi>t</mi></mrow><annotation encoding=\"application/x-tex\">v_y(t) = v_0 \\sin\\alpha - gt</annotation></semantics></math></span> убывает линейно: сначала она положительна, в верхней точке равна нулю, затем отрицательна. Это график Б.</p><p>График В похож на зависимость высоты <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo></mrow><annotation encoding=\"application/x-tex\">y(t)</annotation></semantics></math>,</span> а не скорости.</p>",
    "rubric": [],
    "key": {
      "correct": [
        1
      ],
      "hints": [
        "Ускорение постоянно и направлено вниз: $v_y(t) = v_0\\sin\\alpha - gt$."
      ],
      "solution": "Проекция скорости $v_y(t) = v_0 \\sin\\alpha - gt$ убывает линейно: сначала она положительна, в верхней точке равна нулю, затем отрицательна. Это график Б.\n\nГрафик В похож на зависимость высоты $y(t)$, а не скорости."
    },
    "max": 10
  },
  {
    "id": "throw-statements",
    "type": "choice",
    "level": 2,
    "title": "Верные утверждения",
    "text": "<p>Тело брошено под углом к горизонту, сопротивлением воздуха можно пренебречь. Отметьте <b>все</b> верные утверждения.</p>",
    "options": [
      "<p>Горизонтальная проекция скорости не меняется во время полёта</p>",
      "<p>В верхней точке траектории скорость тела равна нулю</p>",
      "<p>Ускорение тела одинаково во всех точках траектории</p>",
      "<p>Время подъёма до верхней точки равно времени спуска до уровня броска</p>"
    ],
    "multiple": true,
    "hintCount": 1,
    "lessonId": "throw",
    "attach": false,
    "hints": [
      "<p>Разложите движение на горизонтальное (равномерное) и вертикальное (равноускоренное).</p>"
    ],
    "solution": "<p>По горизонтали сил нет, поэтому <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mi>x</mi></msub><mo>=</mo><msub><mi>v</mi><mn>0</mn></msub><mi>cos</mi><mo>⁡</mo><mi>α</mi></mrow><annotation encoding=\"application/x-tex\">v_x = v_0\\cos\\alpha</annotation></semantics></math></span> не меняется. В верхней точке обращается в ноль только вертикальная проекция — сама скорость равна <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mn>0</mn></msub><mi>cos</mi><mo>⁡</mo><mi>α</mi></mrow><annotation encoding=\"application/x-tex\">v_0\\cos\\alpha</annotation></semantics></math>.</span> Ускорение всё время равно <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi></mrow><annotation encoding=\"application/x-tex\">g</annotation></semantics></math></span> и направлено вниз. Движение по вертикали симметрично: подъём и спуск до уровня броска занимают одинаковое время.</p>",
    "rubric": [],
    "key": {
      "correct": [
        0,
        2,
        3
      ],
      "hints": [
        "Разложите движение на горизонтальное (равномерное) и вертикальное (равноускоренное)."
      ],
      "solution": "По горизонтали сил нет, поэтому $v_x = v_0\\cos\\alpha$ не меняется. В верхней точке обращается в ноль только вертикальная проекция — сама скорость равна $v_0\\cos\\alpha$. Ускорение всё время равно $g$ и направлено вниз. Движение по вертикали симметрично: подъём и спуск до уровня броска занимают одинаковое время."
    },
    "max": 10
  },
  {
    "id": "tower",
    "type": "number",
    "level": 3,
    "title": "Бросок с башни",
    "text": "<p>С башни высотой <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>h</mi><mo>=</mo><mn>15</mn><mtext> м</mtext></mrow><annotation encoding=\"application/x-tex\">h = 15\\ \\text{м}</annotation></semantics></math></span> бросили камень со скоростью <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msub><mi>v</mi><mn>0</mn></msub><mo>=</mo><mn>10</mn><mtext> м/с</mtext></mrow><annotation encoding=\"application/x-tex\">v_0 = 10\\ \\text{м/с}</annotation></semantics></math></span> под углом <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>α</mi><mo>=</mo><msup><mn>30</mn><mo>∘</mo></msup></mrow><annotation encoding=\"application/x-tex\">\\alpha = 30^\\circ</annotation></semantics></math></span> вверх от горизонта. Через какое время камень упадёт на землю? Принять <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi><mo>=</mo><mn>10</mn><mtext> </mtext><msup><mtext>м/с</mtext><mn>2</mn></msup></mrow><annotation encoding=\"application/x-tex\">g = 10\\ \\text{м/с}^2</annotation></semantics></math>.</span></p><figure class=\"figure\" style=\"--fig-w:360px\"><img width=\"360\" height=\"250\" alt=\"Бросок с башни\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNjAiIGhlaWdodD0iMjUwIiB2aWV3Qm94PSIwIDAgMzYwIDI1MCI+DQo8cmVjdCB3aWR0aD0iMzYwIiBoZWlnaHQ9IjI1MCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPGxpbmUgeDE9IjE2IiB5MT0iMjIwIiB4Mj0iMzQ0IiB5Mj0iMjIwIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMiIvPg0KPHJlY3QgeD0iNTAiIHk9IjkwIiB3aWR0aD0iNDAiIGhlaWdodD0iMTMwIiBmaWxsPSIjZWVmMmZkIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMiIvPg0KPHBhdGggZD0iTTkwIDkwIFExNzYuNCA0MC4xIDI2Mi44IDIyMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjNGE2Y2Q0IiBzdHJva2Utd2lkdGg9IjIuNSIgc3Ryb2tlLWRhc2hhcnJheT0iNyA1Ii8+DQo8bGluZSB4MT0iOTAiIHkxPSI5MCIgeDI9IjE1MCIgeTI9IjkwIiBzdHJva2U9IiM4YjhmYTAiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtZGFzaGFycmF5PSI0IDQiLz4NCjxsaW5lIHgxPSI5MCIgeTE9IjkwIiB4Mj0iMTUwLjYiIHkyPSI1NS4wIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMi41IiBtYXJrZXItZW5kPSJ1cmwoI2EpIi8+DQo8cGF0aCBkPSJNMTIwIDkwIEEzMCAzMCAwIDAgMCAxMTYuMCA3NS4wIiBmaWxsPSJub25lIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMS41Ii8+DQo8bGluZSB4MT0iMzAiIHkxPSI5MiIgeDI9IjMwIiB5Mj0iMjE4IiBzdHJva2U9IiM4YjhmYTAiIHN0cm9rZS13aWR0aD0iMS41IiBtYXJrZXItc3RhcnQ9InVybCgjbSkiIG1hcmtlci1lbmQ9InVybCgjbSkiLz4NCjxjaXJjbGUgY3g9IjkwIiBjeT0iOTAiIHI9IjUiIGZpbGw9IiM0YTZjZDQiLz48Y2lyY2xlIGN4PSIyNjIuOCIgY3k9IjIyMCIgcj0iNSIgZmlsbD0iIzRhNmNkNCIvPg0KPGcgZm9udC1mYW1pbHk9Ikdlb3JnaWEsICdUaW1lcyBOZXcgUm9tYW4nLCBzZXJpZiIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjIwIiBmaWxsPSIjMmEyYzM1Ij4NCjx0ZXh0IHg9IjE1NSIgeT0iNTEiPnY8dHNwYW4gZm9udC1zaXplPSIxMyIgZHk9IjUiPjA8L3RzcGFuPjwvdGV4dD4NCjx0ZXh0IHg9IjEzNiIgeT0iODYiIGZvbnQtc2l6ZT0iMTgiPs6xPC90ZXh0Pg0KPHRleHQgeD0iMTIiIHk9IjE2MCI+aDwvdGV4dD4NCjwvZz4NCjwvc3ZnPg0K\"><figcaption>Бросок с башни</figcaption></figure><p>Ответ выразите в секундах и округлите до десятых.</p>",
    "attach": true,
    "hintCount": 2,
    "lessonId": "throw",
    "options": [],
    "multiple": false,
    "hints": [
      "<p>Направьте ось <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi></mrow><annotation encoding=\"application/x-tex\">y</annotation></semantics></math></span> вверх, начало отсчёта — на земле: <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><mi>h</mi><mo>+</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi><mo>−</mo><mstyle scriptlevel=\"0\" displaystyle=\"true\"><mfrac><mrow><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup></mrow><mn>2</mn></mfrac></mstyle></mrow><annotation encoding=\"application/x-tex\">y(t) = h + v_0\\sin\\alpha\\cdot t - \\dfrac{gt^2}{2}</annotation></semantics></math>.</span></p>",
      "<p>В момент падения <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo>=</mo><mn>0</mn></mrow><annotation encoding=\"application/x-tex\">y = 0</annotation></semantics></math>.</span> Получится квадратное уравнение <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msup><mi>t</mi><mn>2</mn></msup><mo>−</mo><mi>t</mi><mo>−</mo><mn>3</mn><mo>=</mo><mn>0</mn></mrow><annotation encoding=\"application/x-tex\">t^2 - t - 3 = 0</annotation></semantics></math>.</span></p>"
    ],
    "solution": "<p>Ось <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi></mrow><annotation encoding=\"application/x-tex\">y</annotation></semantics></math></span> направим вверх, начало отсчёта — на земле:<span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo><mo>=</mo><mi>h</mi><mo>+</mo><msub><mi>v</mi><mn>0</mn></msub><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>⋅</mo><mi>t</mi><mo>−</mo><mfrac><mrow><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup></mrow><mn>2</mn></mfrac><mo>=</mo><mn>15</mn><mo>+</mo><mn>5</mn><mi>t</mi><mo>−</mo><mn>5</mn><msup><mi>t</mi><mn>2</mn></msup><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">y(t) = h + v_0\\sin\\alpha\\cdot t - \\frac{gt^2}{2} = 15 + 5t - 5t^2.</annotation></semantics></math></span>В момент падения <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo>=</mo><mn>0</mn></mrow><annotation encoding=\"application/x-tex\">y = 0</annotation></semantics></math>:</span><span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><msup><mi>t</mi><mn>2</mn></msup><mo>−</mo><mi>t</mi><mo>−</mo><mn>3</mn><mo>=</mo><mn>0</mn><mspace width=\"1em\"/><mo>⇒</mo><mspace width=\"1em\"/><mi>t</mi><mo>=</mo><mfrac><mrow><mn>1</mn><mo>+</mo><msqrt><mn>13</mn></msqrt></mrow><mn>2</mn></mfrac><mo>≈</mo><mn>2,3</mn><mtext> с</mtext><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">t^2 - t - 3 = 0 \\quad\\Rightarrow\\quad t = \\frac{1 + \\sqrt{13}}{2} \\approx 2{,}3\\ \\text{с}.</annotation></semantics></math></span>Отрицательный корень не подходит.</p>",
    "rubric": [
      "Выбрана ось и записано уравнение движения по вертикали <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>y</mi><mo stretchy=\"false\">(</mo><mi>t</mi><mo stretchy=\"false\">)</mo></mrow><annotation encoding=\"application/x-tex\">y(t)</annotation></semantics></math></span>",
      "Получено квадратное уравнение для времени падения",
      "Выбран положительный корень, получен ответ <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>t</mi><mo>≈</mo><mn>2,3</mn><mtext> с</mtext></mrow><annotation encoding=\"application/x-tex\">t \\approx 2{,}3\\ \\text{с}</annotation></semantics></math></span>"
    ],
    "key": {
      "answer": 2.3,
      "tolerance": 0.05,
      "hints": [
        "Направьте ось $y$ вверх, начало отсчёта — на земле: $y(t) = h + v_0\\sin\\alpha\\cdot t - \\dfrac{gt^2}{2}$.",
        "В момент падения $y = 0$. Получится квадратное уравнение $t^2 - t - 3 = 0$."
      ],
      "solution": "Ось $y$ направим вверх, начало отсчёта — на земле:\n$$y(t) = h + v_0\\sin\\alpha\\cdot t - \\frac{gt^2}{2} = 15 + 5t - 5t^2.$$\nВ момент падения $y = 0$:\n$$t^2 - t - 3 = 0 \\quad\\Rightarrow\\quad t = \\frac{1 + \\sqrt{13}}{2} \\approx 2{,}3\\ \\text{с}.$$\nОтрицательный корень не подходит.",
      "rubric": [
        "Выбрана ось и записано уравнение движения по вертикали $y(t)$",
        "Получено квадратное уравнение для времени падения",
        "Выбран положительный корень, получен ответ $t \\approx 2{,}3\\ \\text{с}$"
      ]
    },
    "max": 20
  },
  {
    "id": "incline-acc",
    "type": "number",
    "level": 1,
    "title": "Ускорение бруска",
    "text": "<p>Брусок соскальзывает без трения по наклонной плоскости с углом <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>α</mi><mo>=</mo><msup><mn>30</mn><mo>∘</mo></msup></mrow><annotation encoding=\"application/x-tex\">\\alpha = 30^\\circ</annotation></semantics></math></span> к горизонту. Найдите ускорение бруска. Принять <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>g</mi><mo>=</mo><mn>10</mn><mtext> </mtext><msup><mtext>м/с</mtext><mn>2</mn></msup></mrow><annotation encoding=\"application/x-tex\">g = 10\\ \\text{м/с}^2</annotation></semantics></math>.</span></p><figure class=\"figure\" style=\"--fig-w:320px\"><img width=\"360\" height=\"220\" alt=\"Брусок на наклонной плоскости\" src=\"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNjAiIGhlaWdodD0iMjIwIiB2aWV3Qm94PSIwIDAgMzYwIDIyMCI+DQo8cmVjdCB3aWR0aD0iMzYwIiBoZWlnaHQ9IjIyMCIgZmlsbD0iI2ZmZiIvPg0KPGRlZnM+PG1hcmtlciBpZD0iYSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjMmEyYzM1Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0iYiIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjNGE2Y2Q0Ii8+PC9tYXJrZXI+PG1hcmtlciBpZD0ibSIgdmlld0JveD0iMCAwIDEwIDEwIiByZWZYPSI4IiByZWZZPSI1IiBtYXJrZXJXaWR0aD0iNyIgbWFya2VySGVpZ2h0PSI3IiBvcmllbnQ9ImF1dG8tc3RhcnQtcmV2ZXJzZSI+PHBhdGggZD0iTTAgMCAxMCA1IDAgMTB6IiBmaWxsPSIjOGI4ZmEwIi8+PC9tYXJrZXI+PC9kZWZzPg0KPHBhdGggZD0iTTQwIDE5MCBMMzIwIDE5MCBMMzIwIDI4LjMgWiIgZmlsbD0iI2VlZjJmZCIgc3Ryb2tlPSIjMmEyYzM1IiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4NCjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDIxMC4wIDkxLjkpIHJvdGF0ZSgtMzApIj4NCjxyZWN0IHg9Ii0zMiIgeT0iLTQwIiB3aWR0aD0iNjQiIGhlaWdodD0iNDAiIHJ4PSI0IiBmaWxsPSIjZmZmIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMiIvPg0KPGxpbmUgeDE9Ii00MCIgeTE9Ii01NiIgeDI9Ii0xMDQiIHkyPSItNTYiIHN0cm9rZT0iIzRhNmNkNCIgc3Ryb2tlLXdpZHRoPSIyLjUiIG1hcmtlci1lbmQ9InVybCgjYikiLz4NCjx0ZXh0IHg9Ii03OCIgeT0iLTY2IiBmb250LWZhbWlseT0iR2VvcmdpYSwgJ1RpbWVzIE5ldyBSb21hbicsIHNlcmlmIiBmb250LXN0eWxlPSJpdGFsaWMiIGZvbnQtc2l6ZT0iMjAiIGZpbGw9IiM0YTZjZDQiPmE8L3RleHQ+DQo8L2c+DQo8cGF0aCBkPSJNOTIgMTkwIEE1MiA1MiAwIDAgMCA4NS4wIDE2NC4wIiBmaWxsPSJub25lIiBzdHJva2U9IiMyYTJjMzUiIHN0cm9rZS13aWR0aD0iMS41Ii8+DQo8dGV4dCB4PSIxMDIiIHk9IjE4MCIgZm9udC1mYW1pbHk9Ikdlb3JnaWEsICdUaW1lcyBOZXcgUm9tYW4nLCBzZXJpZiIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjIwIiBmaWxsPSIjMmEyYzM1Ij7OsTwvdGV4dD4NCjwvc3ZnPg0K\"><figcaption>Брусок на наклонной плоскости</figcaption></figure><p>Ответ выразите в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><msup><mtext>м/с</mtext><mn>2</mn></msup></mrow><annotation encoding=\"application/x-tex\">\\text{м/с}^2</annotation></semantics></math>.</span></p>",
    "hintCount": 1,
    "lessonId": "incline",
    "options": [],
    "multiple": false,
    "attach": false,
    "hints": [
      "<p>Вдоль плоскости на брусок действует только составляющая силы тяжести <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>m</mi><mi>g</mi><mi>sin</mi><mo>⁡</mo><mi>α</mi></mrow><annotation encoding=\"application/x-tex\">mg\\sin\\alpha</annotation></semantics></math>.</span></p>"
    ],
    "solution": "<p><span class=\"katex-display\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\" display=\"block\"><semantics><mrow><mi>m</mi><mi>a</mi><mo>=</mo><mi>m</mi><mi>g</mi><mi>sin</mi><mo>⁡</mo><mi>α</mi><mspace width=\"1em\"/><mo>⇒</mo><mspace width=\"1em\"/><mi>a</mi><mo>=</mo><mi>g</mi><mi>sin</mi><mo>⁡</mo><mi>α</mi><mo>=</mo><mn>10</mn><mo>⋅</mo><mn>0,5</mn><mo>=</mo><mn>5</mn><mtext> </mtext><msup><mtext>м/с</mtext><mn>2</mn></msup><mi mathvariant=\"normal\">.</mi></mrow><annotation encoding=\"application/x-tex\">ma = mg\\sin\\alpha \\quad\\Rightarrow\\quad a = g\\sin\\alpha = 10\\cdot 0{,}5 = 5\\ \\text{м/с}^2.</annotation></semantics></math></span></p>",
    "rubric": [],
    "key": {
      "answer": 5,
      "hints": [
        "Вдоль плоскости на брусок действует только составляющая силы тяжести $mg\\sin\\alpha$."
      ],
      "solution": "$$ma = mg\\sin\\alpha \\quad\\Rightarrow\\quad a = g\\sin\\alpha = 10\\cdot 0{,}5 = 5\\ \\text{м/с}^2.$$"
    },
    "max": 5
  },
  {
    "id": "incline-mass",
    "type": "choice",
    "level": 1,
    "title": "Масса втрое больше",
    "text": "<p>Как изменится ускорение бруска, если его массу увеличить в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>3</mn></mrow><annotation encoding=\"application/x-tex\">3</annotation></semantics></math></span> раза? Трения по-прежнему нет.</p>",
    "options": [
      "<p>Увеличится в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>3</mn></mrow><annotation encoding=\"application/x-tex\">3</annotation></semantics></math></span> раза</p>",
      "<p>Уменьшится в <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mn>3</mn></mrow><annotation encoding=\"application/x-tex\">3</annotation></semantics></math></span> раза</p>",
      "<p>Не изменится</p>"
    ],
    "lessonId": "incline",
    "multiple": false,
    "attach": false,
    "hints": [],
    "solution": "<p>Ускорение <span class=\"math-inline\"><math xmlns=\"http://www.w3.org/1998/Math/MathML\"><semantics><mrow><mi>a</mi><mo>=</mo><mi>g</mi><mi>sin</mi><mo>⁡</mo><mi>α</mi></mrow><annotation encoding=\"application/x-tex\">a = g\\sin\\alpha</annotation></semantics></math></span> от массы не зависит.</p>",
    "rubric": [],
    "key": {
      "correct": [
        2
      ],
      "solution": "Ускорение $a = g\\sin\\alpha$ от массы не зависит."
    },
    "max": 5
  }
]
const {grade,correctValues,xpFor} = (()=>{
const rules = {"levelXp":{"1":5,"2":10,"3":20,"4":35,"5":50},"defaultLevel":2,"hintPenalty":0.25,"errorPenalty":0.2,"minShare":0.25,"cooldownFromError":3,"cooldownSeconds":20}
function parseNumber(s) {
  const t = String(s ?? '')
    .replace(/\s/g, '')
    .replace(/[‐-―−﹘﹣－]/g, '-')
    .replace(/[,，]/g, '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null
  return Number(t)
}
function isCorrect(part, raw) {
  const n = parseNumber(raw)
  if (n === null) return false
  return Math.abs(n - part.answer) <= (part.tolerance ?? 0) + 1e-9
}
const fmtNumber = (n) => String(n).replace('.', ',')
function taskMaxXp(task, course) {
  return task.xp ?? course.levelXp[task.level ?? course.defaultLevel]
}
const minXp = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.minShare))
const hintCost = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.hintPenalty))
const errorCost = (task, course) => Math.max(1, Math.round(taskMaxXp(task, course) * course.errorPenalty))
function calcXp(task, course, hintsUsed, errors) {
  const raw = taskMaxXp(task, course) - errors * errorCost(task, course) - hintsUsed * hintCost(task, course)
  return Math.max(minXp(task, course), raw)
}
function correctValues(t) {
  return t.type==='choice' ? [...t.key.correct] : (t.key.parts??[t.key]).map(p=>fmtNumber(p.answer))
}
function grade(t,values) {
  const locked = []
  const invalid = {kind:'invalid',locked}
  if(t.type==='choice'){
    const picked = [...new Set((Array.isArray(values)?values:[]).filter(n=>Number.isInteger(n) && n>=0 && n<t.options.length))]
    if(!picked.length || (!t.multiple && picked.length>1)) return invalid
    const correct = t.key.correct
    return {kind:picked.length===correct.length && picked.every(n=>correct.includes(n))?'correct':'wrong',locked}
  }
  const parts = t.key.parts??[t.key]
  if(parts.some((_,i)=>parseNumber(values?.[i])===null)) return invalid
  parts.forEach((p,i)=>{ if(isCorrect(p,values[i])) locked.push(i) })
  return {kind:locked.length===parts.length?'correct':'wrong',locked}
}
function xpFor(t,hints=0,errors=0) {
  return calcXp({...t,xp:t.max},rules,hints,errors)
}

return {grade,correctValues,xpFor}
})()

const problem = id => TASKS.find(t => t.id === id)
const initial = () => ({status:'pending', errors:0, hints:0, xp:0, values:[], locked:[], rejected:[], until:0})
const progress = (record,t) => record?.progress?.[t.id] || initial()
const papers = (record,id) => Array.isArray(record?.papers?.[id]) ? record.papers[id] : []
const last = items => items[items.length - 1]
const remaining = s => Math.max(0, Math.ceil((s.until - Date.now())/1000))
const date = value => new Date(value).toLocaleString('ru-RU',{day:'numeric', month:'short', hour:'2-digit',minute:'2-digit'})
const fail = message => { throw new Error(message) }
const status = p => !p ? 'Не сдано' : !p.review ? 'На проверке' : p.review.redo ? 'На доработке' : 'Проверено'
function solve(t,s,action,values,practice) {
  if (s.status !== 'pending') fail('Задача уже завершена. Обновите данные.')
  s.values = values
  if (action === 'hint') {
    if (s.hints >= t.hints.length) fail('Больше подсказок нет.')
    s.hints++
  } else if (action === 'show') {
    s.status = 'skipped'
    s.xp = 0
  } else {
    if (remaining(s)) fail('Следующая попытка через ' + remaining(s) + ' с.')
    const result = grade(t,values)
    if (result.kind === 'invalid') fail(t.type === 'number' ? 'Введите число в каждое поле. XP не списаны.' : 'Выберите ответ. XP не списаны.')
    if (result.kind === 'correct') {
      s.status = 'correct'
      s.xp = practice ? 0 : xpFor(t,s.hints,s.errors)
    } else {
      s.errors++
      s.locked = result.locked
      if (t.type === 'choice' && !t.multiple) {
        s.rejected.push(values[0])
        s.values = []
      }
      if (s.errors >= 3) s.until = Date.now()+20000
    }
  }
  return s
}

const prompts = ['Ход решения понятен.', 'Распиши решение по шагам.', 'Проверь единицы измерения.', 'Проверь знак.', 'Не хватает обоснования.', 'Объясни выбор корня.']
const tools = {pen:'Перо', frame:'Рамка', arrow:'Стрелка', text:'Подпись'}
const topics = {
  'throw-time':[2,'Свяжи время полёта с движением по вертикали.'],
  'throw-height-range':[2,'Рассмотри подъём и горизонтальное движение по отдельности.'],
  'throw-double-speed':[1,'Проверь, как дальность зависит от начальной скорости.'],
  'throw-graph':[1,'Сравни графики координаты и проекции скорости.'],
  'throw-statements':[2,'Раздели движение на две проекции.'],
  tower:[2,'Выбери начало отсчёта и направление оси высоты.'],
  'incline-acc':[3,'Спроецируй силы на ось вдоль плоскости.'],
  'incline-mass':[3,'Проверь, какие члены уравнения зависят от массы.']
}
const conflict = () => fail('Работа изменилась в другой вкладке. Обновите данные и проверьте изменения.')
const canSubmit = paper => !paper || paper.review?.redo === true
const autoDone = (t,state,paper) => !paper && !t.attach && state.status==='correct'
const validPhoto = src => typeof src === 'string' && src.length < 1500000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(src)
function validDue(due) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(due)) return false
  const d = new Date(due)
  return d.getTime()>Date.now() && new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)===due
}
function attempt(old,t,revision,action,values) {
  const current=progress(old,t)
  if ((current.rev||0)!==revision) conflict()
  if (action==='practice') {
    if (current.status==='pending' || current.practice) conflict()
    current.practice=initial()
  } else if (action==='stop') {
    delete current.practice
  } else {
    const active=current.practice||current
    if (active.locked.some(i=>values[i]!==active.values[i]) || (t.type==='choice' && values.some(i=>active.rejected.includes(i)))) conflict()
    // Only a checked answer belongs to shared progress. Unchecked input stays private.
    solve(t,active,action,action==='check'?values:active.values,!!current.practice)
    if (current.practice && active.status==='correct') {
      current.practiced=true
      delete current.practice
    }
  }
  current.rev=revision+1
  const next={...old,progress:{...old?.progress,[t.id]:current}}
  // Persist the attempt identity with the answer. Publishing the event is independently retryable.
  if (action==='check') next.checks=[...(old?.checks||[]),{
    id:t.id+'-'+current.rev,problemId:t.id,correct:!current.practice && current.status!=='pending'
  }]
  return next
}
function submit(old,task,t,expected,revision,paper) {
  const prev=papers(old,task.id), latest=last(prev), state=progress(old,t)
  if (latest?.id!==expected || !canSubmit(latest) || (state.rev||0)!==revision) conflict()
  if (paper.photo && !validPhoto(paper.photo)) fail('Не удалось прочитать фото. Выберите снимок ещё раз.')
  if (t.attach && !paper.photo) fail('Для этой задачи нужно фото решения.')
  if (!paper.photo && !paper.written && (latest || state.status!=='correct')) fail('Добавьте решение в тексте или на фото.')
  if (latest && latest.photo===paper.photo && latest.written===paper.written) fail('Сначала добавьте исправления в текст или замените фото.')
  const item={...paper,answer:state.status==='correct'?state.values:[],late:paper.at>Date.parse(task.due)}
  return {...old,papers:{...old?.papers,[task.id]:[...prev,item]}}
}
function publish(sid,review,marks) {
  return [[sid,old=>{
    const items=papers(old,review.taskId), current=last(items)
    if (!current || current.id!==review.paperId || current.review) conflict()
    current.review={...review,marks}
    return old
  }],['home:'+sid,old=>{
    const history=old?.grades||[]
    if (history.some(g=>g.paperId===review.paperId)) conflict()
    return {...old,grades:[...history,review]}
  }]]
}

// Original local notebook illustration from ../work/photo.js, rasterized before storage.
function photoSample() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="570" viewBox="0 0 860 570">
    <defs>
      <pattern id="photo-grid" width="26" height="26" patternUnits="userSpaceOnUse">
        <path d="M26 0H0V26" fill="none" stroke="#bcdaed" stroke-width="1.5"/>
      </pattern>
    </defs>
    <rect width="860" height="570" fill="#fffef8"/>
    <rect width="860" height="570" fill="url(#photo-grid)"/>
    <path d="M49 0V570M54 0V570" stroke="#e8a2a0" fill="none"/>
    <g transform="rotate(-0.8 430 285)" fill="#203f84" font-family="Segoe Print, Georgia, serif" font-style="italic" font-size="29">
      <text x="78" y="63" font-size="38">Бросок с башни</text>
      <path d="M76 75Q217 72 390 77" stroke="#203f84" stroke-width="3" fill="none"/>
      <text x="674" y="66" fill="#a44041" font-family="Arial, sans-serif" font-style="normal" font-size="25" letter-spacing="4">ОБРАЗЕЦ</text>
      <g fill="none" stroke="#203f84" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M79 430H456l-14 -7m14 7-14 7M156 445V110l-7 14m7 -14 7 14"/>
        <path d="M92 428L94 221 155 220M108 247h28m-28 44h28m-28 44h28m-28 44h28"/>
        <path d="M156 220H328" stroke-dasharray="7 9" stroke-width="2"/>
        <path d="M156 220Q295 140 435 430" stroke-dasharray="10 10"/>
        <path d="M156 220L262 159l-17 2m17 -2-9 15M202 220a46 46 0 0 0 -6 -23"/>
        <path d="M383 189l1 78-7 -15m7 15 7 -15"/>
      </g>
      <circle cx="156" cy="220" r="6"/><circle cx="435" cy="430" r="5"/>
      <text x="123" y="124">y</text><text x="448" y="467">x</text>
      <text x="268" y="151">v₀</text><text x="216" y="209">30°</text>
      <text x="170" y="336">h</text><text x="398" y="229">g</text>
      <text x="501" y="148">h = 15 м</text><text x="501" y="201">v₀ = 10 м/с</text>
      <text x="501" y="252">α = 30°</text><text x="501" y="305">g = 10 м/с²</text>
      <text x="501" y="383">На земле</text><text x="501" y="428">y(t) = 0</text>
      <text x="92" y="514" font-size="33">y(t) = h + (v₀ sin α)t − ½ gt²</text>
      <text x="680" y="518" font-size="33">t = ?</text>
    </g>
  </svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

async function preparePhoto(file) {
  const img=new Image()
  let url
  try {
    if (file) {
      if (file.size>12000000) fail('Выберите снимок до 12 МБ.')
      const head=String.fromCharCode(...new Uint8Array(await file.slice(0,12).arrayBuffer()))
      const type=head.startsWith('\xff\xd8\xff')?'image/jpeg':head.startsWith('\x89PNG\r\n\x1a\n')?'image/png':
        head.startsWith('RIFF')&&head.slice(8)==='WEBP'?'image/webp':''
      if (!type || (file.type && type!==file.type)) fail('Выберите снимок JPEG, PNG или WebP.')
      url=URL.createObjectURL(file)
    }
    img.src=url||photoSample()
    try { await img.decode() } catch { fail('Снимок не удалось открыть. Выберите другой файл.') }
    const w=img.naturalWidth, h=img.naturalHeight
    if (!w||!h||w*h>40000000||w/h>8||h/w>8) fail('Выберите снимок страницы до 40 мегапикселей без панорамы.')
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')
    for (let scale=Math.min(1,1800/Math.max(w,h));scale>.01;scale*=.72) {
      canvas.width=Math.max(1,Math.round(w*scale))
      canvas.height=Math.max(1,Math.round(h*scale))
      ctx.fillStyle='#fff'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(img,0,0,canvas.width,canvas.height)
      const photo=canvas.toDataURL('image/jpeg',.86)
      if (validPhoto(photo)) return {photo,ratio:canvas.height/canvas.width}
    }
    fail('Не удалось сжать снимок. Выберите другой файл.')
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
}

const clamp=(n,min,max)=>Math.min(max,Math.max(min,Number.isFinite(n)?n:min))
const markList=marks=>marks.map((m,i)=>(i+1)+'. '+(m?.kind==='text'?String(m.label):tools[m?.kind]||'Пометка')).join(' · ')
const heightOf=p=>Math.round(1000*clamp(p.ratio,.125,8))
const point=(x,y,h)=>[Math.round(clamp(x,0,1000)),Math.round(clamp(y,0,h))]
function drawMark(mark,h,e) {
  if (!Array.isArray(mark?.points) || !mark.points.length) return ''
  const points=mark.points.slice(0,600).map(p=>point(p?.[0],p?.[1],h))
  const [x,y]=points[0], [u,v]=last(points)
  switch (mark.kind) {
    case 'text': {
      const label=String(mark.label||'').slice(0,32)
      const width=Math.min(970,Math.max(24,25*label.length))
      return `<text x="${clamp(x,10,990-width)}" y="${clamp(y,42,h-12)}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${e(label)}</text>`
    }
    case 'frame':return `<rect x="${Math.min(x,u)}" y="${Math.min(y,v)}" width="${Math.abs(u-x)}" height="${Math.abs(v-y)}"/>`
    case 'arrow': {
      const angle=Math.atan2(v-y,u-x), len=Math.min(38,Math.hypot(v-y,u-x)*.45)
      const wing=d=>[u-len*Math.cos(angle+d),v-len*Math.sin(angle+d)].join(',')
      return `<path d="M${x},${y}L${u},${v}M${wing(.5)}L${u},${v}L${wing(-.5)}"/>`
    }
    case 'pen':return points.length===1?`<circle cx="${x}" cy="${y}" r="4"/>`:`<polyline points="${points.map(p=>p.join(',')).join(' ')}"/>`
    default:return ''
  }
}

// Retain the version after deletion. A stale editor must never recreate a submitted draft.
const draftVersion=(self,id)=>self?.draftVersions?.[id]??0
const draftConflict='Черновик изменён в другой вкладке. Обновите данные.'
function savePrivate(old,id,version,entry) {
  if (draftVersion(old,id)!==version) fail(draftConflict)
  const drafts={...old?.drafts}
  if (entry) drafts[id]=entry
  else delete drafts[id]
  return {...old,drafts,draftVersions:{...old?.draftVersions,[id]:version+1}}
}
function snapshot(d,answerRev=d.answerRev,values=d.values) {
  if (!d.written&&!d.photo&&values===null) return null
  return {target:d.target,answerRev,updatedAt:Date.now(),written:d.written,values,
    photo:d.photo,ratio:d.ratio,sample:d.sample}
}
function restoreDraft(self,id,target,answerRev,canWrite) {
  const item=self.drafts?.[id]
  const saved=item?.target===target?item:null
  const photo=canWrite&&validPhoto(saved?.photo)?saved.photo:''
  return {id,target,answerRev,version:draftVersion(self,id),dirty:false,saving:null,error:'',conflict:false,
    updatedAt:saved?.updatedAt||0,restored:!!saved,
    values:saved?.answerRev===answerRev&&Array.isArray(saved.values)?saved.values:null,
    written:canWrite && typeof saved?.written==='string'?saved.written.slice(0,1600):'',
    photo,ratio:photo?clamp(saved.ratio,.125,8):1,sample:!!photo&&!!saved.sample}
}

DD.register('work',{mount(root,api) {
  const e=api.esc, role=api.user.role
  const teacher=role==='teacher', learner=role==='student', assistant=role==='assistant', staff=teacher||assistant
  const visible=api.students.filter(x=>teacher || (assistant?x.group==='g1':x.id===api.studentId))
  const $=q=>root.querySelector(q)
  const field=key=>$('[name="'+key+'"]')?.value??''
  const btn=(act,text,cls='',extra='')=>`<button type="button" data-do="${e(act)}" class="${cls}" ${extra}>${e(text)}</button>`
  const option=(value,name,active)=>`<option value="${e(value)}" ${active===value?'selected':''}>${e(name)}</option>`
  const groupName=g=>api.groups.find(a=>a.id===g)?.name||g
  const groupFor=sid=>visible.find(x=>x.id===sid)?.group
  const values=()=>Array.from(root.querySelectorAll(t.type==='choice'?'[name="pick"]:checked':'[name="value"]'),el=>t.type==='choice'?Number(el.value):el.value)
  const sameValues=(current,previous)=>previous.length<=current.length && current.every((v,i)=>v===(previous[i]??''))
  const drafts=new Map(), edits=new Map()
  let id=api.params.taskId, sid=staff?api.params.studentId:api.studentId, focusPaper=api.params.paperId
  let task,t,student,s,base,list,p,editing,draft,records,queue,course,missing=[]
  let busy=false,dead=false,stale=false,stroke=null,cursor=null,tool='pen',reading=null,posting=false
  const form={group:groupFor(sid)||api.groups[0]?.id,problem:'tower'}
  const due=new Date(api.today()+'T12:00')
  due.setDate(due.getDate()+2)
  form.due=[due.getFullYear(),String(due.getMonth()+1).padStart(2,'0'),String(due.getDate()).padStart(2,'0')].join('-')+'T18:00'

  function assignForm() {
    return `<details class="wk-assign" ${task&&!form.open?'':'open'}><summary>Выдать задание</summary>
      <div class="row"><label>Группа<select name="group">${api.groups.map(g=>option(g.id,g.name,form.group)).join('')}</select></label>
      <label>Задача<select name="problem">${TASKS.map(a=>option(a.id,a.title,form.problem)).join('')}</select></label>
      <label>Срок сдачи<input name="due" type="datetime-local" value="${e(form.due)}"></label>
      ${btn('assign','Выдать группе','primary')}</div>
      <p class="muted">По местному времени. После срока работу можно сдать с отметкой об опоздании. Повторная выдача сохраняет XP за задачу.</p></details>`
  }
  function answer() {
    const open=learner && s.status==='pending'
    const practice=!!base.practice && learner
    const data=open && draft.values!==null ? draft.values : s.values
    const inputs=t.type==='choice'?t.options.map((o,i)=>`<label class="wk-choice">
      <input name="pick" type="${t.multiple?'checkbox':'radio'}" value="${i}" ${data.includes(i)?'checked':''} ${!open||s.rejected.includes(i)?'disabled':''}>
      <span>${o}</span>${s.rejected.includes(i)?'<small class="wk-warn">Неверно</small>':''}</label>`).join('') :
      (t.parts||[{label:'Ответ'}]).map(({label},i)=>`<label>${e(label)}${open&&s.locked.includes(i)?' · верно':''}
        <input name="value" type="text" inputmode="decimal" autocomplete="off" maxlength="40" value="${e(data[i]??'')}" ${!open||s.locked.includes(i)?'readonly':''}></label>`).join('')
    const potential=xpFor(t,s.hints,s.errors), loss=potential-xpFor(t,s.hints+1,s.errors)
    const cost=practice?'':loss?' · −'+loss+' XP':' · без потери XP'
    const canPractice=learner && !open && (base.errors||base.status==='skipped')
    const latest=learner && (course.checks||[]).findLast(c=>c.problemId===t.id)
    const retry=latest && !latest.correct && !missing.some(x=>x.id===latest.id) && latest
    const answerText=t.type==='choice'?correctValues(t).map(i=>String(i+1)).join(', '):correctValues(t).join(' и ')
    return `${practice?'<p class="wk-hint">Работа над ошибками. XP не изменятся.</p>':''}
      <div class="wk-answer">${inputs}</div>
      ${s.status==='pending' && s.errors?`<p class="wk-warn" role="status">${s.locked.length?'Одно значение верно. Проверь другое.':'Неверно. Попробуй ещё раз.'} Ошибок — ${e(s.errors)}.</p>`:''}
      ${open?`<div class="row">${btn('check','Проверить','primary')}
        ${s.hints<t.hints.length?btn('hint','Подсказка '+(s.hints+1)+' из '+t.hints.length+cost):''}</div>
        ${practice?btn('stop','Вернуться к разбору','quiet'):`<details><summary>Посмотреть решение</summary>
          <p>Если открыть разбор сейчас, за эту задачу будет 0 XP. Вернуться к ней для тренировки можно в любой момент.</p>
          ${btn('show','Открыть решение за 0 XP')}</details>`}`:''}
      ${t.hints.slice(0,s.hints).map((h,i)=>'<div class="wk-hint"><b>Подсказка '+(i+1)+'</b>'+h+'</div>').join('')}
      ${s.status!=='pending'||staff?`<details class="wk-solution" ${learner?'open':''}>
        <summary>${s.status==='correct'?'Верно · '+e(s.xp)+' XP · ':s.status==='skipped'?'0 XP · ':''}Разбор решения</summary>
        <b>${t.type==='choice'?'Номера верных вариантов':'Ответ'} — ${e(answerText)}</b>${t.solution}</details>`:''}
      ${canPractice?`<div class="row">${btn('practice',base.practiced?'Решить ещё раз':'Работа над ошибками')}${btn('study','Мои ошибки','quiet')}</div>
        <p class="muted">${base.practiced?'Эта задача решена повторно. ':''}Тренировка не меняет XP.</p>`:''}
      ${retry?btn('retry','Разобрать последнюю ошибку','quiet','data-source="'+e(retry.id)+'"'):''}
      <details class="wk-rules"><summary>${base.status==='pending'?'За верный ответ сейчас можно получить '+xpFor(t,base.hints,base.errors)+' XP':'Как начисляются XP'}</summary>
        <p>Максимум за задачу — ${t.max} XP. За каждую ошибку вычитается 20%, за подсказку — 25%. Каждый штраф округляется отдельно. За самостоятельное решение остаётся не меньше 25% с округлением.</p>
        <p>Начиная с третьей ошибки, пауза после неверного ответа — 20 секунд. За ошибку формата штрафа нет. Просмотр ответа до решения даёт 0 XP. Фото, оценка и повторная тренировка XP не меняют.</p></details>`
  }
  function toolbar() {
    return `<div class="row wk-tools" role="group" aria-label="Пометки на фото">
      ${Object.entries(tools).map(([key,label])=>btn('tool',label,'quiet',`data-tool="${key}" aria-pressed="${tool===key}"`)).join('')}
      ${btn('undo','Отменить пометку','quiet')}</div>
      <label data-label ${tool==='text'?'':'hidden'}>Подпись на фото<input name="label" maxlength="32" value="${e(editing.label||'')}"></label>
      <p class="muted wk-help">Проведите по фото или щёлкните для подписи. С клавиатуры используйте стрелки и Enter для начала и конца пометки. Esc отменяет действие.</p>`
  }
  function picture(item,marks,editable=false) {
    if (!validPhoto(item.photo)) return item.photo?'<p class="wk-warn">Фото недоступно.</p>':''
    const h=heightOf(item)
    return `${editable?toolbar():''}
      <div class="wk-viewer"><div class="wk-image">
        <img src="${e(item.photo)}" draggable="false" alt="Фото решения в тетради">
        <svg viewBox="0 0 1000 ${h}" preserveAspectRatio="none" class="wk-ink" aria-label="Пометки на решении" ${editable?'data-draw tabindex="0" role="application"':'role="img"'}>
          ${marks.slice(0,100).map(m=>drawMark(m,h,e)).join('')}
        </svg>
      </div></div>
      <div class="row wk-zoom">${btn('zoom','Увеличить фото','quiet','aria-pressed="false"')}
      <small ${editable?'data-marks':''}>Пометки · ${e(marks.length)}</small></div>
      <p class="wk-notes" ${editable?'data-texts':''}>${e(markList(marks))}</p>`
  }

  function feedback() {
    const team=editing.fromAssistant && teacher
    return `<div class="wk-review">${team?'<p class="wk-hint">Помощник подготовил черновик. Проверьте пометки и комментарий перед публикацией.</p>':''}
      ${t.rubric.length?`<details open><summary>Критерии проверки</summary><ol>${t.rubric.map(r=>'<li>'+r+'</li>').join('')}</ol></details>`:''}
      ${teacher?`<fieldset class="wk-scores"><legend>Баллы за решение из 3</legend>
        ${[0,1,2,3].map(n=>`<label><input name="score" type="radio" value="${n}" ${editing.score===String(n)?'checked':''}>${n}</label>`).join('')}</fieldset>`:
        '<p class="muted">Этот черновик виден только преподавателю и помощнику. Баллы выставит преподаватель.</p>'}
      <div class="row wk-quick">${prompts.map((x,i)=>btn('phrase',x,'quiet','data-n="'+i+'"')).join('')}</div>
      <label>Комментарий ученику<textarea name="comment" rows="4" maxlength="1200">${e(editing.comment)}</textarea></label>
      <div class="row">${teacher?btn('grade','Опубликовать оценку','primary')+btn('return','Вернуть на доработку'):btn('draft','Передать преподавателю','primary')}</div>
      </div>`
  }
  function preview() {
    if (reading?.draft===draft) return 'Подготовка фото…'
    if (!draft.photo) return ''
    return `<img src="${e(draft.photo)}" alt="Фото перед отправкой"><small>${draft.sample?'Пример из тетради':'Фото готово к отправке'}</small>`
  }
  function refreshPhoto() {
    const box=$('[data-preview]')
    if (!box) return
    box.innerHTML=preview()
    $('[data-do="remove"]').hidden=!draft.photo && reading?.draft!==draft
    $('[data-do="send"]').disabled=reading?.draft===draft
  }
  async function upload(action,file) {
    const request={draft,id,sid,paperId:p?.id}
    const current=()=>!dead && reading===request && draft===request.draft && id===request.id &&
      sid===request.sid && p?.id===request.paperId && canSubmit(p)
    draft.photo=''
    draft.ratio=1
    draft.sample=false
    draft.dirty=true
    reading=action==='remove'?null:request
    $('[name="photo"]').value=''
    refreshPhoto()
    const cleared=flush(draft)
    if (!reading) {
      await cleared
      return announce('Фото убрано.')
    }
    try {
      const data=await preparePhoto(file)
      if (!current()) return
      Object.assign(request.draft,data,{sample:action==='sample'})
      request.draft.dirty=true
      await flush(request.draft)
      if (!current()) return
      announce('Фото готово к отправке.')
    } catch (err) {
      if (current()) onError(err)
    } finally {
      if (reading===request) {
        reading=null
        if (!dead && draft===request.draft) refreshPhoto()
        paintSave()
      }
    }
  }
  function paper() {
    const ready=learner && canSubmit(p)
    const completed=autoDone(t,base,p)
    const history=list.slice().reverse().map((a,i)=>{
      const review=a.review, editable=!!(i===0 && editing)
      const marks=editable?editing.marks:(Array.isArray(review?.marks)?review.marks:[])
      const past=review?`<div class="wk-result"><b>${status(a)} · ${e(review.score)} из 3</b>
          <small>${date(review.at)}</small><p>${e(review.comment||'Без комментария')}</p>
          ${learner?btn('appeal','Оспорить оценку','quiet','data-paper="'+e(a.id)+'"'):''}</div>`:''
      const result=`${a.written?'<p class="wk-written">'+e(a.written)+'</p>':''}
          ${a.answer?.length?'<p>Ответ при сдаче — '+e(a.answer.map(x=>t.type==='choice'?Number(x)+1:x).join(', '))+'</p>':''}
          ${past}${picture(a,marks,editable)}${editable?feedback():''}`
      const label=`Попытка ${list.length-i} · ${date(a.at)}${a.late?' · после срока':''}`
      const key='data-submission="'+e(a.id)+'"'+(focusPaper===a.id?' data-focused':'')
      return i?`<details class="wk-sub" ${key} ${focusPaper===a.id?'open':''}><summary>${label} · ${review?e(review.score)+' из 3':status(a)}</summary>${result}</details>`:
        `<section class="wk-sub" ${key}><b>${label}</b>${result}</section>`
    }).join('')
    return `<h3>${p?.review?.redo?'Что нужно исправить':p?.review?'Отзыв преподавателя':p?'Работа на проверке':'Решение в тетради'}</h3>
      ${focusPaper && !list.some(a=>a.id===focusPaper)?'<p class="wk-warn">Эта попытка недоступна.</p>':''}
      ${completed?'<p class="wk-good">Ответ принят. Фото не обязательно.</p>':''}
      ${!p&&!learner&&!completed?'<p class="muted">Письменное решение ещё не отправлено.</p>':''}
      ${list.length>1?'<div class="eyebrow">История проверок</div>':''}${history}
      ${ready?`<section class="wk-upload">
        ${p?'<h3>Исправленное решение</h3>':''}
        <p>${t.attach?'Прикрепите фото решения.':p?'Исправьте решение и сдайте его повторно.':'Для ручной проверки можно приложить фото или записать ход решения.'} Оценка за работу не меняет XP.</p>
        <label>${p?'Что изменилось':'Ход решения'}<textarea name="written" rows="3" maxlength="1600">${e(draft.written)}</textarea></label>
        <label>Фото решения<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
        <p class="muted">JPEG, PNG или WebP до 12 МБ. Используйте вымышленную работу. Снимок останется в этом браузере.</p>
        <div data-preview role="status">${preview()}</div>
        <div class="row">${t.id==='tower'?btn('sample','Взять пример','quiet'):''}
        ${btn('remove','Убрать фото','quiet',!draft.photo && reading?.draft!==draft?'hidden':'')}
        ${btn('send',p?'Сдать повторно':'Сдать работу','primary',reading?.draft===draft?'disabled':'')}</div>
        </section>`:''}
      ${btn('ask',learner?'Задать вопрос по задаче':'Обсудить задание','quiet')}`
  }
  function labelOf(a,x) {
    const latest=last(papers(records.get(x.id),a.id))
    if (latest) return status(latest)
    const prob=problem(a.problemId), solved=progress(records.get(x.id),prob).status==='correct'
    return solved?(prob.attach?'Нужно фото':'Решено'):'Не сдано'
  }
  function selectView() {
    const assigned=api.get('public',{}).tasks||[]
    const tasks=assigned.map(a=>({...a,problemId:a.problemId||problem(a.id)?.id||TASKS.find(b=>b.title===a.title)?.id}))
      .filter(a=>problem(a.problemId) && visible.some(x=>x.group===a.group))
    records=new Map(visible.map(x=>[x.id,api.get(x.id,{})]))
    const self=learner?api.get('self',{}):null
    if (learner && !id) {
      let latest=0
      for (const a of tasks) {
        const entry=self.drafts?.[a.id]
        const prior=last(papers(records.get(sid),a.id))
        if (entry?.target===(prior?.id??null) && entry.updatedAt>latest) {
          id=a.id
          latest=entry.updatedAt
        }
      }
    }
    queue=[]
    if (staff) for (const a of tasks) for (const x of visible) {
      if (x.group!==a.group) continue
      const work=last(papers(records.get(x.id),a.id))
      if (work&&!work.review) queue.push({a,x,at:work.at})
    }
    queue.sort((a,b)=>a.at-b.at)
    task=tasks.find(a=>a.id===id)||(!sid?queue[0]?.a:null)||tasks.find(a=>a.group===groupFor(sid))||tasks[0]
    if (!task) return ''
    id=task.id
    const people=visible.filter(x=>x.group===task.group)
    student=people.find(x=>x.id===sid)||queue.find(el=>el.a.id===id)?.x||people[0]
    sid=student.id
    t=problem(task.problemId)
    course=records.get(sid)
    base=progress(course,t)
    s=learner&&base.practice||base
    list=papers(course,id)
    p=last(list)
    if (learner) {
      const target=p?.id??null, rev=base.rev||0
      draft=drafts.get(id)
      if (!draft || (!draft.dirty && !draft.saving && (draft.target!==target || draft.answerRev!==rev || draft.version!==draftVersion(self,id)))) {
        draft=restoreDraft(self,id,target,rev,canSubmit(p))
        drafts.set(id,draft)
      }
    }
    editing=null
    if (staff && p && !p.review) {
      if (!edits.has(p.id)) {
        const shared=student.group==='g1'?api.get('team',{}).drafts?.[p.id]:null
        edits.set(p.id,{comment:shared?.comment||'',marks:shared?.marks||[],score:'',fromAssistant:!!shared,dirty:false})
      }
      editing=edits.get(p.id)
    }
    if (learner) {
      const known=new Set(api.results().filter(r=>r.module==='work'&&r.studentId===sid).map(r=>r.id))
      missing=(course.checks||[]).filter(c=>!known.has(c.id)&&problem(c.problemId))
    }
    const queueNote=queue.length?`<div class="row wk-queue"><strong>На проверке · ${queue.length}</strong>
      ${btn('next',queue.length===1?'Открыть работу':'Следующая работа','quiet')}</div>`:''
    const actions=`<div class="row wk-picker">
      <label>Задание<select name="task">${tasks.map(a=>option(a.id,(staff?groupName(a.group)+' · ':'')+a.title+' · '+date(a.due)+(learner?' · '+labelOf(a,student):''),id)).join('')}</select></label>
      ${staff?`<label>Ученик<select name="student">${people.map(x=>option(x.id,x.name+' · '+labelOf(task,x),sid)).join('')}</select></label>`:''}
      ${queueNote}</div>`
    const late=Date.parse(task.due)<Date.now()&&canSubmit(p)&&!autoDone(t,base,p)
    return `${actions}
      ${learner?'<div class="wk-save" data-save role="status" aria-live="polite"></div>':''}
      ${missing.length?btn('sync','Обновить журнал попыток · '+missing.length):''}
      <div class="wk-grid"><article>
        <div class="eyebrow">${e(groupName(task.group))} · ${e(student.name)}</div>
        <h2>${e(t.title)}</h2>
        <div class="wk-meta"><span class="${late?'wk-warn':''}">${late?'Срок прошёл':'До'} · ${date(task.due)}</span>
          <b>${labelOf(task,student)}</b></div>
        ${t.text}
        ${answer()}
      </article><aside>${paper()}</aside></div>`
  }
  function announce(message,warning=false) {
    if (dead) return
    const el=$('[data-live]')
    el.className=warning?'wk-warn':'wk-good'
    el.textContent=message
  }
  function notices() {
    $('[data-notice]').innerHTML=stale&&!draft?.conflict?btn('refresh','Данные изменились. Обновить'):''
  }
  function render() {
    if (dead) return
    stroke=cursor=null
    const content=selectView()
    $('[data-body]').innerHTML=(teacher?assignForm():'')+(content||`<p>${teacher?'Выберите задачу, группу и срок сдачи.':learner?'В группе пока нет заданий. Здесь появятся задачи от преподавателя.':'В вашей группе пока нет работ для проверки.'}</p>`)
    $('[data-body]').inert=false
    paintSave()
    notices()
    tick()
  }
  function tick() {
    if (dead||!task) return
    const b=$('[data-do="check"]')
    if (!b) return
    const left=remaining(s)
    b.disabled=left>0
    b.textContent=left?'Повторить через '+left+' с':'Проверить'
  }

  function paintSave() {
    if (!learner||dead||!draft) return
    const box=$('[data-save]')
    if (!box) return
    const d=draft
    let text=''
    if (d.conflict) text='Другая вкладка изменила работу. Загрузка заменит ваш несохранённый вариант. '+btn('loadSaved','Загрузить сохранённое','quiet')
    else if (d.error) text='Черновик не сохранён. '+btn('retrySave','Повторить сохранение','quiet')
    else if (reading?.draft===d) text='Подготовка фото…'
    else if (d.saving||d.dirty) text='Сохраняем черновик…'
    else if (d.updatedAt) text=(d.restored?'Черновик восстановлен':'Черновик сохранён')+' · '+e(new Date(d.updatedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}))
    box.className='wk-save '+(d.conflict||d.error?'wk-warn':'muted')
    if (box.innerHTML!==text) box.innerHTML=text
  }
  function beforeLeave() {
    if (dead||!learner) return ''
    if (reading) return 'Фото ещё загружается.'
    if (posting) return 'Работа ещё сохраняется.'
    for (const d of drafts.values()) {
      if (d.conflict) return 'Изменения в этой вкладке не сохранены из-за конфликта.'
      if (d.saving) return 'Черновик ещё сохраняется.'
      if (d.dirty||d.error) return 'Есть несохранённый черновик.'
    }
    if (task && ((s.status==='pending' && !sameValues(values(),draft.values??s.values)) ||
        (canSubmit(p) && field('written')!==draft.written))) return 'Есть несохранённые изменения.'
    return ''
  }
  function saveError(d,err) {
    d.dirty=true
    d.error=err.message||'Не удалось сохранить.'
    d.conflict=err.message===draftConflict
    if (d.conflict && !dead) {stale=true;notices()}
    paintSave()
  }
  function flush(d) {
    if (d.saving) return d.saving
    if (d.conflict || !d.dirty) return null
    d.error=''
    // One transaction at a time per task. Coalesce edits that arrive during a write.
    d.saving=(async()=>{
      while (d.dirty) {
        const version=d.version, entry=snapshot(d)
        d.dirty=false
        await api.update('self',old=>savePrivate(old,d.id,version,entry))
        d.version=version+1
        d.updatedAt=entry?.updatedAt||0
        d.restored=false
      }
    })().catch(err=>saveError(d,err)).then(()=>{
      d.saving=null
      // A photo decode may finish between the last write and this continuation.
      if (d.dirty && !d.error) return flush(d)
      paintSave()
    })
    paintSave()
    return d.saving
  }
  function remember() {
    if (teacher) {
      for (const k of ['problem','due','group']) form[k]=field(k)
      form.open=$('.wk-assign')?.open
    }
    if (!task) return
    if (learner && s.status==='pending') {
      const input=values(), previous=draft.values??s.values
      if (!sameValues(input,previous)) {
        draft.values=sameValues(input,s.values)?null:input
        draft.dirty=true
      }
    }
    if (learner && canSubmit(p) && field('written')!==draft.written) {
      draft.written=field('written')
      draft.dirty=true
    }
    if (editing) {
      editing.label=field('label')
      editing.comment=field('comment')
      editing.score=$('[name="score"]:checked')?.value??''
    }
  }
  async function sync(checks,studentId=sid) {
    for (const c of checks) {
      const [skill,detail]=topics[c.problemId]
      await api.result({id:c.id,studentId,skill,correct:c.correct,label:problem(c.problemId).title,detail,points:c.correct?1:0})
    }
  }
  async function doAnswer(action) {
    const before=s
    const practicing=!!base.practice
    const entered=values()
    const studentId=sid, prob=t, revision=base.rev||0, pending=missing
    const d=draft, version=d.version, kept=action==='hint'?d.values:null
    const entry=snapshot(d,revision+1,kept)
    const committed=await api.batch([
      [studentId,old=>attempt(old,prob,revision,action,entered)],
      ['self',old=>savePrivate(old,d.id,version,entry)]
    ])
    const result=committed?.[0]??api.get(studentId,{})
    Object.assign(d,{version:version+1,answerRev:revision+1,values:kept,updatedAt:entry?.updatedAt||0,restored:false})
    const updated=progress(result,prob), active=updated.practice||updated
    let message='', warning=false
    if (action==='check') {
      const check=last(result.checks)
      warning=!check.correct
      const loss=xpFor(prob,before.hints,before.errors)-xpFor(prob,active.hints,active.errors)
      message=check.correct?(practicing?'Верно. Повторная попытка не меняет XP.':'Верно! Получено '+updated.xp+' XP.'):
        (active.locked.length?'Одно значение верно. Проверь другое.':'Неверно. Попробуй ещё раз.')+(!practicing && loss?' −'+loss+' XP.':'')
      try {await sync([...pending,check],studentId)} catch {message+=' Ответ сохранён. Обновите журнал попыток.';warning=true}
    } else if (action==='hint') message='Открыта подсказка '+active.hints+' из '+t.hints.length+'.'
    else if (action==='show') message='Разбор открыт. За задачу 0 XP.'
    else message=action==='practice'?'Тренировка началась. XP не изменятся.':'Тренировка завершена.'
    render()
    if (dead) return
    announce(message,warning)
    if (active.status==='pending' && action!=='stop') {
      const el=$('[name="value"]:not([readonly]),[name="pick"]:not([disabled])')
      el?.focus({preventScroll:true})
      if (action==='check'&&el?.name==='value') el.select()
      if (action==='hint') $('.wk-hint:last-of-type')?.scrollIntoView({block:'nearest'})
    } else $('.wk-solution')?.scrollIntoView({block:'nearest'})
  }
  async function review(action) {
    if (!editing || !p || p.review) conflict()
    const comment=editing.comment.trim().slice(0,1200)
    const marks=structuredClone(editing.marks), paperId=p.id, studentId=sid
    if (action==='draft' && assistant && student.group==='g1') {
      if (!marks.length&&!comment) fail('Добавьте пометку или комментарий.')
      await api.update('team',old=>({...old,drafts:{...old?.drafts,[paperId]:{marks,comment,at:Date.now()}}}))
      editing.dirty=false
      return 'Черновик передан преподавателю.'
    }
    if (!teacher) fail('Только преподаватель может опубликовать оценку.')
    if (!/^[0-3]$/.test(editing.score)) fail('Выберите балл от 0 до 3.')
    if (action==='return'&&!comment&&!marks.length) fail('Подскажите, что исправить. Добавьте комментарий или пометку.')
    const grade={taskId:id,paperId,score:Number(editing.score),max:3,comment,at:Date.now(),redo:action==='return'}
    await api.batch(publish(studentId,grade,marks))
    edits.delete(paperId)
    return grade.redo?'Работа возвращена на доработку.':'Оценка опубликована.'
  }
  async function act(action,b,file) {
    let notice=''
    if (action==='assign'&&teacher) {
      const target=problem(form.problem), group=form.group, due=form.due
      if (!target||!api.groups.some(g=>g.id===group)||!validDue(due)) fail('Укажите группу и будущий срок сдачи.')
      const a={id:api.uid(),group,due,title:target.title,problemId:target.id,attach:target.attach}
      await api.update('public',old=>({...old,tasks:[a,...(old?.tasks||[])]}))
      id=a.id
      focusPaper=null
      form.open=false
      notice='Задание выдано группе '+groupName(group)+'.'
    } else if (action==='refresh') {
      stale=false
      for (const [key,x] of edits) if (!x.dirty) edits.delete(key)
    } else if (!task) return
    else if (action==='next'&&staff) {
      const next=queue.find(q=>q.a.id!==id||q.x.id!==sid)||queue[0]
      if (!next) return
      id=next.a.id
      sid=next.x.id
      focusPaper=null
    } else if (learner && ['check','hint','show','practice','stop'].includes(action)) {
      return doAnswer(action)
    } else if (action==='sync'&&learner) {
      await sync(missing)
      notice='Журнал попыток обновлён.'
    } else if (learner && action==='send') {
      if (reading?.draft===draft) fail('Дождитесь загрузки фото.')
      const target=task, prob=t, studentId=sid, previous=p?.id, revision=base.rev||0
      const item={id:api.uid(),at:Date.now(),photo:draft.photo,ratio:draft.ratio||1,written:draft.written.trim().slice(0,1600)}
      const version=draft.version
      await api.batch([
        [studentId,old=>submit(old,target,prob,previous,revision,item)],
        ['self',old=>savePrivate(old,target.id,version,null)]
      ])
      drafts.delete(target.id)
      notice='Работа отправлена на проверку.'
    } else if (staff && ['grade','return','draft'].includes(action)) {
      notice=await review(action)
    } else if (action==='phrase'&&editing) {
      const el=$('[name="comment"]'), phrase=prompts[Number(b.dataset.n)]
      if (!phrase) return
      const value=[el.value.trimEnd(),phrase].filter(Boolean).join(' ')
      if (value.length>1200) fail('Для фразы не хватает места. Сократите комментарий.')
      el.value=editing.comment=value
      editing.dirty=true
      el.focus()
      return
    } else if (action==='tool'&&editing) {
      stroke=cursor=null
      tool=b.dataset.tool
      for (const el of root.querySelectorAll('[data-tool]')) el.setAttribute('aria-pressed',String(el===b))
      $('[data-label]').hidden=tool!=='text'
      if (tool==='text') $('[name="label"]').focus()
      paint()
      return
    } else if (action==='undo'&&editing) {
      editing.marks.pop()
      editing.dirty=true
      stroke=cursor=null
      paint()
      return
    } else if (action==='zoom') {
      const on=b.closest('.wk-zoom').previousElementSibling.classList.toggle('wk-large')
      b.textContent=on?'Уменьшить фото':'Увеличить фото'
      b.setAttribute('aria-pressed',String(on))
      return
    } else if (action==='study'&&learner) {
      return api.go('study',{skill:topics[t.id][0],view:'errors'})
    } else if (action==='retry'&&learner) {
      const sourceId=b.dataset.source
      if (!(course.checks||[]).some(c=>c.id===sourceId&&c.problemId===t.id&&!c.correct)) return
      return api.go('study',{skill:topics[t.id][0],view:'errors',sourceModule:'work',sourceId})
    } else if (action==='appeal'&&learner) {
      const paperId=b.dataset.paper
      if (!list.some(item=>item.id===paperId&&item.review)) fail('Проверка не найдена.')
      return api.go('inbox',{taskId:id,studentId:sid,topic:'appeal',paperId})
    } else if (action==='ask') {
      return api.go('inbox',{taskId:id,studentId:sid,topic:'question'})
    } else return
    render()
    announce(notice)
    if (!dead && notice) api.toast(notice)
  }
  function onError(err) {
    if (dead) return
    const msg=err?.message||'Не удалось сохранить изменения. Проверьте доступное место.'
    announce(msg,true)
    api.toast(msg)
    if (msg.includes('Обновите данные')) {stale=true;notices()}
  }
  async function run(action,b,file) {
    if (busy||dead) return
    if (learner && task && action==='loadSaved') {
      if (draft.saving) return
      if (draft.conflict && draftVersion(api.get('self',{}),id)===draft.version)
        return announce('Дождитесь обновления данных из другой вкладки.',true)
      reading=null
      drafts.delete(id)
      stale=false
      render()
      return announce('Загружена сохранённая версия.')
    }
    remember()
    if (learner && task && canSubmit(p) && ['load','sample','remove'].includes(action)) return upload(action,file)
    if (learner && reading) return announce('Дождитесь загрузки фото.',true)
    busy=true
    root.setAttribute('aria-busy','true')
    const body=$('[data-body]')
    body.inert=learner||['assign','grade','draft','return'].includes(action)
    try {
      if (learner && task) {
        const pending=flush(draft)
        if (pending) await pending
        if (dead) return
        if (draft.error) return onError(Error(draft.error))
        if (action==='retrySave') return announce('Черновик сохранён.')
        posting=['check','hint','show','practice','stop','send','sync'].includes(action)
      }
      await act(action,b,file)
    } catch (err) {
      if (learner && err.message===draftConflict) saveError(draft,err)
      onError(err)
    }
    finally {
      busy=false
      posting=false
      body.inert=false
      root.removeAttribute('aria-busy')
    }
  }
  function click(ev) {
    const b=ev.target.closest('[data-do]')
    if (b&&!b.disabled) return run(b.dataset.do,b)
  }
  async function change(ev) {
    const el=ev.target
    if (busy||dead) return
    if (el.name==='task'||el.name==='student') {
      if (reading) {
        reading=null
        refreshPhoto()
        paintSave()
      }
      remember()
      if (learner && task) {
        const pending=draft.error?null:flush(draft)
        if (pending) {
          busy=true
          const body=$('[data-body]')
          body.inert=true
          try {await pending} finally {busy=false;body.inert=false}
          if (dead) return
        }
        if (draft.conflict||draft.error) {
          el.value=id
          return announce('Сначала сохраните черновик или загрузите сохранённую версию.',true)
        }
      }
      focusPaper=null
      if (el.name==='task') {id=el.value; if (staff) sid=null}
      else sid=el.value
      render()
      announce('')
    } else if (learner && ['pick','value','written'].includes(el.name)) return input(ev)
    else if (el.name==='photo' && learner && el.files[0]) return run('load',null,el.files[0])
    else if (el.name==='score'&&editing) editing.dirty=true
  }

  function paint() {
    const svg=$('[data-draw]')
    if (!svg||!editing) return
    const h=heightOf(p)
    const marks=stroke?[...editing.marks,stroke]:editing.marks
    const focus=cursor?`<circle class="wk-cursor" cx="${cursor[0]}" cy="${cursor[1]}" r="14"/>`:''
    svg.innerHTML=marks.map(m=>drawMark(m,h,e)).join('')+focus
    $('[data-marks]').textContent='Пометки · '+editing.marks.length
    $('[data-texts]').textContent=markList(editing.marks)
  }
  function begin(pos,pointerId) {
    if (editing.marks.length>=100) return announce('Уже 100 пометок. Отмените последнюю, чтобы продолжить.',true)
    const label=tool==='text'?field('label').trim().slice(0,32):''
    if (tool==='text'&&!label) {
      $('[name="label"]').focus()
      return announce('Сначала введите подпись.',true)
    }
    stroke={kind:tool,label,points:[pos],pointerId}
    if (tool==='text') finish()
    else paint()
  }
  function move(pos) {
    if (!stroke) return
    if (stroke.kind==='pen'&&stroke.points.length<600) stroke.points.push(pos)
    else stroke.points=[...stroke.points.slice(0,stroke.kind==='pen'?-1:1),pos]
  }
  function finish() {
    if (!stroke) return
    const {kind,label,points}=stroke
    if (kind==='text'||kind==='pen'||String(points[0])!==String(last(points))) {
      editing.marks.push({kind,label,points})
      editing.dirty=true
      announce('Добавлена пометка. Всего — '+editing.marks.length+'.')
    }
    stroke=null
    paint()
  }
  function pointer(ev) {
    const svg=ev.target.closest('[data-draw]')
    if (!svg||busy||!editing||ev.isPrimary===false) return
    const box=svg.getBoundingClientRect(), h=heightOf(p)
    if (!box.width||!box.height) return
    const pos=point((ev.clientX-box.left)*1000/box.width,(ev.clientY-box.top)*h/box.height,h)
    if (ev.type==='pointerdown'&&ev.button===0) {
      ev.preventDefault()
      cursor=null
      svg.setPointerCapture(ev.pointerId)
      begin(pos,ev.pointerId)
    } else if (stroke?.pointerId===ev.pointerId) {
      if (ev.type==='pointercancel'||ev.type==='lostpointercapture') stroke=null
      else move(pos)
      if (ev.type==='pointerup') finish()
      else paint()
    }
  }
  function keydown(ev) {
    if (busy||ev.isComposing) return
    if (ev.target.name==='value' && ev.key==='Enter' && $('[data-do="check"]')) {
      ev.preventDefault()
      return run('check')
    }
    if (!editing||!ev.target.matches('[data-draw]')) return
    const deltas={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
    if (!Object.hasOwn(deltas,ev.key)&&!['Enter',' ','Escape'].includes(ev.key)) return
    ev.preventDefault()
    const h=heightOf(p)
    if (!cursor) cursor=point(500,h/2,h)
    if (ev.key==='Escape') cursor=stroke=null
    else if (ev.key==='Enter'||ev.key===' ') return stroke?finish():begin(cursor,null)
    else {
      const [dx,dy]=deltas[ev.key],step=ev.shiftKey?50:10
      cursor=point(cursor[0]+dx*step,cursor[1]+dy*step,h)
      move(cursor)
    }
    paint()
  }
  function input(ev) {
    if (learner && task && !dead && !busy && ['value','pick','written'].includes(ev.target.name)) {
      remember()
      return flush(draft)
    }
    if (editing && ['comment','label'].includes(ev.target.name)) editing.dirty=true
  }
  const handlers={click,change,input,keydown,pointerdown:pointer,pointermove:pointer,pointerup:pointer,pointercancel:pointer,lostpointercapture:pointer}
  root.innerHTML='<div class="wk stack"><div data-live role="status" aria-live="polite"></div><div data-notice></div><div data-body class="stack"></div></div>'
  render()
  if (focusPaper) $('[data-focused]')?.scrollIntoView({block:'nearest'})
  for (const [event,fn] of Object.entries(handlers)) root.addEventListener(event,fn)
  const timer=setInterval(tick,1000)
  const offLeave=learner?api.beforeLeave?.(beforeLeave):null
  const off=api.watch(()=>{if (!dead) {stale=true;notices()}})
  return ()=>{
    dead=true
    reading=null
    offLeave?.()
    off()
    clearInterval(timer)
    for (const [event,fn] of Object.entries(handlers)) root.removeEventListener(event,fn)
  }
}})
})()
