// Checks that your Anthropic key works, using the same code the chat uses.
//   Local:   npm run check-ai
//   Docker:  docker compose exec backend node scripts/check-ai.js
import 'dotenv/config';
import { generateReply } from '../src/lib/llm.js';

const key = process.env.ANTHROPIC_API_KEY;
if (!key) {
  console.log('No ANTHROPIC_API_KEY is set, so the chat runs in dev mode (no AI).');
  console.log('Add your key to .env (see the setup steps), then run this again.');
  process.exit(1);
}
const masked = `${key.slice(0, 7)}...${key.slice(-4)}`;   // never print the whole key
console.log(`Key: ${masked}   Model: ${process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5'}`);
if (!key.startsWith('sk-ant-')) console.log('Note: Anthropic keys normally start with "sk-ant-". Check that you copied the whole key.');

const context = 'Sunrise Bakery is open Monday to Saturday, 8am to 5pm. We are closed on Sundays. Sourdough loaves cost 45 kwacha.';

async function ask(message) {
  const started = Date.now();
  const reply = await generateReply({ botName: 'Test Bot', context, history: [], message });
  return { reply, ms: Date.now() - started };
}

function explain(err) {
  const m = String(err.message);
  if (/\b401\b/.test(m)) return 'Anthropic rejected the key (401). It may be copied incompletely, deleted, or from a different account. Create a new key and try again.';
  if (/credit|billing|balance/i.test(m)) return 'Your account has no credit. Add credits under Settings > Billing in the Anthropic console.';
  if (/\b403\b/.test(m)) return 'The key is not allowed to use this model or API (403). Check the key and your account in the console.';
  if (/\b404\b/.test(m)) return 'The model name was not found (404). Check ANTHROPIC_MODEL in .env.';
  if (/\b429\b/.test(m)) return 'Too many requests right now (429). Wait a minute and try again.';
  if (/effort|output_config/i.test(m)) return 'The API did not like the effort setting. Add ANTHROPIC_EFFORT=off to .env and try again.';
  if (/timeout|abort|fetch failed|ENOTFOUND|ECONN/i.test(m)) return 'Could not reach api.anthropic.com. Check the internet connection of this computer or server.';
  return 'Unexpected error. The line above is what Anthropic said.';
}

try {
  const a = await ask('What time do you open on Saturdays?');
  console.log(`\nQuestion the business answered:   "What time do you open on Saturdays?"\nReply (${a.ms} ms): ${a.reply}`);
  const b = await ask('Do you sell wedding cakes?');
  console.log(`\nQuestion NOT in the business info: "Do you sell wedding cakes?"\nReply (${b.ms} ms): ${b.reply}`);

  const grounded = /8/.test(a.reply);
  console.log('\n' + (grounded
    ? 'OK: the key works and the first answer used the business information.'
    : 'The key works, but the first reply did not mention 8am. Read the replies above and check they make sense.'));
  console.log('The second reply should say it does not know and suggest contacting the business. If it invents an answer, tell me.');
} catch (err) {
  console.log(`\nFAILED: ${err.message}\n`);
  console.log(explain(err));
  process.exit(1);
}
