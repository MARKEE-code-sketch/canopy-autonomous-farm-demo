import { agents, beats } from './agents.js';
import { createOperationsRoom } from './operations-room.js';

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
  $('#story-evaluation').innerHTML = index === 2
    ? '<span>CAPPED-COOLING CANDIDATE</span><strong>10 L/min fits. 31.6°C fails.</strong><p>The +30 minute temperature exceeds the configured 30°C ceiling.</p>'
    : `<span>${index === 3 ? 'AUTHORED PLAN RESPONSE' : 'SEPARATE DEMO OBSERVATIONS'}</span><div class="story-target-grid"><div><b>${index === 3 ? '29.5' : '29.8'}°C</b><small>Target 26–30°C</small></div><div><b>${index === 3 ? '76' : '78'}% RH</b><small>Target 65–80%</small></div><div><b>${index === 3 ? '54' : '52'}%</b><small>Substrate 50–65%</small></div></div><p>${index === 3 ? 'Timed controls · 6 L/min peak · manager review' : 'Continue monitoring · fictional readings only'}</p>`;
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
    evidence:`<span class="evidence-id">${agent.record} / SYNTHETIC RECORD</span><h3>The finding behind the proposal</h3><p>${agent.finding}</p><h3>Provenance</h3><p>Prepared fictional records for 10 Dec 2026, 13:00 SGT. The operations room exposes the timestamp and source of every input, including older configured profiles and checked records.</p>`,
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
  $('#agent-to-room').onclick = () => { agentDialog.close(); openRoom('heat'); };
  openDialog(agentDialog);
}
document.addEventListener('click', event => { const button = event.target.closest('[data-agent]'); if (button) showAgent(button.dataset.agent); });

// Scenario data, decision rules and rendering remain separate modules.
const operations = createOperationsRoom({dialog:roomDialog,openDialog,announce});
function openRoom(id='heat') { operations.open(id); }
$$('[data-open-room]').forEach(button => button.onclick = () => openRoom('heat'));
$$('[data-scenario]').forEach(button => button.onclick = () => openRoom(button.dataset.scenario));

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
