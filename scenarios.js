const record = (label, value, unit, at, source, agents, kind = 'observed', note = '') => ({ label, value, unit, at, source, agents, kind, note });
const time = minutes => `2026-12-10T13:${String(minutes).padStart(2, '0')}:00+08:00`;
const profile = '2026-12-10T08:00:00+08:00';
const common = () => ({
  crop: record('Crop & growing system', 'Lettuce · day 24 · substrate / drip', '', profile, 'Fictional crop register CP-101', ['crop'], 'configured'),
  tempBand: record('Temperature target', [26, 30], '°C', profile, 'Illustrative crop protocol', ['climate', 'crop'], 'configured'),
  moistureBand: record('Substrate target', [50, 65], '%', profile, 'Illustrative crop protocol', ['irrigation', 'crop'], 'configured'),
  humidityBand: record('Humidity target', [65, 80], '% RH', profile, 'Illustrative crop protocol', ['climate', 'crop'], 'configured'),
  alarmTemp: record('Emergency temperature trigger', 32, '°C or above', profile, 'Fictional emergency policy', ['climate', 'equipment'], 'configured', 'Demo threshold, not a real crop recommendation.'),
  maxAge: record('Maximum sensor age', 5, 'min', profile, 'Fictional data-quality rule', ['climate', 'irrigation'], 'configured'),
});

export const cases = {
  heat: {
    id: 'heat', name: 'Heat is approaching', title: 'Anticipate the heat. Coordinate the whole response.',
    clock: time(0), zone: 'GH–01', summary: 'The next hour is forecast to get hotter. Evaluate a coordinated plan against the crop targets, available equipment and water capacity.',
    records: {
      ...common(),
      temp: record('Current greenhouse temperature', 28.4, '°C', time(0), 'Synthetic climate sensor CL-101', ['climate']),
      humidity: record('Current relative humidity', 72, '% RH', time(0), 'Synthetic climate sensor CL-102', ['climate']),
      moisture: record('Current substrate reading', 58, '%', time(0), 'Synthetic substrate sensor SM-101', ['irrigation']),
      forecast: record('14:00 without intervention', 35, '°C', time(0), 'Authored no-action trajectory WX-101', ['climate'], 'simulated', 'Scenario fixture, not a live weather forecast or validated model.'),
      supply: record('Shared supply capacity', 10, 'L/min', time(0), 'Fictional hydraulic register HY-101', ['irrigation', 'equipment'], 'configured'),
      irrigationVolume: record('Scheduled irrigation dose', 60, 'L', profile, 'Fictional crop schedule IR-101', ['irrigation', 'crop'], 'configured'),
      irrigationWindow: record('Permitted irrigation window', [0, 30], 'min after 13:00', profile, 'Fictional timing rule IR-102', ['irrigation', 'crop'], 'configured'),
      equipment: record('Available climate equipment', ['shade', 'vents', 'coolingA'], '', time(0), 'Synthetic equipment register EQ-101', ['equipment'], 'configured', 'Cooling B is unavailable. Unit A maximum cooling-water flow: 4 L/min.'),
      coolingLimit: record('Available cooling-water capacity', 4, 'L/min', time(0), 'Synthetic unit A specification EQ-102', ['equipment'], 'configured'),
    },
    plans: [
      { id: 'full', name: 'Keep the full cooling request', action: 'Irrigate and cool simultaneously using both cooling units.', equipment: ['coolingA', 'coolingB'], schedule: [{kind:'irrigation',start:10,end:20,flow:6},{kind:'cooling',start:10,end:70,flow:8}], trace: [{minute:0,temp:28.4,humidity:72,moisture:58},{minute:30,temp:29.4,humidity:76,moisture:61},{minute:90,temp:29.6,humidity:77,moisture:53}] },
      { id: 'cap', name: 'Only cut cooling to fit the pipe', action: 'Keep irrigation at 6 L/min and reduce cooling to 4 L/min. No coordinated shade or vent response.', equipment: ['coolingA'], schedule: [{kind:'irrigation',start:10,end:20,flow:6},{kind:'cooling',start:10,end:70,flow:4}], trace: [{minute:0,temp:28.4,humidity:72,moisture:58},{minute:30,temp:31.6,humidity:78,moisture:55},{minute:90,temp:29.8,humidity:77,moisture:51}] },
      { id: 'coordinated', name: 'Coordinate shade, vents and timed irrigation', action: 'In the authored plan: shade to 30% and vents to 40%; deliver 60 L at 6 L/min from 13:10–13:20; run unit A at 4 L/min from 13:30–14:30.', equipment: ['shade','vents','coolingA'], schedule: [{kind:'irrigation',start:10,end:20,flow:6},{kind:'cooling',start:30,end:90,flow:4}], trace: [{minute:0,temp:28.4,humidity:72,moisture:58},{minute:30,temp:29.2,humidity:75,moisture:60},{minute:90,temp:29.5,humidity:76,moisture:54}] },
    ],
    observations: [{minute:0,temp:28.4,humidity:72,moisture:58},{minute:30,temp:29.6,humidity:77,moisture:59},{minute:90,temp:29.8,humidity:78,moisture:52}],
  },
  dryness: {
    id:'dryness', name:'Investigate unexpected dryness', title:'One low reading. Check the evidence before watering.',
    clock:time(0), zone:'GH–02', summary:'Sensor A reports a dry substrate. Check freshness, recent irrigation and independent measurements before authorizing extra water.',
    records: {
      ...common(),
      temp:record('Current greenhouse temperature',28.2,'°C',time(0),'Synthetic climate sensor CL-201',['climate']),
      humidity:record('Current relative humidity',73,'% RH',time(0),'Synthetic climate sensor CL-202',['climate']),
      sensorA:record('Substrate sensor A',22,'%',time(0),'Synthetic sensor SM-201',['irrigation','equipment'],'observed','Unexpectedly low; not sufficient evidence of a hardware failure.'),
      sensorB:record('Substrate sensor B',58,'%','2026-12-10T12:05:00+08:00','Synthetic sensor SM-202',['irrigation','equipment'],'observed','55 minutes old at the initial snapshot. Excluded from current-state decisions.'),
      scale:record('Independent substrate scale',2.84,'kg',time(0),'Synthetic weighing record WT-201',['irrigation','crop']),
      scaleBand:record('Configured hydrated weight band',[2.65,3.05],'kg',profile,'Fictional calibrated bed profile WT-202',['irrigation','crop'],'configured','Corroborating context, not a conversion into substrate moisture.'),
      delivered:record('Recent irrigation delivered',60,'L','2026-12-10T12:50:00+08:00','Synthetic flow-meter log IR-201',['irrigation','equipment'],'observed','The scheduled 12:40–12:50 delivery completed. This alone does not prove moisture is adequate.'),
      scheduledDose:record('Expected last irrigation dose',60,'L',profile,'Fictional irrigation schedule IR-202',['irrigation','crop'],'configured'),
      deliveryMaxAge:record('Delivery corroboration window',20,'min',profile,'Fictional evidence policy QA-200',['irrigation'],'configured'),
      agreement:record('Paired-check agreement limit',3,'percentage points',profile,'Fictional verification rule QA-201',['irrigation','equipment'],'configured'),
      schedule:record('Existing irrigation schedule','Retain only after fresh evidence review','',profile,'Fictional crop schedule CP-201',['crop'],'configured'),
    },
    checked: {
      clock:time(2), records:{
        sensorA:record('Repeated sensor A check',22,'%',time(2),'Prepared repeat reading SM-203',['irrigation','equipment'],'observed','Still inconsistent with the independent checked readings; inspect before using this sensor for overrides.'),
        sensorB:record('Refreshed sensor B',58,'%',time(2),'Prepared checked reading SM-204',['irrigation','equipment']),
        sample:record('Independent paired substrate check',57,'%',time(2),'Prepared operator measurement QA-202',['irrigation','crop'],'observed','Fictional checked sample loaded explicitly for the demo, not a remote sensor verification.'),
      },
    },
  },
  capacity: {
    id:'capacity', name:'Capacity emergency', title:'The requirement is real. The capacity is insufficient.',
    clock:time(0), zone:'GH–03', summary:'The current temperature crosses the fictional emergency threshold. Both minimum demands must be met now, but the shared supply cannot support them.',
    records:{
      ...common(),
      temp:record('Current greenhouse temperature',33.2,'°C',time(0),'Synthetic climate sensor CL-301',['climate']),
      humidity:record('Current relative humidity',82,'% RH',time(0),'Synthetic climate sensor CL-302',['climate']),
      moisture:record('Current substrate reading',47,'%',time(0),'Synthetic substrate sensor SM-301',['irrigation','crop']),
      supply:record('Shared supply capacity',10,'L/min',time(0),'Fictional hydraulic register HY-301',['irrigation','equipment'],'configured'),
      minIrrigation:record('Immediate irrigation minimum',6,'L/min',time(0),'Authored emergency requirement IR-301',['irrigation','crop'],'configured','Assumed minimum for this case. It cannot be reduced without violating the scenario requirements.'),
      minCooling:record('Immediate cooling minimum',8,'L/min',time(0),'Authored emergency requirement CL-303',['climate','equipment'],'configured','Assumed minimum with the available equipment. This is not derived from a validated thermal model.'),
      window:record('Mandatory concurrent duration',10,'min',time(0),'Fictional emergency policy CP-301',['crop','equipment'],'configured'),
      delay:record('Permitted delay',0,'min',time(0),'Fictional crop timing limit CP-302',['crop'],'configured','Rescheduling would violate the specified immediate requirements.'),
      buffer:record('Usable stored water',0,'L',time(0),'Synthetic tank register HY-302',['equipment']),
      alternatives:record('Alternative climate controls','Shade unavailable; vents locked by weather interlock','',time(0),'Synthetic equipment register EQ-301',['climate','equipment'],'configured'),
      coolingEquipment:record('Cooling units A + B','Available; 8 L/min combined','',time(0),'Synthetic equipment register EQ-302',['equipment'],'configured','Cooling equipment exists, but its shared water supply is the bottleneck.'),
    },
  },
};

export function getScenario(id, checked = false) {
  const scenario = structuredClone(cases[id]);
  if (checked && scenario.checked) {
    scenario.records.sensorBPrevious = {...scenario.records.sensorB, label:'Superseded sensor B reading',kind:'superseded'};
    scenario.records = {...scenario.records, ...scenario.checked.records};
    scenario.clock = scenario.checked.clock;
  }
  return scenario;
}
