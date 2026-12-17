export const withoutUserId = (data) => {
  const { userId, ...updates } = data;
  return updates;
};
