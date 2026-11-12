// client/src/utils/errors.js
// Turns any API/network error into one readable line
export const getErrorMessage = (err) => {
  const data = err.response?.data;
  if (data?.errors?.length) return `${data.message}: ${data.errors.join(', ')}`;
  return data?.message || err.message || 'Something went wrong';
};