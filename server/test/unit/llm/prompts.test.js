import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  buildUserPrompt,
  SYSTEM_PROMPT,
  USER_PROMPT_TEMPLATE,
} from '../../../src/services/llm/prompts.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const promptsDoc = readFileSync(path.resolve(here, '../../../../docs/PROMPTS.md'), 'utf8').replace(
  /\r\n/g,
  '\n',
);

/** @param {string} value */
const normalize = (value) => value.replace(/\r\n/g, '\n');

describe('LLM intake prompts', () => {
  it('mirrors SYSTEM_PROMPT verbatim in PROMPTS.md', () => {
    expect(promptsDoc).toContain(normalize(SYSTEM_PROMPT));
  });

  it('mirrors USER_PROMPT_TEMPLATE verbatim in PROMPTS.md', () => {
    expect(promptsDoc).toContain(normalize(USER_PROMPT_TEMPLATE));
  });

  it('system prompt enumerates every provider, task type and quality requirement', () => {
    const allowedValues = [
      'openai',
      'anthropic',
      'google',
      'mistral',
      'deepseek',
      'together',
      'classification',
      'extraction',
      'summarization',
      'support_chat',
      'content_generation',
      'code',
      'reasoning',
      'highest',
      'high',
      'balanced',
      'cost_first',
      'fieldMeta',
      'followUpQuestions',
      'confidence',
      'inferred',
      'null',
    ];

    for (const value of allowedValues) {
      expect(SYSTEM_PROMPT).toContain(`${value}`);
    }
    expect(SYSTEM_PROMPT.toLowerCase()).toContain('never calculate');
    expect(SYSTEM_PROMPT.toLowerCase()).toContain('never invent');
    expect(SYSTEM_PROMPT).not.toContain('```');
  });

  it('buildUserPrompt inserts the description and leaves no placeholder behind', () => {
    const description = 'We send 10,000 summarization requests per month to gpt-4o-mini.';
    const prompt = buildUserPrompt(description);

    expect(prompt).toContain(description);
    expect(prompt).not.toContain('{{DESCRIPTION}}');
    expect(prompt).toContain('<<<DESCRIPTION_START>>>');
    expect(prompt).toContain('<<<DESCRIPTION_END>>>');
  });

  it('replaces every placeholder when the template is rendered', () => {
    const prompt = buildUserPrompt('first');
    expect(prompt.split('{{DESCRIPTION}}')).toHaveLength(1);
  });
});
