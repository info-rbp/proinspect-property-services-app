import { useRef, useState } from 'react'
import type { ComponentProps, FormEvent, ReactNode } from 'react'

const paths = {
  arrow: 'M4 12h15m-6-6 6 6-6 6', back: 'M20 12H5m6-6-6 6 6 6', chevron: 'm9 5 7 7-7 7',
  check: 'm5 12 4 4L19 6', close: 'm6 6 12 12M18 6 6 18',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-3-13a3 3 0 0 1 6 0c0 2-3 2.5-3 5m0 3h.01',
  bookmark: 'M6 4h12v17l-6-4-6 4z', layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  file: 'M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7M8 14h8m-8 3h5',
  pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  calendar: 'M4 7h16v14H4zM4 11h16M8 3v6m8-6v6',
  wallet: 'M20 8V5H5a2 2 0 0 0 0 4h15v11H5a2 2 0 0 1-2-2V7m17 6h-5v4h5',
  shield: 'M12 22s7-3 7-9V6l-7-3-7 3v7c0 6 7 9 7 9Zm-3-10 2 2 4-4',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  home: 'm3 10 9-7 9 7m-16-1v12h14V9m-10 12v-7h6v7',
  plus: 'M12 5v14M5 12h14',
}

type IconName = keyof typeof paths
function Icon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true"><path d={paths[name]} /></svg>
}

const shell = 'mx-auto w-full max-w-[1320px] px-5 sm:px-8 min-[1440px]:px-0'
const card = 'min-w-0 rounded-panel border border-line bg-white'
const eyebrow = 'text-xs font-[750] tracking-[.15em] uppercase'
const grid = 'grid min-w-0 gap-x-5 gap-y-4 sm:grid-cols-2'
const control = 'min-h-11 w-full min-w-0 rounded-panel border border-line bg-white px-3.5 py-2.5 text-sm text-ink hover:border-teal focus:border-teal read-only:bg-stone'
const note = 'rounded-panel border border-line bg-sage p-4 text-sm leading-relaxed text-ink'

function Button({ variant = 'outline', className = '', ...props }: ComponentProps<'button'> & { variant?: 'outline' | 'dark' | 'gold' | 'quiet' | 'inverse' }) {
  const variants = {
    outline: 'border-line bg-white text-ink hover:border-teal hover:bg-sage',
    dark: 'border-deep bg-deep text-white hover:border-link hover:bg-link',
    gold: 'border-gold bg-gold text-deep hover:bg-gold-hover',
    quiet: 'border-transparent text-link hover:bg-sage',
    inverse: 'border-transparent text-paper hover:bg-white/10',
  }
  return <button type="button" className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-sm leading-snug font-[650] disabled:cursor-not-allowed disabled:bg-stone disabled:text-copy ${variants[variant]} ${className}`} {...props} />
}

function Wordmark() {
  return <div className="shrink-0"><div className="text-[25px] leading-none font-[750] tracking-[-.055em]">ProInspect</div><div className="mt-1.5 text-xs leading-none font-[700] tracking-[.13em] text-focus-dark">PROPERTY SERVICES</div></div>
}

const templates = {
  Residential: { label: 'Residential', title: 'Modern 3-bedroom courtyard home', location: 'Mount Lawley, WA', id: 'PROP-PER-104', rent: '$740 / week', days: 14, decision: 'Private landlord (self-managing owner)' },
  Collective: { label: 'Collective Room', title: 'Furnished ensuite bedroom', location: 'Victoria Park, WA', id: 'ROOM-COL-208', rent: '$310 / week', days: 0, decision: 'Collective Living investor' },
  Hosted: { label: 'Hosted Room', title: 'Queen bedroom in an owner-occupied home', location: 'Subiaco, WA · exact location withheld', id: 'ROOM-HST-305', rent: '$265 / week', days: 21, decision: 'Resident host (homeowner)' },
}
type Template = keyof typeof templates
const dateAhead = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}
const dateDisplay = (date: Date) => date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
const dateInput = (days: number) => {
  const date = dateAhead(days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const renting = 'Renting via agency / landlord'
const livingArrangements = [renting, 'Living with family / friends', 'Homeowner', 'Other arrangement']
type Residence = { id: string; current: boolean; living: string; address: string; start: string; end: string; rent: string; manager: string; managerEmail: string; reason: string }
const emptyResidence = (id: string, current = true): Residence => ({ id, current, living: renting, address: '', start: '', end: '', rent: '', manager: '', managerEmail: '', reason: '' })
function historyStart() {
  const today = new Date()
  const year = today.getFullYear() - 2
  const month = today.getMonth()
  const day = Math.min(today.getDate(), new Date(year, month + 1, 0).getDate())
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
function historyIssue(history: Residence[]) {
  const today = dateInput(0)
  const from = historyStart()
  if (!history.length || history.some(item => !item.address.trim() || !item.start || (!item.current && !item.end))) return 'Enter an address and dates for every residence.'
  const periods = history.map(item => ({ start: item.start, end: item.current ? today : item.end }))
  if (periods.some(({ start, end }) => start > end || end > today)) return 'Check the dates: move-out must be on or after move-in, and dates cannot be in the future.'
  let coveredUntil = Date.parse(from) - 86_400_000
  for (const { start, end } of periods.sort((a, b) => a.start.localeCompare(b.start))) {
    if (Date.parse(start) > coveredUntil + 86_400_000) break
    coveredUntil = Math.max(coveredUntil, Date.parse(end))
  }
  return coveredUntil >= Date.parse(today) ? '' : 'Add another residence or adjust the dates to cover the past two years without gaps.'
}
const contractor = 'Self-employed / contractor'
const otherIncome = 'Student / savings / other'
const employmentOptions = ['Full-time employed', 'Part-time / casual', contractor, otherIncome]
const emptyIncome = { employment: '', employer: '', role: '', business: '', abn: '', funding: '', income: '', start: '' }
const emptyReferences = { ref1Name: '', ref1Role: '', ref1Phone: '', ref2Name: '', ref2Role: '', ref2Phone: '' }
type EmploymentDetails = typeof emptyIncome
type ReferenceDetails = typeof emptyReferences
const validIncome = (item: EmploymentDetails) => employmentOptions.includes(item.employment) && item.income.trim() !== '' && Number.isFinite(Number(item.income)) && Number(item.income) >= 0 &&
  (item.employment === otherIncome || (item.employment === contractor ? Boolean(item.business.trim() && item.abn.trim()) : Boolean(item.employer.trim() && item.role.trim())))
type Vehicle = { id: string; rego: string; make: string; model: string; year: string }
type ApplicantExtras = { pets: string; petDetails: string; parksVehicle: string; vehicles: Vehicle[] }
const emptyExtras: ApplicantExtras = { pets: 'No', petDetails: '', parksVehicle: 'No', vehicles: [] }
const newVehicle = (): Vehicle => ({ id: crypto.randomUUID(), rego: '', make: '', model: '', year: '' })
const validVehicles = ({ parksVehicle, vehicles }: ApplicantExtras) => parksVehicle !== 'Yes' || (vehicles.length > 0 && vehicles.every(({ rego, make, model, year }) =>
  Boolean(rego.trim() && make.trim() && model.trim()) && /^\d{4}$/.test(year) && Number(year) >= 1886 && Number(year) <= new Date().getFullYear() + 1))
const initialValues = {
  ...emptyExtras,
  first: 'Jordan', last: 'Taylor', email: 'jordan.taylor@example.com', phone: '0400 000 000',
  move: '', term: '12 months', inspection: 'Yes — Attended an open home',
  pets: 'Yes', petDetails: 'One medium Groodle, 4 years old and house-trained',
  employment: 'Full-time employed', employer: 'Example Engineering', role: 'Project Coordinator', business: '', abn: '', funding: '', income: '1650', start: '2023-08-01',
  ref1Name: 'Samira Patel', ref1Role: 'Current Property Manager', ref1Phone: '0400 000 001', ref2Name: 'David Chen', ref2Role: 'Line Manager', ref2Phone: '0400 000 002',
  routine: 'Weekday work hours, quiet weeknights.', cleaning: 'Happy to share a weekly roster for common areas.', quiet: 'Comfortable with 10 pm to 7 am quiet hours.', smoking: 'Non-smoker',
}
type Values = typeof initialValues
type FieldName = Exclude<keyof Values, 'vehicles'>
type FieldSpec = { name: FieldName; label: string; type?: string; items?: string[]; wide?: boolean; required?: boolean; readOnly?: boolean; emptyOption?: string; increment?: string }
type DemoDoc = { id: string; name: string; category: string; status: 'Clean sample' | 'Simulating scan' | 'Blocked sample' }
type CoApplicant = ApplicantExtras & EmploymentDetails & ReferenceDetails & { id: string; name: string; email: string; complete: boolean; history: Residence[] }
type Draft = { values: Values; history: Residence[]; docs: DemoDoc[]; co: CoApplicant[]; applicantCount: number; declarations: boolean[] }
const maxApplicants = 10
const applicantLabel = (name: string, index: number) => name.trim() || `Co-applicant ${index + 1}`
const validApplicantContact = ({ name, email }: CoApplicant) => Boolean(name.trim()) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
const hasApplicantDetails = (item: CoApplicant) => [item.name, item.email, item.petDetails].some(value => value.trim()) ||
  (Object.keys(emptyIncome) as (keyof EmploymentDetails)[]).some(key => item[key].trim()) ||
  (Object.keys(emptyReferences) as (keyof ReferenceDetails)[]).some(key => item[key].trim()) ||
  item.pets === 'Yes' || item.parksVehicle === 'Yes' || item.vehicles.length > 0 || item.complete ||
  item.history.length > 1 || item.history.some(({ address, start, end, living, current, rent, manager, managerEmail, reason }) => !current || living !== renting || [address, start, end, rent, manager, managerEmail, reason].some(value => value.trim()))
const categories = ['Photo identification', 'Proof of income', 'Rental history ledger', 'Bank statement']
function makeDraft(template: Template): Draft {
  return {
    values: { ...initialValues, move: dateInput(templates[template].days) },
    history: [{ ...emptyResidence('primary-current'), address: 'Sample residence, Subiaco WA', start: historyStart(), rent: '580', manager: 'Sample Property Manager', managerEmail: 'manager@example.com', reason: 'Moving closer to work and looking for a home with a courtyard.' }],
    docs: ['Sample_Identification.pdf', 'Sample_Payslips.pdf', 'Sample_Rental_Ledger.pdf'].map((name, i) => ({ id: `sample-${i}`, name, category: categories[i], status: 'Clean sample' })),
    applicantCount: template === 'Residential' ? 2 : 1,
    co: template === 'Residential' ? [{ ...emptyExtras, ...emptyIncome, ...emptyReferences, id: 'alex', name: 'Alex Rivera', email: 'alex.rivera@example.com', employment: 'Full-time employed', employer: 'Example Health Services', role: 'Administration Officer', income: '1480', complete: true, history: [{ ...emptyResidence('alex-current'), address: 'Sample residence, West Perth WA', start: historyStart() }] }] : [],
    declarations: [true, true, true, false],
  }
}

function Field({ label, value, update, type = 'text', items, wide, required, readOnly, emptyOption, increment, hideRequiredMarker }: Omit<FieldSpec, 'name'> & { value: string; update: (value: string) => void; hideRequiredMarker?: boolean }) {
  return <label className={`block min-w-0 text-sm font-[650] ${wide ? 'sm:col-span-2' : ''}`}>
    <span className="mb-1.5 block">{label}{required && !hideRequiredMarker && <span className="ml-0.5 text-link"> *</span>}</span>
    {items ? <select className={`${control.replace(' read-only:bg-stone', '')} font-normal`} value={value} required={required} onChange={e => update(e.target.value)}>{emptyOption && <option value="">{emptyOption}</option>}{items.map(item => <option key={item}>{item}</option>)}</select>
      : type === 'textarea' ? <textarea className={`${control} resize-y font-normal`} rows={3} value={value} required={required} onChange={e => update(e.target.value)} />
      : <input className={`${control} font-normal`} type={type} value={value} required={required} readOnly={readOnly} min={type === 'number' ? '0' : undefined} step={increment} onChange={e => update(e.target.value)} />}
  </label>
}

function ApplicantIncome({ label, applicant, update, weeklyIncomeLabel }: { label: string; applicant: EmploymentDetails; update: (changes: Partial<EmploymentDetails>) => void; weeklyIncomeLabel?: string }) {
  return <fieldset className="min-w-0 rounded-panel border border-line p-4 sm:p-5">
    <legend className="max-w-full break-words px-1 text-sm font-[700]">{label}</legend>
    <div className={grid}>
      <Field label="Primary income / employment status" value={applicant.employment} items={employmentOptions} emptyOption="Select an income source" update={employment => update({ employment })} required wide />
      {applicant.employment === contractor ? <>
        <Field label="Business name" value={applicant.business} update={business => update({ business })} required />
        <Field label="Australian Business Number" value={applicant.abn} update={abn => update({ abn })} required />
      </> : applicant.employment === otherIncome ?
        <Field label="Primary funding source" value={applicant.funding} update={funding => update({ funding })} wide />
        : applicant.employment && <>
          <Field label="Employer / organisation" value={applicant.employer} update={employer => update({ employer })} required />
          <Field label="Job title / role" value={applicant.role} update={role => update({ role })} required />
        </>}
      <Field label={weeklyIncomeLabel ?? 'Net weekly income (AUD)'} hideRequiredMarker={weeklyIncomeLabel !== undefined} value={applicant.income} type="number" increment="0.01" update={income => update({ income })} required />
      <Field label="Start date" value={applicant.start} type="date" update={start => update({ start })} />
    </div>
  </fieldset>
}

function ApplicantReferences({ label, applicant, update }: { label: string; applicant: ReferenceDetails; update: (changes: Partial<ReferenceDetails>) => void }) {
  return <fieldset className="min-w-0 rounded-panel border border-line p-4 sm:p-5">
    <legend className="max-w-full break-words px-1 text-sm font-[700]">{label}</legend>
    <div className={grid}>{([1, 2] as const).map(i => <fieldset key={i} className="min-w-0 space-y-3 rounded-panel border border-line bg-stone p-4">
      <legend className="px-1 text-sm font-[700]">Referee {i}</legend>
      {([['Name', 'Full name', 'text'], ['Role', 'Relationship', 'text'], ['Phone', 'Phone', 'tel']] as const).map(([suffix, title, type]) => {
        const key = `ref${i}${suffix}` as const
        return <Field key={key} label={title} type={type} value={applicant[key]} update={value => update({ [key]: value })} />
      })}
    </fieldset>)}</div>
  </fieldset>
}

function RentalHistory({ label, history, update }: { label: string; history: Residence[]; update: (history: Residence[]) => void }) {
  const section = useRef<HTMLFieldSetElement>(null)
  const add = useRef<HTMLButtonElement>(null)
  const issue = historyIssue(history)

  return <fieldset ref={section} className="min-w-0 space-y-4 rounded-panel border border-line p-4 sm:p-5">
    <legend className="max-w-full break-words px-1 text-sm font-[700]">{label}</legend>
    <p className="text-sm text-link" role="status">{issue ? 'Two-year history incomplete' : 'Two-year history complete'}</p>
    {history.map((residence, i) => {
      const change = (value: Partial<Residence>) => update(history.map(item => item.id === residence.id ? { ...item, ...value } : item))
      return <fieldset key={residence.id} data-residence={residence.id} className="min-w-0 rounded-panel border border-line bg-stone p-4">
        <legend className="px-1 text-sm font-[700]">Residence {i + 1}</legend>
        <div className={grid}>
          <Field label="Residence status" value={residence.current ? 'Current residence' : 'Previous residence'} items={['Current residence', 'Previous residence']} update={value => change({ current: value === 'Current residence' })} />
          <Field label="Living arrangement" value={residence.living} items={livingArrangements} update={living => change({ living })} />
          <Field label="Address" value={residence.address} update={address => change({ address })} required wide />
          <Field label="Move-in date" type="date" value={residence.start} update={start => change({ start })} required />
          {!residence.current && <Field label="Move-out date" type="date" value={residence.end} update={end => change({ end })} required />}
          {residence.living === renting && <>
            <Field label={residence.current ? 'Current weekly rent' : 'Weekly rent'} type="number" value={residence.rent} update={rent => change({ rent })} />
            <Field label="Property manager / landlord" value={residence.manager} update={manager => change({ manager })} />
            <Field label="Property manager / landlord email" type="email" value={residence.managerEmail} update={managerEmail => change({ managerEmail })} />
          </>}
          <Field label="Reason for moving (optional)" type="textarea" value={residence.reason} update={reason => change({ reason })} wide />
        </div>
        {history.length > 1 && <Button variant="quiet" className="mt-2" aria-label={`Remove residence ${i + 1} for ${label}`} onClick={() => {
          update(history.filter(item => item.id !== residence.id))
          add.current?.focus()
        }}>Remove residence</Button>}
      </fieldset>
    })}
    <Button ref={add} onClick={() => {
      const residence = emptyResidence(crypto.randomUUID(), false)
      update([...history, residence])
      requestAnimationFrame(() => section.current?.querySelector<HTMLInputElement>(`[data-residence="${residence.id}"] input`)?.focus())
    }}><Icon name="plus" /> Add another residence</Button>
  </fieldset>
}

function PetsAndVehicles({ label, applicant, update }: { label: string; applicant: ApplicantExtras; update: (changes: Partial<ApplicantExtras>) => void }) {
  const vehicleSection = useRef<HTMLFieldSetElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const { parksVehicle, vehicles, pets, petDetails } = applicant

  function addVehicle() {
    const vehicle = newVehicle()
    update({ vehicles: [...vehicles, vehicle] })
    requestAnimationFrame(() => vehicleSection.current?.querySelector<HTMLInputElement>(`[data-vehicle="${vehicle.id}"] input`)?.focus())
  }

  return <fieldset className="min-w-0 space-y-4 rounded-panel border border-line p-4 sm:p-5">
    <legend className="max-w-full px-1 text-sm font-[700] break-words">{label}</legend>
    <fieldset ref={vehicleSection} className="min-w-0 space-y-4 rounded-panel border border-line bg-stone p-4">
      <legend className="px-1 text-sm font-[700]">Vehicles</legend>
      <Field label="Will you park a vehicle at the property?" value={parksVehicle} items={['No', 'Yes']} update={value => update({
        parksVehicle: value, ...(value === 'Yes' && vehicles.length === 0 ? { vehicles: [newVehicle()] } : {}),
      })} />
      {parksVehicle === 'Yes' && <>
        {vehicles.map((vehicle, i) => <fieldset key={vehicle.id} data-vehicle={vehicle.id} className="min-w-0 rounded-panel border border-line bg-white p-4">
          <legend className="px-1 text-sm font-[700]">Vehicle {i + 1}</legend>
          <div className={grid}>{([
            ['rego', 'Rego number', 'text'], ['make', 'Make', 'text'], ['model', 'Model', 'text'], ['year', 'Year', 'number'],
          ] as const).map(([field, text, type]) => <Field key={field} label={text} value={vehicle[field]} type={type} required update={value => update({
            vehicles: vehicles.map(item => item.id === vehicle.id ? { ...item, [field]: value } : item),
          })} />)}</div>
          {vehicles.length > 1 && <Button variant="quiet" className="mt-2" aria-label={`Remove vehicle ${i + 1}`} onClick={() => {
            update({ vehicles: vehicles.filter(item => item.id !== vehicle.id) })
            addButton.current?.focus()
          }}>Remove vehicle</Button>}
        </fieldset>)}
        <Button ref={addButton} onClick={addVehicle}><Icon name="plus" /> Add another vehicle</Button>
      </>}
    </fieldset>
    <fieldset className="min-w-0 space-y-4 rounded-panel border border-line bg-stone p-4">
      <legend className="px-1 text-sm font-[700]">Pets</legend>
      <Field label="Will you bring any pets?" value={pets} items={['No', 'Yes']} update={value => update({ pets: value })} />
      {pets === 'Yes' && <Field label="Pet details (type, breed, age)" value={petDetails} update={value => update({ petDetails: value })} />}
    </fieldset>
  </fieldset>
}

function PropertyCard({ template }: { template: Template }) {
  const [imageFailed, setImageFailed] = useState(false)
  const t = templates[template]
  return <section className={`${card} overflow-hidden`} aria-label="Property details">
    {template === 'Residential' && <figure className="relative aspect-[2.28] bg-sage">
      {imageFailed ? <div className="flex h-full items-center justify-center gap-2 px-4 text-sm text-link"><Icon name="home" /> Property illustration unavailable</div> : <img src="/proinspect-courtyard.webp" alt="Concept image of a contemporary Australian courtyard home" width="900" height="506" className="h-full w-full object-cover object-[center_54%]" onError={() => setImageFailed(true)} />}
      <figcaption className={`absolute bottom-3 left-3 rounded-panel bg-deep px-2.5 py-1.5 text-xs font-[650] text-white`}>Concept image</figcaption>
    </figure>}
    <div className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className={`${eyebrow} text-link`}>Property overview</span><span className="rounded-panel bg-sage px-2 py-1 text-xs font-[650] text-link">{t.label}</span></div>
      <h2 className="mt-3 text-[23px] leading-[1.25] font-[650] tracking-[-.03em]">{t.title}</h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-copy"><Icon name="pin" className="size-4 text-teal" />{t.location}</p>
      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
        {[{ icon: 'wallet' as const, label: 'Sample rent', value: t.rent }, { icon: 'calendar' as const, label: 'Sample availability', value: t.days ? dateDisplay(dateAhead(t.days)) : 'Available now' }].map(item =>
          <div key={item.label}><dt className="flex items-center gap-1.5 text-sm text-copy"><Icon name={item.icon} className="size-4 text-teal" />{item.label}</dt><dd className="mt-1.5 text-sm font-[700]">{item.value}</dd></div>)}
      </dl>
      <p className="mt-4 border-t border-line pt-3 text-sm text-copy">Illustrative property · {t.id}</p>
    </div>
  </section>
}

function Safeguards({ template }: { template: Template }) {
  const items = [
    ['No application fees', 'No fees or payments are collected in this prototype.'],
    ['Human review only', 'No automated scoring, screening or rejection.'],
    [template === 'Residential' ? 'Separate co-applicant view' : 'Single-occupant room', template === 'Residential' ? 'The primary view shows completion status, not private evidence.' : 'The room template does not accept co-applicants.'],
    ['Final decision-maker', templates[template].decision],
  ]
  return <section className="rounded-panel border border-line bg-sage p-5 sm:p-6">
    <h2 className="flex items-center gap-2.5 text-lg font-[650] tracking-tight"><Icon name="shield" className="size-5 text-teal" /> Application safeguards</h2>
    <ul className="mt-4 space-y-3.5">{items.map(([title, copy]) => <li key={title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm leading-relaxed"><Icon name="check" className="mt-0.5 size-4 text-teal" /><div className="min-w-0"><strong className="block font-[700]">{title}</strong><p className="text-copy">{copy}</p></div></li>)}</ul>
  </section>
}

const applicationSteps = [
  { id: 'applicants', label: 'Applicants', title: 'Applicant details', description: 'Choose how many people are applying and enter their contact details.', icon: 'user' },
  { id: 'preferences', label: 'Preferences', title: 'Rental preferences', description: 'Tell us when you’d like to move in, your preferred rental term, and whether you’ve viewed the property. The property owner/manager will attempt to accommodate requests.', icon: 'calendar' },
  { id: 'pets', label: 'Pets & vehicles', title: 'Pets and vehicles', description: 'Enter pet and vehicle details for each applicant.', icon: 'home' },
  { id: 'rental', label: 'Rental history', title: 'Rental & residential history', description: 'Provide the last two years of residential history for each applicant, including periods when they weren’t renting.', icon: 'home' },
  { id: 'income', label: 'Income', title: 'Employment & income', description: 'Choose a primary income source for each applicant. The fields adapt to the source you select.', icon: 'wallet' },
  { id: 'references', label: 'References', title: 'References', description: 'Add referees separately for each applicant. No one will be contacted in this prototype.', icon: 'user' },
  { id: 'documents', label: 'Documents', title: 'Supporting documents', description: 'Try the document workflow with sample files. Do not upload real identification or financial details.', icon: 'file' },
  { id: 'review', label: 'Review', title: 'Review, notices & declarations', description: 'Check the details below and confirm the declarations to create a local demo snapshot.', icon: 'shield' },
] as const
type ApplicationStep = (typeof applicationSteps)[number]

function Stepper({ steps, step, completed, select }: { steps: readonly ApplicationStep[]; step: number; completed: number[]; select: (n: number) => void }) {
  const progress = Math.round(completed.length / steps.length * 100)
  return <nav aria-label="Application steps" className={`${card} p-4 sm:px-6 sm:py-5`}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <span className={`${eyebrow} text-link`}>Application progress</span><span className="text-sm font-[650] text-copy">{progress}% complete</span>
    </div>
    <div role="progressbar" aria-label="Application completion" aria-valuenow={progress} className="mb-4 h-1 w-full overflow-hidden rounded-full bg-sage"><div className="h-full bg-teal transition-[width]" style={{ width: `${progress}%` }} /></div>
    <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 min-[1280px]:grid-cols-8">
      {steps.map(({ id, label }, i) => <li key={id} className="min-w-0">
        <button type="button" onClick={() => select(i)} aria-current={i === step ? 'step' : undefined} className={`flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-panel border px-1 py-1.5 text-center text-sm font-[650] min-[1280px]:flex-col ${i === step ? 'border-teal bg-sage text-link' : 'border-transparent text-copy hover:bg-stone'}`}>
          <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs ${i === step || completed.includes(i) ? 'bg-deep text-white' : 'bg-sage text-link'}`}>{completed.includes(i) && i !== step ? <><Icon name="check" className="size-3" /><span className="sr-only">Complete</span></> : i + 1}</span>{label}
        </button>
      </li>)}
    </ol>
  </nav>
}

const declarations = [
  ['Applicant declaration', 'I confirm the sample details are accurate for this demonstration. Submission does not establish a tenancy or grant portal access.'],
  ['Privacy collection notice', 'I acknowledge this prototype uses fictional data and does not send or store an application on a server.'],
  ['Tenancy database notice', 'I acknowledge that a live residential application may require a separate WA tenancy database notice. This is not that notice.'],
  ['Reference verification consent', 'I understand a live reference check would require my consent. No referee is contacted in this prototype.'],
]

function Summary({ draft, template, extended = false }: { draft: Draft; template: Template; extended?: boolean }) {
  const { values: v, docs, co } = draft
  const currentResidence = draft.history.find(item => item.current)
  const completeHistories = [draft.history, ...co.map(item => item.history)].filter(history => !historyIssue(history)).length
  const rows = [
    ['Primary applicant', `${v.first} ${v.last}`], ['Move-in and term', `${v.move ? dateDisplay(new Date(`${v.move}T12:00`)) : 'Not provided'} · ${v.term}`],
    ['Primary applicant’s weekly income', v.income ? `$${v.income} · ${v.employment}` : 'Not provided'], ['Supporting documents', `${docs.filter(doc => doc.status === 'Clean sample').length} clean samples`],
    ['Total applicants', String(draft.applicantCount)],
    ['Two-year histories', `${completeHistories} of ${draft.applicantCount} complete`],
    ['Income details', `${[v, ...co].filter(validIncome).length} of ${draft.applicantCount} complete`],
    ...(template === 'Residential' && draft.applicantCount > 1 ? [['Co-applicant contact details', `${co.filter(validApplicantContact).length} of ${draft.applicantCount - 1} complete`]] : []),
    ['Application fee', '$0.00 AUD'],
    ...(extended ? [['Email', v.email], ['Phone', v.phone], ['Inspection status', v.inspection], ...(currentResidence ? [['Living arrangement', currentResidence.living], ['Current residence', currentResidence.address], ...(currentResidence.living === renting && currentResidence.rent ? [['Current weekly rent', `$${currentResidence.rent}`]] : [])] : []), ...(v.employment === contractor ? [['Business', v.business]] : v.employment === otherIncome ? [['Funding source', v.funding]] : [['Employer', v.employer]])] : []),
  ]
  return <dl className={`${grid} ${note}`}>{rows.map(([label, value]) => <div key={label} className="break-words"><dt className="text-copy">{label}</dt><dd className="font-[650]">{value}</dd></div>)}</dl>
}

function App() {
  const [template, setTemplate] = useState<Template>('Residential')
  const [drafts, setDrafts] = useState<Record<Template, Draft>>(() => ({ Residential: makeDraft('Residential'), Collective: makeDraft('Collective'), Hosted: makeDraft('Hosted') }))
  const [step, setStep] = useState(0)
  const [completedByTemplate, setCompleted] = useState<Record<Template, number[]>>({ Residential: [], Collective: [], Hosted: [] })
  const [view, setView] = useState<'form' | 'co' | 'handoff' | 'submitted' | 'paused'>('form')
  const [handoffBack, setHandoffBack] = useState<'form' | 'co' | 'submitted' | 'paused'>('form')
  const [snapshot, setSnapshot] = useState<{ reference: string; data: Draft } | null>(null)
  const [modal, setModal] = useState<'help' | 'save' | 'applicant-count'>('help')
  const [pendingCount, setPendingCount] = useState(1)
  const [coId, setCoId] = useState('alex')
  const [category, setCategory] = useState(categories[0])
  const [message, setMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const stage = useRef<HTMLHeadingElement>(null)
  const t = templates[template]
  const draft = drafts[template]
  const values = draft.values
  const residential = template === 'Residential'
  const completed = completedByTemplate[template]
  const co = draft.co.find(item => item.id === coId) ?? draft.co[0]
  const steps = residential ? applicationSteps : applicationSteps.filter(item => item.id !== 'pets')
  const currentStep = steps[step]
  const isReview = currentStep.id === 'review'

  function updateDraft(change: (previous: Draft) => Draft, key = template) {
    setDrafts(prev => ({ ...prev, [key]: change(prev[key]) }))
  }
  function chooseStep(n: number) {
    setStep(n)
    setMessage('')
    requestAnimationFrame(() => stage.current?.focus())
  }
  function chooseView(next: typeof view) {
    setView(next)
    setMessage('')
    requestAnimationFrame(() => title.current?.focus())
  }
  function previewHandoff() {
    if (view === 'handoff') chooseView(handoffBack)
    else { setHandoffBack(view); chooseView('handoff') }
  }
  function openModal(next: typeof modal) {
    setModal(next)
    requestAnimationFrame(() => {
      if (dialog.current && !dialog.current.open) dialog.current.showModal()
    })
  }
  function markIncomplete(...indexes: number[]) {
    setCompleted(prev => ({ ...prev, [template]: prev[template].filter(n => !indexes.includes(n)) }))
  }
  function applyApplicantCount(count: number) {
    updateDraft(data => ({
      ...data, applicantCount: count,
      co: Array.from({ length: count - 1 }, (_, i) => data.co[i] ?? { ...emptyExtras, ...emptyIncome, ...emptyReferences, id: `co-${i + 1}`, name: '', email: '', complete: false, history: [emptyResidence(`co-${i + 1}-current`)] }),
    }))
    markIncomplete(0, ...['pets', 'rental', 'income', 'references'].map(id => steps.findIndex(item => item.id === id)))
    setMessage('')
  }
  function chooseApplicantCount(count: number) {
    if (draft.co.slice(count - 1).some(hasApplicantDetails)) {
      setPendingCount(count)
      openModal('applicant-count')
    } else {
      applyApplicantCount(count)
    }
  }
  function updateCoApplicant(id: string, change: Partial<CoApplicant>) {
    updateDraft(data => ({ ...data, co: data.co.map(item => item.id === id ? { ...item, ...change, complete: false } : item) }))
    if ('name' in change || 'email' in change) markIncomplete(0)
    if ('pets' in change || 'petDetails' in change || 'vehicles' in change || 'parksVehicle' in change) markIncomplete(steps.findIndex(item => item.id === 'pets'))
    if ('history' in change) markIncomplete(steps.findIndex(item => item.id === 'rental'))
    if (Object.keys(change).some(key => key in emptyIncome)) markIncomplete(steps.findIndex(item => item.id === 'income'))
    if (Object.keys(change).some(key => key in emptyReferences)) markIncomplete(steps.findIndex(item => item.id === 'references'))
  }
  function simulateDocument(blocked: boolean) {
    const id = crypto.randomUUID()
    const name = blocked ? 'Blocked_Test_Sample.pdf' : `Sample_${category.replaceAll(' ', '_')}.pdf`
    updateDraft(data => ({ ...data, docs: [...data.docs, { id, name, category, status: 'Simulating scan' }] }))
    window.setTimeout(() => updateDraft(data => ({ ...data, docs: data.docs.map(doc => doc.id === id ? { ...doc, status: blocked ? 'Blocked sample' : 'Clean sample' } : doc) })), 900)
  }
  function handleAdvance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if ((isReview || currentStep.id === 'pets') && residential && ![values, ...draft.co].every(validVehicles)) {
      if (isReview) chooseStep(steps.findIndex(item => item.id === 'pets'))
      setMessage('Enter the rego number, make, model and a valid four-digit year for each vehicle you plan to park at the property.')
      return
    }
    if (isReview || currentStep.id === 'rental') {
      const incompleteHistory = [
        { label: 'Primary applicant', history: draft.history },
        ...draft.co.map((item, i) => ({ label: applicantLabel(item.name, i), history: item.history })),
      ].find(item => historyIssue(item.history))
      if (incompleteHistory) {
        if (isReview) chooseStep(steps.findIndex(item => item.id === 'rental'))
        setMessage(`${incompleteHistory.label}: ${historyIssue(incompleteHistory.history)}`)
        return
      }
    }
    if (isReview || currentStep.id === 'income') {
      const incomplete = [values, ...draft.co].findIndex(item => !validIncome(item))
      if (incomplete >= 0) {
        if (isReview) chooseStep(steps.findIndex(item => item.id === 'income'))
        setMessage(`Complete the required employment and income details for ${incomplete === 0 ? 'the primary applicant' : applicantLabel(draft.co[incomplete - 1].name, incomplete - 1)}.`)
        return
      }
    }
    if (isReview) {
      if (draft.declarations.some(value => !value)) { setMessage('Please check all four declarations before submitting the demo.'); return }
      if (draft.docs.some(doc => doc.status !== 'Clean sample')) { setMessage('Wait for the simulated scan to finish and remove any blocked samples.'); return }
      if (!draft.co.every(validApplicantContact)) { chooseStep(0); setMessage('Enter a name and valid email address for each co-applicant before submitting.'); return }
      const requiredFields = {
        applicants: [values.first, values.last, values.phone],
        preferences: [values.move],
      }
      const incomplete = steps.findIndex(({ id }) => id in requiredFields && requiredFields[id as keyof typeof requiredFields].some(value => !value.trim()))
      if (incomplete >= 0) { chooseStep(incomplete); setMessage('Complete the required fields before submitting the demo.'); return }
      setCompleted(prev => ({ ...prev, [template]: steps.map((_, i) => i) }))
      setSnapshot({ reference: `DEMO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`, data: structuredClone(draft) })
      chooseView('submitted')
    } else {
      if (currentStep.id !== 'applicants' || draft.co.every(validApplicantContact)) {
        setCompleted(prev => ({ ...prev, [template]: [...new Set([...prev[template], step])] }))
      }
      chooseStep(step + 1)
    }
  }

  const fields = (specs: FieldSpec[]) => <div className={grid}>{specs.map(({ name, ...spec }) => <Field key={name} {...spec} value={values[name]} update={value => {
    updateDraft(data => ({ ...data, values: { ...data.values, [name]: value } }))
    if (completed.includes(step)) markIncomplete(step)
  }} />)}</div>

  function renderStage(): ReactNode {
    switch (currentStep.id) {
      case 'applicants': return <>
        <div className={`${note} ${grid} items-end`}>
          <Field label="How many applicants will there be?" value={String(draft.applicantCount)} update={value => chooseApplicantCount(Number(value))} items={Array.from({ length: residential ? maxApplicants : 1 }, (_, i) => String(i + 1))} />
          <p>{residential ? 'Include yourself in the total. One section will appear for each additional applicant.' : 'This room is for one occupant. Co-applicants cannot be added.'}</p>
        </div>
        <section className="space-y-4">
          <h3 className="text-lg font-[650] tracking-tight">Primary applicant</h3>
          <p className={note}><strong>Primary contact:</strong> The primary applicant will be the one contacted about this rental application. This prototype does not send messages.</p>
          {fields([
            { name: 'first', label: 'First name', required: true }, { name: 'last', label: 'Last name', required: true },
            { name: 'email', label: 'Example email address', type: 'email', readOnly: true }, { name: 'phone', label: 'Mobile phone', type: 'tel', required: true },
          ])}
        </section>
        {draft.co.length > 0 && (
          <section className="space-y-4 border-t border-line pt-5">
            <div><h3 className="text-lg font-[650] tracking-tight">Co-applicants</h3><p className="mt-1 text-sm leading-relaxed text-copy">Enter a name and email for each person before submitting.</p></div>
            {draft.co.map((item, i) => <fieldset key={item.id} className="min-w-0 rounded-panel border border-line bg-stone p-4">
              <legend className="px-1 text-sm font-[700]">Co-applicant {i + 1}</legend>
              <div className={grid}>
                <Field label="Full name" value={item.name} update={name => updateCoApplicant(item.id, { name })} />
                <Field label="Email address" type="email" value={item.email} update={email => updateCoApplicant(item.id, { email })} />
              </div>
              {validApplicantContact(item) && <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-[650] text-link">{item.complete ? 'Declaration complete' : 'Awaiting declaration'}</span>
                <Button variant="quiet" aria-label={`Preview ${applicantLabel(item.name, i)}`} onClick={() => { setCoId(item.id); chooseView('co') }}>Preview</Button>
              </div>}
            </fieldset>)}
          </section>
        )}
      </>
      case 'pets': return <>
        <PetsAndVehicles label="Primary applicant" applicant={values} update={changes => {
          updateDraft(data => ({ ...data, values: { ...data.values, ...changes } }))
          markIncomplete(step)
        }} />
        {draft.co.map((item, i) => <PetsAndVehicles key={item.id} label={applicantLabel(item.name, i)} applicant={item} update={changes => updateCoApplicant(item.id, changes)} />)}
      </>
      case 'preferences': return fields([
            { name: 'move', label: 'Preferred move-in date', type: 'date', required: true }, { name: 'term', label: 'Preferred term', items: ['12 months', '6 months', 'Month-to-Month'] },
            { name: 'inspection', label: `Have you inspected the ${residential ? 'property' : 'room'}?`, items: ['Yes — Attended an open home', 'Yes — Attended a private viewing', 'No — Viewed a video walkthrough', 'No — I’d like to request a viewing'], wide: true },
      ])
      case 'rental': return <>
        <p className={note}><strong>History needed from {dateDisplay(new Date(`${historyStart()}T12:00`))} to today.</strong> Start with the current address and add previous residences as needed.</p>
        <RentalHistory label="Primary applicant" history={draft.history} update={history => {
          updateDraft(data => ({ ...data, history }))
          markIncomplete(step)
          setMessage('')
        }} />
        {draft.co.map((item, i) => <RentalHistory key={item.id} label={applicantLabel(item.name, i)} history={item.history} update={history => {
          updateCoApplicant(item.id, { history })
          setMessage('')
        }} />)}
      </>
      case 'income': return <>
        <ApplicantIncome label="Primary applicant" applicant={values} weeklyIncomeLabel={residential ? 'Net weekly income' : undefined} update={changes => {
          updateDraft(data => ({ ...data, values: { ...data.values, ...changes } }))
          markIncomplete(step)
          setMessage('')
        }} />
        {draft.co.map((item, i) => <ApplicantIncome key={item.id} label={applicantLabel(item.name, i)} applicant={item} weeklyIncomeLabel={item.id === 'alex' ? 'Net weekly income' : undefined} update={changes => {
          updateCoApplicant(item.id, changes)
          setMessage('')
        }} />)}
      </>
      case 'references': return <>
        <ApplicantReferences label="Primary applicant" applicant={values} update={changes => {
          updateDraft(data => ({ ...data, values: { ...data.values, ...changes } }))
          markIncomplete(step)
        }} />
        {draft.co.map((item, i) => <ApplicantReferences key={item.id} label={applicantLabel(item.name, i)} applicant={item} update={changes => updateCoApplicant(item.id, changes)} />)}
        {!residential && <section className="space-y-4 border-t border-line pt-5"><h3 className="text-lg font-[650]">Shared living expectations</h3>{fields([
          { name: 'routine', label: 'Typical daily routine', wide: true }, { name: 'cleaning', label: 'Shared kitchen & common areas', type: 'textarea', wide: true }, { name: 'quiet', label: 'Quiet hours agreement' }, { name: 'smoking', label: 'Smoking / vaping', items: ['Non-smoker', 'Outdoor only'] },
        ])}</section>}
      </>
      case 'documents': return <>
        <div className="space-y-4 rounded-panel border border-dashed border-teal bg-stone p-4 sm:p-5">
          <Field label="Document category" value={category} update={setCategory} items={categories} />
          <div className="flex flex-wrap gap-2"><Button variant="dark" onClick={() => simulateDocument(false)}><Icon name="plus" /> Add clean sample</Button><Button onClick={() => simulateDocument(true)}>Test blocked sample</Button></div>
        </div>
        <ul className="space-y-2" aria-live="polite">{draft.docs.map(doc => <li className={`${card} flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm`} key={doc.id}>
          <div className="flex min-w-0 items-center gap-2"><Icon name="file" className="size-5 text-teal" /><div className="min-w-0 break-words"><strong>{doc.name}</strong><div className="text-copy">{doc.category}</div></div></div>
          <div className="flex flex-wrap items-center gap-2"><span className={`rounded-panel px-2 py-1 text-xs font-[700] ${doc.status === 'Blocked sample' ? 'bg-red-50 text-red-800' : 'bg-sage text-link'}`}>{doc.status}</span><Button variant="quiet" aria-label={`Remove ${doc.name}`} onClick={() => updateDraft(data => ({ ...data, docs: data.docs.filter(item => item.id !== doc.id) }))}>Remove</Button></div>
        </li>)}</ul>
        {!draft.docs.length && <p className="text-sm text-copy">No sample documents added.</p>}
      </>
      default: return <>
        <Summary draft={draft} template={template} />
        <div className="space-y-3">{declarations.map(([label, detail], i) => <label key={label} className="flex cursor-pointer items-start gap-3 rounded-panel border border-line p-3.5 text-sm leading-relaxed hover:bg-stone">
          <input type="checkbox" className="mt-1 size-4 shrink-0 accent-teal" checked={draft.declarations[i]} onChange={e => updateDraft(data => ({ ...data, declarations: data.declarations.map((value, index) => index === i ? e.target.checked : value) }))} />
          <span><strong className="block">{label}</strong><span className="text-copy">{detail}</span></span>
        </label>)}</div>
      </>
    }
  }

  const pageTitles = { form: 'Rental application', co: 'Co-applicant details', handoff: 'Application handoff', submitted: 'Application snapshot', paused: 'Application paused' }
  return <div className="flex min-h-screen flex-col">
    <header className="bg-deep text-white [--ring:var(--color-focus-dark)] print:hidden">
      <div className={`${shell} flex min-h-[76px] flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3`}>
        <div className="flex items-center gap-5"><Wordmark /><span className="hidden border-l border-white/25 pl-5 text-sm font-medium text-paper sm:block">Rental Application Portal</span></div>
        <div className="flex flex-wrap items-center gap-1 sm:gap-3">
          <Button variant="inverse" onClick={() => openModal('help')}><Icon name="help" /> Need help?</Button>
          <Button variant="gold" onClick={() => openModal('save')}><Icon name="bookmark" /> Save &amp; resume</Button>
        </div>
      </div>
    </header>

    <div className="border-b border-line bg-white print:hidden" />

    <main className={`${shell} flex-1 pb-14 print:p-0`}>
      <div className="pb-7 pt-6 sm:pb-8 sm:pt-7 print:hidden">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`${eyebrow} mb-2 text-link`}>{view === 'form' ? `${t.label} application` : 'Application preview'}</p>
            <h1 ref={title} tabIndex={-1} className="text-[clamp(2.4rem,4.1vw,4rem)] leading-[1.08] font-[650] tracking-[-.045em]">{pageTitles[view]}</h1>
            <p className="mt-2.5 text-base leading-relaxed text-copy">{view === 'form' ? `Complete your details and review your application in ${steps.length} steps.` : view === 'co' ? `Applying with ${values.first} ${values.last} for the sample property.` : 'Explore this part of the rental application using example data.'}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-panel border border-line bg-white px-3 py-2 text-sm font-[650] text-link"><span className="size-2 rounded-full bg-teal" /> {view === 'submitted' ? 'Demo submitted' : 'Session-only preview'}</span>
        </div>
      </div>

      {view === 'form' && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2.18fr)_minmax(0,1fr)] lg:gap-7">
        <div className="min-w-0 space-y-5">
          <Stepper steps={steps} step={step} select={chooseStep} completed={completed} />
          <form className={`${card} p-5 sm:p-8`} onSubmit={handleAdvance}>
            <div className="mb-5 border-b border-line pb-5">
              <div className="mb-3 flex items-center gap-2 text-link"><Icon name={currentStep.icon} className="size-4" /><span className={eyebrow}>Step {String(step + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span></div>
              <h2 ref={stage} tabIndex={-1} className="text-[clamp(1.65rem,2.45vw,2.35rem)] leading-[1.16] font-[650] tracking-[-.035em]">{!residential && currentStep.id === 'references' ? 'References & household compatibility' : currentStep.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-copy">{currentStep.description}</p>
            </div>
            <div className="space-y-6">{renderStage()}</div>
            {message && <p role="status" className={`${note} mt-5`}>{message}</p>}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              {step > 0 ? <Button onClick={() => chooseStep(step - 1)}><Icon name="back" /> Back</Button> : <span className="text-sm text-copy">Draft ID: DRF-9041</span>}
              <Button type="submit" variant="dark">{isReview ? 'Submit demo application' : 'Save & continue'}<Icon name={isReview ? 'check' : 'arrow'} /></Button>
            </div>
          </form>
        </div>
        <aside className="min-w-0 space-y-5"><PropertyCard template={template} /></aside>
      </div>}

      {view === 'co' && <div className={`${card} max-w-3xl space-y-5 p-5 sm:p-8`}>
        <p className={note}><strong>Co-applicant preview:</strong> Employment and income details are shared with this applicant’s section in the form. This prototype does not enforce access controls.</p>
        {co ? <>
          <h2 className="text-2xl font-[650] tracking-tight">Your individual applicant section</h2>
          {draft.co.length > 1 && <label className="block text-sm font-[650]"><span className="mb-1.5 block">Demo participant</span><select value={co.id} className={`${control.replace(' read-only:bg-stone', '')} font-normal`} onChange={e => setCoId(e.target.value)}>{draft.co.map((item, i) => <option key={item.id} value={item.id}>{applicantLabel(item.name, i)}</option>)}</select></label>}
          <div className={grid}>{([
            ['name', 'Full name', 'text'], ['email', 'Example email', 'email'],
          ] as const).map(([key, label, type]) => <Field key={key} label={label} type={type} value={co[key]} readOnly={key === 'email'} update={value => updateCoApplicant(co.id, { [key]: value })} />)}</div>
          <ApplicantIncome label="Employment and income" applicant={co} update={changes => updateCoApplicant(co.id, changes)} />
          <p className={note}><strong>Example documents:</strong> {co.id === 'alex' ? 'Sample identification and payslips' : 'No sample documents'}</p>
          <Button variant="dark" onClick={() => { updateDraft(data => ({ ...data, co: data.co.map(item => item.id === co.id ? { ...item, complete: true } : item) })); setMessage('Demo declaration confirmed for this session.') }}>Confirm my declaration</Button>
          {message && <p role="status" className={note}>{message}</p>}
        </> : <p className="text-sm text-copy">No co-applicants yet. Increase the applicant count in the primary application to add one.</p>}
        <Button onClick={() => chooseView('form')}><Icon name="back" /> Return to primary application</Button>
      </div>}

      {view === 'handoff' && <article className={`${card} max-w-4xl space-y-6 p-5 sm:p-9 print:max-w-none print:border-0`}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
          <div><p className={`${eyebrow} text-link`}>ProInspect Property Services</p><h2 className="mt-2 text-3xl font-[650] tracking-tight print:text-ink">Application summary</h2><p className="mt-2 text-sm text-copy">{snapshot?.reference ?? 'Draft preview'} · {t.id} · {t.label}</p></div>
          <Button onClick={() => window.print()} className="print:hidden"><Icon name="file" /> Print / save PDF</Button>
        </div>
        <p className={note}><strong>ILLUSTRATIVE EXAMPLE</strong> — not an issued report or approved statutory form.</p>
        <Summary template={template} draft={snapshot?.data ?? draft} extended />
        {!residential && <section className="space-y-1 text-sm leading-relaxed"><h3 className="mb-2 text-lg font-[650]">Shared living expectations</h3>{(['routine', 'cleaning', 'quiet', 'smoking'] as const).map(key => <p className="break-words" key={key}>{(snapshot?.data ?? draft).values[key]}</p>)}</section>}
        <section><h3 className="text-lg font-[650]">Clean sample documents</h3><ul className="mt-3 space-y-2">{(snapshot?.data ?? draft).docs.filter(doc => doc.status === 'Clean sample').map(doc => <li key={doc.id} className="flex items-center gap-2 break-all text-sm"><Icon name="file" className="size-4 text-teal" />{doc.name}</li>)}</ul></section>
        <p className={note}><strong>Decision authority:</strong> {t.decision}. No suitability score has been calculated and no documents have been shared.</p>
      </article>}

      {view === 'submitted' && <section className={`${card} max-w-3xl space-y-5 p-5 sm:p-8`}>
        <div className="flex size-11 items-center justify-center rounded-panel bg-sage text-link"><Icon name="check" className="size-6" /></div>
        <h2 className="text-2xl font-[650] tracking-tight">Demo application submitted</h2>
        <p className="text-sm leading-relaxed text-copy">Snapshot {snapshot?.reference} was created in this session. Nothing was sent to ProInspect, and this does not reserve a property.</p>
        {snapshot && <Summary draft={snapshot.data} template={template} />}
        <div className="flex flex-wrap gap-2"><Button variant="dark" onClick={previewHandoff}>View handoff preview <Icon name="arrow" /></Button><Button onClick={() => { setSnapshot(null); setStep(0); chooseView('form') }}>Return to form</Button></div>
      </section>}

      {view === 'paused' && <section className={`${card} max-w-3xl space-y-4 p-5 sm:p-8`}><h2 className="text-2xl font-[650] tracking-tight">Your draft is still open</h2><p className="text-sm leading-relaxed text-copy">You can pick up where you left off while this page stays open. Refreshing or closing the page clears your changes.</p><Button variant="dark" onClick={() => chooseView('form')}>Resume application <Icon name="arrow" /></Button></section>}
    </main>

    <footer className="bg-deep text-white [--ring:var(--color-focus-dark)] print:hidden"><div className={`${shell} flex flex-wrap items-center justify-between gap-x-6 gap-y-4 py-6`}><Wordmark /><p className="text-sm text-paper">ProInspect rental application · Demonstration only</p><Button variant="inverse" onClick={() => openModal('help')}><Icon name="help" /> Application help</Button></div></footer>

    <dialog ref={dialog} aria-labelledby="dialog-heading" className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-panel border border-line bg-white p-5 text-ink backdrop:bg-deep/70 sm:p-7" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close() }}>
      {modal === 'applicant-count' ? <>
        <h2 id="dialog-heading" className="text-2xl font-[650] tracking-tight">Reduce the applicant count?</h2>
        <p className="mt-4 text-sm leading-relaxed text-copy">This will remove the following co-applicants and their draft details: {draft.co.slice(pendingCount - 1).map((item, i) => applicantLabel(item.name, pendingCount - 1 + i)).join(', ')}.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button onClick={() => dialog.current?.close()}>Keep current count</Button>
          <Button variant="dark" onClick={() => { applyApplicantCount(pendingCount); dialog.current?.close() }}>Reduce applicant count</Button>
        </div>
      </> : <>
      <div className="flex items-start justify-between gap-3"><div><p className={`${eyebrow} text-link`}>Application portal</p><h2 id="dialog-heading" className="mt-2 text-2xl font-[650] tracking-tight">{modal === 'help' ? 'Accessible application help' : 'Save & resume later'}</h2></div><Button variant="quiet" aria-label="Close dialog" onClick={() => dialog.current?.close()}><Icon name="close" /></Button></div>
      <p className="mt-4 text-sm leading-relaxed text-copy">{modal === 'help' ? 'If you need an accessible or non-digital way to apply, ask the person or agency who shared the listing about assisted intake. This preview is not a live support service.' : 'Your edits are retained only while this page stays open. No resume link is generated and nothing is encrypted, stored, or sent by this prototype.'}</p>
      <p className={`${note} mt-4`}>Sample property reference: <strong>{t.id}</strong></p>
      <div className="mt-5 flex flex-wrap justify-end gap-2"><Button onClick={() => dialog.current?.close()}>{modal === 'help' ? 'Close' : 'Keep editing'}</Button>{modal === 'save' && <Button variant="dark" onClick={() => { dialog.current?.close(); chooseView('paused') }}>Pause application</Button>}</div>
      </>}
    </dialog>
  </div>
}

export default App
