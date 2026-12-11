import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import Logo from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground"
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
        { label: "Dashboard", path: "/dashboard" },
        { label: "Join a session", path: "/join" },
        { label: "About", path: "/about" },
      ]
    : [
        { label: "Home", path: "/" },
        { label: "Join a session", path: "/join" },
        { label: "About", path: "/about" },
      ];

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
        aria-label="Main"
      >
        <Link
          to={isAuthenticated ? "/dashboard" : "/"}
          className="rounded-lg"
          aria-label="MicDrop home"
        >
          <Logo />
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <NavLink key={item.path} to={item.path} end className={linkClass}>
              {item.label}
            </NavLink>
          ))}
          <div className="ml-3 flex items-center gap-2">
            <ThemeToggle />
            {authState.status === "loading" ? null : isAuthenticated ? (
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut />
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
        <div
          id="mobile-menu"
          className="border-t border-border/70 px-4 pb-4 pt-2 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end
                className={(state) => cn(linkClass(state), "py-3 text-base")}
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 grid gap-2">
              {isAuthenticated ? (
                <Button variant="outline" size="lg" onClick={handleLogout}>
                  <LogOut />
                  Log out
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="lg">
                    <Link to="/auth/login">Log in</Link>
                  </Button>
                  <Button asChild size="lg">
                    <Link to="/auth/signup">
                      <LayoutDashboard />
                      Host a session
                    </Link>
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
