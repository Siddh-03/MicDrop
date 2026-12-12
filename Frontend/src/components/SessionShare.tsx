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
        "flex flex-col gap-6 sm:flex-row sm:items-center",
        stage && "sm:gap-10",
        className
      )}
    >
      {/* The QR code sits on white in both themes so cameras can read it. */}
      <div className="self-start rounded-lg border bg-white p-3">
        <QRCodeSVG
          value={url}
          size={stage ? 208 : 132}
          level="M"
          bgColor="#ffffff"
          fgColor="#111111"
          title={`QR code to join session ${sessionCode}`}
        />
      </div>

      <div>
        <p className={cn("text-muted-foreground", stage ? "text-xl" : "text-sm")}>
          Join at <span className="font-semibold text-foreground">{host}/join</span>
        </p>
        <p
          className={cn(
            "code-digits mt-1 leading-none",
            stage ? "text-6xl sm:text-8xl" : "text-5xl"
          )}
          aria-label={`Session code ${sessionCode.split("").join(" ")}`}
        >
          {sessionCode}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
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
