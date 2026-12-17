import api from '../../../api/axios';

export const getHero = async (config = {}) => {
  const response = await api.get('/landing/hero', config);
  return response.data;
};

export const getQuote = async (config = {}) => {
  const response = await api.get('/landing/quote', config);
  return response.data;
};