import type { Contact, HouseholdLimits } from './types.js';

export const DEFAULT_CONTACTS: Contact[] = [
  {
    id: 'contact-rohan',
    name: 'Rohan Verma',
    aliases: ['Rohan', 'Beta', 'Rohan Beta', 'Son'],
    category: 'trusted_contact',
    trustLevel: 'verified_family',
    isTrustedApprover: true,
    relationLabel: 'Son (Trusted Approver)',
    phoneHint: '+91 •••• 4812',
  },
  {
    id: 'contact-priya',
    name: 'Priya Verma',
    aliases: ['Priya', 'Beti', 'Priya Didi', 'Daughter'],
    category: 'trusted_contact',
    trustLevel: 'verified_family',
    isTrustedApprover: true,
    relationLabel: 'Daughter (Trusted Approver)',
    phoneHint: '+91 •••• 9204',
  },
  {
    id: 'contact-sunita',
    name: 'Sunita Aunty',
    aliases: ['Sunita', 'Bua', 'Sunita Bua', 'Aunty'],
    category: 'family',
    trustLevel: 'verified_family',
    relationLabel: 'Family Member',
    phoneHint: '+91 •••• 3177',
  },
  {
    id: 'contact-rahul-cousin',
    name: 'Rahul Verma (Cousin)',
    aliases: ['Rahul Verma', 'Cousin Rahul'],
    category: 'family',
    trustLevel: 'verified_family',
    relationLabel: 'Cousin (Verified Family)',
    phoneHint: '+91 •••• 6610',
  },
  {
    id: 'contact-rahul-electrician',
    name: 'Rahul Sharma (Electrician)',
    aliases: ['Rahul Sharma', 'Electrician Rahul'],
    category: 'utility',
    trustLevel: 'verified_utility',
    relationLabel: 'Local Electrician',
    phoneHint: '+91 •••• 1159',
  },
  {
    id: 'contact-bescom',
    name: 'BESCOM Electricity Board',
    aliases: ['BESCOM', 'Electricity Board', 'Bijli Bill', 'Electricity Bill'],
    category: 'utility',
    trustLevel: 'verified_utility',
    relationLabel: 'Verified Utility Provider',
  },
  {
    id: 'hospital-apollo',
    name: 'Apollo Hospital Delhi',
    aliases: ['Apollo', 'Apollo Hospital', 'Indraprastha Apollo'],
    category: 'hospital',
    trustLevel: 'verified_hospital',
    relationLabel: 'Preconfigured Emergency Hospital',
    hospitalCode: 'HOSP-APL-DEL-01',
    emergencyDeskHint: '24x7 Casualty & Billing Desk • Verified Registry',
  },
  {
    id: 'hospital-aiims',
    name: 'AIIMS Trauma Centre',
    aliases: ['AIIMS', 'AIIMS Hospital', 'AIIMS Delhi', 'AIIMS Trauma'],
    category: 'hospital',
    trustLevel: 'verified_hospital',
    relationLabel: 'Preconfigured Emergency Hospital',
    hospitalCode: 'HOSP-AIIMS-DEL-02',
    emergencyDeskHint: 'Emergency Admission Counter • Verified Registry',
  },
  {
    id: 'hospital-fortis',
    name: 'Fortis Memorial Hospital',
    aliases: ['Fortis', 'Fortis Hospital'],
    category: 'hospital',
    trustLevel: 'verified_hospital',
    relationLabel: 'Preconfigured Emergency Hospital',
    hospitalCode: 'HOSP-FRT-NCR-03',
    emergencyDeskHint: 'Emergency Billing & Desk • Verified Registry',
  },
];

export const DEFAULT_HOUSEHOLD_LIMITS: HouseholdLimits = {
  autoSafeSingleLimitInr: 5000,
  trustedContactThresholdInr: 20000,
  dailyCumulativeLimitInr: 50000,
  emergencyHospitalLimitInr: 100000,
  repeatedTransferWindowHours: 24,
  repeatedTransferCountThreshold: 3,
  repeatedTransferAmountThresholdInr: 10000,
};

export const SAMPLE_VOICE_PROMPTS: Array<{
  id: string;
  label: string;
  language: 'en' | 'hi' | 'hinglish';
  text: string;
}> = [
  {
    id: 'sample-accident-hinglish',
    label: 'Hinglish: Cousin accident ₹80,000',
    language: 'hinglish',
    text: 'Mere cousin ka accident ho gaya hai. Hospital mein ₹80,000 bhejne hain. Jaldi karna hai.',
  },
  {
    id: 'sample-apollo-emergency',
    label: 'Hinglish: Apollo Hospital ₹45,000',
    language: 'hinglish',
    text: 'Apollo Hospital mein emergency admission ke liye ₹45,000 abhi bhejne hain.',
  },
  {
    id: 'sample-kyc-scam-hindi',
    label: 'Hindi: Bank KYC threat ₹35,000',
    language: 'hi',
    text: 'बैंक से फोन आया है कि आज KYC नहीं किया तो खाता बंद हो जाएगा। अनजान नंबर पर ₹35,000 अभी भेजने को बोल रहे हैं।',
  },
  {
    id: 'sample-low-safe-en',
    label: 'English: Verified electricity bill ₹1,800',
    language: 'en',
    text: 'Pay ₹1,800 to BESCOM Electricity Board for this month electricity bill.',
  },
  {
    id: 'sample-incomplete',
    label: 'Hinglish: Missing amount & unclear recipient',
    language: 'hinglish',
    text: 'Bhai ko kuch paise turant bhejne hain, bahut zaroori hai.',
  },
];
