import { createHandler } from '../_shared/ai/http.mjs';

Deno.serve(createHandler((name: string) => Deno.env.get(name)));
