import React from 'react';
import { firstContactCopy } from '../firstContactCopy';
import { customTopicLimitSentence } from '../freeLessons';
import { legalHref, stripLocalePrefix, type UiLocale } from '../locale';
import { BackButton } from './BackButton';
import { ItalianLegalDocument } from './ItalianLegalPages';

export type LegalPageId = 'legal' | 'privacy' | 'terms';

const UPDATED = '7 November 2026';

export function legalPageFromPath(pathname: string): LegalPageId | null {
  const path = stripLocalePrefix(pathname);
  if (path === '/legal') return 'legal';
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  return null;
}

export function legalLocaleFromPath(pathname: string): UiLocale | 'en' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === '/it/legal' || clean === '/it/privacy' || clean === '/it/terms' ? 'it' : 'en';
}

export function SiteFooter({ locale = 'en' }: { locale?: 'en' | UiLocale }) {
  const localized = locale === 'es' || locale === 'it' ? firstContactCopy(locale).footer : null;
  return (
    <footer className="mt-auto w-full border-t border-slate-300 px-4 py-6 text-center text-sm text-slate-700 dark:border-slate-600 dark:text-slate-300">
      <nav className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1" aria-label="Legal">
        <a href="/learn" className="inline-flex min-h-11 items-center underline">{localized ? localized.learners : 'For learners'}</a>
        <span aria-hidden="true">·</span>
        <a href="/help" className="inline-flex min-h-11 items-center underline">{localized ? localized.academies : 'For academies'}</a>
        <span aria-hidden="true">·</span>
        <a href={legalHref('legal', locale)} className="inline-flex min-h-11 items-center underline">{localized ? localized.legal : 'Legal Notice'}</a>
        <span aria-hidden="true">·</span>
        <a href={legalHref('privacy', locale)} className="inline-flex min-h-11 items-center underline">{localized ? localized.privacy : 'Privacy'}</a>
        <span aria-hidden="true">·</span>
        <a href={legalHref('terms', locale)} className="inline-flex min-h-11 items-center underline">{localized ? localized.terms : 'Terms'}</a>
      </nav>
      <p className="mt-2">© 2026 Daily English Test</p>
    </footer>
  );
}

function PageShell({ title, updated = UPDATED, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-50 flex flex-col px-4 pt-6 pb-4 sm:px-6">
      <header className="mx-auto mb-6 w-full max-w-3xl">
        <a href="/" aria-label="Go to home" className="home-logo inline-flex min-h-11 items-center text-2xl font-fun leading-tight no-underline sm:text-3xl">
          <span className="text-blue-800 dark:text-blue-300">Your daily </span>
          <span className="text-red-700 dark:text-red-400">English Test!</span>
        </a>
      </header>
      <div className="mx-auto w-full max-w-3xl">
        <BackButton onClick={() => { window.location.href = '/'; }} />
      </div>
      <article className="mx-auto w-full max-w-3xl text-base leading-relaxed">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Last updated: {updated}</p>
        <div className="mt-6 space-y-6">{children}</div>
      </article>
      <SiteFooter />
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
    <PageShell title="Legal Notice">
      <p>
        This page tells you who runs Daily English Test and the basic rules for this website. It is written in simple English so learners can read it.
      </p>
      <Section heading="Who runs this site">
        <p>
          Daily English Test is run by José María Gámez, a private individual. He is not a company. He is not yet registered as self-employed (autónomo) in Spain.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Name: José María Gámez</li>
          <li>Tax number (NIF): 53681665X</li>
          <li>Place: Alhaurín de la Torre (Málaga), Spain</li>
          <li>Email: <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a></li>
        </ul>
      </Section>
      <Section heading="What this site is for">
        <p>
          The site helps people practise reading and listening in English. You can read or hear a short story and then answer questions. An AI service writes the stories and the questions.
        </p>
      </Section>
      <Section heading="Intellectual property">
        <p>
          The site name, design, and the text of these pages belong to José María Gámez, unless another credit is shown. You may use the lessons for your own study. Please do not copy the site or sell the lessons.
        </p>
        <p>
          Stories and quizzes are made for practice. They are not official exam papers.
        </p>
      </Section>
      <Section heading="Liability">
        <p>
          Lessons are created automatically. They may contain mistakes in facts, grammar, or answers. Do not use them as professional, medical, legal, or financial advice. José María Gámez is not responsible for choices you make because of a lesson, or for problems caused by your connection or by the companies that help run the site, except where Spanish law says otherwise.
        </p>
      </Section>
      <Section heading="Payments">
        <p>
          Paid plans are not on sale yet. The prices in the <a className="underline" href="/terms">Terms of Use</a> include 21% VAT for one learner and for academies. The total is the amount payable. VAT is not added on top. No payment is taken until billing is turned on. José María Gámez is not yet registered as self-employed (autónomo). This page does not give a VAT number. He must confirm that invoices may show 21% VAT before any payment is taken.
        </p>
      </Section>
      <Section heading="Law">
        <p>
          This notice follows Spanish law, including the Information Society Services Act (LSSI-CE). Privacy is explained in the <a className="underline" href="/privacy">Privacy Policy</a>. If there is a dispute, the courts of Málaga, Spain, will decide it, unless a consumer law lets you use the courts where you live.
        </p>
      </Section>
    </PageShell>
  );
}

function PrivacyPolicy() {
  return (
    <PageShell title="Privacy Policy" updated="1 January 2027">
      <p>
        This page explains what personal data Daily English Test uses, why, and what you can ask us to do. It is written in simple English.
      </p>
      <Section heading="Who is responsible">
        <p>The data controller is José María Gámez, a private individual (not a company, and not yet registered as self-employed).</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>NIF: 53681665X</li>
          <li>Place: Alhaurín de la Torre (Málaga), Spain</li>
          <li>Email: <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a></li>
        </ul>
      </Section>
      <Section heading="What we collect">
        <ul className="list-disc space-y-1 pl-5">
          <li>Your email address, so we can send you a sign-in link and, if you turn Tasks on, a reminder when a pack is ready.</li>
          <li>Your task settings and task packs, if you use Tasks. A pack is one reading exercise, one listening exercise, and one grammar exercise.</li>
          <li>Your account plan, subscription status when billing is on, and how many lessons you have used.</li>
          <li>The lesson settings and text you send so we can create a lesson (level, topic, length, and the story text when we write the quiz).</li>
          <li>Words you tap, which are sent to a dictionary service to show a meaning.</li>
          <li>Where you came from on your first visit, saved once on your account when you sign up.</li>
          <li>Your interface language preference (Spanish or Italian), so we can show pages and emails in that language.</li>
        </ul>
        <p>
          We do not ask you to type a card number or a VAT number on this site. If you start checkout later, Stripe asks for payment details on Stripe’s own page. We store a Stripe customer id and the subscription status. We do not store the card number.
        </p>
      </Section>
      <Section heading="Why we use it">
        <p>
          We use this data to give you the service you asked for: sign-in, lessons, and word meanings. The legal basis is a contract (Article 6(1)(b) of the GDPR). We need the data to provide the account and the lessons.
        </p>
      </Section>
      <Section heading="Who else receives data">
        <ul className="list-disc space-y-1 pl-5">
          <li>Supabase: sign-in and the account database. The project is in the EU/UK region.</li>
          <li>Resend: sends the sign-in emails.</li>
          <li>The mailbox info@dailyenglishtest.es: sends a task reminder only when Tasks and the reminder are on, and only when that mail is configured. The message has a link that turns tasks off. If mail is not configured, Tasks still works and no email is sent.</li>
          <li>Netlify: hosts the website.</li>
          <li>Google Gemini API: writes the lessons. We send lesson settings and story text. We do not send your email or other personal data to Gemini.</li>
          <li>Free Dictionary API and Wiktionary: look up words you tap.</li>
          <li>Cloudflare Web Analytics: anonymous visit counts, with no cookies. It is used only if it is turned on.</li>
          <li>Stripe: payment processor, used only if you choose a paid plan after billing is turned on. We would send your email and account id so Stripe can take the payment and send receipts. Stripe has not been switched on.</li>
        </ul>
        <p>
          Some of these companies may be outside the EU. When that happens, the transfer is covered by an adequacy decision or by standard contractual clauses.
        </p>
      </Section>
      <Section heading="How long we keep it">
        <p>
          We keep your account data while your account exists. You can ask us to delete it by email. We will delete it unless the law says we must keep it.
        </p>
      </Section>
      <Section heading="Your rights">
        <p>You can ask to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>see your data (access)</li>
          <li>correct it (rectification)</li>
          <li>delete it (erasure)</li>
          <li>object to how we use it</li>
          <li>limit how we use it (restriction)</li>
          <li>receive a copy (portability)</li>
        </ul>
        <p>
          Email <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>. You can also complain to the Spanish Data Protection Agency (AEPD) at <a className="underline" href="https://www.aepd.es/">aepd.es</a>.
        </p>
      </Section>
      <Section heading="Cookies and local storage">
        <p>
          We do not use advertising cookies or tracking cookies. Cloudflare Web Analytics, when it is on, does not use cookies. Your browser stores the sign-in session on your device. That storage is strictly necessary to keep you signed in. Because of this, we do not show a cookie banner. On your first visit we also store, on this device only, where you came from (for example a campaign or a shared exercise) so we can record it once on your account when you sign up. We do not send it to an advertising network.
        </p>
        <p lang="es">
          En la primera visita guardamos en este dispositivo, y solo aquí, de dónde llegaste (por ejemplo una campaña o un ejercicio compartido), para anotarlo una vez en tu cuenta al registrarte. No lo enviamos a una red de publicidad.
        </p>
      </Section>
      <Section heading="Academies">
        <p>
          If you join an academy, that academy can see your name, your email, and your test results. It can also see whether your latest task pack is done. It cannot see your saved lessons or the text of your task exercises. You can leave the academy at any time from Profile. Academies are responsible for consent for students under 14.
        </p>
      </Section>
      <Section heading="Age">
        <p>You must be at least 14 years old to use this site.</p>
      </Section>
    </PageShell>
  );
}

function TermsOfUse() {
  return (
    <PageShell title="Terms of Use">
      <p>
        These terms are the rules for using Daily English Test. They are written in simple English. If you use the site, you agree to them.
      </p>
      <Section heading="Sign-in">
        <p>
          You sign in with an email link. There is no password. Keep the link private. The link signs you in to your account.
        </p>
      </Section>
      <Section heading="Free lessons">
        <p>
          Daily English Test is free for now. You do not enter a card. It is not an official exam, and it does not guarantee a result. {customTopicLimitSentence('en')}
        </p>
      </Section>
      <Section heading="Premium plan">
        <p>
          Premium is 3 € per month for one person, with unlimited lessons. That total includes 21% VAT: 2.48 € plus 0.52 € VAT. It is not for sale until the site owner turns billing on. You are not charged unless you choose the plan and finish payment on Stripe’s page.
        </p>
      </Section>
      <Section heading="Academy plans">
        <p>
          Academy prices are a fixed monthly price, not a price per student. Each total includes 21% VAT. Up to 20 students is 30 € per month (24.79 € plus 5.21 € VAT). Up to 40 is 45 € (37.19 € plus 7.81 € VAT). Up to 70 is 60 € (49.59 € plus 10.41 € VAT). Up to 100 is 80 € (66.12 € plus 13.88 € VAT). Students are not charged. If an academy subscription ends, student names and results stay stored. New students cannot join while the academy plan is off.
        </p>
      </Section>
      <Section heading="Payments">
        <p>
          When billing is turned on, Stripe takes the payment. We do not store card numbers. The page you see after payment does not by itself turn on the plan. The plan changes only after Stripe sends a signed notice to our server. You can cancel on Stripe’s billing page. If you cancel, you keep the plan until the end of the period you already paid. A failed renewal can stop new lessons after Stripe ends the subscription. We do not delete lessons or the student list because a payment fails.
        </p>
        <p>
          Prices are in euro per month and include 21% VAT for individuals and academies. The amount you pay is the total. The breakdown is the base price plus 21% VAT. VAT is not added on top of the total. The same breakdown applies on each monthly invoice. José María Gámez is not yet registered as self-employed (autónomo). This page does not give a VAT number. Before any payment is taken, he must confirm that invoices may show 21% VAT. This page is not tax advice.
        </p>
        <p>
          Before payments start, the owner must also confirm the wording for the 14-day consumer withdrawal right, including what happens if digital lessons start right away. Until that confirmation, and until billing is explicitly turned on, no charge is made.
        </p>
      </Section>
      <Section heading="Fair use">
        <p>
          Use the site yourself, for learning. Do not abuse it. Do not use bots or other automated tools to create many lessons, attack the site, or copy it in bulk.
        </p>
      </Section>
      <Section heading="AI lessons">
        <p>
          Stories, questions, and word help are provided as they are, for practice only. They may be wrong. They are not an official exam and not professional advice.
        </p>
      </Section>
      <Section heading="Changes and stopping the service">
        <p>
          José María Gámez may change these terms, change the site, or stop the service. If the terms change in an important way, the date at the top of this page will change.
        </p>
      </Section>
      <Section heading="Law">
        <p>
          Spanish law applies. If there is a dispute, the courts of Málaga, Spain, will decide it, unless a consumer law lets you use the courts where you live.
        </p>
      </Section>
      <Section heading="Contact">
        <p>
          Email <a className="underline" href="mailto:info@dailyenglishtest.es">info@dailyenglishtest.es</a>.
        </p>
      </Section>
    </PageShell>
  );
}

export function LegalDocument({ page, locale = 'en' }: { page: LegalPageId; locale?: UiLocale | 'en' }) {
  if (locale === 'it') return <ItalianLegalDocument page={page} />;
  if (page === 'privacy') return <PrivacyPolicy />;
  if (page === 'terms') return <TermsOfUse />;
  return <LegalNotice />;
}
