import {useState} from 'react';
import {Link} from 'react-router';
import {aud,websitePrice,websiteIncome,WEBSITE_PLAN_IDS,WEBSITE_PLANS,WEBSITE_PLAN_SCOPE,WEBSITE_PLAN_EXCLUSIONS,WEBSITE_INCLUSIONS,type WebsitePlanId} from '../../../../packages/marketing/website-plans';
export function PlanPrice({id}:{id:WebsitePlanId}){
 const plan=WEBSITE_PLANS[id];
 return <><p className="pi-plan-price">{plan.base ? aud(Math.round(plan.base*1.1)) : aud(Math.round(plan.room*1.1))}/<wbr/>{plan.base ? 'property' : 'room'}{id==='co-living' && <> + {aud(Math.round(plan.room*1.1))}/<wbr/>room</>} <span> / month incl. GST</span></p><p>{plan.base?aud(plan.base)+'/property':aud(plan.room)+'/room'}{id==='co-living'?' + '+aud(plan.room)+'/room':''} excluding GST.</p></>;
}
export function WebsitePlanCards(){return <div className="pi-website-plan-grid">{WEBSITE_PLAN_IDS.map(id=><article key={id} className="pi-plan-card"><p className="eyebrow">{WEBSITE_PLANS[id].audience}</p><h3>{WEBSITE_PLANS[id].name}</h3><PlanPrice id={id}/><p>{WEBSITE_PLANS[id].summary}</p><Link className="button secondary" to={'/subscriptions/'+id}>View {WEBSITE_PLANS[id].name} plan</Link></article>)}</div>;}
export function WebsiteInclusions({id}:{id?:WebsitePlanId}){
 const idx=id?WEBSITE_PLAN_IDS.indexOf(id)+1:0;
 const columns=id?[id]:WEBSITE_PLAN_IDS;
 return <div className="pi-plan-comparison">
  <p className="pi-comparison-hint">{id?'Included activities are subject to the agreed scope.':'On small screens, scroll the comparison sideways. The first column identifies each service.'}</p>
  <div className="pi-website-table-wrap" tabIndex={0} role="region" aria-label={id?WEBSITE_PLANS[id].name+' service inclusions':'Service inclusions comparison'}>
   <table className={'pi-co-living-table pi-website-table'+(id?' pi-single-plan-table':' pi-all-plans-table')}>
    <caption>{id?WEBSITE_PLANS[id].name+' service inclusions':'Compare service inclusions across all three plans'}</caption>
    <thead><tr><th scope="col">Service</th>{columns.map(k=><th key={k} scope="col">{WEBSITE_PLANS[k].name}</th>)}</tr></thead>
    {WEBSITE_INCLUSIONS.map(g=><tbody key={g.group}><tr className="pi-website-group"><th colSpan={id?2:4} scope="rowgroup">{g.group}</th></tr>{g.rows.map(r=><tr key={r[0]}><th scope="row">{r[0]}</th>{(idx?[r[idx]]:r.slice(1)).map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody>)}
   </table>
  </div>
 </div>;
}
const clampInt = (s: string, min: number, max: number, fallback = min) => {
  const trimmed = s.trim();
  if (trimmed === '') return fallback;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(parsed)));
};
const clampMoney = (s: string, min = 0, max = 1000000, fallback = min) => {
  const trimmed = s.trim();
  if (trimmed === '') return fallback;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};
export function WebsitePriceCalculator({ initial = 'co-living' }: { initial?: WebsitePlanId }) {
  const [id, setId] = useState<WebsitePlanId>(initial);
  const [roomsRaw, setRoomsRaw] = useState(String(initial === 'co-living' ? 4 : 1));
  const rooms = clampInt(roomsRaw, 1, 100, 1);
  const p = websitePrice(id, id === 'residential-outsourced' ? 0 : rooms);
  return (
    <div className="pi-co-living-calculator">
      <div className="pi-co-living-inputs">
        <label>
          Subscription
          <select
            name="subscription"
            aria-label="Subscription"
            value={id}
            onChange={(e) => {
              const next = e.target.value as WebsitePlanId;
              setId(next);
              setRoomsRaw(String(next === 'co-living' ? 4 : 1));
            }}
          >
            {WEBSITE_PLAN_IDS.map((k) => (
              <option key={k} value={k}>
                {WEBSITE_PLANS[k].name}
              </option>
            ))}
          </select>
        </label>
        {id !== 'residential-outsourced' && (
          <label>
            Managed bedrooms
            <input
              type="number"
              min={1}
              max={100}
              value={roomsRaw}
              onChange={(e) => setRoomsRaw(e.target.value)}
              onBlur={() => setRoomsRaw(String(clampInt(roomsRaw, 1, 100, 1)))}
            />
          </label>
        )}
        <p>Weekly prices are equivalents; monthly billing is proposed. Amounts include GST unless shown otherwise.</p>
      </div>
      <div className="pi-co-living-results pi-price-results" aria-live="polite">
        <div className="pi-monthly-total">
          <span>Monthly subscription including GST</span>
          <strong>{aud(p.monthlyInc)}</strong>
          <small>Excluding GST: {aud(p.monthlyEx)}</small>
        </div>
        <div>
          <span>Weekly equivalent incl. GST</span>
          <strong>{aud(p.weeklyInc)}</strong>
          <small>Excluding GST: {aud(p.weeklyEx)}</small>
        </div>
        <div>
          <span>Annual incl. GST</span>
          <strong>{aud(p.annualInc)}</strong>
          <small>Excluding GST: {aud(p.annualEx)}</small>
        </div>
      </div>
    </div>
  );
}
export function WebsiteIncomeCalculator({ plan }: { plan: 'co-living' | 'roomshare' }) {
  const [roomsRaw, setRoomsRaw] = useState(String(plan === 'co-living' ? 6 : 1));
  const [rentRaw, setRentRaw] = useState(String(plan === 'co-living' ? 350 : 300));
  const [occ, setOcc] = useState(95);
  const [parkingRaw, setParkingRaw] = useState('0');
  const [costsRaw, setCostsRaw] = useState('0');
  const [utilitiesRaw, setUtilitiesRaw] = useState('0');
  const [internetRaw, setInternetRaw] = useState('0');
  const [cleaningRaw, setCleaningRaw] = useState('0');
  const [setupRaw, setSetupRaw] = useState('0');

  const rooms = clampInt(roomsRaw, 1, 100, 1);
  const rent = clampMoney(rentRaw, 0, 1000000, 0);
  const parking = clampMoney(parkingRaw, 0, 1000000, 0);
  const costs = clampMoney(costsRaw, 0, 1000000, 0);
  const utilities = clampMoney(utilitiesRaw, 0, 1000000, 0);
  const internet = clampMoney(internetRaw, 0, 1000000, 0);
  const cleaning = clampMoney(cleaningRaw, 0, 1000000, 0);
  const setup = clampMoney(setupRaw, 0, 1000000, 0);

  const p = websiteIncome({
    plan,
    rooms,
    weeklyRoomRentCents: Math.round(rent * 100),
    occupancyPercent: occ,
    parkingWeeklyCents: Math.round(parking * 100),
    weeklyOperatingCents: Math.round(costs * 100),
    annualUtilitiesCents: Math.round(utilities * 100),
    annualInternetCents: Math.round(internet * 100),
    annualCleaningCents: Math.round(cleaning * 100),
    establishmentCents: Math.round(setup * 100),
  });
  return (
    <>
      <div className="pi-co-living-calculator">
        <div className="pi-co-living-inputs">
          <label>
            Managed bedrooms
            <input
              type="number"
              min={1}
              max={100}
              value={roomsRaw}
              onChange={(e) => setRoomsRaw(e.target.value)}
              onBlur={() => setRoomsRaw(String(clampInt(roomsRaw, 1, 100, 1)))}
            />
          </label>
          <label>
            Weekly accommodation fee per room ($)
            <input
              type="number"
              min={0}
              max={1000000}
              value={rentRaw}
              onChange={(e) => setRentRaw(e.target.value)}
              onBlur={() => setRentRaw(String(clampMoney(rentRaw, 0, 1000000, 0)))}
            />
          </label>
          <label>
            Room occupancy assumption (%)
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={occ}
              onChange={(e) => setOcc(Number(e.target.value))}
            />
            <strong>{occ}%</strong>
          </label>
          {plan === 'co-living' && (
            <label>
              Parking income per week ($, assumed fully occupied)
              <input
                type="number"
                min={0}
                value={parkingRaw}
                onChange={(e) => setParkingRaw(e.target.value)}
                onBlur={() => setParkingRaw(String(clampMoney(parkingRaw, 0, 1000000, 0)))}
              />
            </label>
          )}
          <label>
            Other weekly operating expenses ($)
            <input
              type="number"
              min={0}
              value={costsRaw}
              onChange={(e) => setCostsRaw(e.target.value)}
              onBlur={() => setCostsRaw(String(clampMoney(costsRaw, 0, 1000000, 0)))}
            />
          </label>
          <label>
            Annual utilities ($)
            <input
              type="number"
              min={0}
              value={utilitiesRaw}
              onChange={(e) => setUtilitiesRaw(e.target.value)}
              onBlur={() => setUtilitiesRaw(String(clampMoney(utilitiesRaw, 0, 1000000, 0)))}
            />
          </label>
          <label>
            Annual internet ($)
            <input
              type="number"
              min={0}
              value={internetRaw}
              onChange={(e) => setInternetRaw(e.target.value)}
              onBlur={() => setInternetRaw(String(clampMoney(internetRaw, 0, 1000000, 0)))}
            />
          </label>
          <label>
            Annual cleaning ($)
            <input
              type="number"
              min={0}
              value={cleaningRaw}
              onChange={(e) => setCleaningRaw(e.target.value)}
              onBlur={() => setCleaningRaw(String(clampMoney(cleaningRaw, 0, 1000000, 0)))}
            />
          </label>
          <label>
            Initial establishment expenditure ($)
            <input
              type="number"
              min={0}
              value={setupRaw}
              onChange={(e) => setSetupRaw(e.target.value)}
              onBlur={() => setSetupRaw(String(clampMoney(setupRaw, 0, 1000000, 0)))}
            />
          </label>
        </div>
        <div className="pi-co-living-results" aria-live="polite">
          <div>
            <span>Annual accommodation income</span>
            <strong>{aud(p.grossAnnual)}</strong>
          </div>
          <div>
            <span>Annual subscription incl. GST</span>
            <strong>{aud(p.fee.annualInc)}</strong>
          </div>
          <div>
            <span>Annual entered operating expenses</span>
            <strong>{aud(p.operating)}</strong>
          </div>
          <div>
            <span>Income after selected expenses</span>
            <strong>{aud(p.afterOperating)}</strong>
          </div>
          <div>
            <span>First year after establishment</span>
            <strong>{aud(p.firstYear)}</strong>
          </div>
        </div>
      </div>
      <p className="pi-co-living-note">
        Illustrative only. Assumes 12 billed months, including vacancies, and entered costs are complete for the scenario. Does not automatically include rates, insurance, finance, tax or other expenses. No guarantee of income.
      </p>
    </>
  );
}
export function WebsitePlanDisclosure(){return <><p>{WEBSITE_PLAN_SCOPE}</p><p>{WEBSITE_PLAN_EXCLUSIONS}</p><Link to="/subscription-terms">Review subscription terms</Link></>;}
