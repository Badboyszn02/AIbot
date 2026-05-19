export function makeFilter({ kolMin, smartMoneyMin, fiveMinChangeMin }) {
  return function matches(token) {
    if (!token || !token.mint) return false;
    if ((Number(token.kolCount) || 0) < kolMin) return false;
    if ((Number(token.smartMoneyCount) || 0) < smartMoneyMin) return false;
    if ((Number(token.priceChange5m) || 0) < fiveMinChangeMin) return false;
    return true;
  };
}
