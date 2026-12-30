import { studentReviewHandler } from '../_shared/student-review.mjs';

const presentation = Deno.env.get('SUPABASE_URL') === 'https://noadlfacwtrboclbwtil.supabase.co';
const site = presentation ? 'https://sonlokma.netlify.app' : Deno.env.get('APP_BASE_URL');
const siteOrigin = site?.startsWith('https://') ? new URL(site).origin : null;
const origins = ['http://127.0.0.1:5500', ...(siteOrigin ? [siteOrigin] : [])];

Deno.serve(studentReviewHandler({
  url: Deno.env.get('SUPABASE_URL'),
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  publicKey: Deno.env.get('SUPABASE_ANON_KEY'),
  presentation,
  studentPdfEnabled: presentation,
  syntheticEnabled: !presentation && Deno.env.get('STUDENT_SYNTHETIC_PDF_ENABLED') === 'true',
  syntheticAccountId: Deno.env.get('STUDENT_SYNTHETIC_ACCOUNT_ID'),
  origins,
}));
