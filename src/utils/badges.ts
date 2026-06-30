export const getBadgeForPoints = (points: number) => {
  if (points >= 1000) return { title: "City Hero", icon: "🥇", color: "bg-yellow-100 text-yellow-800 border-yellow-300" };
  if (points >= 500) return { title: "Community Pillar", icon: "🥈", color: "bg-gray-200 text-gray-800 border-gray-400" };
  if (points >= 100) return { title: "Civic Scout", icon: "🥉", color: "bg-orange-100 text-orange-800 border-orange-300" };
  return null;
};
