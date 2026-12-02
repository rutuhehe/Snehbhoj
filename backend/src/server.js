import 'dotenv/config';
import { createApp } from './app.js';
import { getSupabaseConfig } from './supabase.js';

const port = Number(process.env.PORT) || 5000;
getSupabaseConfig();
const app = createApp();

app.listen(port, '0.0.0.0', () => {
  console.log(`Dabbawala API listening on 0.0.0.0:${port}`);
});
