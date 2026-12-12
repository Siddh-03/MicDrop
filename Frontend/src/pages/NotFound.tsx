import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
    <p className="font-display text-7xl font-extrabold tabular-nums leading-none sm:text-9xl">
      404
    </p>
    <h1 className="mt-6 text-3xl font-bold sm:text-4xl">
      This page dropped the mic
    </h1>
    <p className="mt-2 max-w-prose text-muted-foreground">
      The page you're looking for doesn't exist or has moved.
    </p>
    <div className="mt-8 flex flex-wrap gap-3">
      <Button asChild size="lg">
        <Link to="/">Back to home</Link>
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link to="/join">Join a session</Link>
      </Button>
    </div>
  </main>
);

export default NotFound;
