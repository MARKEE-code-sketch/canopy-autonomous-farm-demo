import { agents, beats } from './agents.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const announce = text => { $('#announcer').textContent = text; };
const stage = $('#platform-stage');
let beat = 0, storyTimer = null, carouselTimer = null, carouselIndex = 0;
let manualCarousel = false, carouselSettle;

function renderStory(index) {
  beat = index;
  const frame = beats[index];
  stage.dataset.phase = index;
  $('#film-title').textContent = frame.title;
  $('#film-subtitle').textContent = frame.subtitle;
  $('#orchestrator-status').textContent = frame.status;
  $('#film-time').textContent = `00:${String(index * 4).padStart(2, '0')} / 00:20`;
  $('#allocation-overlay').hidden = index < 2;
  $('#allocation-total').textContent = index === 2 ? '14 / 10 L/min' : '10 / 10 L/min';
  $('#cooling-allocation').textContent = index === 2 ? '8' : '4';
  $('#allocation-note').textContent = index === 2 ? 'Initial requests exceed the available supply.' : index === 3 ? 'Coordinated proposal. Manager review required.' : 'The allocation fits. Climate response is unvalidated.';
  $('#agent-feed').innerHTML = agents.map((agent, i) => `<div class="feed-item ${frame.active.includes(i) ? 'active' : ''}"><span class="feed-initial">${['CL','IR','CS','EQ'][i]}</span><div><strong>${agent.name}</strong><p>${frame.feed[i]}</p></div></div>`).join('');
  $$('.story-step').forEach((button, i) => { button.classList.toggle('active', i === index); button.setAttribute('aria-pressed', String(i === index)); });
}
function pauseStory() {
  clearInterval(storyTimer); storyTimer = null;
  stage.classList.remove('playing');
  $('#play-story').textContent = '▶';
  $('#play-story').setAttribute('aria-label', beat === 4 ? 'Replay coordination story' : 'Play coordination story');
}
function playStory() {
  if (storyTimer) { pauseStory(); return; }
  if (reduced.matches) { renderStory((beat + 1) % beats.length); announce(beats[beat].subtitle); return; }
  if (beat === 4) renderStory(0);
  stage.classList.add('playing');
  $('#play-story').textContent = 'Ⅱ';
  $('#play-story').setAttribute('aria-label', 'Pause coordination story');
  storyTimer = setInterval(() => {
    if (beat < 4) renderStory(beat + 1);
    else { pauseStory(); $('#film-time').textContent = '00:20 / 00:20'; }
  }, 4000);
}
$('#story-steps').innerHTML = beats.map((item, index) => `<button class="story-step" data-beat="${index}" aria-pressed="${index === 0}"><span class="step-number">0${index + 1}</span>${item.name}</button>`).join('');
$$('[data-beat]').forEach(button => button.onclick = () => { pauseStory(); renderStory(Number(button.dataset.beat)); announce(beats[beat].subtitle); });
$('#play-story').onclick = playStory;
$('#reset-story').onclick = () => { pauseStory(); renderStory(0); playStory(); };
$('#explore-coordination').onclick = () => { stage.scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth', block:'center'}); pauseStory(); renderStory(0); playStory(); };
renderStory(0);

// The carousel is an explorable team, with an optional finite guided tour.
const carousel = $('#agent-carousel');
carousel.innerHTML = agents.map((agent, index) => `<button class="agent-card" data-agent="${agent.id}" aria-label="Explore ${agent.name}"><div class="agent-card-visual"><img src="assets/greenhouse.png" alt="" loading="lazy" style="object-position:${agent.position}"><span class="agent-card-id">SPECIALIST / 0${index + 1}</span><div class="agent-metric"><strong>${agent.metric}<small>${agent.unit}</small></strong><span>${agent.metricLabel}</span></div></div><div class="agent-card-copy"><span>${agent.tag}</span><h3>${agent.name}</h3><p>${agent.summary}</p><div class="agent-card-bottom"><span>Inside this agent</span><b>↗</b></div></div></button>`).join('');
function pauseCarousel() { clearInterval(carouselTimer); carouselTimer = null; $('#tour-agents').textContent = 'Play agent tour'; }
function markAgent(index) {
  carouselIndex = index;
  $('#carousel-count').textContent = `0${index + 1} / 04`;
  $('#active-agent-name').textContent = agents[index].name;
  [...carousel.children].forEach((card, i) => card.classList.toggle('spotlight', i === index));
}
function goToAgent(index) {
  manualCarousel = false;
  markAgent(Math.max(0, Math.min(agents.length - 1, index)));
  const card = carousel.children[carouselIndex];
  carousel.scrollTo({left:card.offsetLeft - carousel.children[0].offsetLeft, behavior:reduced.matches ? 'instant' : 'smooth'});
  $('#carousel-count').textContent = `0${carouselIndex + 1} / 04`;
  $('#active-agent-name').textContent = agents[carouselIndex].name;
}
$('#previous-agent').onclick = () => { pauseCarousel(); goToAgent((carouselIndex + 3) % 4); };
$('#next-agent').onclick = () => { pauseCarousel(); goToAgent((carouselIndex + 1) % 4); };
$('#tour-agents').onclick = () => {
  if (carouselTimer) { pauseCarousel(); return; }
  if (reduced.matches) { goToAgent((carouselIndex + 1) % 4); return; }
  goToAgent(0); $('#tour-agents').textContent = 'Pause agent tour';
  carouselTimer = setInterval(() => { if (carouselIndex < 3) goToAgent(carouselIndex + 1); else pauseCarousel(); }, 3500);
};
carousel.addEventListener('pointerdown', () => { manualCarousel=true; pauseCarousel(); });
carousel.addEventListener('wheel', () => { manualCarousel=true; pauseCarousel(); }, {passive:true});
carousel.addEventListener('scroll', () => {
  clearTimeout(carouselSettle);
  carouselSettle=setTimeout(() => {
    if(!manualCarousel)return;
    const max=carousel.scrollWidth-carousel.clientWidth;
    const index=carousel.scrollLeft>=max-4?3:Math.round(carousel.scrollLeft/(carousel.children[1].offsetLeft-carousel.children[0].offsetLeft));
    markAgent(Math.max(0,Math.min(3,index)));
  },120);
},{passive:true});
carousel.addEventListener('pointerenter', pauseCarousel);
carousel.addEventListener('focusin', event => { const card=event.target.closest('.agent-card'); if(card){pauseCarousel();manualCarousel=false;markAgent([...carousel.children].indexOf(card));} });
markAgent(0);
carousel.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); pauseCarousel(); goToAgent((carouselIndex + (event.key === 'ArrowRight' ? 1 : 3)) % 4); carousel.children[carouselIndex].focus({preventScroll:true}); }
});

// Native dialogs provide focus containment, Escape dismissal and focus return.
const agentDialog = $('#agent-dialog');
const roomDialog = $('#room-dialog');
let currentAgent = agents[0];
function openDialog(dialog) { pauseStory(); pauseCarousel(); dialog.showModal(); document.body.style.overflow = 'hidden'; }
$$('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => { document.body.style.overflow = document.querySelector('dialog[open]') ? 'hidden' : ''; });
  dialog.addEventListener('click', event => { if (event.target.closest('[data-close]')) { event.preventDefault(); dialog.close(); } });
});
function renderAgentTab(tab) {
  const agent = currentAgent;
  $$('.detail-tabs button', agentDialog).forEach(button => {const active=button.dataset.detailTab===tab;button.setAttribute('aria-selected', String(active));button.tabIndex=active?0:-1;});
  $('#detail-tab-content').setAttribute('aria-labelledby', `detail-tab-${tab}`);
  const content = {
    mandate:`<h3>What it observes</h3><p>${agent.inputs}</p><h3>What it contributes</h3><p>${agent.contribution}</p>`,
    evidence:`<span class="evidence-id">${agent.record} / SYNTHETIC RECORD</span><h3>The finding behind the proposal</h3><p>${agent.finding}</p><h3>Provenance</h3><p>Prepared fictional farm snapshot. Demo time: 14:00, except the equipment register at 13:55 and crop profile at 13:00.</p>`,
    handoff:`<h3>Part of a connected team</h3><p>${agent.handoff}</p><div class="detail-handoff"><h3>${agent.name} → Farm Orchestrator</h3><p>Evidence and constraints → coordinated proposal → manager review. This demonstration never sends equipment commands.</p></div>`
  };
  $('#detail-tab-content').innerHTML = content[tab];
}
function showAgent(id) {
  currentAgent = agents.find(agent => agent.id === id);
  const agent = currentAgent;
  $('#agent-dialog-content').innerHTML = `<div class="agent-detail"><div class="agent-detail-visual"><img src="assets/greenhouse.png" alt="Greenhouse concept detail" style="object-position:${agent.position}"><div class="detail-visual-copy"><span>${agent.tag}</span><strong>${agent.metric}<small>${agent.unit}</small></strong><p>${agent.metricLabel}</p></div></div><div class="detail-main"><p class="section-index">SPECIALIST INTELLIGENCE</p><h2 id="agent-dialog-title">${agent.name}</h2><p class="detail-summary">${agent.summary}</p><div class="detail-tabs" role="tablist" aria-label="Agent details">${['mandate','evidence','handoff'].map(tab=>`<button role="tab" id="detail-tab-${tab}" data-detail-tab="${tab}" aria-controls="detail-tab-content" aria-selected="${tab==='mandate'}">${tab[0].toUpperCase()+tab.slice(1)}</button>`).join('')}</div><div class="detail-tab-content" role="tabpanel" id="detail-tab-content" aria-labelledby="detail-tab-mandate"></div><button class="button" id="agent-to-room">Explore this agent in action</button><p class="detail-boundary">${agent.boundary}</p></div></div>`;
  renderAgentTab('mandate');
  $$('[data-detail-tab]', agentDialog).forEach(button => button.onclick = () => renderAgentTab(button.dataset.detailTab));
  $('.detail-tabs', agentDialog).onkeydown = event => {
    const tabs=$$('[data-detail-tab]',agentDialog), index=tabs.indexOf(document.activeElement);
    if(index<0 || !['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?2:(index+(event.key==='ArrowRight'?1:2))%3;
    renderAgentTab(tabs[next].dataset.detailTab);tabs[next].focus();
  };
  $('#agent-to-room').onclick = () => { agentDialog.close(); openRoom('hot'); };
  openDialog(agentDialog);
}
document.addEventListener('click', event => { const button = event.target.closest('[data-agent]'); if (button) showAgent(button.dataset.agent); });

// Deterministic design demonstration. All findings and records are authored.
let scenario = 'hot', roomStep = 0, selected = false, resolved = false;
const roomTitles = {hot:'A shared resource. A coordinated response.',normal:'Good conditions. A watchful team.',conflict:'When evidence disagrees, the system pauses.'};
let evidenceKey = 'climate';
const records = {
  climate:() => ['CL-014 · Climate snapshot',`${scenario==='normal'?'28.4':'31.8'}°C · 79% RH`,'14:00 · Synthetic greenhouse sensor'],
  irrigation:() => ['HY-006 · Water capacity','10 L/min available · 6 L/min reserved','14:00 · Fictional capacity register'],
  crop:() => ['CP-003 · Crop profile','Lettuce · day 24 · retain configured irrigation','13:00 · Fictional operating profile'],
  equipment:() => ['EQ-002 · Equipment','Unit A: 4 L/min demand · unit B unavailable','13:55 · Synthetic maintenance register'],
  conflict:() => ['SM-007 / SM-008 · Input conflict','42% and 71% · Same substrate zone','14:00 · Two conflicting fictional records'],
  checked:() => ['SM-009 · Checked demo snapshot','56% substrate reading · Prior readings superseded','14:05 · Authored replacement, not a real sensor verification']
};
function showEvidence(key) {
  evidenceKey = key;
  const record = records[key]();
  $('#room-evidence').innerHTML = `<h4>${record[0]}</h4><p>${record[1]}</p><span>${record[2]}</span>`;
}
function resetRoom(value = scenario) { scenario = value; roomStep = 0; selected = false; resolved = false; evidenceKey = value === 'conflict' ? 'conflict' : 'climate'; renderRoom(); }
function openRoom(value) { resetRoom(value); openDialog(roomDialog); }
$$('[data-open-room]').forEach(button => button.onclick = () => openRoom('hot'));
$$('[data-scenario]').forEach(button => button.onclick = () => openRoom(button.dataset.scenario));
function renderRoom() {
  const previousFocus = roomDialog.contains(document.activeElement) ? document.activeElement.id : '';
  const blocked = scenario === 'conflict' && !resolved;
  $('#room-content').innerHTML = `<header class="room-header"><div><h2 id="room-title">${roomTitles[scenario]}</h2><p>Fictional Singapore greenhouse · Lettuce in substrate beds · GH–01</p></div><label class="sr-only" for="room-scenario">Demo scenario</label><select id="room-scenario"><option value="hot" ${scenario==='hot'?'selected':''}>Hot afternoon</option><option value="normal" ${scenario==='normal'?'selected':''}>Normal baseline</option><option value="conflict" ${scenario==='conflict'?'selected':''}>Conflicting readings</option></select></header><div class="room-body"><aside class="room-sidebar"><div class="room-thumbnail"><img src="assets/greenhouse.png" alt="Fictional greenhouse concept"></div><h3>The farm snapshot</h3><div class="room-metrics"><div class="room-metric"><span>Air temperature</span><b>${scenario==='normal'?'28.4':'31.8'}°C</b></div><div class="room-metric"><span>Relative humidity</span><b>79%</b></div><div class="room-metric"><span>Shared water supply</span><b>10 L/min</b></div><div class="room-metric"><span>Cooling units</span><b>1 / 2 available</b></div></div><div class="evidence-panel" id="room-evidence" aria-live="polite"></div><button class="text-control" id="reset-room">Reset this scenario</button></aside><section class="room-main"><div class="room-progress">${['Observe','Investigate','Review','Compare'].map((label,index)=>`<span class="${index===roomStep?'current':''}">${index+1}. ${label}</span>`).join('')}</div><div id="room-step-content" aria-live="polite"></div></section></div>`;
  showEvidence(evidenceKey);
  $('#room-scenario').onchange = event => { resetRoom(event.target.value); announce('Scenario changed. Previous analysis and approval cleared.'); };
  $('#reset-room').onclick = () => { resetRoom(); announce('Scenario reset.'); };
  const main = $('#room-step-content');
  if (roomStep === 0) {
    main.innerHTML = `<p class="room-stage-label">SHARED EVIDENCE</p><h3>${blocked?'One zone. Two conflicting readings.':scenario==='normal'?'A stable baseline is worth understanding.':'The right plan needs every perspective.'}</h3><p class="room-intro">${blocked?'The substrate records disagree. The agents must surface that uncertainty before proposing a response.':scenario==='normal'?'Review the supplied farm records. The system can finish its analysis without proposing an intervention.':'The initial cooling proposal and the irrigation allocation need more water than the shared supply can provide. The team also needs to account for unavailable equipment.'}</p>${blocked?'<div class="blocked-record"><div class="conflict-readings"><span>42<small>%</small></span><b>≠</b><span>71<small>%</small></span></div><p>SM-007 and SM-008 report different values for the same substrate zone.</p></div>':`<div class="room-graphic"><div><strong>${scenario==='normal'?'28.4°C':'8'}</strong><span>${scenario==='normal'?'Baseline temperature':'Cooling request · L/min'}</span></div><b>${scenario==='normal'?'·':'+'}</b><div><strong>6</strong><span>Irrigation · L/min</span></div><b>${scenario==='normal'?'·':'>'}</b><div><strong>10</strong><span>Supply · L/min</span></div></div>`}<div class="room-actions"><button class="button" id="run-analysis">Run sample analysis</button><p>Prepared specialist findings, based on fictional evidence.</p></div>`;
    $('#run-analysis').onclick = () => { roomStep=1; renderRoom(); };
  } else if (roomStep === 1 && blocked) {
    main.innerHTML = '<p class="room-stage-label">EVIDENCE CHECK REQUIRED</p><h3>The response stops here. Until the input is checked.</h3><p class="room-intro">The coordinator cannot infer which substrate reading is correct. No response is eligible for approval.</p><div class="blocked-record"><div class="conflict-readings"><span>42<small>%</small></span><b>≠</b><span>71<small>%</small></span></div><p>Load the prepared checked snapshot to demonstrate the next step. This replaces the fictional input and requires the analysis to run again.</p></div><div class="room-actions"><button class="button" id="resolve-record">Load checked demo snapshot</button></div>';
    $('#resolve-record').onclick = () => { resolved=true; selected=false; roomStep=0; evidenceKey='checked'; renderRoom(); announce('Checked fictional snapshot loaded. Run analysis again.'); };
  } else if (roomStep === 1 && scenario === 'normal') {
    main.innerHTML = '<p class="room-stage-label">BASELINE REVIEWED</p><h3>The team stays watchful.<br>No intervention proposed.</h3><p class="room-intro">The supplied records describe normal operation. The demo retains the configured irrigation allocation and presents no incident response for approval.</p><div class="room-graphic"><div><strong>Observe</strong><span>The valid outcome for this baseline</span></div></div><div class="room-actions"><button class="button secondary" id="try-hot">Explore the hot afternoon</button></div>';
    $('#try-hot').onclick = () => resetRoom('hot');
  } else if (roomStep === 1) {
    main.innerHTML = `<p class="room-stage-label">SPECIALIST FINDINGS</p><h3>Four views of the same challenge.</h3>${agents.map((agent,index)=>`<article class="finding-card"><span>${['CL','IR','CS','EQ'][index]}</span><div><h4>${agent.name}</h4><p>${agent.finding}</p><button data-record="${agent.id}">Inspect ${agent.record}</button></div></article>`).join('')}<div class="room-actions"><button class="button" id="compare-plans">Review the coordinated response</button></div>`;
    $('#compare-plans').onclick = () => { roomStep=2; renderRoom(); };
  } else if (roomStep === 2) {
    main.innerHTML = `<p class="room-stage-label">MANAGER REVIEW</p><h3>A plan that respects the shared limits.</h3><p class="room-intro">The orchestrator preserves the irrigation allocation and uses available equipment. The actual cooling effect remains unvalidated.</p><div class="plan-grid"><article class="plan-option ${selected?'selected':''}"><span>ELIGIBLE RESPONSE</span><h4>Preserve irrigation.<br>Use available cooling.</h4><p>Use unit A within the remaining shared water capacity.</p><dl><dt>Irrigation</dt><dd>6 L/min</dd><dt>Cooling</dt><dd>4 L/min</dd><dt>Total</dt><dd>10 L/min</dd><dt>Equipment</dt><dd>Unit A</dd></dl><button class="button ${selected?'':'secondary'}" id="select-plan" aria-pressed="${selected}">${selected?'Response selected':'Select this response'}</button></article><article class="plan-option ineligible"><span>INELIGIBLE RESPONSE</span><h4>Keep the initial<br>cooling request.</h4><p>Exceeds supply and requires unavailable unit B.</p><dl><dt>Irrigation</dt><dd>6 L/min</dd><dt>Cooling</dt><dd>8 L/min</dd><dt>Total</dt><dd>14 L/min</dd><dt>Equipment</dt><dd>Units A + B</dd></dl><button class="button secondary" disabled>Cannot select</button></article></div><div class="room-actions"><button class="button" id="approve-plan" ${selected?'':'disabled'}>Approve simulation</button><p>Runs a scripted illustration. No equipment commands.</p></div>`;
    $('#select-plan').onclick = () => { selected=!selected; renderRoom(); $('#select-plan').focus(); };
    $('#approve-plan').onclick = () => { if(selected && !blocked){roomStep=3;renderRoom();announce('Simulation approved. Illustrative allocation comparison displayed.');} };
  } else if (roomStep === 3) {
    main.innerHTML = '<p class="room-stage-label">ILLUSTRATIVE OUTCOME</p><h3>Different proposals.<br>One feasible allocation.</h3><p class="room-intro">The arithmetic now fits the scenario. This is an allocation comparison, not a prediction of crop or climate performance.</p><div class="outcome-grid"><div><span>Initial combined request</span><strong>14 <small>L/min</small></strong><p>6 irrigation + 8 cooling</p><p>Exceeds the shared supply</p></div><div><span>Approved sample response</span><strong>10 <small>L/min</small></strong><p>6 irrigation + 4 cooling</p><p>Fits the fictional capacity</p></div></div><p class="room-success">✓ Configured irrigation allocation preserved<br>✓ Unavailable cooling unit excluded<br>✓ Manager approval recorded in demo state</p><p class="room-notice">Actual temperature response, crop health and resource savings have not been established. A real farm pilot would need to validate them.</p><div class="room-actions"><button class="button secondary" id="review-again">Review selected response</button></div>';
    $('#review-again').onclick = () => { roomStep=2;renderRoom(); };
  }
  $$('[data-record]', roomDialog).forEach(button => button.onclick = () => showEvidence(button.dataset.record));
  if(roomDialog.open && previousFocus){
    if(['room-scenario','reset-room'].includes(previousFocus))$('#'+previousFocus).focus();
    else {const heading=$('#room-step-content h3');heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
}

// Motion is finite, user controlled and paused when the page is not visible.
reduced.addEventListener('change', () => { pauseStory(); pauseCarousel(); });
document.addEventListener('visibilitychange', () => { if(document.hidden){pauseStory();pauseCarousel();} });
const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
  if(entry.isIntersecting){if(!reduced.matches)entry.target.classList.add('revealed');revealObserver.unobserve(entry.target);}
}), {threshold:.12});
$$('.section-heading,.architecture-grid,.scenario-grid').forEach(element => revealObserver.observe(element));
let storyIntroduced=false, agentsIntroduced=false;
const motionObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.target===stage){
    if(entry.isIntersecting&&!storyIntroduced&&!reduced.matches){storyIntroduced=true;playStory();}
    else if(!entry.isIntersecting)pauseStory();
  }else if(entry.isIntersecting&&!agentsIntroduced&&!reduced.matches){agentsIntroduced=true;$('#tour-agents').click();}
  else if(!entry.isIntersecting)pauseCarousel();
}),{threshold:.45});
motionObserver.observe(stage);motionObserver.observe(carousel);
