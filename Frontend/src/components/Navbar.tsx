import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import Logo from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-sm py-1 text-sm font-medium underline-offset-[6px] transition-colors",
    isActive
      ? "text-foreground underline decoration-2"
      : "text-muted-foreground hover:text-foreground"
  );

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { authState, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  // The live views (speaker stage, audience voting) have their own slim header.
  if (
    location.pathname.startsWith("/session/") &&
    !location.pathname.endsWith("/report")
  ) {
    return null;
  }

  const isAuthenticated = authState.status === "authenticated";

  const handleLogout = async () => {
    await logout();
    navigate("/auth/login");
  };

  const navItems = isAuthenticated
    ? [
        { label: "Sessions", path: "/dashboard" },
        { label: "Join a session", path: "/join" },
        { label: "About", path: "/about" },
      ]
    : [
        { label: "Join a session", path: "/join" },
        { label: "About", path: "/about" },
      ];

  return (
    <header className="sticky top-0 z-50 border-b bg-background">
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
        aria-label="Main"
      >
        <div className="flex items-center gap-8">
          <Link
            to={isAuthenticated ? "/dashboard" : "/"}
            className="rounded-md"
            aria-label="MicDrop home"
          >
            <Logo />
          </Link>
          <div className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <NavLink key={item.path} to={item.path} end className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>

        {/* Desktop */}
        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {authState.status === "loading" ? null : isAuthenticated ? (
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Log out
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/auth/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/auth/signup">Host a session</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          >
            {isMenuOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>

      {isMenuOpen && (
        <div id="mobile-menu" className="border-t px-4 pb-4 md:hidden">
          <div className="flex flex-col">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end
                className={({ isActive }) =>
                  cn(
                    "border-b py-3.5 text-base font-medium",
                    isActive ? "text-foreground" : "text-muted-foreground"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-4 grid gap-2">
              {isAuthenticated ? (
                <Button variant="outline" size="lg" onClick={handleLogout}>
                  Log out
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link to="/auth/signup">Host a session</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <Link to="/auth/login">Log in</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
