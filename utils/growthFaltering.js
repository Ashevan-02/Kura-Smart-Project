function detectGrowthFaltering(current, previous) {
  if (!previous) return false;
  const pairs = [
    [current.zscore_hfa, previous.zscore_hfa],
    [current.zscore_wfa, previous.zscore_wfa],
    [current.zscore_wfh, previous.zscore_wfh],
  ];
  return pairs.some(([cur, prev]) => {
    if (cur == null || prev == null) return false;
    return prev - cur > 0.5;
  });
}

module.exports = { detectGrowthFaltering };
