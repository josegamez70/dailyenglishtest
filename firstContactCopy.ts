import type { UiLocale } from './locale.ts';

export type SignInCopy = {
  prompt: string;
  hint: string;
  email: string;
  sending: string;
  sent: string;
  fallbackError: string;
  close: string;
};

export type GuestChromeCopy = {
  homeAria: string;
  signIn: string;
  lightMode: string;
  darkMode: string;
};

export type FooterCopy = {
  learners: string;
  academies: string;
  legal: string;
  privacy: string;
  terms: string;
};

export type ChallengeCopy = {
  title: string;
  heading: string;
  lead: string;
  levelText: (level: string) => string;
  howTitle: string;
  how: string;
  boardTitle: string;
  boardLead: string;
  boardLoading: string;
  boardUnavailable: string;
  boardEmpty: string;
  levelUnavailable: string;
  nobodyFinished: (level: string) => string;
  caption: (level: string) => string;
  student: string;
  time: string;
  hint: string;
  submit: string;
  disclaimer: string;
};

export type SituationsCopy = {
  title: string;
  lead: string;
  extra: string;
  levelText: (level: string) => string;
  how: string;
  hint: string;
  submit: string;
};

export type PacksCopy = {
  title: string;
  lead: string;
  email: string;
  levelText: (level: string) => string;
  how: string;
  hint: string;
  submit: string;
};

export type VideoclubCopy = {
  title: string;
  heading: string;
  lead: string;
  extra: string;
  howTitle: string;
  how: string;
  hint: string;
  submit: string;
};

export type HomeCopy = {
  hint: string;
  submit: string;
  placeholder: string;
  trustpilot: string;
};

export type UsernameCopy = {
  title: string;
  lead: string;
  label: string;
  checking: string;
  available: string;
  taken: string;
  confirmLater: string;
  saving: string;
  save: string;
  empty: string;
  format: string;
  signIn: string;
  afterDb: string;
  saveFailed: string;
};

export type LevelCopy = {
  title: string;
  lead: string;
  legend: string;
  save: string;
  saving: string;
  hints: { B1: string; B2: string; C1: string };
  choose: string;
  signIn: string;
  saveFailed: string;
};

export type WelcomeCopy = {
  aria: string;
  title: string;
  steps: [string, string, string];
  start: string;
  skip: string;
};

export type LegalAcceptCopy = {
  beforeTerms: string;
  terms: string;
  middle: string;
  privacy: string;
  after: string;
};

export type FirstContactCopy = {
  htmlLang: string;
  signIn: SignInCopy;
  legalAccept: LegalAcceptCopy;
  chrome: GuestChromeCopy;
  footer: FooterCopy;
  home: HomeCopy;
  challenge: ChallengeCopy;
  situations: SituationsCopy;
  packs: PacksCopy;
  videoclub: VideoclubCopy;
  howTitle: string;
  situationsDisclaimer: string;
  username: UsernameCopy;
  level: LevelCopy;
  welcome: WelcomeCopy;
  cassieAlt: string;
};

const es: FirstContactCopy = {
  htmlLang: 'es',
  signIn: {
    prompt: 'Entra. Daily English Test es gratis por ahora.',
    hint: 'Te enviamos un enlace para entrar. Sin contraseña. Gratis',
    email: 'Email',
    sending: 'Enviando...',
    sent: 'Revisa tu email: te hemos enviado el enlace para entrar.',
    fallbackError: 'No se pudo enviar el email. Inténtalo de nuevo.',
    close: 'Cerrar',
  },
  legalAccept: {
    beforeTerms: 'Al entrar aceptas nuestros ',
    terms: 'Términos',
    middle: ' y la ',
    privacy: 'Política de privacidad',
    after: '.',
  },
  chrome: {
    homeAria: 'Ir al inicio',
    signIn: 'Entrar',
    lightMode: 'Modo claro',
    darkMode: 'Modo oscuro',
  },
  footer: {
    learners: 'Para estudiantes',
    academies: 'Para academias',
    legal: 'Aviso legal',
    privacy: 'Privacidad',
    terms: 'Términos',
  },
  home: {
    hint: 'Te enviamos un enlace para entrar. Sin contraseña.',
    submit: 'Enviar enlace',
    placeholder: 'tu correo',
    trustpilot: '¿Has usado Daily English Test? Déjanos tu opinión en Trustpilot',
  },
  challenge: {
    title: 'El reto de hoy · Daily English Test',
    heading: 'El reto de hoy',
    lead: 'Reading, listening y grammar en tu nivel (B1, B2 o C1). Un solo intento puntuado. Se renueva cada medianoche (Madrid)',
    levelText: (level) => `Reading, listening y grammar de nivel ${level}.`,
    howTitle: 'Cómo funciona',
    how: 'El reloj empieza al elegir nivel. El porcentaje y el tiempo van al marcador.',
    boardTitle: 'Marcador de hoy',
    boardLead: 'El porcentaje y el tiempo de cada intento puntuado van al marcador. Un tiempo más corto desempata si el porcentaje coincide.',
    boardLoading: 'Cargando el marcador de hoy…',
    boardUnavailable: 'El marcador de hoy no está disponible ahora. Aquí no hay puntuaciones ni nombres de ejemplo.',
    boardEmpty: 'Todavía no hay resultados en el marcador de hoy.',
    levelUnavailable: 'Este nivel no está disponible ahora.',
    nobodyFinished: (level) => `Nadie ha terminado todavía el reto de hoy en ${level}.`,
    caption: (level) => `Marcador de hoy en ${level}`,
    student: 'Alumno',
    time: 'Tiempo',
    hint: 'Te enviamos un enlace para entrar. Sin contraseña. Gratis',
    submit: 'Quiero hacer el reto de hoy',
    disclaimer: 'Daily English Test es práctica de inglés. No es un certificador oficial de B1, B2 o C1 y no concede certificados.',
  },
  situations: {
    title: 'Real Life Situations · Daily English Test',
    lead: 'Cada día encontrarás un diálogo de la vida real adaptado a tu nivel (B1, B2 o C1). Escucha el audio, elige tus respuestas y revisa al final el vocabulario de la situación.',
    extra: 'También puedes practicar con ejemplos de 12 categorías. Al final verás cuántas de tus respuestas fueron las más naturales.',
    levelText: (level) => `Diálogos de la vida real de nivel ${level}, con audio y vocabulario, en los que eliges tus respuestas.`,
    how: 'Lee la descripción de la misión, elige el modo TRAINING, CHALLENGE o EXPERT y practica el diálogo con audio. Las situaciones diarias se añaden al día siguiente a su categoría.',
    hint: 'Te enviamos un enlace para entrar. Sin contraseña.',
    submit: 'Quiero practicar Real Life Situations',
  },
  packs: {
    title: 'Task packs · Daily English Test',
    lead: 'Cada pack incluye un ejercicio de Reading, otro de Listening y otro de Grammar de tu nivel (B1, B2 o C1). Abre la tarjeta del pack para hacer las actividades.',
    email: 'Si tienes activado el correo diario, cada día a las 08:00 (hora de Madrid) recibirás “Your English for today” con tus Task packs y otros apartados, que puedes elegir en Profile.',
    levelText: (level) => `Reading, Listening y Grammar de nivel ${level}.`,
    how: 'En Tasks eliges si quieres recibir packs cada día o cada semana. Con la opción diaria, puedes elegir entre 1 y 3 packs al día; con la semanal, recibes un pack. Se conservan los packs de los últimos 5 días en los que se crearon packs. Abrir un pack no consume lecciones.',
    hint: 'Te enviamos un enlace para entrar. Sin contraseña.',
    submit: 'Quiero practicar con Task packs',
  },
  videoclub: {
    title: 'VHS Video Club · Daily English Test',
    heading: 'VHS Video Club',
    lead: 'Play today\'s tape, then browse the club shelves. Watch the scene on the TV, then take the quiz, the grammar, and the words.',
    extra: 'Past daily tapes join these genre shelves the next day. The original twelve stay in the bank.',
    howTitle: 'Cómo funciona',
    how: 'Play today\'s tape, then browse the club shelves. Watch the scene on the TV, then take the quiz, the grammar, and the words.',
    hint: 'Te enviamos un enlace para entrar. Sin contraseña.',
    submit: 'Quiero entrar al VHS Video Club',
  },
  howTitle: 'Cómo funciona',
  situationsDisclaimer: 'En Daily English Test practicas inglés. No es una entidad oficial de certificación de B1, B2 o C1 y no expide certificados.',
  username: {
    title: 'Elige tu nombre de usuario',
    lead: 'Este es el único nombre que ven otros alumnos. Usa de 3 a 24 letras, números o guiones bajos.',
    label: 'Nombre de usuario',
    checking: 'Comprobando...',
    available: 'Ese nombre de usuario está disponible.',
    taken: 'Ese nombre de usuario ya está ocupado.',
    confirmLater: 'Lo confirmaremos al guardar.',
    saving: 'Guardando...',
    save: 'Guardar nombre de usuario',
    empty: 'Elige un nombre de usuario.',
    format: 'Usa de 3 a 24 letras, números o guiones bajos.',
    signIn: 'Entra para elegir un nombre de usuario.',
    afterDb: 'Los nombres de usuario se guardan después de la actualización de la base de datos.',
    saveFailed: 'No se pudo guardar ese nombre de usuario. Inténtalo de nuevo.',
  },
  level: {
    title: 'Elige tu nivel de inglés',
    lead: 'Esto configura tu práctica y tus Task packs diarios. Puedes cambiar el nivel más tarde en Profile. El correo diario «Your English for today» llega a las 08:00 (hora de Madrid). Puedes apagarlo en Profile, en Daily email.',
    legend: 'Nivel de inglés',
    save: 'Guardar nivel',
    saving: 'Guardando...',
    hints: {
      B1: 'Puedo desenvolverme con el inglés del día a día.',
      B2: 'Puedo seguir textos y conversaciones más largos.',
      C1: 'Puedo seguir inglés detallado con facilidad.',
    },
    choose: 'Elige B1, B2 o C1.',
    signIn: 'Entra para elegir un nivel.',
    saveFailed: 'No se pudo guardar ese nivel. Inténtalo de nuevo.',
  },
  welcome: {
    aria: 'Welcome',
    title: 'Bienvenida',
    steps: [
      'Elige Reading, Listening o Grammar.',
      'Toca las palabras del texto para aprenderlas.',
      'Repásalas en Vocabulary y en Task packs.',
    ],
    start: 'Empezar',
    skip: 'Saltar',
  },
  cassieAlt: 'Cassie, la mascota de Daily English Test, saludando',
};

const it: FirstContactCopy = {
  htmlLang: 'it',
  signIn: {
    prompt: 'Entra. Daily English Test è gratis per ora.',
    hint: 'Ti mandiamo un link per entrare. Senza password. Gratis',
    email: 'Email',
    sending: 'Invio...',
    sent: 'Controlla la tua email: ti abbiamo mandato il link per entrare.',
    fallbackError: 'Non è stato possibile inviare l\'email. Riprova.',
    close: 'Chiudi',
  },
  legalAccept: {
    beforeTerms: 'Entrando accetti i nostri ',
    terms: 'Termini',
    middle: ' e l\'',
    privacy: 'Informativa sulla privacy',
    after: '.',
  },
  chrome: {
    homeAria: 'Vai alla home',
    signIn: 'Entra',
    lightMode: 'Modalità chiara',
    darkMode: 'Modalità scura',
  },
  footer: {
    learners: 'Per gli studenti',
    academies: 'Per le accademie',
    legal: 'Note legali',
    privacy: 'Privacy',
    terms: 'Termini',
  },
  home: {
    hint: 'Ti mandiamo un link per entrare. Senza password.',
    submit: 'Invia il link',
    placeholder: 'la tua email',
    trustpilot: 'Hai usato Daily English Test? Lasciaci la tua opinione su Trustpilot',
  },
  challenge: {
    title: 'La sfida di oggi · Daily English Test',
    heading: 'La sfida di oggi',
    lead: 'Reading, listening e grammar al tuo livello (B1, B2 o C1). Un solo tentativo che conta in classifica. Si rinnova ogni mezzanotte (Madrid)',
    levelText: (level) => `Reading, listening e grammar di livello ${level}.`,
    howTitle: 'Come funziona',
    how: 'Il tempo parte quando scegli il livello. La percentuale e il tempo vanno in classifica.',
    boardTitle: 'Classifica di oggi',
    boardLead: 'La percentuale e il tempo di ogni tentativo con punteggio vanno in classifica. A parità di percentuale, vince chi ha impiegato meno tempo.',
    boardLoading: 'Caricamento della classifica di oggi…',
    boardUnavailable: 'La classifica di oggi non è disponibile ora. Qui non ci sono punteggi né nomi di esempio.',
    boardEmpty: 'Non ci sono ancora risultati nella classifica di oggi.',
    levelUnavailable: 'Questo livello non è disponibile ora.',
    nobodyFinished: (level) => `Nessuno ha ancora finito la sfida di oggi in ${level}.`,
    caption: (level) => `Classifica di oggi in ${level}`,
    student: 'Studente',
    time: 'Tempo',
    hint: 'Ti mandiamo un link per entrare. Senza password. Gratis',
    submit: 'Voglio fare la sfida di oggi',
    disclaimer: 'Daily English Test è pratica di inglese. Non è un ente certificatore ufficiale di B1, B2 o C1 e non rilascia certificati.',
  },
  situations: {
    title: 'Real Life Situations · Daily English Test',
    lead: 'Ogni giorno trovi un dialogo di vita quotidiana adattato al tuo livello (B1, B2 o C1). Ascolta l\'audio, scegli le tue risposte e alla fine rivedi il vocabolario della situazione.',
    extra: 'Puoi anche esercitarti con esempi di 12 categorie. Alla fine vedi quante delle tue risposte sono state le più naturali.',
    levelText: (level) => `Dialoghi di vita quotidiana di livello ${level}, con audio e vocabolario, in cui scegli le tue risposte.`,
    how: 'Leggi la descrizione della missione, scegli la modalità TRAINING, CHALLENGE o EXPERT e fai il dialogo ascoltando l\'audio. Le situazioni del giorno vengono aggiunte il giorno dopo alla loro categoria.',
    hint: 'Ti mandiamo un link per entrare. Senza password.',
    submit: 'Voglio esercitarmi con Real Life Situations',
  },
  packs: {
    title: 'Task packs · Daily English Test',
    lead: 'Ogni pack include un esercizio di Reading, uno di Listening e uno di Grammar del tuo livello (B1, B2 o C1). Apri il pack per fare le attività.',
    email: 'Se hai attivato l\'email giornaliera, ogni giorno alle 08:00 (ora di Madrid) ricevi “Your English for today” con i tuoi Task packs e le altre sezioni, che puoi scegliere in Profile.',
    levelText: (level) => `Reading, Listening e Grammar di livello ${level}.`,
    how: 'In Tasks scegli se ricevere i pack ogni giorno o ogni settimana. Con l\'opzione giornaliera puoi scegliere da 1 a 3 pack al giorno; con quella settimanale ricevi un pack. Si conservano i pack degli ultimi 5 giorni in cui sono stati creati. Aprire un pack non consuma lezioni.',
    hint: 'Ti mandiamo un link per entrare. Senza password.',
    submit: 'Voglio esercitarmi con i Task packs',
  },
  videoclub: {
    title: 'VHS Video Club · Daily English Test',
    heading: 'VHS Video Club',
    lead: 'Riproduci la cassetta di oggi, poi sfoglia gli scaffali del club. Guarda la scena in TV, poi fai il quiz, la grammar e le parole.',
    extra: 'Le cassette giornaliere passate entrano in questi scaffali per genere il giorno dopo. Le dodici originali restano nella raccolta.',
    howTitle: 'Come funziona',
    how: 'Riproduci la cassetta di oggi, poi sfoglia gli scaffali del club. Guarda la scena in TV, poi fai il quiz, la grammar e le parole.',
    hint: 'Ti mandiamo un link per entrare. Senza password.',
    submit: 'Voglio entrare nel VHS Video Club',
  },
  howTitle: 'Come funziona',
  situationsDisclaimer: 'Su Daily English Test fai pratica di inglese. Non è un ente ufficiale di certificazione di B1, B2 o C1 e non rilascia certificati.',
  username: {
    title: 'Scegli il tuo nome utente',
    lead: 'Questo è l\'unico nome che vedono gli altri studenti. Usa da 3 a 24 lettere, numeri o trattini bassi.',
    label: 'Nome utente',
    checking: 'Sto controllando...',
    available: 'Questo nome utente è disponibile.',
    taken: 'Questo nome utente è già occupato.',
    confirmLater: 'Lo confermiamo al salvataggio.',
    saving: 'Salvataggio...',
    save: 'Salva nome utente',
    empty: 'Scegli un nome utente.',
    format: 'Usa da 3 a 24 lettere, numeri o trattini bassi.',
    signIn: 'Entra per scegliere un nome utente.',
    afterDb: 'I nomi utente si salvano dopo l\'aggiornamento del database.',
    saveFailed: 'Non è stato possibile salvare quel nome utente. Riprova.',
  },
  level: {
    title: 'Scegli il tuo livello di inglese',
    lead: 'Questo imposta la tua pratica e i tuoi Task packs giornalieri. Puoi cambiare il livello più tardi in Profile. L\'email giornaliera «Your English for today» arriva alle 08:00 (ora di Madrid). Puoi disattivarla da Profile, nella sezione Daily email.',
    legend: 'Livello di inglese',
    save: 'Salva livello',
    saving: 'Salvataggio...',
    hints: {
      B1: 'Riesco a cavarmela con l\'inglese di tutti i giorni.',
      B2: 'Riesco a seguire testi e conversazioni più lunghi.',
      C1: 'Riesco a seguire con facilità un inglese dettagliato.',
    },
    choose: 'Scegli B1, B2 o C1.',
    signIn: 'Entra per scegliere un livello.',
    saveFailed: 'Non è stato possibile salvare quel livello. Riprova.',
  },
  welcome: {
    aria: 'Ti diamo il benvenuto',
    title: 'Ti diamo il benvenuto',
    steps: [
      'Scegli Reading, Listening o Grammar.',
      'Tocca le parole del testo per impararle.',
      'Ripassale in Vocabulary e in Task packs.',
    ],
    start: 'Inizia',
    skip: 'Salta',
  },
  cassieAlt: 'Cassie, la mascotte di Daily English Test, che saluta',
};

export const FIRST_CONTACT_COPY: Record<UiLocale, FirstContactCopy> = { es, it };

export function firstContactCopy(locale: UiLocale): FirstContactCopy {
  return FIRST_CONTACT_COPY[locale] ?? FIRST_CONTACT_COPY.es;
}

type LocalizedPageMeta = 'home' | 'daily-challenge' | 'situations' | 'task-packs' | 'videoclub' | 'legal' | 'privacy' | 'terms';

export const PAGE_META: Record<UiLocale, Record<LocalizedPageMeta, { title: string; description: string }>> = {
  es: {
    home: {
      title: 'Daily English Test – Free AI Reading & Listening Practice',
      description: 'Free for now. Hear or read a short English story, then answer a quiz. For beginner, intermediate, and advanced learners.',
    },
    'daily-challenge': {
      title: 'El reto de hoy · Daily English Test',
      description: 'Reading, listening y grammar en tu nivel (B1, B2 o C1). Un solo intento puntuado. Se renueva cada medianoche (Madrid)',
    },
    situations: {
      title: 'Real Life Situations · Daily English Test',
      description: 'Cada día encontrarás un diálogo de la vida real adaptado a tu nivel (B1, B2 o C1). Escucha el audio, elige tus respuestas y revisa al final el vocabulario de la situación.',
    },
    'task-packs': {
      title: 'Task packs · Daily English Test',
      description: 'Cada pack incluye un ejercicio de Reading, otro de Listening y otro de Grammar de tu nivel (B1, B2 o C1). Abre la tarjeta del pack para hacer las actividades.',
    },
    videoclub: {
      title: 'VHS Video Club · Daily English Test',
      description: 'Play today\'s tape, then browse the club shelves. Watch the scene on the TV, then take the quiz, the grammar, and the words.',
    },
    legal: {
      title: 'Legal Notice · Daily English Test',
      description: 'Who runs Daily English Test and the basic rules for this website.',
    },
    privacy: {
      title: 'Privacy Policy · Daily English Test',
      description: 'What personal data Daily English Test uses, why, and what you can ask us to do.',
    },
    terms: {
      title: 'Terms of Use · Daily English Test',
      description: 'The rules for using Daily English Test.',
    },
  },
  it: {
    home: {
      title: 'Daily English Test – Pratica di reading e listening in inglese',
      description: 'Gratis per ora. Ascolta o leggi un racconto breve in inglese, poi rispondi al quiz. Per chi studia ai livelli B1, B2 e C1.',
    },
    'daily-challenge': {
      title: 'La sfida di oggi · Daily English Test',
      description: 'Reading, listening e grammar al tuo livello (B1, B2 o C1). Un solo tentativo che conta in classifica. Si rinnova ogni mezzanotte (Madrid)',
    },
    situations: {
      title: 'Real Life Situations · Daily English Test',
      description: 'Ogni giorno trovi un dialogo di vita quotidiana adattato al tuo livello (B1, B2 o C1). Ascolta l\'audio, scegli le tue risposte e alla fine rivedi il vocabolario della situazione.',
    },
    'task-packs': {
      title: 'Task packs · Daily English Test',
      description: 'Ogni pack include un esercizio di Reading, uno di Listening e uno di Grammar del tuo livello (B1, B2 o C1). Apri il pack per fare le attività.',
    },
    videoclub: {
      title: 'VHS Video Club · Daily English Test',
      description: 'Riproduci la cassetta di oggi, poi sfoglia gli scaffali del club. Guarda la scena in TV, poi fai il quiz, la grammar e le parole.',
    },
    legal: {
      title: 'Note legali · Daily English Test',
      description: 'Chi gestisce Daily English Test e le regole di base di questo sito.',
    },
    privacy: {
      title: 'Informativa sulla privacy · Daily English Test',
      description: 'Quali dati personali usa Daily English Test, perché, e cosa puoi chiederci di fare.',
    },
    terms: {
      title: 'Termini · Daily English Test',
      description: 'Le regole per usare Daily English Test.',
    },
  },
};
