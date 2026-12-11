import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { joinUrl } from "@/lib/session";
import { cn } from "@/lib/utils";

interface SessionShareProps {
  sessionCode: string;
  // "stage" is the large version meant to be put on the big screen.
  size?: "default" | "stage";
  className?: string;
}

// Everything the audience needs to get in: the code, a QR code and a link.
const SessionShare = ({
  sessionCode,
  size = "default",
  className,
}: SessionShareProps) => {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const url = joinUrl(sessionCode);
  const host = window.location.host;

  const copy = async (what: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "code" ? sessionCode : url);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  };

  const stage = size === "stage";

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-center",
        stage && "sm:gap-10",
        className
      )}
    >
      {/* The QR code sits on white in both themes so cameras can read it. */}
      <div className="rounded-2xl bg-white p-3 shadow-card">
        <QRCodeSVG
          value={url}
          size={stage ? 196 : 132}
          level="M"
          bgColor="#ffffff"
          fgColor="#0b0a12"
          title={`QR code to join session ${sessionCode}`}
        />
      </div>

      <div className="text-center sm:text-left">
        <p className="eyebrow">
          Join at <span className="normal-case tracking-normal text-foreground">{host}/join</span>
        </p>
        <p
          className={cn(
            "code-digits mt-1 text-primary",
            stage ? "text-6xl sm:text-7xl" : "text-5xl"
          )}
          aria-label={`Session code ${sessionCode.split("").join(" ")}`}
        >
          {sessionCode}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
          <Button variant="outline" size="sm" onClick={() => copy("code")}>
            {copied === "code" ? <Check /> : <Copy />}
            {copied === "code" ? "Copied" : "Copy code"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => copy("link")}>
            {copied === "link" ? <Check /> : <Link2 />}
            {copied === "link" ? "Copied" : "Copy join link"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SessionShare;
