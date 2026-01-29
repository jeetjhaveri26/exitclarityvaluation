# ExitClarity - Quick Setup Guide

## Prerequisites

- Node.js 18+
- PostgreSQL database
- OpenAI API key
- SMTP server for email (or use a service like SendGrid, Mailgun, etc.)

## Installation Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Edit `.env` and add your credentials:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/exitclarity"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"  # Generate with: openssl rand -base64 32

# Email (for magic link authentication)
EMAIL_SERVER="smtp://user:pass@smtp.example.com:587"
EMAIL_FROM="noreply@exitclarity.com"

# OpenAI
OPENAI_API_KEY="sk-your-openai-api-key-here"
```

### 3. Initialize Database

```bash
# Generate Prisma Client
npx prisma generate

# Push schema to database
npx prisma db push
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database Options

### Local PostgreSQL
```bash
# macOS with Homebrew
brew install postgresql
brew services start postgresql
createdb exitclarity
```

### Cloud Options (Recommended for Quick Start)

**Vercel Postgres** (Free tier available)
```bash
vercel postgres create
# Follow the prompts and copy the DATABASE_URL
```

**Supabase** (Free tier available)
1. Create account at [supabase.com](https://supabase.com)
2. Create new project
3. Copy connection string from Settings > Database
4. Use the "URI" format for DATABASE_URL

**Neon** (Free tier available)
1. Create account at [neon.tech](https://neon.tech)
2. Create new project
3. Copy connection string

## Email Setup

### For Development (Testing)

Use **Ethereal Email** (free test accounts):
1. Go to [ethereal.email](https://ethereal.email/)
2. Click "Create Ethereal Account"
3. Copy the SMTP credentials
4. Set `EMAIL_SERVER="smtp://user:pass@smtp.ethereal.email:587"`

**Note:** Emails sent to Ethereal won't deliver to real inboxes, but you can view them in the Ethereal web interface.

### For Production

Use a transactional email service:
- **SendGrid**: Free tier (100 emails/day)
- **Mailgun**: Free tier (100 emails/day)
- **Postmark**: Free tier (100 emails/month)
- **AWS SES**: Pay-as-you-go

## OpenAI API

1. Create account at [platform.openai.com](https://platform.openai.com)
2. Add payment method (pay-as-you-go)
3. Generate API key from [API Keys page](https://platform.openai.com/api-keys)
4. Add to `.env` as `OPENAI_API_KEY`

**Estimated costs:** ~$0.01-0.05 per session (depending on response length)

## Verify Setup

1. Start the dev server: `npm run dev`
2. Visit `http://localhost:3000`
3. Click "Get Started" to test authentication
4. Complete a test session

## Troubleshooting

### Database Connection Issues
- Verify DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check firewall/network settings for cloud databases

### Email Not Sending
- Verify SMTP credentials
- Check EMAIL_FROM domain matches your SMTP provider
- Test with Ethereal for development

### Build Errors
- Run `npm install` to ensure all dependencies are installed
- Run `npx prisma generate` to regenerate Prisma Client
- Clear `.next` folder: `rm -rf .next`

## Next Steps

1. **Customize branding** in `app/layout.tsx` and `app/page.tsx`
2. **Configure questions** in `lib/intake-questions.ts`
3. **Adjust prompts** in API routes under `app/api/`
4. **Deploy to Vercel** (see README.md)

## Support

For issues or questions, please open an issue on GitHub.
