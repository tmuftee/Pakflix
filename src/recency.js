// Both TMDB's and IMDb's "popularity" rankings can surface old titles that
// are evergreen favorites or had a recent search spike (news, a re-release,
// an actor's death) rather than genuinely new/current content. Restricting
// both sources to a rolling release-date window before ranking by
// popularity keeps the catalogs feeling like "trending now" instead of
// "popular of all time".
const YEARS_BACK = parseInt(process.env.TRENDING_YEARS_BACK, 10) || 3;

function recentCutoffDate() {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - YEARS_BACK);
  return cutoff.toISOString().slice(0, 10); // YYYY-MM-DD
}

module.exports = { YEARS_BACK, recentCutoffDate };
