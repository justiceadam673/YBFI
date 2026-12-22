import { PageFrame } from "@/components/site/PageFrame";
import { TransitionLink } from "@/components/site/PageTransition";
import { Button } from "@/components/ui/button";

/** What a member sees who isn't on the media team. */
const MediaClosed = () => (
  <PageFrame title="Media team" intro="This is where the media team plans and makes its work. An admin can add you to the team." colour="bg-ink text-white">
    <Button asChild size="lg">
      <TransitionLink href="/" label="Home">
        Go to the home page
      </TransitionLink>
    </Button>
  </PageFrame>
);

export default MediaClosed;
