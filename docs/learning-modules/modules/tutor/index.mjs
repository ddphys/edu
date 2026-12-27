// Each pair shares a situation. The learner judges one line at a time.
const topics = {
  box: {
    title: "Floating box",
    setup: "A sealed, upright 2 L box of mass 1 kg floats at rest in water (1 kg/L). Its sides are vertical. Ignore air buoyancy.",
    challenge: "Does the reason for the waterline hold up?",
    fix: "Keep the original 1 L. Which rule also predicts the volume displaced if the total mass rises to 1.5 kg?",
    choices: [
      ["All boxes displace 1 L in water, even with the load.", "The load increases weight. What would increase the upward force?"],
      ["Displaced water matches the total mass. With the load, that takes 1.5 L.", ""],
      ["A sealed box always displaces its full 2 L.", "Only the submerged part excludes water. This box has room to sink deeper."]
    ],
    replacement: "At rest, buoyancy balances weight, so displaced water has the same mass as the box.",
    reveal: "Both get 1 L. Only the mass balance works with a load. At 1.5 kg, the box displaces 1.5 L of water and sits three quarters under.",
    prompt: "What changes if I put a weight on the lid?",
    transfer: {
      title: "Change the liquid",
      setup: "The original 1 kg, 2 L box floats freely at rest in oil of density 0.8 kg/L. Ignore air buoyancy.",
      field: "Volume of oil displaced (L)", max: 2, answer: 1.25,
      wrong: "Use mass = density × volume. How many litres of oil give the displaced mass you need?",
      question: "Why does the waterline move?",
      options: [
        ["Less dense oil needs more volume to supply the same displaced mass.", ""],
        ["The box loses mass in oil, so it rises.", "Changing liquid does not remove any material from the box."],
        ["Half the box stays submerged in any liquid.", "One litre of this oil weighs less than a kilogram of water. Would it balance the box?"]
      ],
      solution: "The oil displaced must still have mass 1 kg. Dividing 1 kg by 0.8 kg/L gives 1.25 L, or 62.5% of the box."
    }
  },
  throw: {
    title: "At the peak",
    setup: "A ball is thrown straight up near Earth. After release it touches nothing. Ignore air resistance and buoyancy. Take g = 9.8 m/s².",
    challenge: "Which fact determines acceleration at the very top?",
    fix: "Replace only the link between the observation and the acceleration.",
    choices: [
      ["A pause in motion switches off gravity.", "Gravity also acts on objects at rest. What would cancel it here?"],
      ["The upward push from the hand still acts.", "The hand lost contact at release. Identify a force acting now."],
      ["Gravity is the only force, so the net force determines the acceleration.", ""]
    ],
    replacement: "Only gravity acts. By F = ma the acceleration follows the net force.",
    reveal: "Both predict 9.8 m/s² downward. Only gravity supplies a force here. A ball held still also has zero speed, but the hand balances gravity, giving zero acceleration.",
    prompt: "How is the top of the flight different from resting in your hand?",
    transfer: {
      title: "Around a bend",
      setup: "A car follows a level circular track at constant speed. At the rightmost point it travels straight up the map. The centre is to its left.",
      question: "What is its acceleration at this instant?",
      options: [
        ["Zero, because the speed is steady.", "Compare the directions of travel just before and just after this point."],
        ["Left, because the velocity turns towards the centre.", ""],
        ["Up the map, because that is where the car is moving.", "Acceleration along the motion would increase speed. Which part of velocity changes?"],
        ["Right, because the car tends to fly out.", "An outward change of velocity would bend the path away from the centre."]
      ],
      solution: "The speed stays fixed while the velocity changes direction. The acceleration points inward, to the left on this map."
    }
  },
  cart: {
    title: "Returning cart",
    setup: "From 0 m a cart moves at 2 m/s to +4 m in 2 s. It reverses instantly and returns at the same speed by 4 s. Take outward as positive.",
    challenge: "Check the segment after the turn against the chosen vertical axis.",
    fix: "Keep the first segment. Choose the return segment on the position graph.",
    choices: [
      ["Slope down from 4 m to 0 m as the cart returns.", ""],
      ["Stay flat at 4 m because the speed stays constant.", "A flat position graph means zero velocity. Is the cart parked?"],
      ["Climb to 8 m because the wheels keep turning.", "That counts all travel. Where is the cart relative to the start?"]
    ],
    replacement: "Position falls by 2 m each second on the way back, ending at 0 m.",
    reveal: "The second rise belongs on the distance graph. The cart covers 8 m in all, yet its final position is 0 m. The outward segments match.",
    prompt: "Where is the cart at 4 s, and how far have its wheels rolled?",
    transfer: {
      title: "Back to the ground",
      setup: "A ball rises vertically from ground level to a height of 5 m, then drops straight back. Stop just before it touches the ground.",
      field: "Total distance for the full flight (m)", max: null, answer: 10,
      wrong: "Count the length of each leg, including the climb.",
      question: "After the peak, what happens to the two graphs against time?",
      options: [
        ["Both fall because the ball descends.", "A downward step adds path length. Can it erase an earlier step?"],
        ["Both rise because the ball speeds up.", "Height measures how far above ground the ball is."],
        ["Height falls while total distance rises.", ""]
      ],
      solution: "Height returns to 0 m. Distance grows throughout the descent and reaches 5 m + 5 m = 10 m at landing."
    }
  }
};

export const scripts = [
  {
    topic: "box", name: "Liv", bad: 1, claim: 1,
    lines: ["This box displaces 1 L of water.", "That’s because every floating box sits halfway under.", "Half of this box’s 2 L is 1 L."],
    hints: ["The 1 L prediction is accurate. Listen for the reason.", "", "The arithmetic is valid for this particular box."],
    miss: "Half fits this box by coincidence. Floating imposes a force balance.",
    other: "Sam", argument: "The weight of displaced water must balance the box’s weight.", valid: true,
    contrast: "Archimedes’ principle gives the upward force. At rest it balances the weight."
  },
  {
    topic: "throw", name: "Sam", bad: -1, claim: 2,
    lines: ["The ball has zero speed at the peak.", "The hand is no longer touching it.", "Only gravity acts, so its force determines the acceleration."],
    hints: ["In a vertical throw the velocity passes through zero as it reverses.", "The hand can push only during contact.", "With air effects excluded, no other force acts."],
    other: "Liv", argument: "Zero speed at the peak is enough to determine the acceleration.", valid: false,
    contrast: "Zero speed alone tells us nothing about the net force."
  },
  {
    topic: "cart", name: "Liv", axis: "Position", bad: 2, claim: 2,
    lines: ["I’m plotting position against time.", "The first segment rises from 0 m to 4 m.", "I keep drawing upward to 8 m because the cart keeps moving."],
    hints: ["Position is measured from the start, outward positive.", "The cart reaches +4 m at 2 s.", ""],
    miss: "The rising segment counts the return trip as positive displacement.",
    other: "Sam", argument: "On a distance graph I add the return leg, so the line rises to 8 m.", valid: true,
    contrast: "Distance adds the lengths of both legs, regardless of direction."
  },
  {
    topic: "box", name: "Sam", bad: -1, claim: 1,
    lines: ["The box stays at rest.", "Buoyancy balances weight, so the displaced water has mass 1 kg.", "At 1 kg/L that takes 1 L of water."],
    hints: ["The setup states the box floats at rest.", "Buoyancy equals the weight of the displaced liquid. Both masses experience the same g.", "Divide 1 kg by 1 kg/L to get 1 L."],
    other: "Liv", argument: "Every floating box must sit halfway under.", valid: false,
    contrast: "The fraction depends on the box’s average density relative to the liquid."
  },
  {
    topic: "throw", name: "Liv", bad: 2, claim: 2,
    lines: ["The ball reverses direction at the top.", "Its instantaneous speed there is zero.", "That zero speed alone determines its acceleration."],
    hints: ["Gravity turns the ascent into a descent.", "The vertical velocity must pass through zero at the turn.", ""],
    miss: "The speed at one instant cannot tell us how fast velocity changes.",
    other: "Sam", argument: "With only gravity acting, the net force sets the acceleration.", valid: true,
    contrast: "After release there is no support force. Use the force that remains."
  },
  {
    topic: "cart", name: "Sam", axis: "Distance", bad: -1, claim: 2,
    lines: ["I’m plotting total distance against time.", "The first segment rises from 0 m to 4 m.", "I add the return leg too, so the graph rises to 8 m."],
    hints: ["Total distance tracks the whole path travelled.", "The outward leg is 4 m long.", "Returning adds another 4 m to the path."],
    other: "Liv", argument: "On a position graph I add the return leg too, so the line rises to 8 m.", valid: false,
    contrast: "Return velocity is negative. Position decreases back to the origin."
  }
];

export function start(index = 0, paired = false) {
  if (!Number.isInteger(index) || !scripts[index]) throw new RangeError("Unknown script");
  return { index, paired: paired === true, stage: "write", line: 0, fixed: false,
    early: [], missed: false, note: "", tone: "" };
}

export function readNumber(raw) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return null;
  const number = Number(value.replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

export function checkTransfer(topic, choice, raw) {
  const test = topics[topic]?.transfer;
  if (!test) return "Choose a case.";
  if (test.field) {
    const n = readNumber(raw);
    if (n === null) return "Enter one number. Use a point or comma for decimals.";
    if (n < 0) return "A volume or path length cannot be negative.";
    if (test.max && n > test.max) return "The box can displace at most its full 2 L.";
    if (n !== test.answer) return test.wrong;
  }
  return Number.isInteger(choice) && test.options[choice] ? test.options[choice][1] : "Choose one explanation.";
}

export function step(state, action, choice, raw) {
  const { index, paired, line, stage, fixed } = state;
  const script = scripts[index];
  const topic = topics[script.topic];
  const next = { ...state, note: "", tone: "" };
  const error = note => ({ ...next, note, tone: "retry" });
  const advance = () => line === script.lines.length - 1
    ? { ...next, stage: "compare" } : { ...next, stage: "write", line: line + 1 };
  if (action === "reset") return start(index, paired);
  if (action === "pair") return { ...state, paired: choice === true };
  if (stage === "write" && (action === "stop" || action === "pass")) {
    if (line === script.bad && !fixed) {
      if (action === "stop") return { ...next, stage: "repair" };
      next.missed = true;
    }
    if (next.missed && !fixed && (action === "stop" || line === script.lines.length - 1)) {
      return { ...next, stage: "miss", tone: "retry",
        note: (action === "stop" ? "The break came earlier. " : "") +
          "You passed line " + (script.bad + 1) + ". " + script.miss };
    }
    if (action === "stop") {
      if (!next.early.includes(line)) next.early = [...next.early, line];
      return error("Line " + (line + 1) + " holds. " + script.hints[line]);
    }
    return advance();
  }
  if (stage === "miss" && action === "rewind")
    return { ...next, line: script.bad, stage: "repair" };
  if (stage === "repair" && action === "replace") {
    const item = Number.isInteger(choice) && topic.choices[choice];
    if (!item) return error("Choose a replacement first.");
    if (item[1]) return error(item[1]);
    return { ...advance(), fixed: true, tone: "ok", note: "Line " + (line + 1) + " repaired. The other lines stay as written." };
  }
  if (stage === "compare" && action === "judge") {
    if (typeof choice !== "boolean") return state;
    if (choice !== script.valid) return error("Look again. " + script.contrast);
    return { ...next, stage: "reveal", tone: "ok", note: script.other + "’s reason " + (choice ? "works. " : "breaks. ") + script.contrast };
  }
  if (stage === "reveal" && action === "try") return { ...next, stage: "transfer" };
  if (stage === "transfer" && action === "check") {
    const issue = checkTransfer(script.topic, choice, raw);
    return issue ? error(issue) : { ...next, stage: "done", tone: "ok", note: topic.transfer.solution };
  }
  if (stage === "done" && action === "next") return start((index + 1) % scripts.length, paired);
  return state;
}


export async function mount(root,ctx){
 let s=start()
 function show(){
 const a=scripts[s.index], t=topics[a.topic],x=t.transfer
 const btn=(k,label,n='')=>`<button data-action="${k}" value="${n}">${label}</button>`
 const picks=(k,o)=>o.map(([text],i)=>btn(k,text,i)).join('')
 const board=a.lines.slice(0,s.line+1).map((line,i)=>`<li>${i===a.bad&&s.fixed?t.replacement:line}</li>`).join('')
 root.innerHTML=`<label>Scene <select>${scripts.map((v,i)=>`<option value="${i}" ${i===s.index?'selected':''}>${i+1} · ${topics[v.topic].title} / ${v.name}</option>`).join('')}</select></label>${btn('pair',s.paired?'Switch to solo':'Work in pairs')}<h3>${a.name} · ${t.title} ${a.axis||''}</h3><p>${t.setup}</p><p>${t.challenge}</p>${s.paired?`<p>Reader, pause after each line. Partner, explain your decision. ${t.prompt}</p>`:''}<ol>${board}</ol>`+({
 write:btn('pass','Accept line')+btn('stop','Stop the pencil'),
 repair:`<p>${t.fix}</p>`+picks('replace',t.choices),miss:btn('rewind','Return to the first error'),
 compare:`<p>${a.other} says “${a.argument}” Does the reasoning work?</p>`+btn('judge','Yes',1)+btn('judge','No',0),
 reveal:`<p>${t.reveal}</p>`+btn('try','Try a different case'),
 transfer:`<h4>${x.title}</h4><p>${x.setup}</p>${x.field?`<label>${x.field} <input inputmode="decimal"></label>`:''}<p>${x.question}</p>`+picks('check',x.options),
 done:`<p>Early stops ${s.early.length} · missed error ${s.missed?'yes':'no'}</p>`+btn('next','Next scene')
 })[s.stage]+`<p role="status">${s.note}</p>`+btn('reset','Restart')
 }
 root.onchange=e=>{if(e.target.tagName==='SELECT'){s=start(+e.target.value,s.paired);show()}}
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const k=b.dataset.action,field=root.querySelector('input'),v=field?.value
 s=step(s,k,k==='pair'?!s.paired:k==='judge'?b.value==='1':+b.value,v)
 show()
 if(field&&root.querySelector('input'))root.querySelector('input').value=v
 }
 show();return ()=>{root.onclick=root.onchange=null}
}
