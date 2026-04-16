// WHO LMS Z-Score Engine
// Formula: Z = ((X/M)^L - 1) / (S * L)  [Box-Cox transformation]
// Capped at ±3 SD per WHO guidelines

const { HFA_BOYS, HFA_GIRLS, WFA_BOYS, WFA_GIRLS, WFH_BOYS, WFH_GIRLS, getLMS } = require('../config/whoTables');

/**
 * Compute a single z-score using the LMS method.
 * @param {number} X - observed measurement
 * @param {number} L - Box-Cox power
 * @param {number} M - median
 * @param {number} S - coefficient of variation
 * @returns {number} z-score capped at ±3
 */
function lmsZScore(X, L, M, S) {
  let z;
  if (Math.abs(L) < 1e-6) {
    z = Math.log(X / M) / S;
  } else {
    z = (Math.pow(X / M, L) - 1) / (S * L);
  }
  return Math.max(-3, Math.min(3, parseFloat(z.toFixed(3))));
}

/**
 * Calculate all three z-scores for a measurement.
 * @param {object} params
 * @param {number} params.ageMonths
 * @param {'MALE'|'FEMALE'} params.gender
 * @param {number} [params.heightCm]
 * @param {number} [params.weightKg]
 * @returns {{ zscore_hfa, zscore_wfa, zscore_wfh, nutritional_status }}
 */
function calculateZScores({ ageMonths, gender, heightCm, weightKg }) {
  const isMale = gender === 'MALE';

  let zscore_hfa = null;
  let zscore_wfa = null;
  let zscore_wfh = null;

  if (heightCm != null) {
    const hfaTable = isMale ? HFA_BOYS : HFA_GIRLS;
    const { L, M, S } = getLMS(hfaTable, ageMonths);
    zscore_hfa = lmsZScore(heightCm, L, M, S);
  }

  if (weightKg != null) {
    const wfaTable = isMale ? WFA_BOYS : WFA_GIRLS;
    const { L, M, S } = getLMS(wfaTable, ageMonths);
    zscore_wfa = lmsZScore(weightKg, L, M, S);
  }

  if (heightCm != null && weightKg != null) {
    const wfhTable = isMale ? WFH_BOYS : WFH_GIRLS;
    const { L, M, S } = getLMS(wfhTable, heightCm);
    zscore_wfh = lmsZScore(weightKg, L, M, S);
  }

  const nutritional_status = classifyNutritionalStatus(zscore_hfa, zscore_wfa, zscore_wfh);

  return { zscore_hfa, zscore_wfa, zscore_wfh, nutritional_status };
}

/**
 * Classify nutritional status from z-scores.
 * SAM: any z-score < -3
 * MAM: any z-score between -3 and -2
 * NORMAL: all z-scores >= -2
 */
function classifyNutritionalStatus(hfa, wfa, wfh) {
  const scores = [hfa, wfa, wfh].filter(z => z !== null);
  if (scores.length === 0) return 'NORMAL';
  if (scores.some(z => z < -3)) return 'SAM';
  if (scores.some(z => z < -2)) return 'MAM';
  return 'NORMAL';
}

/**
 * Calculate age in completed months from date of birth to measurement date.
 */
function calcAgeMonths(dateOfBirth, measurementDate) {
  const dob = new Date(dateOfBirth);
  const mDate = new Date(measurementDate);
  const months =
    (mDate.getFullYear() - dob.getFullYear()) * 12 +
    (mDate.getMonth() - dob.getMonth());
  return Math.max(0, months);
}

module.exports = { calculateZScores, classifyNutritionalStatus, calcAgeMonths };
