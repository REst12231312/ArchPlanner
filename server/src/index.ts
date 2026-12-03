import { createApp } from './app.js';
import { loadEnv } from './shared/env.js';

const env = loadEnv();

createApp().listen(env.PORT, () => {
  console.log(`API: http://localhost:${env.PORT}/api/v1`);
});
