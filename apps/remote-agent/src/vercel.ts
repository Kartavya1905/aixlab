// Vercel entry point. Same handler as the plain server.
import { handle } from './handler';
import { atlassianKeys } from './invocation';

export default { fetch: (request: Request) => handle(request, atlassianKeys) };
