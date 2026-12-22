"use client";

import { useSearchParams } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, Pencil, PenLine, Send } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { PageFrame } from "@/components/site/PageFrame";
import { PersonPhoto } from "@/components/site/PersonPhoto";
import { RemoveButton } from "@/components/site/RemoveButton";
import { Rise } from "@/components/site/Rise";
import { TagArtwork } from "@/components/TagArtwork";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useCalmMotion } from "@/hooks/useCalmMotion";
import { api, uploadFile } from "@/lib/api";
import { unwrap } from "@/lib/community";
import { jpegName, toJpeg } from "@/lib/images";
import { makeTagArt } from "@/lib/tagArt";
import { cn } from "@/lib/utils";

interface BlogPost {
  id: string;
  title: string;
  content: string;
  image_url: string | null;
  author_name: string;
  created_at: string;
}

interface Comment {
  id: string;
  name: string;
  comment: string;
  created_at: string;
  can_remove: boolean;
}

const POSTS_KEY = ["blog-posts"];
const byline = (post: BlogPost) => `${post.author_name}, ${format(new Date(post.created_at), "d MMMM yyyy")}`;

const PostPicture = ({ post, className }: { post: BlogPost; className?: string }) => (
  <div className={cn("relative overflow-hidden", className)}>
    {post.image_url ? (
      <img
        src={post.image_url}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-1000 motion-safe:group-hover:scale-105"
      />
    ) : (
      <TagArtwork art={makeTagArt(post.id)} />
    )}
  </div>
);

/** Writes a new article, or changes `post`. */
const WritePost = ({ post, onDone }: { post?: BlogPost; onDone: (saved: BlogPost) => void }) => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(post?.title ?? "");
  const [author, setAuthor] = useState(post?.author_name ?? profile?.display_name ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [image, setImage] = useState<File | null>(null);

  const publish = useMutation({
    mutationFn: async () => {
      const image_url = image ? await unwrap(uploadFile(await toJpeg(image), "blog", { name: jpegName(image) })) : (post?.image_url ?? null);
      const values = { title: title.trim(), content: content.trim(), author_name: author.trim(), image_url };
      return unwrap(post ? api.patch<BlogPost>(`blog_posts/${post.id}`, values) : api.post<BlogPost>("blog_posts", values));
    },
    onSuccess: (saved) => {
      toast.success(post ? "The article is changed." : "Your article is published.");
      queryClient.invalidateQueries({ queryKey: POSTS_KEY });
      onDone(saved);
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    publish.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="post-title">Title</Label>
        <Input id="post-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="post-author">Written by</Label>
        <Input id="post-author" required value={author} onChange={(event) => setAuthor(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="post-content">Article</Label>
        <Textarea id="post-content" required rows={10} value={content} onChange={(event) => setContent(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="post-image">{post?.image_url ? "New picture (optional)" : "Picture (optional)"}</Label>
        <Input id="post-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={publish.isPending}>
        {publish.isPending ? "Saving..." : post ? "Save changes" : "Publish"}
      </Button>
    </form>
  );
};

const Comments = ({ postId }: { postId: string }) => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const queryKey = ["blog-comments", postId];
  const { data = [] } = useQuery({
    queryKey,
    queryFn: () => unwrap(api.get<Comment[]>(`blog_comments?post_id=${postId}`)),
    refetchInterval: 20_000,
  });
  const add = useMutation({
    mutationFn: () => unwrap(api.post("blog_comments", { post_id: postId, comment: text.trim() })),
    onSuccess: () => {
      setText("");
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate();
  };

  return (
    <section className="mt-16 max-w-3xl">
      <h2 className="text-3xl font-extrabold">{data.length ? `Comments (${data.length})` : "Comments"}</h2>
      <form onSubmit={submit} className="mt-6 rounded-3xl bg-card p-5 sm:p-6">
        <div className="flex gap-4">
          <PersonPhoto name={profile?.display_name || "You"} photo={profile?.avatar_url} />
          <Textarea
            required
            rows={3}
            aria-label="Your comment"
            placeholder="What did this say to you?"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button type="submit" className="ml-auto mt-4 flex" disabled={add.isPending}>
          <Send /> {add.isPending ? "Sending..." : "Comment"}
        </Button>
      </form>
      <ul className="mt-6 space-y-6">
        {data.map((comment) => (
          <li key={comment.id} className="flex gap-4">
            <PersonPhoto name={comment.name} />
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p className="font-bold">
                {comment.name} <span className="font-normal text-muted-foreground">{format(new Date(comment.created_at), "d MMM yyyy")}</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap">{comment.comment}</p>
            </div>
            {comment.can_remove && <RemoveButton path={`blog_comments/${comment.id}`} what="comment" queryKey={queryKey} className="shrink-0" />}
          </li>
        ))}
      </ul>
    </section>
  );
};

const Article = ({ post, onBack, onChanged }: { post: BlogPost; onBack: () => void; onChanged: (post: BlogPost) => void }) => {
  const { isAdmin } = useAuth();
  const [editing, setEditing] = useState(false);
  const reducedMotion = useCalmMotion();
  return (
    <>
      <Navbar />
      <main className="min-h-svh">
        <article>
          <motion.div
            initial={reducedMotion ? false : { clipPath: "inset(0% 0% 100% 0%)" }}
            animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
            transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          >
            <PostPicture post={post} className="h-[45svh] md:h-[60svh]" />
          </motion.div>
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 md:py-16">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={onBack}>
                <ArrowLeft /> All articles
              </Button>
              {isAdmin && (
                <>
                  <Button variant="secondary" onClick={() => setEditing(true)}>
                    <Pencil /> Edit
                  </Button>
                  <RemoveButton
                    path={`blog_posts/${post.id}`}
                    what="article"
                    label="Delete"
                    description="Its comments go too. You can't undo this."
                    queryKey={POSTS_KEY}
                    onRemoved={onBack}
                  />
                </>
              )}
            </div>
            <h1 className="mt-8 max-w-5xl text-[clamp(2.25rem,7vw,5.5rem)] font-black leading-[0.98] tracking-tight [font-stretch:110%] [overflow-wrap:break-word]">
              {post.title}
            </h1>
            <p className="mt-6 text-lg font-semibold">{byline(post)}</p>
            <p className="mt-10 max-w-3xl whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere] md:text-xl md:leading-relaxed">
              {post.content}
            </p>
            <Comments postId={post.id} />
          </div>
        </article>
      </main>
      <Footer />
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-2xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-3xl">Edit the article</DialogTitle>
          </DialogHeader>
          <WritePost
            post={post}
            onDone={(saved) => {
              setEditing(false);
              onChanged(saved);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

const Blog = () => {
  const { isAdmin } = useAuth();
  const [open, setOpen] = useState<BlogPost | null>(null);
  const [writing, setWriting] = useState(false);
  const { data = [], isPending, isError, refetch } = useQuery({
    queryKey: POSTS_KEY,
    queryFn: () => unwrap(api.get<BlogPost[]>("blog_posts")),
  });
  // A link to one article: /blog?post=<id>
  const linkedId = useSearchParams().get("post");
  useEffect(() => {
    const linked = data.find((post) => post.id === linkedId);
    if (linked) setOpen(linked);
    // Only when the articles first arrive, so that a later refresh does not reopen it.
  }, [isPending, linkedId]);
  const show = (post: BlogPost | null) => {
    setOpen(post);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (open) return <Article post={open} onBack={() => show(null)} onChanged={setOpen} />;

  return (
    <PageFrame
      title="Blog"
      intro="Articles and teachings to help you grow."
      colour="bg-sky text-sky-foreground"
      actions={
        isAdmin && (
          <Button size="lg" onClick={() => setWriting(true)}>
            <PenLine /> Write an article
          </Button>
        )
      }
    >
      {isPending ? (
        <p className="text-lg text-muted-foreground">Loading articles...</p>
      ) : isError ? (
        <div>
          <p className="text-lg">We could not load the articles.</p>
          <Button className="mt-4" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : data.length === 0 ? (
        <p className="text-2xl font-bold">The first article is on its way.</p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-2">
          {data.map((post, index) => (
            <Rise as="li" key={post.id} index={index} className={cn(index === 0 && "md:col-span-2")}>
              <button
                type="button"
                onClick={() => show(post)}
                className={cn(
                  "group flex h-full w-full flex-col overflow-hidden rounded-[2rem] bg-card text-left focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary",
                  index === 0 && "md:grid md:grid-cols-2"
                )}
              >
                <PostPicture post={post} className={cn("aspect-[16/10] w-full", index === 0 && "md:aspect-auto md:min-h-[26rem]")} />
                <span className={cn("block p-6 sm:p-8", index === 0 && "md:self-end md:p-10")}>
                  <span
                    className={cn(
                      "block font-extrabold leading-tight [overflow-wrap:anywhere]",
                      index === 0 ? "text-3xl md:text-5xl md:leading-none" : "text-2xl"
                    )}
                  >
                    {post.title}
                  </span>
                  <span className="mt-4 line-clamp-3 text-muted-foreground">{post.content}</span>
                  <span className="mt-5 block text-sm font-semibold">{byline(post)}</span>
                </span>
              </button>
            </Rise>
          ))}
        </ul>
      )}

      <Dialog open={writing} onOpenChange={setWriting}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-3xl">Write an article</DialogTitle>
          </DialogHeader>
          <WritePost onDone={() => setWriting(false)} />
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
};

export default Blog;
