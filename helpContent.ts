import { formatEuro, PUBLIC_PLANS, VAT_PERCENT } from './billingPlans.ts';
import { customTopicLimitSentence } from './freeLessons.ts';
import { SAVED_LESSON_LIMIT } from './savedLessonMeta.ts';

export const HELP_PATH = '/help';
export const HELP_CONTACT = 'info@dailyenglishtest.es';
/** Stored only for the language of this page. */
export const HELP_LANG_KEY = 'help-lang';

const LINK = /\[\[([^\]|]+)\|([^\]|]+)\]\]/g;

export type HelpLang = 'en' | 'es';

export type HelpBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] };

export type HelpStep = {
  id: string;
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
};

export type HelpFaq = {
  id: string;
  question: string;
  blocks: HelpBlock[];
};

export type HelpCopy = {
  lang: HelpLang;
  htmlLang: 'en' | 'es';
  documentTitle: string;
  kicker: string;
  heading: string;
  intro: string;
  stepsLabel: string;
  questions: string;
  stuck: string;
  languageLabel: string;
  steps: readonly HelpStep[];
  faq: readonly HelpFaq[];
};

export function helpPageFromPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return path === HELP_PATH;
}

export function helpLangFromSearch(search: string): HelpLang | null {
  const value = new URLSearchParams(search).get('lang')?.trim().toLowerCase() ?? '';
  if (value === 'es' || value === 'en') return value;
  return null;
}

/** The address wins when it asks for en or es. Otherwise a saved es choice. Anything else is English. */
export function readHelpLang(search: string, stored: string | null | undefined): HelpLang {
  return helpLangFromSearch(search) ?? (stored === 'es' ? 'es' : 'en');
}

/** Visible words, with link labels kept and addresses removed. */
export function helpPlainText(value: string): string {
  return value.replace(LINK, '$1');
}

export type HelpLinkPart = { kind: 'text'; text: string } | { kind: 'link'; label: string; href: string };

export function helpParts(value: string): HelpLinkPart[] {
  const parts: HelpLinkPart[] = [];
  let cursor = 0;
  for (const match of value.matchAll(LINK)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ kind: 'text', text: value.slice(cursor, index) });
    parts.push({ kind: 'link', label: match[1], href: match[2] });
    cursor = index + match[0].length;
  }
  if (cursor < value.length) parts.push({ kind: 'text', text: value.slice(cursor) });
  return parts;
}

function academyExamplePrices(lang: HelpLang): string {
  return PUBLIC_PLANS
    .filter((plan) => plan.seats != null)
    .map((plan) => (
      lang === 'es'
        ? `Hasta ${plan.seats} alumnos: ${formatEuro(plan.amountCents)} al mes`
        : `Up to ${plan.seats} students is ${formatEuro(plan.amountCents)} per month`
    ))
    .join('. ');
}

const premium = PUBLIC_PLANS.find((plan) => plan.key === 'premium');
const premiumPrice = premium ? formatEuro(premium.amountCents) : '';

const SHOT = { imageWidth: 600, imageHeight: 1298 } as const;

const EN_STEPS: readonly HelpStep[] = [
  {
    id: 'signin',
    title: 'Sign in',
    body: 'On the home page, press Academy owners. The same item is in the menu. Enter your email and press Send academy link. Open the link in that email. There is no password. A new academy does not need an invitation.',
    image: '/guide/academy-signin.webp',
    imageAlt: 'The Academy owners page, with an email box and the Send academy link button.',
    ...SHOT,
  },
  {
    id: 'create',
    title: 'Create your academy',
    body: 'After you sign in, if this account is not an academy yet, the page says “Make this account an academy.” Your lessons, results, vocabulary, and badges stay on this account. Press Open my academy. On My academy, enter a name and press Create academy. The page then shows that name. A private pilot invitation turns the account into an academy when you press Activate academy. Then you name the academy here.',
    image: '/guide/academy-create.webp',
    imageAlt: 'Signed in on Academy owners, with the button Open my academy.',
    ...SHOT,
  },
  {
    id: 'invite',
    title: 'Copy the invite link',
    body: 'My academy shows the invite code in large letters, and the full link under the buttons. The link ends with /join?code= and the code. Press Copy. The page says “Link copied.” Send that link, or read out the code. The code is 6 to 8 letters or numbers. Press New code only when you want a new link. The old link then stops working.',
    image: '/guide/academy-invite.webp',
    imageAlt: 'The invite code on My academy, with Copy, New code, and the full join link.',
    imageWidth: 600,
    imageHeight: 408,
  },
  {
    id: 'join',
    title: 'The student signs in and joins',
    body: 'The student opens the link on the device they will use. They enter an email and open the sign-in link. There is no password. The page is titled Join an academy and names the academy. They press Join this academy, or Not now. A pill labeled Student appears with their name. Their lessons are covered by the academy.',
    image: '/guide/academy-join.webp',
    imageAlt: 'Join an academy, with Join this academy and Not now.',
    ...SHOT,
  },
  {
    id: 'progress',
    title: 'Open a student',
    body: 'My academy lists each student, how many tests they have done, and their average score. Three cards show how many students have joined, tests this week, and the academy average. A pilot academy does not show a student cap. Press a name to open Student detail.',
    image: '/guide/academy-students.webp',
    imageAlt: 'The student count, tests this week, the academy average, and one student row.',
    imageWidth: 600,
    imageHeight: 546,
  },
  {
    id: 'pdf',
    title: 'Download the PDF',
    body: `On Student detail, press Download PDF. The student can press the same button on My progress. Saved lessons keeps that person’s latest ${SAVED_LESSON_LIMIT} reading and listening lessons and latest ${SAVED_LESSON_LIMIT} grammar sets. Opening one does not use a lesson. The academy cannot see saved lessons.`,
    image: '/guide/academy-pdf.webp',
    imageAlt: 'Student detail, with Download PDF above the reading, listening, and grammar results.',
    ...SHOT,
  },
];

const ES_STEPS: readonly HelpStep[] = [
  {
    id: 'signin',
    title: 'Entrar',
    body: 'En la página de inicio, pulsa «Academy owners». El mismo elemento está en el menú. Escribe tu correo y pulsa «Send academy link». Abre el enlace del correo. No hay contraseña. Una academia nueva no necesita invitación.',
    image: '/guide/academy-signin.webp',
    imageAlt: 'La página Academy owners, con el correo y el botón Send academy link.',
    ...SHOT,
  },
  {
    id: 'create',
    title: 'Crea tu academia',
    body: 'Después de entrar, si esta cuenta todavía no es una academia, la página dice «Make this account an academy.» (Haz de esta cuenta una academia). Tus lecciones, resultados, vocabulario e insignias se quedan en esta cuenta. Pulsa «Open my academy» (Abrir mi academia). En «My academy» (Mi academia) escribe un nombre y pulsa «Create academy» (Crear academia). La página muestra ese nombre. Una invitación privada de piloto convierte la cuenta en una academia al pulsar «Activate academy» (Activar academia). Después le pones el nombre aquí.',
    image: '/guide/academy-create.webp',
    imageAlt: 'Sesión iniciada en Academy owners, con el botón Open my academy.',
    ...SHOT,
  },
  {
    id: 'invite',
    title: 'Copia el enlace de invitación',
    body: '«My academy» muestra el código de invitación en letras grandes y el enlace completo debajo de los botones. El enlace termina en /join?code= seguido del código. Pulsa «Copy» (Copiar). La página dice «Link copied.» (Enlace copiado). Envía ese enlace o lee el código en voz alta. El código tiene de 6 a 8 letras o números. Pulsa «New code» (Código nuevo) solo cuando quieras un enlace nuevo. El enlace anterior deja de funcionar.',
    image: '/guide/academy-invite.webp',
    imageAlt: 'El código de invitación en My academy, con Copy, New code y el enlace completo.',
    imageWidth: 600,
    imageHeight: 408,
  },
  {
    id: 'join',
    title: 'El alumno entra y se une',
    body: 'El alumno abre el enlace en el dispositivo que va a usar. Escribe un correo y abre el enlace de acceso. No hay contraseña. La página se titula «Join an academy» (Unirse a una academia) y nombra la academia. Pulsa «Join this academy» (Unirse a esta academia) o «Not now» (Ahora no). Aparece una pastilla con la etiqueta «Student» (Alumno) y su nombre. Las lecciones las cubre la academia.',
    image: '/guide/academy-join.webp',
    imageAlt: 'Unirse a una academia, con Join this academy y Not now.',
    ...SHOT,
  },
  {
    id: 'progress',
    title: 'Abre la ficha de un alumno',
    body: '«My academy» lista a cada alumno, cuántos tests ha hecho y su nota media. Tres tarjetas muestran cuántos alumnos se han unido, los tests de esta semana y la media de la academia. Una academia de piloto no muestra un tope de alumnos. Pulsa un nombre para abrir «Student detail» (Ficha del alumno).',
    image: '/guide/academy-students.webp',
    imageAlt: 'El número de alumnos, los tests de esta semana, la media de la academia y la fila de un alumno.',
    imageWidth: 600,
    imageHeight: 546,
  },
  {
    id: 'pdf',
    title: 'Descarga el PDF',
    body: `En «Student detail», pulsa «Download PDF» (Descargar PDF). El alumno puede pulsar el mismo botón en «My progress» (Mi progreso). «Saved lessons» (Lecciones guardadas) conserva las ${SAVED_LESSON_LIMIT} últimas lecciones de lectura y audio y los ${SAVED_LESSON_LIMIT} últimos conjuntos de gramática de esa persona. Abrir una no gasta una lección. La academia no puede ver las lecciones guardadas.`,
    image: '/guide/academy-pdf.webp',
    imageAlt: 'La ficha del alumno, con Download PDF encima de los resultados de reading, listening y grammar.',
    ...SHOT,
  },
];

const EN_FAQ: readonly HelpFaq[] = [
  {
    id: 'invite-link',
    question: 'Where is the invite link, and how do I share it?',
    blocks: [
      {
        type: 'p',
        text: 'Sign in, then open My academy. If you have not created the academy yet, enter a name and press Create academy. After that, the page shows Invite code, a Copy button, a New code button, and the full link.',
      },
      {
        type: 'p',
        text: 'Copy places only the full join link on the clipboard, with the code in the address. Send that one link. Do not add the site address on its own, or a chat app can open the general page instead of the invite. If the browser blocks the copy, the page says “Select the link and copy it.” The link is written out under the buttons. The site does not email the students.',
      },
      {
        type: 'p',
        text: 'A student can also type the code on Profile. It is 6 to 8 letters or numbers. New code replaces the code. Share the new link. The previous link no longer matches an academy.',
      },
    ],
  },
  {
    id: 'student-joins',
    question: 'What does the student see, and how do they join?',
    blocks: [
      {
        type: 'p',
        text: 'On the invite link, before sign-in, they see: “You have been invited to join an academy. Sign in or create an account to join.” The code is saved on that device. They should open the sign-in email on the same device.',
      },
      {
        type: 'p',
        text: 'Sign-in is an email link. There is no password. The form says “We\'ll email you a sign-in link.” After they open it, the page is titled Join an academy. It says the account stays an individual learner, and it names the academy. They press Join this academy, or Not now.',
      },
      {
        type: 'p',
        text: 'If they are already signed in, the invite link opens Join an academy straight away.',
      },
      {
        type: 'p',
        text: 'After they join, the menu and the top of the screen show a pill labeled Student, with their name. The owner still has My academy. The student does not. On Profile they see the academy name and a Leave button. The plans text says the academy covers their lessons, so they do not take out a personal subscription.',
      },
      {
        type: 'p',
        text: 'If joining does not work, the page shows one of these messages:',
      },
      {
        type: 'ul',
        items: [
          'That code does not match an academy.',
          'This academy is full.',
          'This academy is not accepting students right now.',
          'You already belong to an academy.',
        ],
      },
    ],
  },
  {
    id: 'seats',
    question: 'How many students can join?',
    blocks: [
      {
        type: 'p',
        text: 'My academy shows a Students card with how many people have joined. A pilot academy does not stop at a set number of students. If the site owner set the academy up by hand, the same card shows that academy’s own limit.',
      },
      {
        type: 'p',
        text: `The example plans on the site are one monthly price for the whole academy, not a price per student. ${academyExamplePrices('en')}. Students are not charged.`,
      },
      {
        type: 'p',
        text: 'When every seat is taken on an academy that has a seat limit, the next person sees “This academy is full.” When the academy plan is off, they see “This academy is not accepting students right now.” Names and results that are already stored stay on the list. A pilot academy does not use that seat limit.',
      },
    ],
  },
  {
    id: 'progress',
    question: 'How do I check a student’s progress?',
    blocks: [
      {
        type: 'p',
        text: 'On My academy, each student row shows their name, the number of tests, and the average score. The average is the percentage of correct answers across their tests. Under that, the row shows the date and score of the last test.',
      },
      {
        type: 'p',
        text: 'Three cards sit above the list. Students is how many have joined of your seat limit. Tests this week counts tests since Monday in your local time, across the academy. Academy average is the average score of every test in the academy.',
      },
      {
        type: 'p',
        text: 'Press a student to open Student detail. At the top are three averages: Reading, Listening, and Grammar. Under them, tabs with the same names switch a level list. A level is listed only when that student has a test at that level. Each row shows the average and the number of tests.',
      },
      {
        type: 'p',
        text: 'Reading, listening, and grammar use B1, B2, and C1. Older reading and listening results saved as Beginner, Intermediate, or Advanced are shown as B1, B2, and C1. If a skill has no tests, the page says “No tests for this skill.”',
      },
      {
        type: 'p',
        text: 'Last 14 days is a chart of the average score on each day. If there were no scored tests, it says “No tests in the last 14 days.” Recent tests lists the latest four. View all shows the rest. Open a row to see wrong answers. The student’s answer is labeled “Their answer”.',
      },
      {
        type: 'p',
        text: 'Remove student is at the bottom of Student detail. The page asks you to confirm before it removes them.',
      },
    ],
  },
  {
    id: 'pdf',
    question: 'How do I download the progress PDF?',
    blocks: [
      {
        type: 'p',
        text: 'On Student detail, press Download PDF. That file is for the student you have open. The student can press Download PDF on their own My progress page. The same button is not on the academy list. Open the student first.',
      },
      {
        type: 'p',
        text: 'While the file is being made, the button says “Preparing PDF...”. The PDF is one page. It shows the student name, Reading, Listening, and Grammar averages, the level rows, a Last 14 days chart, and recent tests. If it cannot be made, the page says “Could not create the PDF. Try again.”',
      },
      {
        type: 'p',
        text: 'My progress, for the signed-in person, also shows Tests done, Average score, Day streak, Best score, and a chart of the last 10 scores.',
      },
    ],
  },
  {
    id: 'saved',
    question: 'What are Saved lessons?',
    blocks: [
      {
        type: 'p',
        text: `Saved lessons is in the menu. It keeps the latest ${SAVED_LESSON_LIMIT} reading and listening lessons, and the latest ${SAVED_LESSON_LIMIT} grammar sets, for the signed-in person. Filters show All, Reading, Listening, or Grammar. A lesson from Tasks shows a Task badge. Press Open to read or hear one again. Opening a saved lesson does not use a free lesson.`,
      },
      {
        type: 'p',
        text: 'An academy can see a student’s name, email, and test results. It cannot see their saved lessons. Saved lessons and progress stay after a pilot ends. They are not deleted.',
      },
    ],
  },
  {
    id: 'vocabulary',
    question: 'What is Vocabulary builder?',
    blocks: [
      {
        type: 'p',
        text: 'Vocabulary builder is in the menu, under Grammar, for a signed-in person, including academy students. Tick a key word in a reading or listening lesson, or press Save word in the word popup. The list shows the meaning, an example, where the word came from, and the date. You can search, filter by Reading, Listening, or From popup, and delete a word. Flashcards and a short quiz use only the saved words. The quiz needs at least 4 words.',
      },
    ],
  },
  {
    id: 'tasks',
    question: 'What are Tasks?',
    blocks: [
      {
        type: 'p',
        text: 'Tasks is in the menu for every signed-in person, including academy students. Turn tasks on, then choose daily or weekly, the level, and the pack. A pack is one reading exercise, one listening exercise, and one grammar exercise. Reading and listening can be Text or Dialogue. Grammar can be Fill in the blanks, Phrasal verbs, or Put in order. Vocabulary builder can be added as Flashcards or a Quiz. Leave it off and the pack stays the same. Shuffle picks a reading topic, a listening topic, and a grammar exercise for the level you selected. You can change those choices before you save.',
      },
      {
        type: 'p',
        text: 'Task packs lists each pack. Open a pack to start its exercises. A pack does not use a lesson. Opening a pack does not use another one. Only 5 task packs are kept. A new account starts with the daily email on. A reminder email can arrive when a pack is ready. That email also reminds you about the Daily Challenge. The email has a link to turn tasks off. Turning them off stays off until you turn them on again.',
      },
    ],
  },
  {
    id: 'practice',
    question: 'What can students practice?',
    blocks: [
      {
        type: 'p',
        text: 'Reading / Listening is the home practice. Choose Reading or Listening, then Text (“A story or monologue”) or Dialogue (“Two speakers”). Then choose a difficulty, a topic, a length, and how many questions, and press Start Learning.',
      },
      {
        type: 'ul',
        items: [
          'Difficulty for reading and listening: B1, B2, or C1.',
          'A new account chooses B1, B2, or C1 after the username. Daily Task packs then start on, with 1 pack, shuffled topics, reading text, and a listening dialogue. A saved A1 or A2 level is treated as B1. C2 is treated as C1. A blank level is treated as B2.',
          'Story length: 60, 100, or 140 words. Questions: 5, 8, or 10.',
          'Topics include Daily Life, School / College, Travel, and Any topic, which picks one at random.',
          'Listening plays the lesson. On a finished test it is tagged Audio. Tap a word in a text to see a meaning.',
        ],
      },
      {
        type: 'p',
        text: 'Grammar is a separate page in the menu. The levels are B1, B2, and C1. The exercises are Fill in the blanks, Phrasal verbs, and Put in order.',
      },
      {
        type: 'p',
        text: `Daily English Test is free for now. You do not enter a card. ${customTopicLimitSentence('en')} An active academy covers its owner and the students who have joined.`,
      },
    ],
  },
  {
    id: 'pilot',
    question: 'What is the academy pilot?',
    blocks: [
      {
        type: 'p',
        text: `A pilot is a private invitation for one academy. The link looks like /pilot?code= followed by a code. It is not in the public menu. To ask for one, email [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]].`,
      },
      {
        type: 'p',
        text: 'One invitation starts one academy from the moment the owner presses Activate. It does not end after a set number of days, and it does not stop at a set number of students. No card is taken, and the page does not start a payment.',
      },
      {
        type: 'p',
        text: 'The owner opens the link, signs in with the usual email link, and presses Activate academy. The code stays on that device and in the sign-in link. They then open My academy, name it, and invite students the usual way. Students who join are covered by the academy.',
      },
      {
        type: 'p',
        text: 'Pressing Activate again with the same account does not start a second academy. A second account cannot use the same code. One account cannot take a second pilot.',
      },
      {
        type: 'p',
        text: `Saved lessons and progress stay. The owner can email [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]] or look at the example plans.`,
      },
    ],
  },
  {
    id: 'plans',
    question: 'What do the plans cost? Are payments on?',
    blocks: [
      {
        type: 'p',
        text: 'Billing is not active. Paid plans are not on sale yet. Choosing a plan does not charge you, and the site does not ask for a card. No payment is taken until billing is turned on.',
      },
      {
        type: 'p',
        text: `The example prices are in euro per month and include ${VAT_PERCENT}% VAT. VAT is not added on top. Premium is ${premiumPrice} per month for one learner, with unlimited lessons. Academy prices are a fixed monthly price, not a price per student. ${academyExamplePrices('en')}.`,
      },
      {
        type: 'p',
        text: 'The same prices are written in the [[Terms of Use|/terms]]. The home page does not show a price list while the site is free for now. Students on an academy are not charged.',
      },
    ],
  },
  {
    id: 'privacy',
    question: 'Who can see a student’s results?',
    blocks: [
      {
        type: 'p',
        text: 'If you join an academy, that academy can see your name, your email, and your test results. On Student detail the owner can also open wrong answers. The academy cannot see your saved lessons.',
      },
      {
        type: 'p',
        text: 'You can leave the academy at any time from Profile. You must be at least 14 years old to use the site. Academies are responsible for consent for students under 14.',
      },
      {
        type: 'p',
        text: `The full notice is the [[Privacy Policy|/privacy]]. To ask about your data, email [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]].`,
      },
    ],
  },
  {
    id: 'contact',
    question: 'How do I contact you?',
    blocks: [
      {
        type: 'p',
        text: `Email [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]]. Use that address to ask for a pilot invitation, to ask about an academy, or to use the rights in the Privacy Policy.`,
      },
      {
        type: 'p',
        text: 'Who runs the site is on the [[Legal Notice|/legal]].',
      },
    ],
  },
];

const ES_FAQ: readonly HelpFaq[] = [
  {
    id: 'invite-link',
    question: '¿Dónde está el enlace de invitación y cómo lo comparto?',
    blocks: [
      {
        type: 'p',
        text: 'Entra en la cuenta y abre «My academy» (Mi academia). Si todavía no has creado la academia, escribe un nombre y pulsa «Create academy» (Crear academia). Después, la página muestra «Invite code» (Código de invitación), un botón «Copy» (Copiar), un botón «New code» (Código nuevo) y el enlace completo.',
      },
      {
        type: 'p',
        text: '«Copy» copia solo el enlace completo de unión, con el código en la dirección. Envía solo ese enlace. No añadas la dirección de la web aparte, o un chat puede abrir la página general en lugar de la invitación. Si el navegador lo bloquea, la página dice «Select the link and copy it.» (Selecciona el enlace y cópialo). El enlace está escrito debajo de los botones. La web no les envía el correo.',
      },
      {
        type: 'p',
        text: 'Un alumno también puede escribir el código en «Profile» (Perfil). Tiene de 6 a 8 letras o números. «New code» sustituye el código. Comparte el enlace nuevo. El anterior ya no corresponde a ninguna academia.',
      },
    ],
  },
  {
    id: 'student-joins',
    question: '¿Qué ve el alumno y cómo se une?',
    blocks: [
      {
        type: 'p',
        text: 'En el enlace de invitación, antes de entrar, ve este texto: «You have been invited to join an academy. Sign in or create an account to join.» (Te han invitado a una academia. Entra o crea una cuenta para unirte). El código se guarda en ese dispositivo. Conviene abrir el correo de acceso en el mismo dispositivo.',
      },
      {
        type: 'p',
        text: 'El acceso es un enlace que llega por correo. No hay contraseña. El formulario dice «We\'ll email you a sign-in link.» (Te enviaremos un enlace para entrar). Al abrirlo, la página se titula «Join an academy» (Unirse a una academia). Dice que la cuenta sigue siendo de un alumno individual y nombra la academia. Pulsa «Join this academy» (Unirse a esta academia) o «Not now» (Ahora no).',
      },
      {
        type: 'p',
        text: 'Si ya ha entrado, el enlace abre «Join an academy» directamente.',
      },
      {
        type: 'p',
        text: 'Después de unirse, el menú y la parte de arriba muestran una pastilla con la etiqueta «Student» (Alumno) y su nombre. El responsable sigue teniendo «My academy». El alumno no. En «Profile» ve el nombre de la academia y un botón «Leave» (Salir). El texto de los planes dice que la academia cubre sus lecciones, así que no hace falta una suscripción personal.',
      },
      {
        type: 'p',
        text: 'Si no puede unirse, la página muestra uno de estos mensajes, en inglés:',
      },
      {
        type: 'ul',
        items: [
          '«That code does not match an academy.» (Ese código no corresponde a ninguna academia.)',
          '«This academy is full.» (Esta academia está completa.)',
          '«This academy is not accepting students right now.» (Esta academia no admite alumnos ahora.)',
          '«You already belong to an academy.» (Ya perteneces a una academia.)',
        ],
      },
    ],
  },
  {
    id: 'seats',
    question: '¿Cuántos alumnos pueden unirse?',
    blocks: [
      {
        type: 'p',
        text: '«My academy» muestra una tarjeta «Students» (Alumnos) con cuántas personas se han unido. Una academia de piloto no se detiene en un número fijo de alumnos. Si el responsable de la web creó la academia a mano, la misma tarjeta muestra el límite de esa academia.',
      },
      {
        type: 'p',
        text: `Los planes de ejemplo de la web son un precio mensual para toda la academia, no un precio por alumno. ${academyExamplePrices('es')}. Los alumnos no pagan.`,
      },
      {
        type: 'p',
        text: 'Cuando no quedan plazas en una academia que tiene un límite, la siguiente persona ve «This academy is full.» (Esta academia está completa). Cuando el plan de academia está apagado, ve «This academy is not accepting students right now.» (Esta academia no admite alumnos ahora). Los nombres y los resultados que ya están guardados siguen en la lista. Una academia de piloto no usa ese límite de plazas.',
      },
    ],
  },
  {
    id: 'progress',
    question: '¿Cómo consulto el progreso de un alumno?',
    blocks: [
      {
        type: 'p',
        text: 'En «My academy», cada fila muestra el nombre, el número de tests y la nota media. La media es el porcentaje de respuestas correctas en sus tests. Debajo, la fila muestra la fecha y la nota del último test.',
      },
      {
        type: 'p',
        text: 'Encima de la lista hay tres tarjetas. «Students» (Alumnos) indica cuántos se han unido. Una academia de piloto no muestra un tope de alumnos. «Tests this week» (Tests de esta semana) cuenta los tests desde el lunes, en tu hora local, de toda la academia. «Academy average» (Media de la academia) es la nota media de todos los tests de la academia.',
      },
      {
        type: 'p',
        text: 'Pulsa un alumno para abrir «Student detail» (Ficha del alumno). Arriba hay tres medias: «Reading» (Lectura), «Listening» (Comprensión oral) y «Grammar» (Gramática). Debajo, unas pestañas con los mismos nombres cambian la lista de niveles. Un nivel solo aparece si ese alumno tiene un test de ese nivel. Cada fila muestra la media y el número de tests.',
      },
      {
        type: 'p',
        text: 'Lectura, listening y gramática usan B1, B2 y C1. Los resultados antiguos guardados como «Beginner», «Intermediate» o «Advanced» se muestran como B1, B2 y C1. Si una destreza no tiene tests, la página dice «No tests for this skill.» (No hay tests de esta destreza).',
      },
      {
        type: 'p',
        text: '«Last 14 days» (Últimos 14 días) es un gráfico con la nota media de cada día. Si no hubo tests puntuados, dice «No tests in the last 14 days.» (No hay tests en los últimos 14 días). «Recent tests» (Tests recientes) lista los cuatro últimos. «View all» (Ver todos) muestra el resto. Abre una fila para ver los fallos. La respuesta del alumno lleva la etiqueta «Their answer» (Su respuesta).',
      },
      {
        type: 'p',
        text: '«Remove student» (Quitar alumno) está al final de «Student detail». La página pide confirmación antes de quitarlo.',
      },
    ],
  },
  {
    id: 'pdf',
    question: '¿Cómo descargo el PDF de progreso?',
    blocks: [
      {
        type: 'p',
        text: 'En «Student detail», pulsa «Download PDF» (Descargar PDF). Ese archivo es del alumno que tienes abierto. El alumno puede pulsar «Download PDF» en su propia página «My progress» (Mi progreso). Ese botón no está en la lista de la academia. Primero abre al alumno.',
      },
      {
        type: 'p',
        text: 'Mientras se prepara el archivo, el botón dice «Preparing PDF...» (Preparando el PDF...). El PDF ocupa una página. Muestra el nombre del alumno, las medias de «Reading», «Listening» y «Grammar», las filas de nivel, un gráfico «Last 14 days» y los tests recientes. Si no se puede crear, la página dice «Could not create the PDF. Try again.» (No se ha podido crear el PDF. Inténtalo de nuevo).',
      },
      {
        type: 'p',
        text: '«My progress», para la persona que ha entrado, también muestra «Tests done» (Tests hechos), «Average score» (Nota media), «Day streak» (Racha de días), «Best score» (Mejor nota) y un gráfico de las 10 últimas notas.',
      },
    ],
  },
  {
    id: 'saved',
    question: '¿Qué son las «Saved lessons»?',
    blocks: [
      {
        type: 'p',
        text: `«Saved lessons» (Lecciones guardadas) está en el menú. Guarda las ${SAVED_LESSON_LIMIT} últimas lecciones de lectura y audio, y los ${SAVED_LESSON_LIMIT} últimos conjuntos de gramática, de quien ha entrado. Los filtros son «All», «Reading», «Listening» y «Grammar». Una lección de «Tasks» (Tareas) muestra la marca «Task». Pulsa «Open» (Abrir) para leer o escuchar una otra vez. Abrir una lección guardada no gasta una lección.`,
      },
      {
        type: 'p',
        text: 'Una academia puede ver el nombre, el correo y los resultados de los tests de un alumno. No puede ver sus lecciones guardadas. Las lecciones guardadas y el progreso siguen ahí cuando termina un piloto. No se borran.',
      },
    ],
  },
  {
    id: 'vocabulary',
    question: '¿Qué es «Vocabulary builder»?',
    blocks: [
      {
        type: 'p',
        text: '«Vocabulary builder» (Constructor de vocabulario) está en el menú, debajo de «Grammar», para quien ha entrado, también para los alumnos de una academia. Marca una palabra clave en una lección de lectura o de audio, o pulsa «Save word» (Guardar palabra) en la ventana de la palabra. La lista muestra el significado, un ejemplo, de dónde viene y la fecha. Puedes buscar, filtrar por «Reading», «Listening» o «From popup» y borrar una palabra. «Flashcards» y un quiz corto usan solo las palabras guardadas. El quiz necesita al menos 4 palabras.',
      },
    ],
  },
  {
    id: 'tasks',
    question: '¿Qué son las «Tasks»?',
    blocks: [
      {
        type: 'p',
        text: '«Tasks» (Tareas) está en el menú de quien ha entrado, también de los alumnos de una academia. Actívalas y elige cada día o cada semana, el nivel y el paquete. Un paquete tiene un ejercicio de lectura, uno de audio y uno de gramática. Lectura y audio pueden ser «Text» o «Dialogue». Gramática puede ser «Fill in the blanks», «Phrasal verbs» o «Put in order». «Vocabulary builder» puede añadirse como «Flashcards» o «Quiz». Si lo dejas en «Off», el paquete sigue igual. «Shuffle» elige un tema de lectura, un tema de audio y un ejercicio de gramática para el nivel elegido. Puedes cambiarlos antes de guardar.',
      },
      {
        type: 'p',
        text: '«Task packs» muestra cada paquete. Abre un paquete para empezar sus ejercicios. Un paquete no gasta una lección. Abrir un paquete no gasta otra. Solo se conservan 5 paquetes de tareas. Una cuenta nueva empieza con el correo diario activado. Puede llegar un correo cuando hay un paquete nuevo. Ese correo también recuerda el Daily Challenge. El correo tiene un enlace para apagar las tareas. Si las apagas, siguen apagadas hasta que las vuelvas a activar.',
      },
    ],
  },
  {
    id: 'practice',
    question: '¿Qué pueden practicar los alumnos?',
    blocks: [
      {
        type: 'p',
        text: '«Reading / Listening» (Lectura / listening) es la práctica de la página de inicio. Elige «Reading» (Lectura) o «Listening» (Comprensión oral) y, después, «Text» («A story or monologue»: un relato o un monólogo) o «Dialogue» («Two speakers»: dos interlocutores). Luego elige la dificultad, el tema, la longitud y el número de preguntas, y pulsa «Start Learning» (Empezar a aprender).',
      },
      {
        type: 'ul',
        items: [
          'Dificultad de lectura y de listening: B1, B2 o C1.',
          'Una cuenta nueva elige B1, B2 o C1 después del nombre de usuario. Entonces se activan los paquetes diarios: 1 paquete, temas al azar, lectura en texto y listening en diálogo. Un nivel guardado A1 o A2 se trata como B1. C2 se trata como C1. Un nivel vacío se trata como B2.',
          'Longitud del relato: 60, 100 o 140 palabras. Preguntas: 5, 8 o 10.',
          'Los temas incluyen «Daily Life», «School / College», «Travel» y «Any topic» (Cualquier tema), que elige uno al azar.',
          '«Listening» reproduce la lección. En un test terminado se etiqueta «Audio». Toca una palabra de un texto para ver su significado.',
        ],
      },
      {
        type: 'p',
        text: '«Grammar» (Gramática) es una página aparte del menú. Los niveles son B1, B2 y C1. Los ejercicios son «Fill in the blanks» (rellenar los huecos), «Phrasal verbs» (verbos frasales) y «Put in order» (poner en orden).',
      },
      {
        type: 'p',
        text: `Daily English Test es gratis por ahora. No introduces una tarjeta. ${customTopicLimitSentence('es')} Una academia activa cubre al responsable y a los alumnos que se han unido.`,
      },
    ],
  },
  {
    id: 'pilot',
    question: '¿Qué es el piloto de academia?',
    blocks: [
      {
        type: 'p',
        text: `Un piloto es una invitación privada para una academia. El enlace tiene la forma /pilot?code= seguida de un código. No está en el menú público. Para pedir uno, escribe a [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]].`,
      },
      {
        type: 'p',
        text: 'Una invitación pone en marcha una academia desde el momento en que el responsable pulsa «Activate» (Activar). No termina tras un número fijo de días y no se detiene en un número fijo de alumnos. No se pide tarjeta y la página no inicia ningún pago.',
      },
      {
        type: 'p',
        text: 'El responsable abre el enlace, entra con el enlace de correo de siempre y pulsa «Activate academy» (Activar academia). El código se queda en ese dispositivo y dentro del enlace de acceso. Después abre «My academy», le pone nombre e invita a los alumnos como siempre. Quienes se unen quedan cubiertos por la academia.',
      },
      {
        type: 'p',
        text: 'Pulsar «Activate» otra vez con la misma cuenta no pone en marcha una segunda academia. Otra cuenta no puede usar el mismo código. Una cuenta no puede aceptar un segundo piloto.',
      },
      {
        type: 'p',
        text: `Las lecciones guardadas y el progreso siguen. El responsable puede escribir a [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]] o consultar los planes de ejemplo.`,
      },
    ],
  },
  {
    id: 'plans',
    question: '¿Cuánto cuestan los planes? ¿Los pagos están activos?',
    blocks: [
      {
        type: 'p',
        text: 'La facturación no está activa. Los planes de pago todavía no están a la venta. Elegir un plan no cobra nada y la web no pide la tarjeta. No se realiza ningún cobro hasta que se active la facturación.',
      },
      {
        type: 'p',
        text: `Los precios de ejemplo están en euros al mes e incluyen el ${VAT_PERCENT} % de IVA. En la web se ve como «${VAT_PERCENT}% VAT» (IVA incluido). El IVA no se suma encima del total. «Premium» son ${premiumPrice} al mes para una persona, con lecciones ilimitadas. El precio de academia es una cuota mensual fija, no un precio por alumno. ${academyExamplePrices('es')}.`,
      },
      {
        type: 'p',
        text: 'Los mismos precios están en las [[«Terms of Use»|/terms]] (condiciones de uso). La página de inicio no muestra una lista de precios mientras la web es gratis por ahora. Los alumnos de una academia no pagan.',
      },
    ],
  },
  {
    id: 'privacy',
    question: '¿Quién puede ver los resultados de un alumno?',
    blocks: [
      {
        type: 'p',
        text: 'Si te unes a una academia, esa academia puede ver tu nombre, tu correo y los resultados de tus tests. En «Student detail» el responsable también puede abrir las respuestas falladas. La academia no puede ver tus lecciones guardadas.',
      },
      {
        type: 'p',
        text: 'Puedes salir de la academia cuando quieras desde «Profile». Hay que tener al menos 14 años para usar la web. Las academias son responsables del consentimiento de los alumnos menores de 14 años.',
      },
      {
        type: 'p',
        text: `El aviso completo es la [[«Privacy Policy»|/privacy]] (política de privacidad). Para preguntar por tus datos, escribe a [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]].`,
      },
    ],
  },
  {
    id: 'contact',
    question: '¿Cómo os contacto?',
    blocks: [
      {
        type: 'p',
        text: `Escribe a [[${HELP_CONTACT}|mailto:${HELP_CONTACT}]]. Usa esa dirección para pedir una invitación de piloto, para preguntar por una academia o para ejercer los derechos de la «Privacy Policy» (política de privacidad).`,
      },
      {
        type: 'p',
        text: 'Quién gestiona la web está en el [[«Legal Notice»|/legal]] (aviso legal).',
      },
    ],
  },
];

const COPY: Record<HelpLang, Omit<HelpCopy, 'steps' | 'faq'>> = {
  en: {
    lang: 'en',
    htmlLang: 'en',
    documentTitle: 'How it works – Daily English Test',
    kicker: 'For academies',
    heading: 'How it works',
    intro: 'A short guide for an academy owner and their students.',
    stepsLabel: 'Steps',
    questions: 'Questions',
    stuck: 'Still stuck? Email',
    languageLabel: 'Language',
  },
  es: {
    lang: 'es',
    htmlLang: 'es',
    documentTitle: 'Cómo funciona – Daily English Test',
    kicker: 'Para academias',
    heading: 'Cómo funciona',
    intro: 'Una guía breve para el responsable de una academia y para sus alumnos.',
    stepsLabel: 'Pasos',
    questions: 'Preguntas',
    stuck: '¿Te queda alguna duda? Escribe a',
    languageLabel: 'Idioma',
  },
};

export function helpCopy(lang: HelpLang): HelpCopy {
  const base = COPY[lang];
  return {
    ...base,
    steps: lang === 'es' ? ES_STEPS : EN_STEPS,
    faq: lang === 'es' ? ES_FAQ : EN_FAQ,
  };
}

export const HELP_STEPS = EN_STEPS;
export const HELP_FAQ = EN_FAQ;

export function helpVisibleText(lang: HelpLang = 'en'): string {
  const copy = helpCopy(lang);
  const chunks = [
    copy.kicker,
    copy.heading,
    copy.intro,
    copy.questions,
    copy.stuck,
    ...copy.steps.map((step) => `${step.title} ${step.body}`),
    ...copy.faq.flatMap((item) => [
      item.question,
      ...item.blocks.flatMap((block) => (block.type === 'p' ? [block.text] : block.items)),
    ]),
  ];
  return chunks.map((chunk) => helpPlainText(chunk)).join('\n');
}
