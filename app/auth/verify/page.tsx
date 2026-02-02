import Link from "next/link";

export default function VerifyRequest() {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-neutral-900">
            ExitClarity
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-md">
          <p className="text-sm font-medium text-neutral-500 uppercase tracking-wider mb-4">
            Check your inbox
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 mb-4">
            Magic link sent.
          </h1>
          <p className="text-neutral-600 mb-8">
            Click the link in your email to sign in. The link expires in 24 hours.
          </p>
          <div className="h-px bg-neutral-200 mb-6" />
          <p className="text-sm text-neutral-500">
            Didn't receive it? Check your spam folder or{" "}
            <Link href="/auth/signin" className="text-neutral-900 font-medium hover:underline">
              try again
            </Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
