"use client";

import { api } from "@/lib/api";
import { useState, useRef, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { PageHeading } from "@/components/site/PageHeading";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { motion } from "motion/react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { TeachingSources } from "@/components/TeachingSources";
import { SOURCE_MARK, withSources, type TeachingSource } from "@/lib/teachings";
import {
  Send,
  Loader2,
  BookOpen,
  Heart,
  Lightbulb,
  Copy,
  Check,
  Trash2,
  HelpCircle,
  Church,
  Share2,
  Twitter,
  Facebook,
  MessageCircle,
  Mic,
  MicOff,
  Star,
  X,
  Volume2,
  VolumeX,
  History,
  Plus,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  mode?: string;
  sources?: TeachingSource[];
};

type Conversation = {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
};

type Favorite = {
  id: string;
  content: string;
  mode: string;
  savedAt: Date;
  query?: string;
  sources?: TeachingSource[];
};

type AIMode = "scriptures" | "confessions" | "questions" | "problems" | "sermons";

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

const GospelBuddy = () => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeMode, setActiveMode] = useState<AIMode>("scriptures");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  // Load conversations from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("gospelbuddy-conversations");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const loadedConversations = parsed.map((c: any) => ({
          ...c,
          createdAt: new Date(c.createdAt),
          updatedAt: new Date(c.updatedAt),
          messages: c.messages.map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) })),
        }));
        setConversations(loadedConversations);
        
        // Load the most recent conversation
        if (loadedConversations.length > 0) {
          const mostRecent = loadedConversations[0];
          setCurrentConversationId(mostRecent.id);
          setMessages(mostRecent.messages);
        }
      } catch (e) {
        console.error("Error loading conversations:", e);
      }
    }
  }, []);

  // Save conversations to localStorage
  useEffect(() => {
    if (conversations.length > 0) {
      localStorage.setItem("gospelbuddy-conversations", JSON.stringify(conversations));
    }
  }, [conversations]);

  // Update current conversation when messages change
  useEffect(() => {
    if (currentConversationId && messages.length > 0) {
      setConversations((prev) => {
        const existing = prev.find((c) => c.id === currentConversationId);
        if (existing) {
          return prev.map((c) =>
            c.id === currentConversationId
              ? { ...c, messages, updatedAt: new Date(), title: generateTitle(messages) }
              : c
          ).sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        }
        return prev;
      });
    }
  }, [messages, currentConversationId]);

  // Load favorites from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("gospelbuddy-favorites");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFavorites(parsed.map((f: any) => ({ ...f, savedAt: new Date(f.savedAt) })));
      } catch (e) {
        console.error("Error loading favorites:", e);
      }
    }
  }, []);

  // Save favorites to localStorage
  useEffect(() => {
    if (favorites.length > 0) {
      localStorage.setItem("gospelbuddy-favorites", JSON.stringify(favorites));
    }
  }, [favorites]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = "en-US";

      recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0].transcript)
          .join("");
        setInput(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          toast({
            title: "Microphone access denied",
            description: "Please allow microphone access to use voice input.",
            variant: "destructive",
          });
        }
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      window.speechSynthesis?.cancel();
    };
  }, [toast]);

  const generateTitle = (msgs: Message[]) => {
    const firstUserMsg = msgs.find((m) => m.role === "user");
    if (firstUserMsg) {
      return firstUserMsg.content.substring(0, 40) + (firstUserMsg.content.length > 40 ? "..." : "");
    }
    return "New conversation";
  };

  const generateId = () => Math.random().toString(36).substring(7);

  const startNewConversation = () => {
    const newConversation: Conversation = {
      id: generateId(),
      title: "New conversation",
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setConversations((prev) => [newConversation, ...prev]);
    setCurrentConversationId(newConversation.id);
    setMessages([]);
    setShowHistory(false);
    toast({ title: "New conversation started" });
  };

  const loadConversation = (conversation: Conversation) => {
    setCurrentConversationId(conversation.id);
    setMessages(conversation.messages);
    setShowHistory(false);
  };

  const deleteConversation = (id: string) => {
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      if (updated.length === 0) {
        localStorage.removeItem("gospelbuddy-conversations");
      }
      return updated;
    });
    if (currentConversationId === id) {
      setCurrentConversationId(null);
      setMessages([]);
    }
    toast({ title: "Conversation deleted" });
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast({
        title: "Voice input not supported",
        description: "Your browser doesn't support voice input. Try Chrome or Edge.",
        variant: "destructive",
      });
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
      toast({
        title: "Listening...",
        description: "Speak now. Click the mic again to stop.",
      });
    }
  };

  // Text-to-Speech functions
  const speakText = (text: string, messageId: string) => {
    if (!window.speechSynthesis) {
      toast({
        title: "Text-to-speech not supported",
        description: "Your browser doesn't support text-to-speech.",
        variant: "destructive",
      });
      return;
    }

    // Stop any current speech
    window.speechSynthesis.cancel();

    // Clean text for speech (remove markdown)
    const cleanText = text
      .replace(new RegExp(`\\s?${SOURCE_MARK.source}`, "g"), "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/#{1,6}\s/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/>\s/g, "")
      .replace(/-\s/g, "")
      .replace(/\n+/g, ". ");

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    // Ensure voices are loaded before speaking
    const setVoiceAndSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(
        (v) => v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Microsoft"))
      ) || voices.find((v) => v.lang.startsWith("en"));
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeakingMessageId(messageId);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      utterance.onerror = (event) => {
        console.error("Speech error:", event);
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      window.speechSynthesis.speak(utterance);
    };

    // Check if voices are loaded
    if (window.speechSynthesis.getVoices().length > 0) {
      setVoiceAndSpeak();
    } else {
      // Wait for voices to load
      window.speechSynthesis.onvoiceschanged = () => {
        setVoiceAndSpeak();
      };
    }
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  };

  const modes = [
    {
      id: "scriptures" as AIMode,
      label: "Scriptures",
      icon: BookOpen,
      description: "Find scriptures from Genesis to Revelation",
      placeholder: "What topic do you need scriptures on?",
    },
    {
      id: "confessions" as AIMode,
      label: "Confessions",
      icon: Heart,
      description: "Create faith-building confessions",
      placeholder: "What do you want to confess?",
    },
    {
      id: "questions" as AIMode,
      label: "Q&A",
      icon: HelpCircle,
      description: "Get answers with scripture references",
      placeholder: "Ask your question",
    },
    {
      id: "problems" as AIMode,
      label: "Problems",
      icon: Lightbulb,
      description: "Biblical solutions to life challenges",
      placeholder: "What are you going through?",
    },
    {
      id: "sermons" as AIMode,
      label: "Sermons",
      icon: Church,
      description: "Help with preaching and teaching",
      placeholder: "What is the sermon about?",
    },
  ];

  const currentMode = modes.find((m) => m.id === activeMode)!;

  // Keep the newest question in view, above the box people type in.
  useEffect(() => {
    if (isLoading) scrollRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [isLoading]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    // Stop listening if active
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    // Create new conversation if none exists
    if (!currentConversationId) {
      const newConversation: Conversation = {
        id: generateId(),
        title: "New conversation",
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setConversations((prev) => [newConversation, ...prev]);
      setCurrentConversationId(newConversation.id);
    }

    const userMessage: Message = {
      id: generateId(),
      role: "user",
      content: input,
      timestamp: new Date(),
      mode: activeMode,
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setIsLoading(true);

    try {
      const { data, error } = await api.post<{ response: string; sources: TeachingSource[] }>("gospel-buddy", {
        message: currentInput,
        mode: activeMode,
        history: messages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
      });

      if (error) throw error;

      const assistantMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: data.response,
        sources: data.sources,
        timestamp: new Date(),
        mode: activeMode,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to get response. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const shareable = ({ content, sources }: { content: string; sources?: TeachingSource[] }) =>
    withSources(content, sources, window.location.origin);

  const copyToClipboard = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    toast({
      title: "Copied!",
      description: "Text copied to clipboard",
    });
  };

  const clearChat = () => {
    setMessages([]);
    if (currentConversationId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === currentConversationId ? { ...c, messages: [], updatedAt: new Date() } : c
        )
      );
    }
    toast({
      title: "Chat cleared",
      description: "All messages have been removed",
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const addToFavorites = (message: Message, query?: string) => {
    const newFavorite: Favorite = {
      id: generateId(),
      content: message.content,
      mode: message.mode || activeMode,
      savedAt: new Date(),
      query,
      sources: message.sources,
    };
    setFavorites((prev) => [newFavorite, ...prev]);
    toast({
      title: "Saved to favorites!",
      description: "You can access it from the star icon.",
    });
  };

  const removeFromFavorites = (id: string) => {
    setFavorites((prev) => {
      const updated = prev.filter((f) => f.id !== id);
      if (updated.length === 0) {
        localStorage.removeItem("gospelbuddy-favorites");
      }
      return updated;
    });
    toast({
      title: "Removed from favorites",
    });
  };

  const isFavorited = (content: string) => {
    return favorites.some((f) => f.content === content);
  };

  const shareToWhatsApp = (text: string) => {
    const shareText = `✝️ From GospelBuddy.AI - YBFI\n\n${text}\n\n🔗 Visit: ${window.location.origin}/gospel-buddy`;
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank");
  };

  const shareToTwitter = (text: string) => {
    const shareText = `${text.substring(0, 200)}...\n\n✝️ via GospelBuddy.AI - YBFI`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(window.location.origin + "/gospel-buddy")}`, "_blank");
  };

  const shareToFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin + "/gospel-buddy")}`, "_blank");
  };

  const shareNative = async (text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "GospelBuddy.AI - YBFI",
          text: text.substring(0, 500),
          url: window.location.origin + "/gospel-buddy",
        });
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          toast({
            title: "Share failed",
            description: "Unable to share. Try copying instead.",
            variant: "destructive",
          });
        }
      }
    } else {
      copyToClipboard(text, "share");
      toast({
        title: "Copied!",
        description: "Text copied. You can now paste it anywhere.",
      });
    }
  };

  const quickPrompts: Record<AIMode, string[]> = {
    scriptures: [
      "Show me scriptures about God's love",
      "Find verses about faith and trust",
      "Scriptures on healing and restoration",
      "Verses about strength in hard times",
    ],
    confessions: [
      "Create confessions about divine health",
      "Confessions for financial breakthrough",
      "Faith confessions for my family",
      "Confessions for wisdom and guidance",
    ],
    questions: [
      "How can I grow closer to God?",
      "What does the Bible say about anxiety?",
      "How do I forgive someone who hurt me?",
      "What is the purpose of my life?",
    ],
    problems: [
      "I am struggling with fear and worry",
      "I feel distant from God",
      "I am facing financial difficulties",
      "I am dealing with unforgiveness",
    ],
    sermons: [
      "Help me prepare a sermon on grace",
      "Outline for teaching about faith",
      "Youth sermon on identity in Christ",
      "Sermon points on the Holy Spirit",
    ],
  };

  const getModeLabel = (modeId: string) => {
    const mode = modes.find((m) => m.id === modeId);
    return mode?.label || modeId;
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1 flex flex-col">
        {/* Hero Section */}
        <PageHeading
          title="GospelBuddy"
          intro="Your AI companion for scripture, confessions and questions about faith, drawing on the messages taught at YBFI."
          className="bg-brand text-white"
        >
              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3">
                {/* History Button */}
                <Sheet open={showHistory} onOpenChange={setShowHistory}>
                  <SheetTrigger asChild>
                    <Button size="lg" className="bg-white text-brand hover:bg-white/85">
                      <History className="h-5 w-5" />
                      History
                      {conversations.length > 0 && (
                        <span className="h-5 w-5 rounded-full bg-primary text-xs text-primary-foreground flex items-center justify-center">
                          {conversations.length}
                        </span>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="w-full sm:max-w-lg">
                    <SheetHeader>
                      <SheetTitle className="flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <History className="h-5 w-5 text-primary" />
                          Conversation History
                        </span>
                        <Button size="sm" onClick={startNewConversation} className="gap-1">
                          <Plus className="h-4 w-4" />
                          New
                        </Button>
                      </SheetTitle>
                    </SheetHeader>
                    <ScrollArea className="h-[calc(100vh-120px)] mt-4">
                      {conversations.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                          <History className="h-12 w-12 mx-auto mb-3 opacity-30" />
                          <p>No conversation history</p>
                          <p className="text-sm">Your conversations will appear here</p>
                        </div>
                      ) : (
                        <div className="space-y-2 pr-4">
                          {conversations.map((conv) => (
                            <Card
                              key={conv.id}
                              className={`p-4 cursor-pointer transition-colors hover:bg-secondary ${
                                currentConversationId === conv.id ? "bg-sky text-sky-foreground hover:bg-sky" : ""
                              }`}
                              onClick={() => loadConversation(conv)}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{conv.title}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatDate(conv.updatedAt)} • {conv.messages.length} messages
                                  </p>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-10 w-10 text-muted-foreground hover:text-destructive shrink-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteConversation(conv.id);
                                  }}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </Card>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  </SheetContent>
                </Sheet>

                {/* Favorites Button */}
                <Sheet open={showFavorites} onOpenChange={setShowFavorites}>
                  <SheetTrigger asChild>
                    <Button size="lg" className="bg-white text-brand hover:bg-white/85">
                      <Star className="h-5 w-5 text-primary" />
                      Saved
                      {favorites.length > 0 && (
                        <span className="h-5 w-5 rounded-full bg-flame text-xs text-flame-foreground flex items-center justify-center">
                          {favorites.length}
                        </span>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="w-full sm:max-w-lg">
                    <SheetHeader>
                      <SheetTitle className="flex items-center gap-2">
                        <Star className="h-5 w-5 text-primary" />
                        Saved Favorites ({favorites.length})
                      </SheetTitle>
                    </SheetHeader>
                    <ScrollArea className="h-[calc(100vh-120px)] mt-4">
                      {favorites.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                          <Star className="h-12 w-12 mx-auto mb-3 opacity-30" />
                          <p>No favorites yet</p>
                          <p className="text-sm">Save responses you like for later!</p>
                        </div>
                      ) : (
                        <div className="space-y-4 pr-4">
                          {favorites.map((fav) => (
                            <Card key={fav.id} className="p-4">
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary font-medium">
                                  {getModeLabel(fav.mode)}
                                </span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-10 w-10 text-muted-foreground hover:text-destructive"
                                  onClick={() => removeFromFavorites(fav.id)}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              </div>
                              {fav.query && (
                                <p className="text-xs text-muted-foreground mb-2 italic">
                                  Q: {fav.query}
                                </p>
                              )}
                              <div className="text-sm max-h-40 overflow-y-auto">
                                <MarkdownRenderer content={fav.content.substring(0, 500) + (fav.content.length > 500 ? "..." : "")} sources={fav.sources} />
                              </div>
                              <TeachingSources sources={fav.sources} />
                              <div className="flex items-center gap-2 mt-3 pt-2 border-t border-border/50">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-10 px-3"
                                  onClick={() => copyToClipboard(shareable(fav), fav.id)}
                                >
                                  <Copy className="h-3 w-3 mr-1" />
                                  Copy
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-10 px-3"
                                  onClick={() => speakText(fav.content, fav.id)}
                                >
                                  <Volume2 className="h-3 w-3 mr-1" />
                                  Listen
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-10 px-3"
                                  onClick={() => shareToWhatsApp(shareable(fav))}
                                >
                                  <MessageCircle className="h-3 w-3 mr-1" />
                                  Share
                                </Button>
                              </div>
                            </Card>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  </SheetContent>
                </Sheet>
              </div>
        </PageHeading>

        {/* Chat Container */}
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pt-8 sm:px-8">
          <div role="group" aria-label="What do you need?" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {modes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={mode.id === activeMode}
                onClick={() => setActiveMode(mode.id)}
                className={`relative flex shrink-0 items-center gap-2 rounded-full px-5 py-3 font-semibold transition-colors duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  mode.id === activeMode ? "text-flame-foreground" : "bg-card hover:bg-secondary"
                }`}
              >
                {mode.id === activeMode && (
                  <motion.span layoutId="buddy-mode" className="absolute inset-0 rounded-full bg-flame" transition={{ type: "spring", stiffness: 260, damping: 30 }} />
                )}
                <mode.icon className="relative h-5 w-5" aria-hidden="true" />
                <span className="relative">{mode.label}</span>
              </button>
            ))}
          </div>

          {/* Chat Area */}
          <div className="mt-6 flex min-h-0 flex-1 flex-col">
            <div className="flex-1 scroll-mb-48" ref={scrollRef}>
              {messages.length === 0 ? (
                <div className="py-6 md:py-10">
                  <h2 className="max-w-3xl text-4xl font-black leading-none tracking-tight md:text-6xl">{currentMode.description}</h2>
                  <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                    {quickPrompts[activeMode].map((prompt) => (
                      <li key={prompt}>
                        <button
                          type="button"
                          className="h-full w-full rounded-3xl bg-card p-5 text-left text-lg font-semibold leading-snug transition-colors duration-300 hover:bg-sky hover:text-sky-foreground focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          onClick={() => {
                            setInput(prompt);
                            textareaRef.current?.focus();
                          }}
                        >
                          {prompt}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((message, index) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 animate-fade-in ${message.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-3xl px-5 py-4 [overflow-wrap:anywhere] md:max-w-[80%] ${
                          message.role === "user"
                            ? "rounded-br-lg bg-brand text-white"
                            : "rounded-bl-lg bg-card"
                        }`}
                      >
                      {message.role === "assistant" ? (
                        <>
                          <MarkdownRenderer content={message.content} sources={message.sources} />
                          <TeachingSources sources={message.sources} />
                        </>
                      ) : (
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {message.content}
                        </div>
                      )}
                      {message.role === "assistant" && (
                        <div className="flex items-center gap-1 mt-3 -ml-3 flex-wrap">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-10 px-3"
                            onClick={() => copyToClipboard(shareable(message), message.id)}
                          >
                            {copiedId === message.id ? (
                              <Check className="h-3 w-3 mr-1" />
                            ) : (
                              <Copy className="h-3 w-3 mr-1" />
                            )}
                            Copy
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={`h-10 px-3 ${speakingMessageId === message.id ? "text-primary" : ""}`}
                            onClick={() => {
                              if (speakingMessageId === message.id) {
                                stopSpeaking();
                              } else {
                                speakText(message.content, message.id);
                              }
                            }}
                          >
                            {speakingMessageId === message.id ? (
                              <VolumeX className="h-3 w-3 mr-1" />
                            ) : (
                              <Volume2 className="h-3 w-3 mr-1" />
                            )}
                            {speakingMessageId === message.id ? "Stop" : "Listen"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={`h-10 px-3 ${isFavorited(message.content) ? "text-primary" : ""}`}
                            onClick={() => {
                              if (isFavorited(message.content)) {
                                const fav = favorites.find((f) => f.content === message.content);
                                if (fav) removeFromFavorites(fav.id);
                              } else {
                                const prevMessage = messages[index - 1];
                                addToFavorites(message, prevMessage?.role === "user" ? prevMessage.content : undefined);
                              }
                            }}
                          >
                            <Star className={`h-3 w-3 mr-1 ${isFavorited(message.content) ? "fill-current" : ""}`} />
                            {isFavorited(message.content) ? "Saved" : "Save"}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-10 px-3">
                                <Share2 className="h-3 w-3 mr-1" />
                                Share
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start">
                              <DropdownMenuItem onClick={() => shareToWhatsApp(shareable(message))}>
                                <MessageCircle className="h-4 w-4 mr-2" />
                                WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => shareToTwitter(message.content)}>
                                <Twitter className="h-4 w-4 mr-2" />
                                Twitter/X
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => shareToFacebook()}>
                                <Facebook className="h-4 w-4 mr-2" />
                                Facebook
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => shareNative(message.content)}>
                                <Share2 className="h-4 w-4 mr-2" />
                                More options
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex gap-3 animate-fade-in">
                      <div className="rounded-3xl rounded-bl-lg bg-card px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span className="text-sm text-muted-foreground">Searching the scriptures and our messages...</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Clear Chat Button */}
          {messages.length > 0 && (
            <div className="px-4 pb-2 flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="flex-1 text-muted-foreground hover:text-destructive"
                onClick={clearChat}
              >
                <Trash2 className="h-3 w-3 mr-2" />
                Clear Chat
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={startNewConversation}
              >
                <Plus className="h-3 w-3 mr-2" />
                New Chat
              </Button>
            </div>
          )}
          </div>

          {/* Input Area */}
          <div className="sticky bottom-16 bg-background py-4 lg:bottom-0">
            <form onSubmit={handleSubmit} className="flex gap-3">
              <Button
                type="button"
                variant="secondary"
                aria-label={isListening ? "Stop listening" : "Speak your question"}
                size="icon"
                className={`h-14 w-14 shrink-0 ${isListening ? "animate-pulse bg-destructive text-destructive-foreground hover:bg-destructive" : ""}`}
                onClick={toggleListening}
                disabled={isLoading}
              >
                {isListening ? (
                  <MicOff className="h-5 w-5" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </Button>
              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isListening ? "Listening... speak now" : currentMode.placeholder}
                  className="max-h-40 min-h-14 resize-none rounded-3xl px-5 py-4"
                  aria-label="Your question"
                  rows={1}
                />
              </div>
              <Button
                type="submit"
                size="icon"
                className="h-14 w-14 shrink-0"
                aria-label="Send"
                disabled={isLoading || !input.trim()}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </Button>
            </form>
            {isListening && (
              <p className="text-xs text-center text-muted-foreground mt-2 animate-pulse">
                Listening... Click the mic to stop
              </p>
            )}
            {isSpeaking && (
              <p className="text-xs text-center text-primary mt-2 animate-pulse">
                Speaking... Click "Stop" to cancel
              </p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default GospelBuddy;
