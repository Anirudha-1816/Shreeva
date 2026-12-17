import dotenv from 'dotenv';
import http from 'http';
import app from './src/app.js';
import connectToDataBase from './src/config/dataBaseConnection.js';
import { validateEnv } from './src/config/env.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

await validateEnv();
await connectToDataBase();

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, closing server');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});