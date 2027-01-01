import React from 'react';
import { customTopicLimitSentence } from '../freeLessons';
import { BackButton } from './BackButton';
import { SiteFooter, type LegalPageId } from './LegalPages';

const NOTE = 'In caso di discrepanza prevale la versione inglese.';

function PageShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-50 flex flex-col px-4 pt-6 pb-4 sm:px-6">
      <header className="mx-auto mb-6 w-full max-w-3xl">
        <a href="/it" aria-label="Vai alla home" className="home-logo inline-flex min-h-11 items-center text-2xl font-fun leading-tight no-underline sm:text-3xl">
          <span className="text-blue-800 dark:text-blue-300">Your daily </span>
          <span className="text-red-700 dark:text-red-400">English Test!</span>
        </a>
      </header>
      <div className="mx-auto w-full max-w-3xl">
        <BackButton onClick={() => { window.location.href = '/it'; }} />
      </div>
      <article className="mx-auto w-full max-w-3xl text-base leading-relaxed">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Ultimo aggiornamento: {updated}</p>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{NOTE}</p>
        <div className="mt-6 space-y-6">{children}</div>
      </article>
      <SiteFooter locale="it" />
    </div>
  );
}

function Section({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{heading}</h2>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}

function LegalNotice() {
  return (
    <PageShell title="Note legali" updated="7 novembre 2026">
      <p>
        Questa pagina dice chi gestisce Daily English Test e le regole di base di questo sito. È scritta in un italiano semplice, così chi studia può leggerla.
      </p>
      <Section heading="Chi gestisce questo sito">
        <p>
          Daily English Test è gestito da José María Gámez, una persona fisica. Non è una società. Non è ancora registrato come lavoratore autonomo in Spagna.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nome: José María Gámez</li>
          <li>Codice fiscale (NIF): 53681665X</li>
          <li>Luogo: Alhaurín de la Torre (Málaga), Spagna</li>
          <li>Email: <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a></li>
        </ul>
      </Section>
      <Section heading="A cosa serve questo sito">
        <p>
          Il sito aiuta a fare pratica di reading e listening in inglese. Puoi leggere o ascoltare un racconto breve e poi rispondere alle domande. Un servizio di IA scrive i racconti e le domande.
        </p>
      </Section>
      <Section heading="Proprietà intellettuale">
        <p>
          Il nome del sito, il design e il testo di queste pagine appartengono a José María Gámez, salvo un altro credito indicato. Puoi usare le lezioni per il tuo studio. Non copiare il sito e non vendere le lezioni.
        </p>
        <p>
          Racconti e quiz sono fatti per la pratica. Non sono prove d&apos;esame ufficiali.
        </p>
      </Section>
      <Section heading="Responsabilità">
        <p>
          Le lezioni sono create in automatico. Possono contenere errori di fatti, grammatica o risposte. Non usarle come consiglio professionale, medico, legale o finanziario. José María Gámez non è responsabile delle scelte che fai a causa di una lezione, né dei problemi causati dalla tua connessione o dalle aziende che aiutano a far funzionare il sito, salvo dove la legge spagnola dice altrimenti.
        </p>
      </Section>
      <Section heading="Pagamenti">
        <p>
          I piani a pagamento non sono ancora in vendita. I prezzi nei <a className="underline" href="/it/terms">Termini</a> includono l&apos;IVA al 21% per un solo studente e per le accademie. Il totale è l&apos;importo da pagare. L&apos;IVA non si aggiunge sopra. Non si prende alcun pagamento finché la fatturazione non è attiva. José María Gámez non è ancora registrato come lavoratore autonomo. Questa pagina non indica un numero di partita IVA. Deve confermare che le fatture possono mostrare l&apos;IVA al 21% prima che venga preso qualsiasi pagamento.
        </p>
      </Section>
      <Section heading="Legge">
        <p>
          Queste note seguono la legge spagnola, compreso il testo sui servizi della società dell&apos;informazione (LSSI-CE). La privacy è spiegata nell&apos;<a className="underline" href="/it/privacy">Informativa sulla privacy</a>. In caso di controversia decidono i tribunali di Málaga, in Spagna, salvo che una legge sui consumatori ti permetta di usare i tribunali del luogo in cui vivi.
        </p>
      </Section>
    </PageShell>
  );
}

function PrivacyPolicy() {
  return (
    <PageShell title="Informativa sulla privacy" updated="1 gennaio 2027">
      <p>
        Questa pagina spiega quali dati personali usa Daily English Test, perché, e cosa puoi chiederci di fare. È scritta in un italiano semplice.
      </p>
      <Section heading="Chi è responsabile">
        <p>Il titolare del trattamento è José María Gámez, una persona fisica (non una società, e non ancora registrato come lavoratore autonomo).</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>NIF: 53681665X</li>
          <li>Luogo: Alhaurín de la Torre (Málaga), Spagna</li>
          <li>Email: <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a></li>
        </ul>
      </Section>
      <Section heading="Cosa raccogliamo">
        <ul className="list-disc space-y-1 pl-5">
          <li>Il tuo indirizzo email, per mandarti un link di accesso e, se attivi Tasks, un promemoria quando un pack è pronto.</li>
          <li>Le impostazioni di Tasks e i task packs, se usi Tasks. Un pack è un esercizio di reading, uno di listening e uno di grammar.</li>
          <li>Il piano dell&apos;account, lo stato dell&apos;abbonamento quando la fatturazione è attiva, e quante lezioni hai usato.</li>
          <li>Le impostazioni e il testo della lezione che invii per creare una lezione (livello, argomento, lunghezza e il testo del racconto quando scriviamo il quiz).</li>
          <li>Le parole che tocchi, inviate a un servizio di dizionario per mostrare un significato.</li>
          <li>Da dove sei arrivato nella prima visita, salvato una volta sul tuo account quando ti registri.</li>
          <li>La lingua dell&apos;interfaccia che preferisci (spagnolo o italiano), per mostrarti pagine ed email in quella lingua.</li>
        </ul>
        <p>
          Non ti chiediamo di digitare un numero di carta o un numero di partita IVA su questo sito. Se più avanti inizi il checkout, Stripe chiede i dati di pagamento sulla propria pagina. Conserviamo un id cliente Stripe e lo stato dell&apos;abbonamento. Non conserviamo il numero della carta.
        </p>
      </Section>
      <Section heading="Perché li usiamo">
        <p>
          Usiamo questi dati per darti il servizio che hai chiesto: accesso, lezioni e significati delle parole. La base giuridica è un contratto (articolo 6(1)(b) del GDPR). Ci servono i dati per fornire l&apos;account e le lezioni.
        </p>
      </Section>
      <Section heading="Chi altro riceve i dati">
        <ul className="list-disc space-y-1 pl-5">
          <li>Supabase: accesso e database dell&apos;account. Il progetto è nella regione UE/UK.</li>
          <li>Resend: invia le email di accesso.</li>
          <li>La casella info@dailyenglishtest.es: invia un promemoria di Tasks solo quando Tasks e il promemoria sono attivi, e solo quando quella posta è configurata. Il messaggio ha un link che spegne Tasks. Se la posta non è configurata, Tasks funziona comunque e non parte nessuna email.</li>
          <li>Netlify: ospita il sito.</li>
          <li>Google Gemini API: scrive le lezioni. Inviamo le impostazioni della lezione e il testo del racconto. Non inviamo la tua email né altri dati personali a Gemini.</li>
          <li>Free Dictionary API e Wiktionary: cercano le parole che tocchi.</li>
          <li>Cloudflare Web Analytics: conteggi anonimi delle visite, senza cookie. Si usa solo se è attivo.</li>
          <li>Stripe: processore di pagamento, usato solo se scegli un piano a pagamento dopo che la fatturazione è attiva. Invieremmo la tua email e l&apos;id dell&apos;account perché Stripe possa prendere il pagamento e mandare le ricevute. Stripe non è stato attivato.</li>
        </ul>
        <p>
          Alcune di queste aziende possono essere fuori dall&apos;UE. In quel caso il trasferimento è coperto da una decisione di adeguatezza o da clausole contrattuali tipo.
        </p>
      </Section>
      <Section heading="Per quanto tempo li teniamo">
        <p>
          Teniamo i dati dell&apos;account finché l&apos;account esiste. Puoi chiederci di cancellarli via email. Li cancelleremo salvo che la legge dica che dobbiamo conservarli.
        </p>
      </Section>
      <Section heading="I tuoi diritti">
        <p>Puoi chiedere di:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>vedere i tuoi dati (accesso)</li>
          <li>correggerli (rettifica)</li>
          <li>cancellarli (cancellazione)</li>
          <li>opporti a come li usiamo</li>
          <li>limitare come li usiamo (limitazione)</li>
          <li>riceverne una copia (portabilità)</li>
        </ul>
        <p>
          Scrivi a <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>. Puoi anche reclamare all&apos;Agenzia spagnola per la protezione dei dati (AEPD) su <a className="underline" href="https://www.aepd.es/">aepd.es</a>.
        </p>
      </Section>
      <Section heading="Cookie e archiviazione locale">
        <p>
          Non usiamo cookie pubblicitari né cookie di tracciamento. Cloudflare Web Analytics, quando è attivo, non usa cookie. Il browser conserva la sessione di accesso sul tuo dispositivo. Quella conservazione è strettamente necessaria per tenerti collegato. Per questo non mostriamo un banner sui cookie. Nella prima visita salviamo anche, solo su questo dispositivo, da dove sei arrivato (per esempio una campagna o un esercizio condiviso) per annotarlo una volta sul tuo account quando ti registri. Non lo inviamo a una rete pubblicitaria.
        </p>
      </Section>
      <Section heading="Accademie">
        <p>
          Se entri in un&apos;accademia, quell&apos;accademia può vedere il tuo nome, la tua email e i risultati dei test. Può anche vedere se l&apos;ultimo task pack è fatto. Non può vedere le lezioni salvate né il testo degli esercizi dei task. Puoi lasciare l&apos;accademia in qualsiasi momento da Profile. Le accademie sono responsabili del consenso per gli studenti sotto i 14 anni.
        </p>
      </Section>
      <Section heading="Età">
        <p>Devi avere almeno 14 anni per usare questo sito.</p>
      </Section>
    </PageShell>
  );
}

function TermsOfUse() {
  const topicLimit = customTopicLimitSentence('it');
  return (
    <PageShell title="Termini" updated="7 novembre 2026">
      <p>
        Questi termini sono le regole per usare Daily English Test. Sono scritti in un italiano semplice. Se usi il sito, li accetti.
      </p>
      <Section heading="Accesso">
        <p>
          Entri con un link via email. Non c&apos;è una password. Tieni il link privato. Il link ti fa entrare nel tuo account.
        </p>
      </Section>
      <Section heading="Lezioni gratuite">
        <p>
          Daily English Test è gratis per ora. Non inserisci una carta. Non è un esame ufficiale e non garantisce un risultato. {topicLimit}
        </p>
      </Section>
      <Section heading="Piano Premium">
        <p>
          Premium costa 3 € al mese per una persona, con lezioni illimitate. Quel totale include l&apos;IVA al 21%: 2,48 € più 0,52 € di IVA. Non è in vendita finché il titolare del sito non attiva la fatturazione. Non ti viene addebitato nulla se non scegli il piano e non completi il pagamento sulla pagina di Stripe.
        </p>
      </Section>
      <Section heading="Piani per le accademie">
        <p>
          I prezzi delle accademie sono un prezzo mensile fisso, non un prezzo per studente. Ogni totale include l&apos;IVA al 21%. Fino a 20 studenti costa 30 € al mese (24,79 € più 5,21 € di IVA). Fino a 40 costa 45 € (37,19 € più 7,81 € di IVA). Fino a 70 costa 60 € (49,59 € più 10,41 € di IVA). Fino a 100 costa 80 € (66,12 € più 13,88 € di IVA). Gli studenti non pagano. Se un abbonamento di un&apos;accademia finisce, i nomi e i risultati degli studenti restano salvati. Nuovi studenti non possono entrare mentre il piano dell&apos;accademia è spento.
        </p>
      </Section>
      <Section heading="Pagamenti">
        <p>
          Quando la fatturazione è attiva, Stripe prende il pagamento. Non conserviamo i numeri di carta. La pagina che vedi dopo il pagamento non attiva da sola il piano. Il piano cambia solo dopo che Stripe invia un avviso firmato al nostro server. Puoi disdire sulla pagina di fatturazione di Stripe. Se disdici, tieni il piano fino alla fine del periodo già pagato. Un rinnovo non riuscito può fermare le nuove lezioni dopo che Stripe chiude l&apos;abbonamento. Non cancelliamo le lezioni né l&apos;elenco degli studenti perché un pagamento non riesce.
        </p>
        <p>
          I prezzi sono in euro al mese e includono l&apos;IVA al 21% per persone e accademie. L&apos;importo che paghi è il totale. Il dettaglio è il prezzo base più l&apos;IVA al 21%. L&apos;IVA non si aggiunge sopra il totale. Lo stesso dettaglio vale su ogni fattura mensile. José María Gámez non è ancora registrato come lavoratore autonomo. Questa pagina non indica un numero di partita IVA. Prima che venga preso qualsiasi pagamento, deve confermare che le fatture possono mostrare l&apos;IVA al 21%. Questa pagina non è una consulenza fiscale.
        </p>
        <p>
          Prima che partano i pagamenti, il titolare deve anche confermare il testo sul diritto di recesso di 14 giorni per i consumatori, compreso cosa succede se le lezioni digitali iniziano subito. Fino a quella conferma, e finché la fatturazione non è attivata in modo esplicito, non si fa alcun addebito.
        </p>
      </Section>
      <Section heading="Uso corretto">
        <p>
          Usa il sito tu, per imparare. Non abusarne. Non usare bot o altri strumenti automatici per creare molte lezioni, attaccare il sito o copiarlo in blocco.
        </p>
      </Section>
      <Section heading="Lezioni con IA">
        <p>
          Racconti, domande e aiuto sulle parole sono forniti così come sono, solo per la pratica. Possono essere sbagliati. Non sono un esame ufficiale e non sono un consiglio professionale.
        </p>
      </Section>
      <Section heading="Modifiche e chiusura del servizio">
        <p>
          José María Gámez può cambiare questi termini, cambiare il sito o chiudere il servizio. Se i termini cambiano in modo importante, cambia la data in cima a questa pagina.
        </p>
      </Section>
      <Section heading="Legge">
        <p>
          Si applica la legge spagnola. In caso di controversia decidono i tribunali di Málaga, in Spagna, salvo che una legge sui consumatori ti permetta di usare i tribunali del luogo in cui vivi.
        </p>
      </Section>
      <Section heading="Contatto">
        <p>
          Scrivi a <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>.
        </p>
      </Section>
    </PageShell>
  );
}

export function ItalianLegalDocument({ page }: { page: LegalPageId }) {
  if (page === 'privacy') return <PrivacyPolicy />;
  if (page === 'terms') return <TermsOfUse />;
  return <LegalNotice />;
}
