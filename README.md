# ExitClarity - M&A Narrative Copilot

ExitClarity is a founder-facing M&A narrative copilot that helps startups turn their business reality into a buyer-ready story and strategic roadmap.

## Features

- **Smart Intake**: 6 long-form questions with auto-save
- **AI-Powered Analysis**: Extracts structured data and identifies acquisition archetypes
- **Thesis Generation**: Creates buyer-perspective acquisition theses
- **Indicator Identification**: Back-solves into buyer-relevant indicators and milestones
- **Professional Memo**: Generates board-ready M&A narrative memos with PDF export

## Tech Stack

- **Framework**: Next.js 14 (App Router) with TypeScript
- **UI**: Tailwind CSS + shadcn/ui components
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js with magic link email auth
- **AI**: OpenAI GPT-4 for intelligent analysis
- **PDF**: @react-pdf/renderer for memo export
- **Deployment**: Vercel-ready

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database
- OpenAI API key
- SMTP server for email authentication

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/exitclarity.git
cd exitclarity
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your credentials:
- `DATABASE_URL`: Your PostgreSQL connection string
- `NEXTAUTH_URL`: Your app URL (http://localhost:3000 for local dev)
- `NEXTAUTH_SECRET`: Generate with `openssl rand -base64 32`
- `EMAIL_SERVER`: Your SMTP server URL
- `EMAIL_FROM`: Sender email address
- `OPENAI_API_KEY`: Your OpenAI API key

4. Set up the database:
```bash
npx prisma generate
npx prisma db push
```

5. Run the development server:
```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database Setup

### Local Development

Use a local PostgreSQL instance or a cloud provider like:
- [Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres)
- [Supabase](https://supabase.com/)
- [Neon](https://neon.tech/)

### Migrations

```bash
# Generate Prisma Client
npx prisma generate

# Push schema changes to database
npx prisma db push

# Open Prisma Studio to view/edit data
npx prisma studio
```

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import your repository in Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

The app is optimized for Vercel deployment with:
- Automatic HTTPS
- Edge functions support
- Built-in PostgreSQL (Vercel Postgres)

## Project Structure

```
exitclarity/
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes
│   ├── auth/              # Authentication pages
│   ├── dashboard/         # Dashboard
│   ├── intake/            # Intake form
│   ├── archetypes/        # Archetype selection
│   ├── theses/            # Thesis review
│   ├── indicators/        # Indicator selection
│   └── memo/              # Memo viewer
├── components/            # React components
│   ├── ui/               # shadcn/ui components
│   └── providers/        # Context providers
├── lib/                   # Utility libraries
├── hooks/                 # Custom React hooks
├── prisma/               # Database schema
├── context/              # Product documentation
└── public/               # Static assets
```

## Core Flow

1. **Sign Up** → Email magic link authentication
2. **Company Setup** → Basic company information
3. **Intake** → 6 long-form questions about your business
4. **Archetypes** → Review and select acquisition archetypes
5. **Theses** → Edit acquisition theses
6. **Indicators** → Select buyer-relevant indicators
7. **Memo** → View and export your M&A narrative

## Development

```bash
# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

ISC

## Support

For questions or support, please open an issue on GitHub.
