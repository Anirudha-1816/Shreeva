export const extractApiPayload = (response) => {
  const envelope = response?.data;
  if (!envelope || envelope.success !== true) {
    throw new Error('The server returned an invalid response');
  }
  return envelope.data;
};

export const apiRequest = (request) => request.then(extractApiPayload);

export const getApiErrorMessage = (error, fallback) => {
  const data = error?.response?.data;
  const message = typeof data === 'string' ? data : data?.message;
  if (error?.response?.status !== 429) return message || fallback;

  const retryAfter = error.response.headers?.['retry-after'];
  const retryAt = Number.isFinite(Number(retryAfter))
    ? Date.now() + Number(retryAfter) * 1000
    : Date.parse(retryAfter);
  if (!Number.isFinite(retryAt)) return message || fallback;

  const seconds = Math.ceil(Math.max(0, retryAt - Date.now()) / 1000);
  if (!seconds) return message || fallback;
  const wait = seconds >= 60
    ? `about ${Math.ceil(seconds / 60)} minute${seconds >= 120 ? 's' : ''}`
    : `${seconds} second${seconds === 1 ? '' : 's'}`;
  return `${message || fallback} Retry in ${wait}.`;
};
