import Link from "next/link";

const NotFound = () => (
  <main className="flex min-h-screen items-center justify-center bg-background px-4">
    <div className="text-center">
      <h1 className="mb-4 text-4xl font-bold">404</h1>
      <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
      <Link href="/" className="text-primary underline">
        Return to Home
      </Link>
    </div>
  </main>
);

export default NotFound;
