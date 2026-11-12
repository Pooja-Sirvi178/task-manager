// client/src/utils/passwordRules.js
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'Contains a letter', test: (p) => /[A-Za-z]/.test(p) },
  { label: 'Contains a number', test: (p) => /\d/.test(p) },
];

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'; // no look-alikes (I, l, O)
const DIGITS = '23456789';
const pick = (set) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];

// 14 random characters, always with at least one letter and one number
export const generatePassword = () =>
  pick(LETTERS) + pick(DIGITS) + Array.from({ length: 12 }, () => pick(LETTERS + DIGITS)).join('');