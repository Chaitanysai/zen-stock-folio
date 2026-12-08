import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import LogoMark from "@/components/LogoMark";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-[var(--shadow-1)] sm:p-10">
        <LogoMark size={40} className="mx-auto" />
        <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-brand-ink">Error 404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Page not found</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          We couldn't find <span className="break-all font-mono text-foreground">{location.pathname}</span>. It may have
          moved, or the link might be mistyped.
        </p>
        <Button asChild className="mt-8 h-11 rounded-md px-6">
          <Link to="/">
            <ArrowLeft aria-hidden="true" />
            Return to home
          </Link>
        </Button>
      </div>
    </main>
  );
};

export default NotFound;
