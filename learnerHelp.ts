import { helpCopy, type HelpCopy, type HelpLang, type HelpStep } from './helpContent.ts';

export const LEARNER_HELP_PATH = '/learn';

const SHOT = { imageWidth: 600, imageHeight: 1298 } as const;

const EN_STEPS: readonly HelpStep[] = [
  {
    id: 'signin',
    title: 'Sign in',
    body: 'Enter your email on the home page and press Send link. Open the link in that email. There is no password.',
    image: '/guide/learner-signin.webp',
    imageAlt: 'The home page sign-in box, with an email field and the Send link button.',
    ...SHOT,
  },
  {
    id: 'profile',
    title: 'Set up Profile',
    body: 'Open Profile. Add a display name if you want one. Dark is the starting theme. Light, Retro 95, and System are there too. Your @username shows here after you choose one.',
    image: '/guide/learner-profile.webp',
    imageAlt: 'Profile, with the display name and the Light, Dark, System, and Retro 95 themes.',
    ...SHOT,
  },
  {
    id: 'level',
    title: 'Choose a practice band',
    body: 'On Reading / Listening, choose B1, B2, or C1. These labels are for practice. They are not an official exam, and they do not guarantee a result.',
    image: '/guide/learner-level.webp',
    imageAlt: 'Reading and Listening, with Reading selected and the level set to B1.',
    ...SHOT,
  },
  {
    id: 'practice',
    title: 'Reading and Listening',
    body: 'Stay on Reading / Listening. Choose Text or Dialogue, then a topic, and press Start Learning. In the Retro 95 theme that button says Generate Exercise. For listening, use the player, then answer the questions.',
    image: '/guide/learner-practice.webp',
    imageAlt: 'Text selected, with a topic, a length, and the Start Learning button.',
    ...SHOT,
  },
  {
    id: 'grammar',
    title: 'Grammar',
    body: 'Open Grammar. Choose Fill in the blanks, Phrasal verbs, or Put in order. Then choose B1, B2, or C1.',
    image: '/guide/learner-grammar.webp',
    imageAlt: 'Grammar, with B1 and Fill in the blanks selected, plus Phrasal verbs and Put in order.',
    ...SHOT,
  },
  {
    id: 'vocab',
    title: 'Vocabulary builder',
    body: 'In a lesson, tap a word and press Save word. Open Vocabulary builder and practise saved words with Flashcards or Quiz.',
    image: '/guide/learner-vocab.webp',
    imageAlt: 'Vocabulary builder, with Flashcards and Quiz, and one saved word.',
    ...SHOT,
  },
  {
    id: 'saved',
    title: 'Saved lessons',
    body: 'Open Saved lessons. Your recent reading, listening, and grammar sets are listed. Open one to do it again. Filter with All, Reading, Listening, or Grammar.',
    image: '/guide/learner-saved.webp',
    imageAlt: 'Saved lessons, filtered by All, with a saved reading and Open and Share.',
    ...SHOT,
  },
  {
    id: 'tasks',
    title: 'Task packs',
    body: 'Open Tasks and turn Tasks on. A pack is one reading, one listening, and one grammar exercise. The lessons appear in Task packs.',
    image: '/guide/learner-tasks.webp',
    imageAlt: 'Tasks turned on, with Daily or Weekly, and packs per day.',
    ...SHOT,
  },
  {
    id: 'challenge',
    title: 'Daily challenge',
    body: 'Open Daily challenge and choose B1, B2, or C1. You get one reading, one listening, and one grammar part, and one scored attempt. It renews at midnight in Madrid.',
    image: '/guide/learner-challenge.webp',
    imageAlt: 'Daily challenge, with B1, B2, and C1, and Start today’s challenge.',
    ...SHOT,
  },
  {
    id: 'scoreboard',
    title: 'Scoreboard',
    body: 'Open Scoreboard. Recreativa opens on Today, with Yesterday beside it. Most exercises is the first ranking. Highest % is the other one.',
    image: '/guide/learner-scoreboard.webp',
    imageAlt: 'The Recreativa scoreboard on Today, with Most exercises and Highest %.',
    ...SHOT,
  },
  {
    id: 'legends',
    title: 'Retro Legends',
    body: 'Open Retro Legends. A grey badge is still to earn. A lit badge is earned, on the Earned shelf. Tap a badge to read what it marks.',
    image: '/guide/learner-legends.webp',
    imageAlt: 'Retro Legends, with a lit badge on the Earned shelf and grey badges still to earn.',
    ...SHOT,
  },
  {
    id: 'share',
    title: 'Share an exercise',
    body: 'When you finish, press Share. Choose a username if you do not have one yet. Send the link, including on WhatsApp. A friend can try that exercise without an account.',
    image: '/guide/learner-share.webp',
    imageAlt: 'A saved exercise with Share open, and the WhatsApp and Email buttons.',
    ...SHOT,
  },
  {
    id: 'progress',
    title: 'My progress',
    body: 'Open My progress to see your results. Press Download PDF to keep a copy.',
    image: '/guide/learner-progress.webp',
    imageAlt: 'The progress page, titled Mi progreso, with Download PDF and the latest scores.',
    ...SHOT,
  },
];

const ES_STEPS: readonly HelpStep[] = [
  {
    id: 'signin',
    title: 'Entrar',
    body: 'Escribe tu correo en la página de inicio y pulsa «Send link» (enviar enlace). Abre el enlace del correo. No hay contraseña.',
    image: '/guide/learner-signin.webp',
    imageAlt: 'El acceso en la página de inicio, con el correo y el botón Send link.',
    ...SHOT,
  },
  {
    id: 'profile',
    title: 'El Profile',
    body: 'Abre «Profile». Añade un nombre para mostrar si quieres. «Dark» es el aspecto inicial. «Light», «Retro 95» y «System» siguen ahí. Tu @usuario se muestra aquí cuando lo eliges.',
    image: '/guide/learner-profile.webp',
    imageAlt: 'Profile, con el nombre para mostrar y los temas Light, Dark, System y Retro 95.',
    ...SHOT,
  },
  {
    id: 'level',
    title: 'Elegir una banda de práctica',
    body: 'En «Reading / Listening» elige B1, B2 o C1. Esas etiquetas son para practicar. No son un examen oficial y no garantizan un resultado.',
    image: '/guide/learner-level.webp',
    imageAlt: 'Reading y Listening, con Reading elegido y el nivel en B1.',
    ...SHOT,
  },
  {
    id: 'practice',
    title: 'Reading y Listening',
    body: 'Sigue en «Reading / Listening». Elige «Text» o «Dialogue», luego un tema, y pulsa «Start Learning» (Empezar a aprender). En el tema «Retro 95» ese botón dice «Generate Exercise». En listening, usa el reproductor y después responde.',
    image: '/guide/learner-practice.webp',
    imageAlt: 'Text elegido, con un tema, una longitud y el botón Start Learning.',
    ...SHOT,
  },
  {
    id: 'grammar',
    title: 'Grammar',
    body: 'Abre «Grammar». Elige «Fill in the blanks», «Phrasal verbs» o «Put in order». Después elige B1, B2 o C1.',
    image: '/guide/learner-grammar.webp',
    imageAlt: 'Grammar, con B1 y Fill in the blanks, más Phrasal verbs y Put in order.',
    ...SHOT,
  },
  {
    id: 'vocab',
    title: 'Vocabulary builder',
    body: 'En una lección, toca una palabra y pulsa «Save word». Abre «Vocabulary builder» y practica las palabras guardadas con «Flashcards» o «Quiz».',
    image: '/guide/learner-vocab.webp',
    imageAlt: 'Vocabulary builder, con Flashcards y Quiz, y una palabra guardada.',
    ...SHOT,
  },
  {
    id: 'saved',
    title: 'Saved lessons',
    body: 'Abre «Saved lessons». Ahí están tus sets recientes de reading, listening y grammar. Abre uno para hacerlo otra vez. Filtra con «All», «Reading», «Listening» o «Grammar».',
    image: '/guide/learner-saved.webp',
    imageAlt: 'Saved lessons, filtrado por All, con un reading guardado y los botones Open y Share.',
    ...SHOT,
  },
  {
    id: 'tasks',
    title: 'Task packs',
    body: 'Abre «Tasks» y pon «Tasks» en «On». Un pack es un reading, un listening y un grammar. Las lecciones aparecen en «Task packs».',
    image: '/guide/learner-tasks.webp',
    imageAlt: 'Tasks en On, con Daily o Weekly y los packs por día.',
    ...SHOT,
  },
  {
    id: 'challenge',
    title: 'Daily challenge',
    body: 'Abre «Daily challenge» y elige B1, B2 o C1. Hay un reading, un listening y un grammar, y un intento con puntuación. Se renueva a medianoche en Madrid.',
    image: '/guide/learner-challenge.webp',
    imageAlt: 'Daily challenge, con B1, B2 y C1, y el botón Start today’s challenge.',
    ...SHOT,
  },
  {
    id: 'scoreboard',
    title: 'Scoreboard',
    body: 'Abre «Scoreboard». «Recreativa» se abre en «Today», con «Yesterday» al lado. «Most exercises» es el primer orden. «Highest %» es el otro.',
    image: '/guide/learner-scoreboard.webp',
    imageAlt: 'El marcador Recreativa en Today, con Most exercises y Highest %.',
    ...SHOT,
  },
  {
    id: 'legends',
    title: 'Retro Legends',
    body: 'Abre «Retro Legends». Una insignia gris está por ganar. Una encendida está ganada, en la estantería «Earned». Toca una para leer qué marca.',
    image: '/guide/learner-legends.webp',
    imageAlt: 'Retro Legends, con una insignia encendida en Earned y otras grises por ganar.',
    ...SHOT,
  },
  {
    id: 'share',
    title: 'Compartir un ejercicio',
    body: 'Al terminar, pulsa «Share». Elige un usuario si todavía no tienes uno. Envía el enlace, también por WhatsApp. Un amigo puede probar ese ejercicio sin cuenta.',
    image: '/guide/learner-share.webp',
    imageAlt: 'Un ejercicio guardado con Share abierto, y los botones WhatsApp y Email.',
    ...SHOT,
  },
  {
    id: 'progress',
    title: 'My progress',
    body: 'Abre «My progress» para ver tus resultados. Pulsa «Download PDF» para guardar una copia.',
    image: '/guide/learner-progress.webp',
    imageAlt: 'La página de progreso, titulada Mi progreso, con Download PDF y las últimas notas.',
    ...SHOT,
  },
];

export function learnerHelpPageFromPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return path === LEARNER_HELP_PATH;
}

export function learnerHelpCopy(lang: HelpLang): HelpCopy {
  const base = helpCopy(lang);
  const steps = lang === 'es' ? ES_STEPS : EN_STEPS;
  if (lang === 'es') {
    return {
      ...base,
      documentTitle: 'Para alumnos – Daily English Test',
      kicker: 'Para alumnos',
      heading: 'Cómo funciona',
      intro: 'Una guía breve para quien practica por su cuenta, sin academia.',
      steps,
      faq: [],
    };
  }
  return {
    ...base,
    documentTitle: 'For learners – Daily English Test',
    kicker: 'For learners',
    heading: 'How it works',
    intro: 'A short guide for someone practising on their own, without an academy.',
    steps,
    faq: [],
  };
}
