# AI.com

This is a clean recreation of the AI SaaS app from the referenced conversation.
It includes a persistent Next.js chat UI, email/password and GitHub sign-in,
Prisma/Neon storage, chat history, guest mode, and streamed responses from a
local Ollama model. Signed-in users can choose an installed Ollama model and
upload text documents for private document-assisted chat.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Fill in the database and OAuth values locally. Do not commit `.env.local`.
3. Set `NEXTAUTH_URL` to one canonical absolute URL, for example:

   `https://your-tailscale-host.example`

   Do not use `http://https//...`, a path, or a trailing slash.
4. Install dependencies and initialize Prisma:

   `npm install`

   `npx prisma generate`

   `npx prisma db push`

5. Start the app with `npm run dev` (or `npm.cmd run dev` in PowerShell if
   script execution is disabled). The app runs internally on port 3001 while
   a small fallback listener stays on port 3000. If the app is stopped, the
   fallback listener shows the server-off message instead of a browser error.

Make sure Ollama is running and the selected model has
been downloaded, for example `ollama run mistral`. You can change `OLLAMA_MODEL`
in `.env.local` to any model installed on your machine. The `OLLAMA_NUM_CTX`
setting keeps memory usage reasonable on smaller machines.

The app discovers installed Ollama models automatically. Uploads currently
support text-based files such as `.txt`, `.md`, `.csv`, `.json`, `.html`, `.xml`,
and `.yaml`, up to 2 MB each. Select a document in the left sidebar before
sending a message; its text is used as private reference context for that
conversation. Documents belong to the signed-in account and can be removed
from the same list.

The GitHub OAuth callback URL is always:

`<NEXTAUTH_URL>/api/auth/callback/github`

Guest chats are kept only in the browser session and are not written to the
database. Email accounts require a password of at least 8 characters;
passwords are stored as one-way scrypt hashes. Email verification and password
reset are not included yet. Signed-in users can open Settings to permanently
delete their account and saved chat data after confirming the action.
