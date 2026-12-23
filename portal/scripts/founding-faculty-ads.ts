import type { AdvertQuestion } from "../src/lib/db/schema";

/** What differs between the six ads. Everything else is the same text in each. */
type Ad = { title: string; area: string; who: string; role: string; qualifications: string[]; built: string; question: string };

const INTRO =
  "Daanish University is an emerging institution in Islamabad, Pakistan, operating independently under a trust. It offers rigorous STEAM (Science, Technology, Engineering, Arts & Mathematics) education that converges with civilizational values to shape the future leaders of Pakistan. We aim to develop graduates with strong fundamentals, multidisciplinary ability and ethical grounding, drawn from diverse socio-economic backgrounds purely on merit.";

const PROGRAMS =
  "Daanish opens in 2027 with three undergraduate programs built on a shared common core: Computer Engineering, Bioengineering and Humanities & Social Sciences. We will grow carefully, adding programs only where we can do substantive and meaningful work.";

const TEACH =
  "Learning is problem-based and built on a design-build model: from the first semester, students design, build and test in teams, on problems that matter. We are developing this model with international collaborators. There are no departments. The university works as one faculty team, and courses are designed, and often taught, across disciplines.";

const OFFER =
  "Academic freedom, balanced teaching loads, transparent policies and a highly competitive package with housing, healthcare and relocation support. Construction is under way on our fully residential 50-acre campus in a picturesque setting on Park Road, Islamabad, and our first buildings, which will house the first cohort, will be ready by Spring 2027.";

const SCHOLARSHIP = "A strong record of scholarship and a real commitment to teaching";
const OPEN_TO = "Open to Pakistani nationals and international scholars, with visa and relocation support";
const INSTITUTES =
  "Your own research will find a home in the interdisciplinary research institutes the university will start on Pakistan's pressing challenges, beginning with those tied to our founding programs.";
const BUILT_LAB = "such as a lab, course or program,";
const BUILT_GROUP = "such as a course, program or research group,";

const ADS: Ad[] = [
  {
    title: "Founding Faculty, Computing & Electrical Engineering",
    area: "Computing & Electrical Engineering",
    who: "Accomplished engineers and computer scientists, at any stage of their career,",
    role: `Computer Engineering is a founding program, designed broadly to span electrical engineering and computer science. You will help build it, and teach in it and in the common core. Areas include:
• programming and computing in the common core
• AI, machine learning and intelligent systems
• digital, embedded and computer systems
• circuits, signals and communications
You will design these courses largely from scratch and set up the first computing and maker labs, where students design, build and test real hardware and software. ${INSTITUTES}`,
    qualifications: [
      "A PhD in electrical engineering, computer engineering, computer science or a closely related field",
      SCHOLARSHIP,
      "Industry or start-up experience, or experience building labs, courses or programs, counts strongly",
    ],
    built: BUILT_LAB,
    question: "Choose a problem facing Pakistan that a first-year team could tackle with hardware and software they build themselves. How would you guide them through it?",
  },
  {
    title: "Founding Faculty, Life Sciences & Bioengineering",
    area: "Life Sciences & Bioengineering",
    who: "Accomplished life scientists and bioengineers, at any stage of their career,",
    role: `Bioengineering is a founding program, built on a clean slate around molecular and synthetic biology, with a strong focus on agriculture and food. You will help build it, and teach in it and in the common core. Areas include:
• cell and molecular biology, and genetics
• synthetic biology and genome engineering
• agricultural and food biotechnology
• microbiology and computational biology
You will design these courses largely from scratch and set up the first biology laboratories and their biosafety systems. ${INSTITUTES}`,
    qualifications: [
      "A PhD in biology, biotechnology, molecular biology, microbiology, plant sciences, bioengineering, biomedical engineering or a closely related life-science field",
      SCHOLARSHIP,
      "Experience building labs, courses or programs counts strongly",
    ],
    built: BUILT_LAB,
    question: "Choose a problem in Pakistan's agriculture, food or health that biology can help solve. How would you take first-year students through designing a solution?",
  },
  {
    title: "Founding Faculty, Humanities & Social Sciences",
    area: "Humanities & Social Sciences",
    who: "Accomplished scholars in the humanities and social sciences, at any stage of their career,",
    role: `Humanities & Social Sciences is a founding program of the university, not an add-on. It carries forward our Charter's commitment to civilizational studies: helping students understand themselves, their society and the world, in Pakistan's own context. You will build this program and teach in it and in the common core, across history, philosophy and ethics, sociology and anthropology, literature and languages, Islamic and civilizational thought, and technology and society.
We are not hiring for a fixed specialism. We want people who can build the program and teach its courses, and who will help shape an untraditional way of teaching the humanities through real questions: fieldwork, oral history, archives, translation, public writing, and projects alongside engineers and bioengineers. Your own scholarship will have room to grow.`,
    qualifications: [
      "A PhD in history, philosophy, sociology, anthropology, literature, Islamic studies or a closely related field",
      SCHOLARSHIP,
      "Experience building courses or programs counts strongly",
    ],
    built: BUILT_GROUP,
    question: "Choose a question about Pakistan's society, history or ideas that every engineer and scientist should grapple with. How would you teach it to first-year students?",
  },
  {
    title: "Founding Faculty, Mathematics",
    area: "Mathematics",
    who: "Accomplished mathematicians, at any stage of their career,",
    role: `As founding faculty in Mathematics, you will teach mathematics where students need it, in the common core and across all three programs. That could include:
• calculus, linear algebra and proof
• discrete mathematics and probability for computer engineers
• modelling and differential equations for bioengineers
• statistics for the social sciences
You will design these courses largely from scratch, help set the quantitative standards of the university, and mentor students in research and competitions. Your research, pure or applied, will be supported, and applied work will find a home in the university's interdisciplinary research institutes on Pakistan's pressing challenges.`,
    qualifications: [
      "A PhD in mathematics, applied mathematics or statistics",
      SCHOLARSHIP,
      "Experience in curriculum design, or in modelling, data science or computational mathematics, counts strongly",
    ],
    built: BUILT_GROUP,
    question: "Choose one idea in mathematics that every engineer or scientist should truly understand. How would you teach it to first-year students through a real problem?",
  },
  {
    title: "Founding Faculty, Physics",
    area: "Physics",
    who: "Accomplished physicists, at any stage of their career,",
    role: `As founding faculty in Physics, you will teach physics where students need it, in the common core and across all three programs. That could include:
• mechanics and electromagnetism in the first year
• electronics and semiconductor physics for computer engineers
• biophysics and thermodynamics for bioengineers
• the physics of energy and climate in the social sciences
You will design these courses largely from scratch and set up the first teaching laboratories and workshops. ${INSTITUTES}`,
    qualifications: ["A PhD in physics, applied physics or a closely related field", SCHOLARSHIP, "Experience building labs, courses or programs counts strongly"],
    built: BUILT_LAB,
    question: "Choose one experiment you would have every first-year student design and build. What would they learn from it?",
  },
  {
    title: "Founding Faculty, Chemistry",
    area: "Chemistry",
    who: "Accomplished chemists, at any stage of their career,",
    role: `As founding faculty in Chemistry, you will teach chemistry where students need it, in the common core and across all three programs. That could include:
• chemistry for engineers in the first year
• organic chemistry and biochemistry for bioengineers
• materials and electrochemistry for computer engineers
• the chemistry behind environmental and policy questions in the social sciences
You will design these courses largely from scratch and set up the first teaching laboratories and their safety systems. ${INSTITUTES}`,
    qualifications: ["A PhD in chemistry or a closely related field", SCHOLARSHIP, "Experience building labs, courses or programs counts strongly"],
    built: BUILT_LAB,
    question: "Choose a problem facing Pakistan that chemistry can help solve. How would you teach first-year students through it?",
  },
];

const letter = (a: Ad) => `A letter (max 2 pages) describing something you have built, ${a.built} and what you learned from it`;
const response = (a: Ad) => `A one-page response: "${a.question}"`;

const body = (a: Ad) => `${INTRO}

The role:
${a.role}

Who we seek:
Builders who would rather create than inherit. ${a.who} who care about teaching first-year students as much as advanced ones, and who do their best work in a small team where everyone carries real weight. Founders, innovators and team players who share our mission.
This role is not for you if you are looking for a department to belong to, a fixed syllabus or a narrow lane.

Qualifications:
${[...a.qualifications, OPEN_TO].map((q) => `• ${q}`).join("\n")}

Our programs:
${PROGRAMS}

How we teach:
${TEACH}

What we offer:
${OFFER}

How to apply:
Apply online on a rolling basis with:
• A detailed CV
• ${letter(a)}
• ${response(a)}
• Two references

Preferred start Spring 2027. Only shortlisted candidates are contacted. Daanish University is an equal-opportunity employer.`;

export const FOUNDING_ADS: { title: string; area: string; body: string; questions: AdvertQuestion[] }[] = ADS.map((a) => ({
  title: a.title,
  area: a.area,
  body: body(a),
  questions: [
    { key: "q1", label: letter(a), required: true },
    { key: "q2", label: response(a), required: true },
  ],
}));
