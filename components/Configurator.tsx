import React from 'react';
import type { ConfigOptions } from '../types';
import { LEVELS, TOPICS, WILDCARD_TOPIC, WORD_COUNTS, QUESTION_COUNTS } from '../constants';
import { customTopicAllowanceLine } from '../freeLessons';
import { useRetroTheme } from '../retroTheme';

interface ConfiguratorProps {
  config: ConfigOptions;
  setConfig: React.Dispatch<React.SetStateAction<ConfigOptions>>;
  onGenerate: () => void;
  isLoading: boolean;
  customTopic?: string;
  customTopicsLeft?: number | null;
  onCustomTopic?: (value: string) => void;
  topicInputId?: string;
  practiceType?: 'reading' | 'listening';
  format?: 'text' | 'dialogue';
}

const SelectInput: React.FC<{
  id: string;
  label: string;
  value: string | number;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: { value: string | number; label: string; disabled?: boolean }[];
}> = ({ id, label, value, onChange, options }) => (
  <div>
    <label className="block text-base font-semibold text-slate-900 dark:text-slate-50 mb-1" htmlFor={id}>{label}</label>
    <select
      id={id}
      value={value}
      onChange={onChange}
      className="w-full bg-white dark:bg-slate-800 border-2 border-slate-500 dark:border-slate-300 rounded-md py-2.5 px-3 text-base text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-blue-700 focus:outline-none"
    >
      {options.map(option => (
        <option key={option.value} value={option.value} disabled={'disabled' in option && Boolean(option.disabled)}>{option.label}</option>
      ))}
    </select>
  </div>
);

const Configurator: React.FC<ConfiguratorProps> = ({ config, setConfig, onGenerate, isLoading, customTopic, customTopicsLeft = null, onCustomTopic, topicInputId = 'custom-topic', practiceType = 'reading', format = 'text' }) => {
  const retro = useRetroTheme();
  const listening = practiceType === 'listening';
  const handleConfigChange = <K extends keyof ConfigOptions>(field: K, value: ConfigOptions[K]) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SelectInput
          id="practice-level"
          label="Level"
          value={config.level}
          onChange={(e) => handleConfigChange('level', e.target.value)}
          options={LEVELS}
        />
        <SelectInput
          id={listening ? 'listening-topic-list' : 'reading-topic-list'}
          label={listening ? 'Listening topic' : 'Reading topic'}
          value={config.topic}
          onChange={(e) => handleConfigChange('topic', e.target.value)}
          options={TOPICS}
        />
        <SelectInput
          id={listening ? 'listening-length' : 'reading-length'}
          label={listening ? (format === 'dialogue' ? 'Dialogue length' : 'Listening length') : 'Reading length'}
          value={config.wordCount}
          onChange={(e) => handleConfigChange('wordCount', parseInt(e.target.value, 10))}
          options={WORD_COUNTS}
        />
        <SelectInput
          id="question-count"
          label="Number of Questions"
          value={config.questionCount}
          onChange={(e) => handleConfigChange('questionCount', parseInt(e.target.value, 10))}
          options={QUESTION_COUNTS}
        />
      </div>
      {config.topic === WILDCARD_TOPIC && !customTopic?.trim() && (
        <p className="text-base text-slate-900 dark:text-slate-50">
          We will choose a topic for you at random.
        </p>
      )}
      {onCustomTopic && (
        <div>
          <label className="block text-base font-semibold text-slate-900 dark:text-slate-50" htmlFor={topicInputId}>Custom topic</label>
          <input
            id={topicInputId}
            value={customTopic ?? ''}
            onChange={(event) => onCustomTopic(event.target.value.slice(0, 80))}
            placeholder="Any topic (optional)"
            maxLength={80}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2.5 text-base text-slate-900 dark:border-slate-300 dark:bg-slate-800 dark:text-slate-50"
          />
          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50" role="status">
            {customTopicAllowanceLine(customTopicsLeft)}
          </p>
          <p className="mt-1 text-base text-slate-700 dark:text-slate-200">
            Leave this empty to use the list above. A topic you type is created just for you.
          </p>
        </div>
      )}
      <div className="config-start-spacer" aria-hidden="true" />
      <div className="config-start-bar">
        <button
          type="button"
          onClick={onGenerate}
          disabled={isLoading}
          aria-busy={isLoading}
          className={retro
            ? 'choice-pill retro-generate inline-flex w-full items-center justify-center bg-blue-700 py-3 px-4 text-lg font-bold text-white'
            : 'choice-pill w-full bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-700 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg text-lg'}
        >
          {retro && !isLoading && <span className="retro-play" aria-hidden="true" />}
          {isLoading ? 'Preparing…' : retro ? 'Generate Exercise' : 'Start Learning'}
        </button>
      </div>
    </div>
  );
};

export default Configurator;
