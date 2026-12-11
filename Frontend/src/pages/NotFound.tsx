import { Link } from "react-router-dom";
import { MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MessageState } from "@/components/PageState";

const NotFound = () => (
  <div className="spotlight flex min-h-[calc(100vh-4rem)] items-center justify-center">
    <MessageState
      icon={<MicOff />}
      title="This page dropped the mic"
      description="Error 404: the page you're looking for doesn't exist or has moved."
    >
      <Button asChild size="lg">
        <Link to="/">Back to home</Link>
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link to="/join">Join a session</Link>
      </Button>
    </MessageState>
  </div>
);

export default NotFound;
