const ACCESS_TOKEN_KEY = 'shreeva.accessToken';

export const readAccessToken = (storage = globalThis.sessionStorage) => (
  storage?.getItem(ACCESS_TOKEN_KEY) || null
);

export const writeAccessToken = (token, storage = globalThis.sessionStorage) => {
  if (!storage) return;
  if (token) {
    storage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    storage.removeItem(ACCESS_TOKEN_KEY);
  }
};
