import { Link } from "react-router-dom";
import Logo from "@/components/Logo";

const LINKS = [
  { label: "Host a session", path: "/auth/signup" },
  { label: "Join a session", path: "/join" },
  { label: "About", path: "/about" },
  { label: "Questions", path: "/faq" },
];

const Footer = () => (
  <footer className="border-t">
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
      <div>
        <Logo size="sm" />
        <p className="mt-2 text-sm text-muted-foreground">
          Earn it. Or we'll drop it for you.
        </p>
      </div>
      <nav
        className="flex flex-wrap gap-x-6 gap-y-2 text-sm"
        aria-label="Footer"
      >
        {LINKS.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-muted-foreground">
        © {new Date().getFullYear()} MicDrop
      </p>
    </div>
  </footer>
);

export default Footer;
