# Assignment Maker

Teachers upload photos of handwritten questions and get a question paper in the school format, as Word and PDF.

## Deploy on Vercel

1. Import this repository in Vercel. The default settings work.
2. Add two environment variables, then deploy (or redeploy):
   - `ANTHROPIC_API_KEY`: create one at https://platform.claude.com. Each paper uses paid credits, so set a monthly spend limit there.
   - `APP_PASSWORD`: the password teachers type. Use a long one.

## Run locally

Copy `.env.example` to `.env.local`, fill it in, then:

    npm install
    npm run dev
    npm test

## Where things are

- `lib/paper.ts`: school name, numbering, marks and count checks
- `lib/docx.ts`: the Word layout
- `app/page.tsx` and `app/globals.css`: the page and the PDF layout (printed by the browser)
- `app/api/extract/route.ts`: reads the photos with Claude; photos are not stored by this app
