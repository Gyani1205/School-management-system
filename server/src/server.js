import { app } from './app.js';
import { env } from './config/env.js';

// Express 5 passes startup errors (for example, a port already in use) to this callback.
app.listen(env.port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${env.port}`);
});
