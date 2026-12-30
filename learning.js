// Shared by both room servers and the browser's import preview. Rows always
// belong to the authenticated passport and never include a target player ID.
export const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Mechanics', 'Arabic', 'English', 'German']
export const tracks = { lo: 'Grade 12 LOs', unit: 'Units & topics', inventory: 'Inventory' }

export function trackOf(row) {
  return row.grade < 12 ? 'inventory' : row.code ? 'lo' : 'unit'
}

export function totals(items, track = 'lo', subject) {
  const selected = items.filter(row => trackOf(row) === track && (!subject || row.subject === subject))
  const total = selected.length
  const done = selected.filter(row => row.done).length
  return { done, total, remaining:total - done, percent:total ? Math.round(done * 1000 / total) / 10 : null }
}

function text(value, limit, name) {
  if (typeof value !== 'string' || value.length > limit) throw Error(`Check ${name} (up to ${limit} characters).`)
  return value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()
}

function normalize(row) {
  if (!row || !subjects.includes(row.subject)) throw Error('Choose one of the seven STEM subjects.')
  const {subject, grade, semester} = row
  if (![10,11,12].includes(grade) || ![1,2].includes(semester)) throw Error('Check the grade and semester.')
  if (grade !== 12 && row.required !== true) throw Error('Only add Inventory topics explicitly marked required.')
  if (grade === 12 && row.required !== undefined && row.required !== true) throw Error('Only include required Grade 12 topics.')
  const code = text(row.code ?? '', 36, 'the LO code')
  const title = text(row.title, 120, 'the title')
  const details = text(row.details ?? '', 450, 'the details')
  if (!title) throw Error('Give the topic a title.')
  return {subject, grade, semester, code, title, details, historical:row.historical === true, required:true, done:false}
}

// Preserve source notation for display, but compare e.g. "PH 3.01" with
// "ph.3.01" and "MA3.06" with "MA.3.06". Avoid merging distinct grades.
export function identity(row) {
  const label = row.code
    ? row.code.toUpperCase().replace(/\s+/g,'').replace(/^([A-Z]+)\.(?=\d)/, '$1')
    : [row.semester,row.title.toLowerCase()]
  return JSON.stringify([row.subject,row.grade,label])
}

function merge(items, rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw Error('Choose between 1 and 500 rows.')
  const existing = new Map(items.map(row => [identity(row), row]))
  for (const [i,raw] of rows.entries()) {
    let item
    try { item = normalize(raw) }
    catch (error) { throw Error(`Row ${i+1} · ${error.message}`) }
    const key = identity(item)
    const prev = existing.get(key)
    if (prev) {
      if (prev.title.toLowerCase() !== item.title.toLowerCase() || prev.semester !== item.semester ||
          (item.details && prev.details && prev.details !== item.details)) {
        throw Error(`Row ${i+1} conflicts with ${item.code || item.title}. Edit that entry first.`)
      }
      if (!prev.details) prev.details = item.details
    } else {
      existing.set(key,item)
      items.push(item)
    }
  }
}

export function updateLearning(previous, data) {
  const {revision = 0, items:prior = []} = previous || {}
  if (data?.revision !== revision) return {ok:false,error:'This checklist changed. Reopen it and try again.'}
  const items = prior.map(row => ({...row}))
  const {action,index} = data
  try {
    if (action === 'replaceHistorical') {
      // A current list may reuse an old number for another topic. Keep a
      // check only if both the code and topic still match after replacement.
      const incoming = []
      merge(incoming, data.items)
      const replaced = new Set(incoming.filter(row=>trackOf(row)==='lo'&&!row.historical).map(row=>row.subject))
      if (!replaced.size || incoming.some(row=>row.historical)) throw Error('Choose current Grade 12 codes to replace older references.')
      const old = new Map()
      for (let i=items.length-1;i>=0;i--) {
        if (items[i].historical && trackOf(items[i])==='lo' && replaced.has(items[i].subject)) {
          old.set(identity(items[i]),items.splice(i,1)[0])
        }
      }
      merge(items, incoming)
      for (const item of items) {
        const previous = old.get(identity(item))
        if (previous?.done && previous.title.toLowerCase() === item.title.toLowerCase()) item.done=true
      }
    } else if (action === 'merge') merge(items, data.items)
    else {
      if (!Number.isInteger(index) || index < 0 || index >= items.length) throw Error('Choose an existing topic.')
      if (action === 'check' && typeof data.done === 'boolean') items[index].done = data.done
      else if (action === 'remove') items.splice(index,1)
      else if (action === 'edit') {
        const row = normalize(data.item)
        if (items.some((item,i) => i !== index && identity(item) === identity(row))) throw Error('This entry already exists.')
        row.done = identity(items[index]) === identity(row) && items[index].done
        items[index] = row
      } else throw Error('Unknown checklist change.')
    }
    const learning = {revision:revision+1,items}
    if (items.length > 300 || new TextEncoder().encode(JSON.stringify(learning)).length > 56000) {
      throw Error('This list is full. Keep up to 300 entries and shorten long descriptions.')
    }
    return {learning}
  } catch (error) {
    return {ok:false,error:error.message}
  }
}
// Short topic descriptions for manually checking an older reference against
// current materials. This provisional list makes no 2026–27 curriculum claim.
const reference = [
  ['Physics',1,[
    ['PH 3.01','Geometric optics','Trace reflection and refraction in planar optical systems.'],
    ['PH 3.02','Image formation','Analyze images made by curved mirrors and lenses.'],
    ['PH 3.03','Traveling waves','Compare the motion of transverse and longitudinal waves.'],
    ['PH 3.04','Wave superposition','Combine waves to analyze more complex waveforms.'],
    ['PH 3.05','Electromagnetic light','Relate traveling electric and magnetic fields.'],
    ['PH 3.06','Interference and diffraction','Apply the wave model to light patterns.'],
    ['PH 3.07','Information transmission','Explain how electromagnetic radiation carries information.'],
    ['PH 3.08','Communication design','Combine electronics, lasers or waves in a working system.'],
    ['PH 3.09','Light as particles','Interpret evidence using energy, wavelength and temperature.'],
    ['PH 3.10','Photoelectric effect','Explain how light interacts with matter.'],
  ]],
  ['Physics',2,[
    ['PH 3.11','Solid-state physics','Use quantum theory to explain heat and electrical behavior.'],
    ['PH 3.12','Low-temperature phenomena','Account for superconductivity and superfluidity.'],
    ['PH 3.13','Nanoscale materials','Explore changes in mechanical and electrical properties.'],
    ['PH 3.14','Relativity','Analyze mass and energy at high speeds.'],
    ['PH 3.15','Nuclear energy','Use relativity to find energy from fission and fusion.'],
  ]],
  ['Chemistry',1,[
    ['CH.3.01','Scientific reasoning','Distinguish laws, theories, hypotheses and types of evidence.'],
    ['CH.3.02','Measurement uncertainty','Assess the reliability of experimental results.'],
    ['CH.3.03','Conservation of mass','Test mass conservation in the laboratory.'],
    ['CH.3.04','Compound composition','Predict a compound’s makeup and test it experimentally.'],
    ['CH.3.05','Balancing reactions','Explain observations through collisions and electron interactions.'],
    ['CH.3.06','Mass analysis','Infer composition from mass data for mixtures and pure samples.'],
    ['CH.3.07','Stoichiometry','Find reaction quantities and limiting reactants.'],
    ['CH.3.08','Ideal gases','Derive the gas law from measurements and find molar volume.'],
    ['CH.3.09','Electron distribution','Relate electrostatic forces and periodic position to electron arrangement.'],
    ['CH.3.10','Chemical bonding','Predict bond types from atomic properties and attractive forces.'],
    ['CH.3.11','Molecular geometry','Use Lewis structures and VSEPR to explore shape, hybridization and polarity.'],
    ['CH.3.12','Structure and properties','Connect the shape of molecules with physical properties.'],
    ['CH.3.13','Colligative properties','Model solution behavior using particle interactions.'],
    ['CH.3.14','Solubility','Explain how ions and molecules dissolve in different solvents.'],
    ['CH.3.15','Reaction kinetics','Determine rate laws and factors affecting reaction speed.'],
  ]],
  ['Chemistry',2,[
    ['CH.3.16','Dynamic equilibrium','Explain how changing conditions affect reactions and collisions.'],
    ['CH.3.17','Acids and bases','Apply equilibrium concepts to acid and base reactions.'],
    ['CH.3.18','Electrochemistry','Connect redox, Faraday’s law, cells and corrosion protection.'],
    ['CH.3.19','Organic structures','Identify organic substances and draw structural isomers.'],
    ['CH.3.20','Functional groups','Predict properties and explore the preparation of alcohols.'],
    ['CH.3.21','Esters','Prepare, detect and investigate uses of esters.'],
  ]],
  ['Mathematics',1,[
    ['MA.3.01','Implicit differentiation','Find derivatives and apply them to problems.'],
    ['MA.3.02','Function behavior','Use derivatives to identify extrema, concavity and inflection points.'],
    ['MA.3.03','Optimization','Maximize or minimize geometric quantities.'],
    ['MA.3.04','Sequences','Analyze arithmetic and geometric patterns.'],
    ['MA.3.05','Complex numbers','Perform operations and use Argand diagrams.'],
    ['MA3.06','Complex trigonometry','Explore polar form, De Moivre’s theorem and roots of unity.'],
  ]],
  ['Mathematics',2,[
    ['MA.3.07','Motion and derivatives','Analyze displacement, velocity and acceleration.'],
    ['MA.3.08','Differential equations','Model and solve equations graphically and algebraically.'],
    ['MA.3.09','Integration techniques','Choose and apply an appropriate integration method.'],
    ['MA.3.10','Definite integrals','Apply a definite integral to solve problems.'],
    ['MA.3.11','Lines and planes','Find and use their equations in three dimensions.'],
  ]],
  ['Mechanics',1,[
    ['ME.3.01','Torque','Calculate torque using the vector cross product.'],
    ['ME.3.02','General equilibrium','Analyze translational and rotational balance.'],
    ['ME.3.03','Rotational kinematics','Model angular acceleration as constant or variable.'],
    ['ME.3.04','Rotational dynamics','Use Newton’s second law in rotational form.'],
    ['ME.3.05','Angular momentum','Choose when to use conservation of angular momentum.'],
    ['ME.3.06','Mechanical energy','Account for rotational and translational contributions.'],
    ['ME.3.07','Calculus in mechanics','Apply calculus to motion, dynamics and energy.'],
  ]],
].flatMap(([subject,semester,rows]) => rows.map(([code,title,details]) =>
  ({subject,semester,grade:12,code,title,details,historical:true})))


export function initialLearning() {
  return {revision:0,items:reference.map(normalize)}
}
