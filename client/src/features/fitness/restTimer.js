export function getRestSecondsRemaining(endAt, now = Date.now()) {
  if (!Number.isFinite(endAt)) return 0;
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}
