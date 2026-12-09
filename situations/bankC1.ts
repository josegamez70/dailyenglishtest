import type { SituationScenario } from './types.ts';
import { BANK_B1 } from './bank.ts';

const helen = BANK_B1.character;
const scene = BANK_B1.scene;
const modes = { guided: true, writing: false, speaking: false };

export const BANK_C1: SituationScenario = {
  id: 'bank-c1',
  situationId: 'bank',
  title: 'At the Bank',
  level: 'C1',
  mission: 'Trace a 900-euro transfer that has not reached your supplier, and leave with the trace reference in writing.',
  character: helen,
  scene,
  modes,
  start: 'desk',
  vocabulary: [
    { word: 'transfer', meaning: 'money sent from one account to another', example: 'The transfer has not arrived.' },
    { word: 'beneficiary', meaning: 'the person or company who should receive the money', example: 'The beneficiary is my supplier.' },
    { word: 'trace', meaning: 'a search that follows where a payment went', example: 'Could you trace the transfer?' },
    { word: 'reference', meaning: 'the code that identifies this payment', example: 'Please write the reference down.' },
    { word: 'in writing', meaning: 'on paper or in an email, not only spoken', example: 'I need the reference in writing.' },
  ],
  expressions: [
    'I am enquiring about a transfer that has not been received.',
    'The beneficiary is still waiting for the funds.',
    'Could you open a trace and give me the reference in writing?',
    'I will return with the full IBAN.',
  ],
  endings: [
    {
      id: 'traced',
      title: 'Trace reference in writing',
      missionAchieved: true,
      summary: 'Helen opened a trace on the 900-euro transfer and gave you the reference in writing. Mission achieved.',
    },
    {
      id: 'return',
      title: 'Come back with the IBAN',
      missionAchieved: false,
      summary: 'The trace cannot start without the full IBAN. The mission waits until you return with it.',
    },
    {
      id: 'stopped',
      title: 'The trace was not opened',
      missionAchieved: false,
      summary: 'The transfer is still untraced. A precise request, without accusing the bank of theft, would have reached the reference.',
    },
  ],
  nodes: [
    {
      id: 'desk',
      speaker: 'character',
      audioKey: 'bank-c1-desk',
      text: 'Good morning. How can I help you with your account today?',
      options: [
        { id: 'desk-trace', text: 'Good morning. I am enquiring about a transfer of nine hundred euros that has not been received.', quality: 'correct', explanation: 'I am enquiring about is the formal request. You give the amount and the problem in one sentence.', next: 'details' },
        { id: 'desk-money', text: 'Some money I sent has not turned up.', quality: 'partial', explanation: 'Turned up is informal, and she still needs the amount and the beneficiary.', next: 'which' },
        { id: 'desk-stole', text: 'Your bank has lost nine hundred euros of my money.', quality: 'wrong', explanation: 'Has lost accuses the bank before anyone has looked. A trace is a question, not a verdict.', next: 'sharp' },
      ],
    },
    {
      id: 'which',
      speaker: 'character',
      audioKey: 'bank-c1-which',
      text: 'I can look into that. Which payment should I search for, and who was meant to receive it?',
      options: [
        { id: 'which-both', text: 'Nine hundred euros, sent on Monday to my supplier, Hart Supplies.', quality: 'correct', explanation: 'Amount, day, and beneficiary give her a search she can run.', next: 'details' },
        { id: 'which-monday', text: 'The one I sent on Monday.', quality: 'partial', explanation: 'The day helps, but the amount and the company would narrow it.', next: 'details' },
        { id: 'which-all', text: 'All of last week. I should not have to remember.', quality: 'wrong', explanation: 'She cannot trace every payment at once. I should not have to remember blocks the search.', next: 'stopped' },
      ],
    },
    {
      id: 'sharp',
      speaker: 'character',
      audioKey: 'bank-c1-sharp',
      text: 'I am sorry this is worrying. If you give me the amount, the date, and the beneficiary, I can see whether a trace is possible. What are those details?',
      options: [
        { id: 'sharp-details', text: 'Nine hundred euros, sent on Monday to Hart Supplies.', quality: 'correct', explanation: 'You drop the accusation and give the three facts she asked for.', next: 'details' },
        { id: 'sharp-just', text: 'Just find the nine hundred euros.', quality: 'partial', explanation: 'The amount is there. Just is impatient, and the beneficiary is still missing.', next: 'details' },
        { id: 'sharp-lawyer', text: 'I will not repeat myself. My solicitor can write.', quality: 'wrong', explanation: 'Refusing the details stops the trace. A solicitor would be asked for the same facts.', next: 'stopped' },
      ],
    },
    {
      id: 'details',
      speaker: 'character',
      audioKey: 'bank-c1-details',
      text: 'I can see a nine-hundred-euro payment on Monday, but the beneficiary bank has not confirmed it. Do you have the full IBAN with you?',
      options: [
        { id: 'details-have', text: 'Yes. Here is the IBAN on the invoice.', quality: 'correct', explanation: 'You show the IBAN instead of reading a long code aloud. Invoice is the right document.', next: 'trace' },
        { id: 'details-partial', text: 'I have the company name, but not the full IBAN.', quality: 'partial', explanation: 'Honest. She can explain that the trace needs the full code, so this path does not finish today.', next: 'return' },
        { id: 'details-refuse', text: "You already have it. I shouldn't have to bring papers.", quality: 'wrong', explanation: 'The invoice IBAN may differ from the one that was typed. Refusing the paper stops the trace.', next: 'stopped' },
      ],
    },
    {
      id: 'trace',
      speaker: 'character',
      audioKey: 'bank-c1-trace',
      text: 'I can open a trace. It usually takes one working day, and there is no fee for this payment. Shall I start it now?',
      options: [
        { id: 'trace-yes', text: 'Yes, please start the trace, and could I have the reference in writing?', quality: 'correct', explanation: 'You accept and add the mission: the reference in writing. Could I have is polite.', next: 'speed' },
        { id: 'trace-long', text: 'A day is a long time, but yes, start it.', quality: 'partial', explanation: 'You agree. You have not yet asked for the reference on paper.', next: 'speed' },
        { id: 'trace-now', text: 'A day is useless. Put the money back in my account today.', quality: 'wrong', explanation: 'A trace is not a refund. Put the money back today asks for something this window cannot do.', next: 'stopped' },
      ],
    },
    {
      id: 'speed',
      speaker: 'character',
      audioKey: 'bank-c1-speed',
      text: 'One detail: if the IBAN was typed with a space, the other bank can take an extra day. Should I note that on the trace?',
      options: [
        { id: 'speed-note', text: 'Yes, please note that the invoice IBAN has no extra space.', quality: 'correct', explanation: 'You answer the detail and point at the invoice. Note that is precise.', next: 'reference' },
        { id: 'speed-unsure', text: 'I am not sure about a space. Please note that I checked the invoice.', quality: 'partial', explanation: 'Honest. She can still record that you checked the document.', next: 'reference' },
        { id: 'speed-skip', text: 'Skip the note. I want the money today, not a longer trace.', quality: 'wrong', explanation: 'Skipping the detail does not make the transfer arrive today. A trace is still the tool she has.', next: 'stopped' },
      ],
    },
    {
      id: 'reference',
      speaker: 'character',
      audioKey: 'bank-c1-reference',
      text: 'The trace reference is HT-44019. I can print it or send it to the email on the account. Which would you prefer?',
      options: [
        { id: 'reference-both', text: 'Please print it, and send a copy to the email on the account.', quality: 'correct', explanation: 'Both copies keep the reference. You name the email that is already on the account.', next: 'paper' },
        { id: 'reference-print', text: 'A printed copy is enough.', quality: 'partial', explanation: 'Print meets the mission. The email is only a second copy.', next: 'paper' },
        { id: 'reference-memory', text: "Don't write it down. I'll remember HT-44019.", quality: 'wrong', explanation: 'A remembered code is easy to mix up. The mission is the reference in writing.', next: 'return' },
      ],
    },
    {
      id: 'paper',
      speaker: 'character',
      audioKey: 'bank-c1-paper',
      text: 'Here is the note. It shows nine hundred euros, Hart Supplies, and the reference HT-44019. Please check the reference before you leave.',
      options: [
        { id: 'paper-check', text: 'HT-44019 is correct. Thank you for opening the trace.', quality: 'correct', explanation: 'You read the reference back and close the visit.', next: 'traced' },
        { id: 'paper-supplier', text: 'Could you also email the same note to my supplier?', quality: 'partial', explanation: 'A useful extra. The note you hold already completes the mission.', next: 'traced' },
        { id: 'paper-refund', text: 'This paper does not give me the nine hundred euros back.', quality: 'wrong', explanation: 'The note proves the trace. It does not return the funds today.', next: 'traced' },
      ],
    },
  ],
};
