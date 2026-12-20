export type SeoSlug = 'listening-b2' | 'reading-c1' | 'vocabulario-b2-entrevista';

export type SeoQuestion = {
  prompt: string;
  options: [string, string, string, string];
  answer: number;
  why: string;
};

export type SeoWord = {
  term: string;
  meaning: string;
  spanish: string;
  example: string;
};

export type SeoFaq = {
  question: string;
  answer: string;
};

export type SeoPage = {
  slug: SeoSlug;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  level: 'B2' | 'C1';
  kind: 'listening' | 'reading' | 'vocab';
  overview: string;
  transcript?: string;
  passage?: string;
  readingMinutes?: number;
  questions: SeoQuestion[];
  words: SeoWord[];
  tips: string[];
  faqs: SeoFaq[];
};

export const SEO_ORIGIN = 'https://dailyenglishtest.es';

export const SEO_PAGES: SeoPage[] = [
  {
    slug: 'listening-b2',
    path: '/listening-b2',
    title: 'Listening B2 en inglés con audio, preguntas y respuestas gratis | Daily English Test',
    description: 'Practica un listening B2 en inglés con audio, cinco preguntas y respuestas. Material de práctica, no un examen oficial. Gratis y sin cuenta.',
    h1: 'Listening B2 en inglés con preguntas y respuestas',
    intro: 'Escucha una actualización de proyecto en inglés de nivel B2, responde cinco preguntas y revisa el vocabulario. Es práctica de comprensión oral, no un examen oficial ni un certificado.',
    level: 'B2',
    kind: 'listening',
    overview: 'Audio de una reunión breve sobre el calendario del proyecto Riverside, con preguntas de detalle y de intención.',
    transcript: 'Good morning, everyone. This is a short update on the Riverside project. We planned to finish the first design review on Thursday, but the client asked for two extra screens. That means the review moves to Monday morning. Please send your notes before Friday at noon. If a task is blocked, write it in the shared list today, not at the end of the week. The budget is still on track. We have not spent the extra design hours yet, so there is room to adjust the plan. After Monday review, we will lock the timeline and book the user tests for the following week. If you cannot join the review, tell me before Friday so I can share the recording. One more thing: the client wants a simple summary, not a long slide deck. Keep your comments short and practical. Thanks for the update yesterday, and see you on Monday.',
    questions: [
      { prompt: 'When will the first design review happen?', options: ['On Thursday', 'On Monday morning', 'On Friday at noon', 'Next month'], answer: 1, why: 'The speaker says the review moves to Monday morning.' },
      { prompt: 'Why did the review move?', options: ['The budget was cut', 'The client asked for two extra screens', 'The room was booked', 'The team finished early'], answer: 1, why: 'The client asked for two extra screens, so the review moved.' },
      { prompt: 'When should people send their notes?', options: ['Before Friday at noon', 'After the user tests', 'On Monday evening', 'At the end of the month'], answer: 0, why: 'The speaker asks for notes before Friday at noon.' },
      { prompt: 'What is true about the budget?', options: ['It is already overspent', 'It is still on track', 'It was cancelled', 'It only covers travel'], answer: 1, why: 'The speaker says the budget is still on track.' },
      { prompt: 'What should someone do if they cannot join the review?', options: ['Cancel the project', 'Say so before Friday', 'Write a long slide deck', 'Skip the user tests'], answer: 1, why: 'People who cannot join should say so before Friday so the recording can be shared.' },
    ],
    words: [
      { term: 'design review', meaning: 'a meeting to check and discuss a design', spanish: 'revisión de diseño', example: 'The design review moves to Monday morning.' },
      { term: 'on track', meaning: 'progressing as planned, without serious delay', spanish: 'según lo previsto', example: 'The budget is still on track.' },
      { term: 'blocked', meaning: 'unable to continue because something is stopping it', spanish: 'bloqueado', example: 'If a task is blocked, write it in the shared list today.' },
      { term: 'lock the timeline', meaning: 'to fix the schedule so it will not keep changing', spanish: 'cerrar el calendario', example: 'We will lock the timeline after the review.' },
      { term: 'slide deck', meaning: 'a set of slides used in a presentation', spanish: 'presentación de diapositivas', example: 'The client wants a simple summary, not a long slide deck.' },
    ],
    tips: [
      'Escucha una vez sin leer el texto. Luego abre la transcripción y comprueba qué palabras se te escaparon.',
      'En un listening B2, fíjate en cambios de plan: fechas, motivos y lo que te piden hacer después.',
      'Repite el audio a 0,9x si una frase va demasiado rápida, y vuelve a 1x cuando la entiendas.',
    ],
    faqs: [
      { question: '¿Este listening B2 es un examen oficial?', answer: 'No. Es material de práctica de nivel B2. Daily English Test no es un certificador oficial y no concede certificados.' },
      { question: '¿Necesito una cuenta para escuchar el audio?', answer: 'No. Puedes hacer este ejercicio como invitado. Si creas una cuenta, puedes guardar las palabras en tu vocabulario.' },
      { question: '¿Puedo ver la transcripción antes de responder?', answer: 'Sí, pero está oculta al principio para que puedas ponerte a prueba. Ábrela cuando quieras comprobar lo que oíste.' },
      { question: '¿Este ejercicio garantiza que suba mi nivel?', answer: 'No. Es práctica gratuita. No prometemos una mejora de nivel ni aprobar un examen.' },
    ],
  },
  {
    slug: 'reading-c1',
    path: '/reading-c1',
    title: 'Reading C1 en inglés gratis con texto, preguntas y respuestas | Daily English Test',
    description: 'Lee un texto C1 en inglés y responde cinco preguntas con explicación. Práctica de reading, no un examen oficial. Gratis y sin cuenta.',
    h1: 'Reading C1 en inglés gratis con preguntas y respuestas',
    intro: 'Lee un artículo breve de nivel C1 sobre el trabajo en remoto, responde cinco preguntas y guarda las expresiones clave. Es práctica de lectura, no un examen oficial ni un certificado.',
    level: 'C1',
    kind: 'reading',
    overview: 'Texto de unas 280 palabras sobre la cultura del trabajo en remoto, con preguntas de inferencia, tono y vocabulario.',
    readingMinutes: 3,
    passage: 'Remote work was once sold as a simple trade: fewer hours on a train, more hours that belonged to the person doing the job. The bargain has proved less tidy. Many teams now share a calendar that never quite closes, and the old boundary between the office and the evening has become a matter of personal discipline rather than a locked door. Some managers still treat visibility as a proxy for effort. If a colleague is slow to answer a message, the silence is read as absence, even when the work itself is finished and carefully checked. That habit rewards the person who stays conspicuously online, not necessarily the person who thinks before writing. There is a quieter cost as well. Informal knowledge used to travel in corridors: a warning about a difficult client, a shortcut in a clumsy spreadsheet, a joke that made a tense week bearable. Video calls can carry decisions, but they rarely carry that loose, unplanned talk. People who joined a company after the shift to remote work often say they know their tasks and still do not know their colleagues. None of this means the office should be restored by decree. A crowded commute is not a moral achievement, and plenty of focused work happens far from a shared desk. The harder question is whether a team can design habits that protect attention without pretending that presence on a screen is the same thing as trust. A weekly written update, a meeting that ends on time, and a clear rule about when nobody is expected to reply will not solve every problem. They do, however, make the new arrangement less dependent on guesswork. The companies that handle this well tend to be explicit. They say what good work looks like, and they stop using instant replies as a substitute for judgment.',
    questions: [
      { prompt: 'What does the writer suggest about the original promise of remote work?', options: ['It was simpler in theory than in practice', 'It completely removed the need for managers', 'It made every commute illegal', 'It only helped people who dislike trains'], answer: 0, why: 'The text says remote work was sold as a simple trade, but the bargain has proved less tidy.' },
      { prompt: 'How does the writer view managers who treat slow replies as absence?', options: ['As careful guardians of quality', 'As people who confuse visibility with effort', 'As experts in informal conversation', 'As supporters of shorter meetings'], answer: 1, why: 'The writer says some managers treat visibility as a proxy for effort and read silence as absence.' },
      { prompt: 'What does "that loose, unplanned talk" refer to?', options: ['Formal video decisions', 'Informal knowledge that used to travel in corridors', 'The weekly written update', 'A locked office door'], answer: 1, why: 'The previous sentences describe informal knowledge, warnings, shortcuts, and jokes shared in corridors.' },
      { prompt: 'Which statement best matches the writer\'s attitude?', options: ['Remote work should be banned immediately', 'Offices are always better than any remote habit', 'Remote work can work if teams set explicit habits', 'Instant replies are the best measure of trust'], answer: 2, why: 'The writer does not demand a return to the office, but asks for explicit habits that protect attention and trust.' },
      { prompt: 'In this text, "by decree" most nearly means:', options: ['by a sudden official order', 'by a long commute', 'by a weekly update', 'by personal discipline'], answer: 0, why: 'The writer says the office should not be restored by decree, meaning by a top-down order.' },
    ],
    words: [
      { term: 'proxy', meaning: 'something used in place of the real measure', spanish: 'indicador sustituto', example: 'Some managers still treat visibility as a proxy for effort.' },
      { term: 'conspicuously', meaning: 'in a way that is easy for other people to notice', spanish: 'de forma muy visible', example: 'That habit rewards the person who stays conspicuously online.' },
      { term: 'boundary', meaning: 'the line that separates one area or time from another', spanish: 'límite', example: 'The old boundary between the office and the evening has become a matter of personal discipline.' },
      { term: 'by decree', meaning: 'by an official order rather than by agreement', spanish: 'por decreto', example: 'The office should not be restored by decree.' },
      { term: 'explicit', meaning: 'stated clearly, so people do not have to guess', spanish: 'explícito', example: 'The companies that handle this well tend to be explicit.' },
      { term: 'guesswork', meaning: 'decisions based on guessing rather than clear information', spanish: 'conjeturas', example: 'Clear rules make the arrangement less dependent on guesswork.' },
    ],
    tips: [
      'Lee el texto entero una vez sin mirar las preguntas. Después vuelve a los párrafos que sostienen cada respuesta.',
      'En C1, una pregunta de tono no se responde con una palabra suelta: busca la actitud del autor en todo el párrafo.',
      'Si una expresión es nueva, léela dentro de la frase antes de mirar la definición.',
    ],
    faqs: [
      { question: '¿Este reading C1 es un examen oficial?', answer: 'No. Es un texto de práctica de nivel C1. Daily English Test no certifica niveles ni emite títulos oficiales.' },
      { question: '¿Puedo hacer el reading sin registrarme?', answer: 'Sí. El texto, las preguntas y las explicaciones están disponibles sin cuenta.' },
      { question: '¿Las explicaciones citan el texto?', answer: 'Sí. Después de responder verás una explicación que señala la parte del texto que sostiene la respuesta.' },
      { question: '¿Daily English Test promete que aprobaré un examen C1?', answer: 'No. Es práctica de lectura. No garantizamos resultados de examen ni una subida de nivel.' },
    ],
  },
  {
    slug: 'vocabulario-b2-entrevista',
    path: '/vocabulario-b2-entrevista',
    title: 'Vocabulario B2 en inglés para entrevista de trabajo con ejercicios | Daily English Test',
    description: 'Practica vocabulario B2 en inglés para una entrevista de trabajo con preguntas y flashcards. Material de práctica, no un examen oficial.',
    h1: 'Vocabulario B2 en inglés para entrevista de trabajo',
    intro: 'Completa seis frases de entrevista y repasa ocho expresiones B2 con flashcards. Es práctica de vocabulario, no un examen oficial ni un certificado.',
    level: 'B2',
    kind: 'vocab',
    overview: 'Seis preguntas de vocabulario en contexto de entrevista y ocho flashcards con definición y frase de ejemplo.',
    questions: [
      { prompt: 'The interviewer asked me to ____ my last project, including the problem and the result.', options: ['walk me through', 'walk through', 'walking through', 'walked through'], answer: 1, why: 'After "to", use the base form: walk through.' },
      { prompt: 'She has a strong ____ of delivering projects on time.', options: ['track record', 'room for growth', 'slide deck', 'guesswork'], answer: 0, why: 'A track record is the history of what someone has already done.' },
      { prompt: 'In this role you will join a ____ team of designers, writers, and engineers.', options: ['cross-functional', 'conspicuous', 'blocked', 'ordinary'], answer: 0, why: 'Cross-functional means the team includes people from different kinds of work.' },
      { prompt: 'We need someone who can ____ even when the schedule is short.', options: ['meet tight deadlines', 'go dead', 'split up', 'take a proxy'], answer: 0, why: 'Meet tight deadlines means finish the work even when there is little time.' },
      { prompt: 'If you make a mistake, the manager wants you to ____ and fix it.', options: ['take ownership', 'take a commute', 'take a corridor', 'take visibility'], answer: 0, why: 'Take ownership means accept responsibility and deal with the problem.' },
      { prompt: 'The course is useful, but I still need more ____ with real clients.', options: ['hands-on experience', 'slide deck', 'design review', 'night flight'], answer: 0, why: 'Hands-on experience is practical experience, not only theory.' },
    ],
    words: [
      { term: 'track record', meaning: 'a person\'s past results that show what they can do', spanish: 'historial de resultados', example: 'She has a strong track record of delivering projects on time.' },
      { term: 'meet tight deadlines', meaning: 'to finish work even when the time limit is short', spanish: 'cumplir plazos ajustados', example: 'We need someone who can meet tight deadlines.' },
      { term: 'cross-functional', meaning: 'involving people from different kinds of work', spanish: 'multidisciplinar', example: 'You will join a cross-functional team of designers and engineers.' },
      { term: 'take ownership', meaning: 'to accept responsibility for a task or a problem', spanish: 'asumir la responsabilidad', example: 'If you make a mistake, take ownership and fix it.' },
      { term: 'key takeaway', meaning: 'the most important point to remember from something', spanish: 'idea principal', example: 'The key takeaway from the interview was the need for clearer updates.' },
      { term: 'hands-on experience', meaning: 'practical experience gained by doing the work', spanish: 'experiencia práctica', example: 'I still need more hands-on experience with real clients.' },
      { term: 'room for growth', meaning: 'a real chance to learn more and take on more responsibility', spanish: 'margen para crecer', example: 'I am looking for a role with room for growth.' },
      { term: 'walk me through', meaning: 'to explain each step of something in order', spanish: 'explícame paso a paso', example: 'Could you walk me through your last project?' },
    ],
    tips: [
      'Aprende la expresión dentro de una frase de entrevista, no solo la traducción suelta.',
      'En voz alta, responde con un ejemplo corto: situación, acción y resultado.',
      'Repasa las flashcards al día siguiente. Si dudas, vuelve a la frase de ejemplo.',
    ],
    faqs: [
      { question: '¿Este vocabulario B2 sirve para un examen oficial?', answer: 'Puedes usarlo para practicar inglés de nivel B2. Daily English Test no es un centro examinador y no da certificados oficiales.' },
      { question: '¿Puedo usar las flashcards sin cuenta?', answer: 'Sí. Puedes girar las tarjetas y hacer el quiz sin registrarte. Para guardar las palabras hace falta una cuenta gratuita.' },
      { question: '¿Las definiciones están en inglés?', answer: 'Sí. Cada tarjeta muestra una definición breve en inglés, el significado en español y una frase de entrevista.' },
      { question: '¿Cuántos ejercicios puedo hacer gratis al día?', answer: 'Puedes hacer esta página sin cuenta. Si te registras, puedes practicar cada día ejercicios gratis con tus propios temas, con el límite diario de la cuenta gratuita.' },
    ],
  },
];

export function seoPageBySlug(slug: string): SeoPage | undefined {
  return SEO_PAGES.find((page) => page.slug === slug);
}

export function seoSlugFromPath(path: string): SeoSlug | null {
  const clean = path.replace(/\/+$/, '') || '/';
  const slug = clean.slice(1);
  return SEO_PAGES.some((page) => page.slug === slug) ? slug as SeoSlug : null;
}

export function seoCanonical(page: SeoPage): string {
  return `${SEO_ORIGIN}${page.path}`;
}

export function spokenWordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
