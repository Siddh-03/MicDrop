import { Link } from "react-router-dom";
import Logo from "@/components/Logo";

const Footer = () => (
  <footer className="border-t border-border/70">
    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
      <div className="flex flex-col items-center gap-2 sm:items-start">
        <Logo size="sm" />
        <p className="text-sm text-muted-foreground">
          Earn it. Or we'll drop it for you.
        </p>
      </div>
      <nav className="flex gap-6 text-sm" aria-label="Footer">
        <Link to="/join" className="text-muted-foreground hover:text-foreground">
          Join a session
        </Link>
        <Link to="/about" className="text-muted-foreground hover:text-foreground">
          About
        </Link>
        <Link to="/faq" className="text-muted-foreground hover:text-foreground">
          FAQ
        </Link>
      </nav>
      <p className="text-sm text-muted-foreground">
        © {new Date().getFullYear()} MicDrop
      </p>
    </div>
  </footer>
);

export default Footer;
