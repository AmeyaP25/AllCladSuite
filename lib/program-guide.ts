export type GuideSection = {
  id: string;
  title: string;
  summary: string;
  blocks: ({ type: "p"; text: string } | { type: "list"; items: string[] } | { type: "table"; head: string[]; rows: string[][] } | { type: "callout"; text: string })[];
};

export const RESEARCH_BASIS: { source: string; finding: string }[] = [
  { source: "All-Clad careers portal (2026)", finding: "Production roles are USW union positions across Clad, Forming, In-Line and Finishing cells; machine operators receive on-the-job training on setups and adjustments, with training incentives." },
  { source: "All-Clad careers portal (2026)", finding: "Swing shift (alternating daylight/afternoon weeks), mandatory overtime of up to 50 hrs, standing up to 10 hrs with frequent lifting. This makes ergonomics and fatigue management central to safety training." },
  { source: "All-Clad HR (LinkedIn profile)", finding: "New hires attend HR orientation classes and plant tours before starting." },
  { source: "Pittsburgh Post-Gazette / WorkHands", finding: "The All-Clad Labor/Management Training Committee runs 4-year state-registered Millwright and Electrician apprenticeships; an Industrial Manufacturing Technician apprenticeship for production workers was under consideration. Employees valued receiving portable certificates." },
  { source: "Observer-Reporter / TribLive factory tours (2025)", finding: "About 181 hourly and 60 salaried employees. Process: coils cut and ground, stacked about 10 high, heated and rolled through two mills, blanked into discs, formed, buffed, polished, riveted and inspected at every step. The focus is repeatability, consistency and quality." },
  { source: "Groupe SEB - Training & Skills Development", finding: "Career pathways are built from 3 blocks: Familiarization (onboarding and compliance), Role-specific, and Transversal skills (leadership, soft skills). Pathways are reviewed annually." },
  { source: "Groupe SEB - OPS program", finding: "Operation Performance SEB uses 5S, short-interval management (AIC), Gemba walks, maintenance self-checks and DMAIC Green Belt projects focused on top scrap contributors." },
  { source: "Groupe SEB - Health & Safety", finding: "The \"Safety in SEB\" program reviews safety in every daily production meeting, all sites are ISO 45001 certified, and MSD (musculoskeletal) prevention is a priority." },
  { source: "OSHA establishment data (2024-2026)", finding: "Planned OSHA inspection in 2026 under Metal Fabrication and Hexavalent Chromium emphasis programs. The 2024-25 injury rate is above the industry average. Strong LOTO, machine guarding, Cr(VI) and ergonomic training is justified." },
];

export const GUIDE: GuideSection[] = [
  {
    id: "model",
    title: "1. Program Model",
    summary: "One tenure-based career pathway for every employee, aligned to the Groupe SEB three-block model.",
    blocks: [
      { type: "p", text: "Every employee follows the same pathway structure. What changes with tenure is the goal of training: from \"work safely\" (Day 1) to \"run my job\" (90 days), \"run more jobs\" (Year 1), \"teach the job\" (Year 3), \"lead and improve\" (Year 5) and \"preserve and transfer knowledge\" (Year 10+)." },
      { type: "table", head: ["Tier", "When", "Focus", "Exit criteria"], rows: [
        ["Pre-Start & Day 1", "Day 0-1", "Orientation, PPE, emergency, HazCom, union contract", "All Day 1 modules signed; PPE fitted"],
        ["Week 1 Foundations", "Days 2-7", "LOTO (affected), guarding, ergonomics, Cr(VI), 5S, huddles, quality basics", "Cleared for supervised machine operation"],
        ["30/60/90 Qualification", "Days 8-90", "Department OJT with certified trainer; ILUO sign-offs", "ILUO U on primary station; 90-day sign-off"],
        ["Year 1", "12 months", "Cross-training, SPC, 5-Why, Kaizen", "Qualified on 2nd station"],
        ["Year 3", "36 months", "TWI Job Instruction trainer, lead operator, Yellow Belt, SMED", "Certified OJT Trainer"],
        ["Year 5", "60 months", "Supervisor development, Green Belt DMAIC, incident investigation", "Leads a DMAIC project / shift"],
        ["Year 10+", "120 months", "Mentoring, SME work instructions, knowledge transfer", "Knowledge-transfer plan on file"],
        ["Annual", "Every year", "OSHA refreshers, hearing, LOTO review, ethics", "All recertifications current"],
      ] },
      { type: "callout", text: "Each tier is made of Familiarization (plant-wide), Role-specific (department) and Transversal (leadership/soft skills) modules, mirroring Groupe SEB's Learning & Development pathway design." },
    ],
  },
  {
    id: "influx",
    title: "2. Handling an Influx of New Hires",
    summary: "Cohort onboarding, protected trainer capacity and a buddy for every new hire.",
    blocks: [
      { type: "p", text: "When hiring surges, the bottleneck is almost never classroom content. It is qualified floor trainers. The program addresses this with four mechanisms:" },
      { type: "list", items: [
        "Cohort start dates: group new hires to start together on a fixed day (for example every other Monday, aligned to the daylight week of the swing rotation). Day 1 and Week 1 run as a classroom cohort of up to 12, which frees floor trainers until Week 2.",
        "Trainer-to-trainee ratio: no more than 1 Certified OJT Trainer to 2 trainees on the floor (1:1 on presses, mills and the blanking cell). The Cohort Planner on this screen calculates how many trainers each start date needs.",
        "Buddy for every hire: every new hire is paired with a buddy on the same swing rotation for 90 days, with structured check-ins on day 1, 7, 30, 60 and 90. Early check-ins catch problems before they become turnover.",
        "Protected training time: trainers carry a reduced production standard while training, and the training incentive in the union job posting is tied to trainee sign-offs, not hours.",
        "Grow the trainer pool: move every Year 3+ operator through TWI Job Instruction (Y3-401). One trainer per station per shift is the minimum; two is the target.",
        "Standardize the content: every station needs a written work instruction and job breakdown sheet so that two trainers teach the job the same way. This supports the plant's \"repeatability and consistency\" goal.",
      ] },
      { type: "table", head: ["Day", "New hire activity", "Owner"], rows: [
        ["Day 1", "HR orientation, USW overview, plant tour coil-to-carton, PPE fitting, EAP, HazCom", "HR + Safety"],
        ["Days 2-3", "LOTO affected, guarding, ergonomics and sheet handling, Cr(VI), forklift/crane awareness", "Safety Coordinator"],
        ["Days 4-5", "5S, shift huddle/AIC, quality basics and red tags, meet buddy, shadow on the floor", "OPS + Quality + Buddy"],
        ["Week 2-4", "Station 1 OJT using TWI 4-step method; daily trainer notes", "Certified OJT Trainer"],
        ["Day 30", "Check-in: ILUO I to L on station 1, safety observation", "Supervisor + Buddy"],
        ["Day 60", "ILUO L on all primary stations; quality record review", "Supervisor"],
        ["Day 90", "Qualification sign-off (ILUO U); end of probation", "Manager + Trainer + Steward"],
      ] },
    ],
  },
  {
    id: "iluo",
    title: "3. Measuring Skill: the ILUO Scale",
    summary: "One shared language for skill on every workstation.",
    blocks: [
      { type: "table", head: ["Level", "Meaning", "Who can sign"], rows: [
        ["- (0)", "Not trained", "-"],
        ["I (1)", "In training. Has completed instruction and can perform only with a trainer at their side.", "Trainer"],
        ["L (2)", "Can operate the station to standard with supervision available.", "Trainer"],
        ["U (3)", "Fully qualified. Runs the station independently to quality, safety and rate standards.", "Trainer + Supervisor"],
        ["O (4)", "Can train others. Certified OJT Trainer for this station.", "Supervisor + Training Coordinator"],
      ] },
      { type: "p", text: "The Skills Matrix screen shows coverage by workstation. Any station with fewer than 2 people at U or O is flagged as a coverage risk, because swing rotation and overtime require depth on both crews." },
    ],
  },
  {
    id: "roles",
    title: "4. Roles & Responsibilities",
    summary: "Who owns which part of the program.",
    blocks: [
      { type: "table", head: ["Role", "Responsibilities"], rows: [
        ["HR / Training Coordinator", "Owns this system, schedules cohorts, tracks compliance, runs Day 1, maintains the curriculum annually"],
        ["Safety Coordinator / EHS", "Delivers Week 1 safety and annual refreshers, LOTO audits, Safety in SEB"],
        ["Department Supervisor", "Assigns trainers and buddies, signs ILUO U, runs 30/60/90 reviews"],
        ["Certified OJT Trainer (Y3+)", "Delivers station OJT using TWI JI, records sign-offs, coaches to standard"],
        ["Buddy", "Day-to-day support for the first 90 days, check-ins, culture"],
        ["Union Steward / L-M Training Committee", "Joint oversight of training fairness, apprenticeships, qualification reviews"],
        ["OPS Coordinator", "5S, AIC, Kaizen, Yellow/Green Belt training"],
        ["Mentor (Y10+)", "Long-term development, knowledge transfer"],
      ] },
    ],
  },
  {
    id: "metrics",
    title: "5. Program KPIs",
    summary: "How to tell whether the training program works.",
    blocks: [
      { type: "list", items: [
        "90-day retention of new hires (target 85% or higher). Early turnover is the most expensive training failure.",
        "Time to qualification: days from hire to ILUO U on the primary station (target 90 days or fewer).",
        "Training compliance: share of required modules completed and current (target 95% or higher). Shown on the Training Dashboard.",
        "Overdue and expired training count, by department.",
        "Skills coverage: stations with 2 or more qualified (U/O) operators per crew.",
        "Recordable injury rate and first-90-day injuries (target zero injuries in the first 90 days).",
        "Scrap and rework by operator tenure band. Links training to quality outcomes.",
        "Trainer pool size: Certified OJT Trainers per department and shift.",
      ] },
    ],
  },
  {
    id: "tenure",
    title: "6. Tenure Pathway Detail",
    summary: "What training looks like at 1, 3, 5 and 10+ years.",
    blocks: [
      { type: "p", text: "Year 1. The employee is qualified and productive. Training now builds flexibility and quality ownership: a second workstation, reading SPC charts, 5-Why and fishbone problem solving, a Kaizen event, and a development conversation that sets Year 2 goals and gauges apprenticeship interest." },
      { type: "p", text: "Year 3. The employee knows the job deeply and starts multiplying that knowledge. TWI Job Instruction certification makes them an OJT trainer for new hires. They also take Lead Operator Fundamentals, the OPS Yellow Belt and SMED changeover reduction, and rotate to a third station. The registered Industrial Manufacturing Technician apprenticeship is offered as an optional, portable credential." },
      { type: "p", text: "Year 5. Training builds the leadership bench: Team Lead / Supervisor Development, a Green Belt DMAIC project targeting a top scrap or downtime contributor, incident investigation and Safety Committee membership, Gemba walks, and KPI/cost basics." },
      { type: "p", text: "Year 10+. Veterans hold critical process knowledge, such as how the mills feel, bonding troubleshooting and die setups. Training formalizes their role as mentors and subject-matter experts. They write One-Point Lessons and work instructions, build knowledge-transfer and succession plans, and lead the safety culture. Optional Black Belt and Universite Groupe SEB courses keep veterans growing." },
    ],
  },
];
