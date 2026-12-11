export type SituationLevel = 'B1' | 'B2' | 'C1';

export type ReplyQuality = 'correct' | 'partial' | 'wrong';

/** Future modes. This step only plays guided choices. */
export type SituationModes = {
  guided: boolean;
  writing: boolean;
  speaking: boolean;
};

export type SituationOption = {
  id: string;
  text: string;
  quality: ReplyQuality;
  /** Why this reply helps or hurts, for a Spanish-speaking learner. */
  explanation: string;
  /** Next spoken node, or an ending id. */
  next: string;
};

export type SituationNode = {
  id: string;
  speaker: 'character';
  text: string;
  /** Stable key for a cached TTS file. Not fetched in this prototype. */
  audioKey: string;
  options: [SituationOption, SituationOption, SituationOption];
};

export type SituationEnding = {
  id: string;
  title: string;
  missionAchieved: boolean;
  summary: string;
};

export type SituationVocab = {
  word: string;
  meaning: string;
  example: string;
};

export type SituationScenario = {
  id: string;
  situationId: string;
  title: string;
  level: SituationLevel;
  mission: string;
  character: {
    name: string;
    role: string;
    gender: 'female' | 'male';
    portrait: string;
    portraitCredit: string;
  };
  scene: {
    image: string;
    alt: string;
    credit: string;
  };
  modes: SituationModes;
  start: string;
  nodes: SituationNode[];
  endings: SituationEnding[];
  vocabulary: SituationVocab[];
  expressions: string[];
  /** Public recording URLs keyed by audio id. A missing clip uses the browser voice. */
  clips?: Record<string, string>;
};

export type SituationCard = {
  id: string;
  title: string;
  titleEs: string;
  mission: string;
  image: string;
  imageAlt: string;
};
