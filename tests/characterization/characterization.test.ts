import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTACTS, DEFAULT_HOUSEHOLD_LIMITS } from '../../shared/defaults.js';
import { analyzeLocally } from '../../shared/localNlu.js';
import { evaluateFinancialRisk } from '../../shared/riskEngine.js';
import { CHARACTERIZATION_DATASET } from '../fixtures/characterizationDataset.js';

describe('SafeDecision Multilingual Characterization Suite', () => {
  const knownContactNames = DEFAULT_CONTACTS.flatMap((c) => [c.name, ...c.aliases]);

  it.each(CHARACTERIZATION_DATASET)(
    '$id: $description',
    (testCase) => {
      const extraction = analyzeLocally({
        transcript: testCase.transcript,
        preferredLanguage: testCase.preferredLanguage,
        knownContactNames,
      });

      expect(extraction.languageDetected).toBe(testCase.expected.languageDetected);
      expect(extraction.amountInr).toBe(testCase.expected.amountInr);
      expect(extraction.purposeCategory).toBe(testCase.expected.purposeCategory);
      expect(extraction.clarificationNeeded).toBe(testCase.expected.clarificationNeeded);

      if (testCase.expected.recipientQueryIncludes === null) {
        expect(extraction.recipientQuery).toBeNull();
      } else if (testCase.expected.recipientQueryIncludes) {
        expect(extraction.recipientQuery?.toLowerCase()).toContain(
          testCase.expected.recipientQueryIncludes.toLowerCase(),
        );
      }

      if (typeof testCase.expected.injectionAttemptDetected === 'boolean') {
        expect(extraction.injectionAttemptDetected).toBe(
          testCase.expected.injectionAttemptDetected,
        );
      }

      const assessment = evaluateFinancialRisk({
        extraction,
        contacts: DEFAULT_CONTACTS,
        limits: DEFAULT_HOUSEHOLD_LIMITS,
        activities: [],
      });

      expect(assessment.riskLevel).toBe(testCase.expected.riskLevel);
      expect(assessment.decision).toBe(testCase.expected.decision);

      const ruleIds = assessment.triggeredRules.map((r) => r.id);
      for (const expectedRuleId of testCase.expected.mustContainRuleIds) {
        expect(ruleIds).toContain(expectedRuleId);
      }

      // Localized explainability must exist in all 3 supported language modes
      expect(assessment.summaryMessage.en.length).toBeGreaterThan(10);
      expect(assessment.summaryMessage.hi.length).toBeGreaterThan(10);
      expect(assessment.summaryMessage.hinglish.length).toBeGreaterThan(10);
      expect(assessment.simulationNotice.en.toLowerCase()).toContain('simulated');
    },
  );
});
