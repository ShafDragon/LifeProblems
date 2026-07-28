import { Link } from 'wouter';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] text-center px-4">
      <h1 className="text-6xl font-bold mb-4">404</h1>
      <p className="text-muted-foreground mb-8">This page doesn't exist.</p>
      <Link href="/" className="px-6 py-3 bg-foreground text-background font-medium rounded-xl">
        Return Home
      </Link>
    </div>
  );
}
