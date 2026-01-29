export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="max-w-2xl text-center">
        <h1 className="text-4xl font-bold mb-4">ExitClarity</h1>
        <p className="text-xl text-muted-foreground mb-8">
          M&A Narrative Copilot for Founders
        </p>
        <p className="text-lg mb-8">
          Turn your business reality into a buyer-ready story and strategic roadmap
        </p>
        <div className="flex gap-4 justify-center">
          <a
            href="/auth/signin"
            className="bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary/90 transition-colors"
          >
            Get Started
          </a>
        </div>
      </div>
    </main>
  );
}
