export const inBand = (value, band) => Number.isFinite(value) && value >= band[0] && value <= band[1];
export const ageMinutes = (record, clock) => (Date.parse(clock) - Date.parse(record.at)) / 60000;
export const fresh = (record, scenario) => Boolean(record && scenario.records.maxAge && ageMinutes(record, scenario.clock) >= 0 && ageMinutes(record, scenario.clock) <= scenario.records.maxAge.value);
export function peakFlow(schedule) {
  const points = [...new Set(schedule.flatMap(item => [item.start, item.end]))];
  return Math.max(0, ...points.map(point => schedule.filter(item => item.start <= point && point < item.end).reduce((sum, item) => sum + item.flow, 0)));
}
export function checkTrace(trace, records) {
  if (!trace?.length) return [{label:'Response trace',pass:false,detail:'Missing simulated response data.'}];
  return [ ['Temperature', 'temp', 'tempBand','°C'], ['Humidity','humidity','humidityBand','% RH'], ['Substrate','moisture','moistureBand','%'] ].map(([label,key,limit,unit]) => {
    const failed = trace.find(point => !inBand(point[key], records[limit].value));
    return {label,pass:!failed,detail:failed ? `At +${failed.minute} min: ${failed[key]} ${unit}; target ${records[limit].value.join('–')} ${unit}.` : `Every supplied time point is within ${records[limit].value.join('–')} ${unit}.`};
  });
}
export function evaluatePlan(scenario, plan) {
  const r = scenario.records;
  const required=['temp','humidity','moisture','maxAge','supply','irrigationVolume','irrigationWindow','equipment','coolingLimit','tempBand','humidityBand','moistureBand','alarmTemp'];
  const missing=required.filter(key=>r[key]?.value===undefined||r[key]?.value===null);
  if(missing.length)return {id:plan.id,eligible:false,peak:null,dose:null,checks:[{label:'Required inputs',pass:false,detail:`Missing: ${missing.join(', ')}.`}]};
  const peak = peakFlow(plan.schedule);
  const dose = plan.schedule.filter(item=>item.kind==='irrigation').reduce((sum,item)=>sum+(item.end-item.start)*item.flow,0);
  const [start,end] = r.irrigationWindow.value;
  const missingEquipment = plan.equipment.filter(item=>!r.equipment.value.includes(item));
  const checks = [
    {label:'Current evidence',pass:['temp','humidity','moisture'].every(key=>fresh(r[key],scenario)),detail:'Current climate and substrate inputs must be present and fresh.'},
    {label:'Starting-state match',pass:['temp','humidity','moisture'].every(key=>plan.trace?.[0]?.[key]===r[key].value),detail:'The authored response must start from the current scenario measurements.'},
    {label:'Emergency override',pass:r.temp.value<r.alarmTemp.value,detail:'A current temperature emergency requires escalation, not routine plan approval.'},
    {label:'Peak shared flow',pass:peak<=r.supply.value,detail:`${peak} L/min at peak; ${r.supply.value} L/min available.`},
    {label:'Irrigation dose',pass:dose===r.irrigationVolume.value,detail:`${dose} L delivered; ${r.irrigationVolume.value} L required.`},
    {label:'Irrigation timing',pass:plan.schedule.filter(item=>item.kind==='irrigation').every(item=>item.start>=start&&item.end<=end),detail:`Delivery must fall within +${start} to +${end} min.`},
    {label:'Equipment',pass:missingEquipment.length===0&&plan.schedule.filter(item=>item.kind==='cooling').every(item=>item.flow<=r.coolingLimit.value),detail:missingEquipment.length?`Unavailable: ${missingEquipment.join(', ')}.`:`Available cooling limit: ${r.coolingLimit.value} L/min.`},
    ...checkTrace(plan.trace,r),
  ];
  return {id:plan.id,eligible:checks.every(check=>check.pass),peak,dose,checks};
}
export function evaluateScenario(scenario) {
  const r=scenario.records;
  const alarm = r.alarmTemp&&fresh(r.temp,scenario)&&r.temp.value>=r.alarmTemp.value
    ? {id:`AL-${scenario.zone}-1300`,level:'Emergency',reason:`${r.temp.value}°C is at or above the fictional ${r.alarmTemp.value}°C emergency threshold.`,routes:['Farm manager console','On-duty operator','Maintenance response queue']} : null;
  if (scenario.id==='heat') {
    const plans=scenario.plans.map(plan=>evaluatePlan(scenario,plan));
    const eligible=plans.find(plan=>plan.eligible);
    return {alarm,plans,status:eligible?'plan-ready':'blocked',recommendation:eligible?'Review the coordinated shade, ventilation and timed-irrigation plan. It passes the supplied demo constraints; approve the simulation, then inspect the separate follow-up readings.':'Do not authorize a plan. The supplied evidence or candidate traces do not meet the demo constraints; request operator review.'};
  }
  if (scenario.id==='dryness') {
    const verified=Boolean(r.agreement&&fresh(r.sensorB,scenario)&&fresh(r.sample,scenario)&&Math.abs(r.sensorB.value-r.sample.value)<=r.agreement.value);
    const corroborated=Boolean(r.scaleBand&&r.delivered&&r.scheduledDose&&r.deliveryMaxAge&&fresh(r.scale,scenario)&&inBand(r.scale.value,r.scaleBand.value)&&ageMinutes(r.delivered,scenario.clock)>=0&&ageMinutes(r.delivered,scenario.clock)<=r.deliveryMaxAge.value&&r.delivered.value===r.scheduledDose.value);
    const adequate=Boolean(!alarm&&verified&&corroborated&&r.moistureBand&&inBand(r.sensorB.value,r.moistureBand.value)&&inBand(r.sample.value,r.moistureBand.value));
    return {alarm,status:adequate?'evidence-resolved':'evidence-hold',verified,corroborated,adequate,
      recommendation:adequate?'Do not add an unscheduled irrigation dose. Retain the existing schedule under the supplied protocol, exclude sensor A from override decisions pending inspection, and arrange a sensor check. The fresh paired evidence supports adequate moisture; it does not establish the cause of the discrepancy.':'Hold the proposed extra-irrigation override. Request a fresh paired substrate measurement and sensor inspection. Leave existing controller safeguards in place; the current records do not justify extra watering.'};
  }
  const required=r.minIrrigation.value+r.minCooling.value, deficit=Math.max(0,required-r.supply.value);
  const infeasible=deficit>0&&r.delay.value===0&&r.buffer.value===0;
  return {alarm,status:infeasible?'no-feasible-plan':'operator-review',required,deficit,shortfallVolume:deficit*r.window.value,
    recommendation:infeasible?`No feasible plan meets the immediate ${required} L/min minimum with ${r.supply.value} L/min available. Escalate to the farm manager and maintenance team now. Follow the farm's pre-approved emergency procedure and assess authorized additional supply or restoration of alternative cooling. Do not silently reduce either minimum or bypass the weather interlock.`:'Request operator reassessment of the changed capacity inputs before authorizing any action.'};
}
export function createSession(id='heat') {return {caseId:id,checked:false,step:0,analysis:false,selected:null,approved:false,feedback:false,acknowledged:false};}
export function transition(state, action, scenario) {
  const result=evaluateScenario(scenario);
  switch(action.type) {
    case 'RESET':return createSession(state.caseId);
    case 'CHANGE_CASE':return createSession(action.id);
    case 'CHECK_EVIDENCE':return state.caseId==='dryness'?{...createSession('dryness'),checked:true}:state;
    case 'ANALYZE':return {...state,analysis:true,step:1,selected:null,approved:false,feedback:false};
    case 'REVIEW':return state.analysis?{...state,step:2}:state;
    case 'SELECT':return state.step===2&&result.plans?.find(plan=>plan.id===action.id&&plan.eligible)?{...state,selected:action.id,approved:false,feedback:false}:state;
    case 'APPROVE':return state.analysis&&state.step===2&&result.plans?.find(plan=>plan.id===state.selected&&plan.eligible)?{...state,approved:true,step:3}:state;
    case 'FEEDBACK':return state.approved?{...state,feedback:true}:state;
    case 'ACKNOWLEDGE':return result.alarm?{...state,acknowledged:true}:state;
    default:return state;
  }
}
