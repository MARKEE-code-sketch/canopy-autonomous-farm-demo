import { cases, getScenario } from './scenarios.js';
import { ageMinutes, fresh, checkTrace, evaluateScenario, createSession, transition } from './scenario-engine.js';

const names = {climate:'Climate Intelligence',irrigation:'Precision Irrigation',crop:'Crop Strategy',equipment:'Equipment Assurance'};
const clockText = value => new Date(value).toLocaleTimeString('en-SG',{timeZone:'Asia/Singapore',hour:'2-digit',minute:'2-digit',hour12:false});
const valueText = record => `${Array.isArray(record.value)?record.value.join(typeof record.value[0]==='number'?'–':', '):record.value}${record.unit?' '+record.unit:''}`;
const atMinute = minute => `${String(13+Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
const reading = (label,value,note,tone='') => `<article class="key-reading ${tone}"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;

export function createOperationsRoom({dialog,openDialog,announce}) {
  const $ = selector => dialog.querySelector(selector);
  let session=createSession();
  const scenario = () => getScenario(session.caseId,session.checked);
  function act(action) { session=transition(session,action,scenario()); render(); }

  function brief(data,result) {
    const r=data.records;
    const tiles=data.id==='heat'?
      reading('Temperature now',`${r.temp.value}°C`,'Greenhouse reading')+reading('Heat ahead',`${r.forecast.value}°C`,'At 14:00 without action · demo forecast','warning')+reading('Substrate moisture',`${r.moisture.value}%`,'Target: 50–65%')+reading('Water available',`${r.supply.value} L/min`,'Shared by cooling and irrigation'):
      data.id==='dryness'?
      reading('Sensor A',`${r.sensorA.value}%`,'Fresh reading · unusually dry','warning')+reading('Sensor B',`${r.sensorB.value}%`,fresh(r.sensorB,data)?'Fresh checked reading':`${ageMinutes(r.sensorB,data.clock)} minutes old · needs recheck`,fresh(r.sensorB,data)?'':'warning')+(r.sample?reading('Independent check',`${r.sample.value}%`,'Fresh paired measurement'):reading('Temperature now',`${r.temp.value}°C`,'Within the demo target'))+reading('Last irrigation',`${r.delivered.value} L`,'Delivered at 12:50'):
      reading('Temperature now',`${r.temp.value}°C`,'Above the 32°C alarm threshold','critical')+reading('Substrate moisture',`${r.moisture.value}%`,'Below the 50% minimum','warning')+reading('Water needed',`${result.required} L/min`,'Cooling 8 + irrigation 6','critical')+reading('Water available',`${r.supply.value} L/min`,`${result.deficit} L/min short`,'critical');
    const required=data.id==='heat'?'Keep the greenhouse at 26–30°C and deliver the scheduled 60 L irrigation dose. Cooling and irrigation share a 10 L/min supply.':data.id==='dryness'?'Establish whether the crop actually needs more water. A stale reading cannot settle the question; obtain fresh, independent evidence.':`Provide ${result.required} L/min now. Both needs are immediate, and there is no usable backup water or alternative cooling. The ${r.supply.value} L/min supply cannot meet the requirement.`;
    return `<section class="case-brief" aria-label="Key readings"><div class="key-readings">${tiles}</div><div class="case-requirement"><span>WHAT IS NEEDED</span><p>${required}</p></div></section>`;
  }

  function findings(data,result) {
    const r=data.records;
    const text=data.id==='heat'?{
      climate:'Heat is approaching. Use shade and ventilation alongside cooling.',
      irrigation:'Deliver the 60 L dose first, then run cooling in a separate time window.',
      crop:'Check that temperature, humidity and moisture stay within the growing targets.',
      equipment:'Shade, vents and cooling A are available. Exclude unavailable unit B.',
    }:data.id==='dryness'?{
      climate:`Temperature is stable at ${r.temp.value}°C. No cooling change is needed.`,
      irrigation:result.adequate?`Fresh readings of ${r.sensorB.value}% and ${r.sample.value}% support adequate moisture.`:'Sensor A reports dryness, but sensor B is stale. Request fresh paired readings.',
      crop:'Check the independent bed weight and recent water delivery as supporting evidence.',
      equipment:result.adequate?'Sensor A still disagrees. Arrange inspection before using it for irrigation overrides.':'Check sensor freshness before authorizing extra watering.',
    }:{
      climate:`Cooling needs ${r.minCooling.value} L/min to meet this scenario’s immediate requirement.`,
      irrigation:`The crop also needs ${r.minIrrigation.value} L/min now. Irrigation cannot be delayed.`,
      crop:'Reducing either minimum would leave the crop’s stated needs unmet.',
      equipment:`Only ${r.supply.value} L/min is available. No backup water or alternative cooling can close the gap.`,
    };
    return `<div class="simple-findings">${Object.entries(names).map(([id,name],i)=>`<article class="case-finding"><span class="finding-number">0${i+1}</span><h4>${name}</h4><p>${text[id]}</p></article>`).join('')}</div>`;
  }

  function alarmPanel(result) {
    if(!result.alarm)return '';
    return `<section class="case-alarm" role="alert" aria-label="Simulated emergency alarm"><div><span class="case-overline">SIMULATED ALERT · NO NOTIFICATION SENT</span><strong>Alarm system alerted</strong><p>${result.required} L/min needed. Only ${scenario().records.supply.value} L/min available. Operator intervention required.</p></div><button type="button" id="acknowledge-alarm" ${session.acknowledged?'disabled':''}>${session.acknowledged?'Acknowledged · still unresolved':'Acknowledge demo alert'}</button></section>`;
  }

  function traceTable(trace,caption) {
    return `<div class="case-table-wrap"><table class="case-table"><caption>${caption}</caption><thead><tr><th>Time</th><th>Temperature</th><th>Humidity</th><th>Substrate</th></tr></thead><tbody>${trace.map(point=>`<tr><th>${atMinute(point.minute)}</th><td>${point.temp}°C</td><td>${point.humidity}% RH</td><td>${point.moisture}%</td></tr>`).join('')}</tbody></table></div>`;
  }

  function evidence(data,result) {
    return `<details class="case-evidence" id="case-evidence"><summary>View evidence and detailed checks</summary><p class="evidence-intro">Optional supporting records. All readings, limits and response traces are fictional.</p><div class="evidence-records">${Object.values(data.records).map(record=>`<article><strong>${record.label}</strong><span>${valueText(record)}</span><small>${record.kind} · ${clockText(record.at)} SGT · ${record.source}</small>${record.note?`<p>${record.note}</p>`:''}</article>`).join('')}</div>${data.id==='heat'&&session.analysis?`<h4>Plans checked by the agents</h4>${data.plans.map(plan=>{const check=result.plans.find(item=>item.id===plan.id);return `<details class="plan-audit"><summary>${check.eligible?'Eligible':'Rejected'}: ${plan.name}</summary><p>${plan.action}</p><ul>${check.checks.map(item=>`<li>${item.pass?'Pass':'Fail'} — ${item.label}: ${item.detail}</li>`).join('')}</ul>${traceTable(plan.trace,'Authored response · not a validated forecast')}</details>`;}).join('')}${session.feedback?traceTable(data.observations,'Separate synthetic follow-up observations'):''}`:''}${result.alarm?`<h4>Simulated alert record</h4><p>${result.alarm.id} · ${result.alarm.reason}</p><p>${result.alarm.routes.join(' · ')}: demo alert recorded. No external notification sent.</p>`:''}</details>`;
  }

  function stepContent(data,result) {
    if(session.step===0)return `<p class="room-stage-label">THE SITUATION</p><h3>${data.id==='heat'?'A hot, sunny afternoon is approaching.':data.id==='dryness'?'One sensor says the crop is too dry.':'The farm needs more water than it can supply.'}</h3><p class="room-intro">${data.id==='heat'?'Can the agents keep the crop comfortable using the available water and equipment?':data.id==='dryness'?'The agents must check the readings before adding more water.':'The agents check the available options and explain why operator help is needed.'}</p><button type="button" class="button" id="run-analysis">See how the agents respond</button>`;
    if(session.step===1)return `<p class="room-stage-label">THE AGENTS RESPOND</p><h3>${data.id==='heat'?'Coordinate the controls before the heat arrives.':data.id==='dryness'?'Check the evidence before changing irrigation.':'Check every option. Make the shortage visible.'}</h3>${findings(data,result)}<button type="button" class="button" id="review-response">See the recommendation</button>`;
    if(session.step===2){
      if(data.id==='heat'){
        const eligible=result.plans.find(plan=>plan.eligible);
        const plan=data.plans.find(plan=>plan.id===eligible?.id);
        return `<p class="room-stage-label">RECOMMENDED RESPONSE</p><h3>${plan?'Shade, ventilate and time the water delivery.':'No suitable plan is available.'}</h3><div class="case-recommendation"><p>${plan?plan.action:result.recommendation}</p>${plan?`<strong>Peak demand: ${eligible.peak} L/min · Available: ${data.records.supply.value} L/min</strong><p>The agents checked the crop targets as well as the water limit. Simply cutting cooling was rejected because it still overheated.</p>`:''}</div>${plan?'<button type="button" class="button" id="run-plan">Run recommended simulation</button><p class="demo-footnote">This approves the displayed demo plan and shows its separately prepared follow-up readings.</p>':''}`;
      }
      if(data.id==='dryness')return `<p class="room-stage-label">RECOMMENDATION</p><h3>${result.adequate?'No extra water needed. Inspect sensor A.':'Check fresh readings before adding water.'}</h3><div class="case-recommendation ${result.adequate?'':'warning'}"><p>${result.adequate?'The fresh paired readings and supporting records indicate adequate moisture. Keep the existing schedule and arrange a sensor check; the cause of the discrepancy is still unconfirmed.':'Hold extra watering. The normal reading is too old to rely on, so request fresh sensor readings and an independent moisture check.'}</p></div>${!session.checked?'<button type="button" class="button" id="load-checked">Load fresh demo readings and recheck</button><p class="demo-footnote">Loads prepared records and runs a new analysis.</p>':''}`;
      return `<p class="room-stage-label">EMERGENCY RECOMMENDATION</p><h3>Unable to meet demand. Escalate to the operator.</h3><div class="case-recommendation critical"><strong>${result.required} L/min required − ${data.records.supply.value} L/min available = ${result.deficit} L/min short</strong><p>Alert the farm manager and maintenance team. Follow the farm’s emergency procedure to restore supply or assess authorized alternative cooling. Providing 10 L/min does not solve a 14 L/min requirement.</p></div><p class="demo-footnote">The shortage remains unresolved after acknowledgment. No deficient plan is approved.</p>`;
    }
    const checks=checkTrace(data.observations,data.records), passes=checks.every(check=>check.pass), final=data.observations.at(-1);
    return `<p class="room-stage-label">SIMULATED RESULT · 14:30 SGT</p><h3>${passes?'The demo readings meet the growing targets.':'The response needs further attention.'}</h3><div class="result-readings">${reading('Temperature',`${final.temp}°C`,'Target: 26–30°C')}${reading('Humidity',`${final.humidity}% RH`,'Target: 65–80%')}${reading('Substrate moisture',`${final.moisture}%`,'Target: 50–65%')}</div><div class="case-recommendation"><strong>Recommendation: ${passes?'continue monitoring.':'request operator review.'}</strong><p>${passes?'The scheduled actions are complete. Review the next cycle before repeating any dose.':'The supplied observations did not meet every target; do not treat the intervention as successful.'}</p></div><p class="demo-footnote">These are prepared demonstration readings, not measurements from a real farm or a validated prediction.</p>`;
  }

  function render() {
    const data=scenario(), result=evaluateScenario(data);
    const oldFocus=dialog.contains(document.activeElement)?document.activeElement.id:'';
    const steps=data.id==='heat'?['Situation','Agents','Response','Result']:['Situation','Agents','Recommendation'];
    $('#room-content').innerHTML=`<header class="room-header"><div><h2 id="room-title">${data.name}</h2><p>${data.zone} · ${clockText(data.clock)} SGT decision snapshot · Fictional demo</p></div><label class="sr-only" for="room-scenario">Demo case</label><select id="room-scenario">${Object.values(cases).map(item=>`<option value="${item.id}" ${item.id===session.caseId?'selected':''}>${item.name}</option>`).join('')}</select></header>${alarmPanel(result)}<section class="simple-room"><div class="room-progress">${steps.map((label,index)=>`<span class="${index===session.step?'current':''}">${index+1}. ${label}</span>`).join('')}</div>${brief(data,result)}<div id="room-step-content" aria-live="polite">${stepContent(data,result)}</div>${evidence(data,result)}<div class="case-footer"><span>Simulated data, agent responses and alerts. No equipment connected.</span><button type="button" class="text-control" id="reset-room">Restart case</button></div></section>`;
    $('#room-scenario').onchange=event=>{act({type:'CHANGE_CASE',id:event.target.value});announce('Case changed. Previous decisions cleared.');};
    $('#reset-room').onclick=()=>act({type:'RESET'});
    for(const [id,type] of Object.entries({'run-analysis':'ANALYZE','review-response':'REVIEW','acknowledge-alarm':'ACKNOWLEDGE'}))if($('#'+id))$('#'+id).onclick=()=>{act({type});announce(type==='ACKNOWLEDGE'?'Demo alert acknowledged. Shortage remains unresolved.':'Demo updated.');};
    if($('#run-plan'))$('#run-plan').onclick=()=>{
      const current=scenario(), eligible=evaluateScenario(current).plans.find(plan=>plan.eligible);
      if(eligible){session=transition(session,{type:'SELECT',id:eligible.id},current);session=transition(session,{type:'APPROVE'},current);session=transition(session,{type:'FEEDBACK'},current);}
      render();announce(session.feedback?'Recommended simulation complete. Prepared follow-up readings displayed.':'The plan could not be approved. Review the current recommendation.');
    };
    if($('#load-checked'))$('#load-checked').onclick=()=>{
      session=transition(session,{type:'CHECK_EVIDENCE'},scenario());
      session=transition(session,{type:'ANALYZE'},scenario());
      render();announce('Fresh demo readings loaded and analyzed. Review the new agent findings.');
    };
    if(dialog.open&&oldFocus){
      if(['room-scenario','reset-room'].includes(oldFocus)){$('#'+oldFocus).focus({preventScroll:true});dialog.scrollTop=0;}
      else if(oldFocus==='acknowledge-alarm'){$('.case-alarm strong').tabIndex=-1;$('.case-alarm strong').focus({preventScroll:true});}
      else {const heading=$('#room-step-content h3');heading.tabIndex=-1;heading.focus({preventScroll:true});if(oldFocus==='load-checked')dialog.scrollTop=0;else heading.scrollIntoView({block:'center'});}
    }
  }
  return {open(id='heat'){session=createSession(id);render();openDialog(dialog);dialog.scrollTop=0;}};
}
