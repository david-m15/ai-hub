"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = { role: "user" | "assistant"; content: string };
type Chat = { id: string; title: string; pinned: boolean; archived: boolean; messages: Message[]; createdAt?: string; updatedAt?: string };
type DocumentItem = { id: string; name: string; mimeType: string; size: number; createdAt: string };
type SearchResult = { title: string; url: string; snippet: string };
type ComparisonResult = { model: string; answer: string; error?: string };
type AdminUser = { id: string; email: string | null; name: string | null; createdAt: string; hasPassword: boolean; providers: string[]; chatCount: number };
type CommandItem = { label: string; description: string; action: string };
type SavedPrompt = { id: string; name: string; prompt: string };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};
type SpeechRecognitionWindow = Window & typeof globalThis & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};
type ActivityKind = "spinner" | "thinking" | "image" | "sync";

const SIGN_IN_SPIRAL_PATH = "M 508.0,500.0 L 512.8,512.0 L 501.7,527.1 L 476.6,528.3 L 454.0,505.8 L 454.8,467.1 L 487.7,435.7 L 540.2,436.6 L 582.0,478.9 L 582.6,545.4 L 532.1,598.8 L 451.7,602.6 L 385.6,545.3 L 376.7,451.2 L 439.5,371.4 L 546.9,355.7 L 641.4,422.3 L 665.5,542.5 L 596.7,652.4 L 464.4,686.7 L 338.5,617.4 L 292.4,473.8 L 360.5,331.4 L 514.3,272.0 L 673.5,337.1 L 747.6,500.0 L 687.5,676.0 L 516.7,766.2 L 323.9,712.9 L 216.3,535.8 L 260.9,326.3 L 442.8,200.3 L 668.6,234.3 L 814.1,419.4 L 792.5,660.8 L 606.1,826.6 L 349.7,819.4 L 162.9,633.5 L 154.0,363.0 L 337.5,154.6 L 620.9,127.8 L 851.3,306.9 L 897.6,602.1 L 725.1,854.7 L 419.5,922.1 L 144.6,758.2 L 54.7,443.7 L 207.8,146.8 L 529.4,32.9 L 848.1,173.1 L 987.2,500.0 L 862.1,840.0 L 531.8,1005.3 L 171.1,897.5 L -21.4,565.9 L 67.1,185.5 L 397.9,-35.0 L 797.0,32.0 L 1046.1,359.8 L 1002.5,776.2 L 680.2,1054.5 L 247.7,1036.2 L -59.9,721.7 L -68.8,274.8 L 235.4,-62.2 L 695.0,-100.0 L 1061.3,191.4 L 1129.7,661.7 L 853.5,1057.0 L 374.6,1157.4 L -49.2,899.0 L -183.0,413.7 L 55.1,-37.8";
const SIGN_IN_CONFETTI_COLORS = ["#fff", "#8ed0ff", "#ffd166", "#ff8fab", "#b8f2e6"];

function ActivityIndicator({ kind = "spinner", label, large = false }: { kind?: ActivityKind; label: string; large?: boolean }) {
  const visual = kind === "thinking" ? <span className="thinking-orbit" aria-hidden="true" />
    : kind === "image" ? <span className="image-pulse" aria-hidden="true" />
      : kind === "sync" ? <span className="sync-bars" aria-hidden="true"><i /><i /><i /></span>
        : <span className="activity-spinner" aria-hidden="true" />;
  return <span className={`activity activity-${kind}${large ? " activity-large" : ""}`} role="status" aria-live="polite">
    {visual}
    {label && <span>{label}</span>}
    {kind === "thinking" && <span className="thinking-dots" aria-hidden="true" />}
  </span>;
}

function BusyLabel({ label, kind = "spinner" }: { label: string; kind?: ActivityKind }) {
  return <span className="button-busy"><ActivityIndicator kind={kind} label="" />{label}</span>;
}

function SignInIntro() {
  return <div className="sign-in-intro" role="status" aria-label="Opening AI.com">
    <div className="sign-in-blue-reveal" aria-hidden="true" />
    <svg className="sign-in-spiral" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path className="sign-in-spiral-trail" d={SIGN_IN_SPIRAL_PATH} pathLength="1" />
      <circle className="sign-in-spiral-dot" r="10">
        <animateMotion path={SIGN_IN_SPIRAL_PATH} begin=".15s" dur="4.35s" rotate="auto" fill="freeze" />
      </circle>
    </svg>
    <div className="sign-in-wordmark" aria-label="AI.com"><span className="sign-in-letter sign-in-letter-a">A</span><span className="sign-in-letter sign-in-letter-i">I</span><span className="sign-in-letter sign-in-letter-period">.</span><span className="sign-in-letter sign-in-letter-c">c</span><span className="sign-in-letter sign-in-letter-o">o</span><span className="sign-in-letter sign-in-letter-m">m</span><span className="sign-in-bounce-dot" aria-hidden="true" /></div>
    <div className="sign-in-confetti" aria-hidden="true">
      {Array.from({ length: 40 }, (_, index) => <span key={index} />)}
      {Array.from({ length: 100 }, (_, index) => {
        const angle = (index * 137.5 * Math.PI) / 180;
        const radius = 16 + (index % 10) * 4;
        const x = Math.cos(angle) * radius;
        const y = 12 + (index % 9) * 8;
        const rotation = (index % 2 === 0 ? -1 : 1) * (220 + (index % 5) * 55);
        const delay = `${(index % 20) * 0.04}s`;
        return <span key={`extra-${index}`} style={{ "--x": `${x.toFixed(2)}vw`, "--y": `${y}vh`, "--r": `${rotation}deg`, "--delay": delay, background: SIGN_IN_CONFETTI_COLORS[index % SIGN_IN_CONFETTI_COLORS.length] } as CSSProperties} />;
      })}
    </div>
  </div>;
}

const PROMPT_TEMPLATES: CommandItem[] = [
  { label: "Explain like I’m five", description: "Turn a complex topic into simple language", action: "prompt:Explain this like I’m five: " },
  { label: "Make a study guide", description: "Create notes, key ideas, and review questions", action: "prompt:Create a study guide for: " },
  { label: "Plan a project", description: "Break an idea into practical steps", action: "prompt:Create a detailed project plan for: " },
  { label: "Brainstorm options", description: "Generate creative possibilities", action: "prompt:Brainstorm 10 strong ideas for: " },
  { label: "Improve this writing", description: "Polish clarity while keeping the meaning", action: "prompt:Improve this writing while keeping my meaning: " },
  { label: "Translate naturally", description: "Translate while preserving tone and context", action: "prompt:Translate this naturally into: " },
  { label: "Review code", description: "Find bugs, risks, and improvements", action: "prompt:Review this code and explain bugs and improvements: " },
  { label: "Summarize with actions", description: "Summarize and identify next steps", action: "prompt:Summarize this and list the most important next steps: " },
];

const COMMANDS: CommandItem[] = [
  { label: "New chat", description: "Start a fresh conversation", action: "new-chat" },
  { label: "Search this chat", description: "Find words in the current conversation", action: "search-chat" },
  { label: "Search the web", description: "Open the web search tool", action: "web-search" },
  { label: "Create an image", description: "Open free image generation", action: "image" },
  { label: "Export current chat", description: "Download this conversation as Markdown", action: "export" },
  { label: "Export as text", description: "Download a plain-text copy of this conversation", action: "export-text" },
  { label: "Export as HTML", description: "Download a formatted web copy of this conversation", action: "export-html" },
  { label: "Export for Word", description: "Download a Word-compatible document", action: "export-word" },
  { label: "Copy full conversation", description: "Copy the complete transcript to your clipboard", action: "copy-chat" },
  { label: "Share current chat", description: "Share or copy a conversation link", action: "share-chat" },
  { label: "Create share link", description: "Create a revocable private link for this chat", action: "share-link" },
  { label: "Compare Ollama models", description: "Ask several installed models the same question", action: "compare-models" },
  { label: "Print or save as PDF", description: "Open the browser print dialog for this chat", action: "print-chat" },
  { label: "Tag current chat", description: "Add a local label to the active conversation", action: "tag-chat" },
  { label: "Toggle light/dark theme", description: "Switch the workspace appearance", action: "theme" },
  { label: "View usage statistics", description: "See chat, message, and word totals", action: "stats" },
  { label: "Reuse last prompt", description: "Put your most recent question back in the composer", action: "reuse-last" },
  { label: "Edit last prompt", description: "Correct your latest question and retry the response", action: "edit-last" },
  { label: "Open settings", description: "Manage preferences, voice, and account", action: "settings" },
  { label: "Toggle focus mode", description: "Hide the sidebar for a cleaner workspace", action: "focus" },
  ...PROMPT_TEMPLATES,
];
const AI_MODE_TEMPERATURES = { focused: 0.2, balanced: 0.7, creative: 1.15 } as const;
const LOCAL_MODEL_CATALOG = [
  { model: "qwen3.5:2b", label: "Qwen 3.5 · 2B", description: "Fast general and vision model", size: "~3 GB" },
  { model: "gemma3:4b", label: "Gemma 3 · 4B", description: "Compact text and image model", size: "~3.4 GB" },
  { model: "qwen2.5-coder:3b", label: "Qwen Coder · 3B", description: "Helpful for programming tasks", size: "~1.9 GB" },
  { model: "deepseek-r1:1.5b", label: "DeepSeek R1 · 1.5B", description: "Small reasoning model", size: "~1.1 GB" },
] as const;
const ACCENT_COLORS = [
  { value: "rainbow", label: "Rainbow" },
  { value: "#4f46e5", label: "Indigo" },
  { value: "#2563eb", label: "Blue" },
  { value: "#0891b2", label: "Cyan" },
  { value: "#059669", label: "Emerald" },
  { value: "#db2777", label: "Pink" },
  { value: "#ea580c", label: "Orange" },
] as const;
const DEFAULT_THEME = "dark" as const;
const DEFAULT_ACCENT = "#4f46e5";

function scopedPreferenceKey(scope: string, preference: "theme" | "accent") {
  return `ai-com-${scope}-${preference}`;
}

function savedPromptsKey(scope: string) {
  return `ai-com-${scope}-saved-prompts`;
}

function isSavedPrompt(value: unknown): value is SavedPrompt {
  return typeof value === "object"
    && value !== null
    && "id" in value
    && typeof value.id === "string"
    && value.id.length > 0
    && "name" in value
    && typeof value.name === "string"
    && value.name.length > 0
    && value.name.length <= 60
    && "prompt" in value
    && typeof value.prompt === "string"
    && value.prompt.length > 0
    && value.prompt.length <= 4_000;
}

export default function Home() {
  const { data: session, update: updateSession, status: sessionStatus } = useSession();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState("");
  const [chatMenuId, setChatMenuId] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [renameChatId, setRenameChatId] = useState("");
  const [renameChatTitle, setRenameChatTitle] = useState("");
  const [copiedMessageKey, setCopiedMessageKey] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [githubBusy, setGithubBusy] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [showGuestWarning, setShowGuestWarning] = useState(false);
  const [showSignInIntro, setShowSignInIntro] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [savedPrompts, setSavedPrompts] = useState<SavedPrompt[]>([]);
  const [savedPromptsScope, setSavedPromptsScope] = useState("");
  const [savedPromptName, setSavedPromptName] = useState("");
  const [savedPromptText, setSavedPromptText] = useState("");
  const [editingSavedPromptId, setEditingSavedPromptId] = useState("");
  const [savedPromptError, setSavedPromptError] = useState("");
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [focusMode, setFocusMode] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [selectChatsMode, setSelectChatsMode] = useState(false);
  const [selectedChatIds, setSelectedChatIds] = useState<string[]>([]);
  const [bulkMoveWorkspace, setBulkMoveWorkspace] = useState("General");
  const [chatSort, setChatSort] = useState<"recent" | "title" | "oldest">("recent");
  const [aiMode, setAiMode] = useState<"focused" | "balanced" | "creative">("balanced");
  const [workspaces, setWorkspaces] = useState<string[]>(["General"]);
  const [activeWorkspace, setActiveWorkspace] = useState("General");
  const [chatWorkspaces, setChatWorkspaces] = useState<Record<string, string>>({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);
  const [adminCode, setAdminCode] = useState("");
  const [adminMode, setAdminMode] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [showAdminAnimation, setShowAdminAnimation] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [preparedModel, setPreparedModel] = useState("");
  const [modelStatus, setModelStatus] = useState("");
  const [modelBusy, setModelBusy] = useState(false);
  const [modelLastSyncedAt, setModelLastSyncedAt] = useState("");
  const [modelDownloadBusy, setModelDownloadBusy] = useState("");
  const [modelDownloadNotice, setModelDownloadNotice] = useState("");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const [deletingDocumentId, setDeletingDocumentId] = useState("");
  const [documentNotice, setDocumentNotice] = useState("");
  const [listening, setListening] = useState(false);
  const [customInstructions, setCustomInstructions] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [preferencesNotice, setPreferencesNotice] = useState("");
  const [speakingMessageKey, setSpeakingMessageKey] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState("");
  const [messageFeedback, setMessageFeedback] = useState<Record<string, "up" | "down">>({});
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const [editingMessageText, setEditingMessageText] = useState("");
  const [toolMode, setToolMode] = useState<"" | "search" | "image">("");
  const [toolQuery, setToolQuery] = useState("");
  const [toolBusy, setToolBusy] = useState(false);
  const [toolNotice, setToolNotice] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [generatedImage, setGeneratedImage] = useState("");
  const [comparisonResults, setComparisonResults] = useState<ComparisonResult[]>([]);
  const [comparisonBusy, setComparisonBusy] = useState(false);
  const [chatTags, setChatTags] = useState<Record<string, string[]>>({});
  const [theme, setTheme] = useState<"dark" | "light">(DEFAULT_THEME);
  const [accentColor, setAccentColor] = useState<string>(DEFAULT_ACCENT);
  const [showStats, setShowStats] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const preferenceScope = sessionStatus === "authenticated" && session?.user?.email
    ? `user-${encodeURIComponent(session.user.email.toLowerCase())}`
    : sessionStatus === "unauthenticated" && guestMode ? "guest" : "";
  const scopedSavedPrompts = useMemo(
    () => savedPromptsScope === preferenceScope ? savedPrompts : [],
    [preferenceScope, savedPrompts, savedPromptsScope],
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatImportInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const signInIntroStartedAtRef = useRef(0);
  const current = useMemo(() => chats.find((chat) => chat.id === activeChat), [chats, activeChat]);
  const visibleChats = useMemo(() => {
    const query = chatSearch.trim().toLowerCase();
    const ordered = chats.filter((chat) => chat.archived === showArchived && (chatWorkspaces[chat.id] || "General") === activeWorkspace).sort((first, second) => {
      if (chatSort === "title") return first.title.localeCompare(second.title);
      if (chatSort === "oldest") {
        const pinnedDifference = Number(first.pinned) - Number(second.pinned);
        if (pinnedDifference !== 0) return pinnedDifference;
        return (Date.parse(first.updatedAt || first.createdAt || "") || 0) - (Date.parse(second.updatedAt || second.createdAt || "") || 0);
      }
      const pinnedDifference = Number(second.pinned) - Number(first.pinned);
      if (pinnedDifference !== 0) return pinnedDifference;
      return (Date.parse(second.updatedAt || second.createdAt || "") || 0) - (Date.parse(first.updatedAt || first.createdAt || "") || 0);
    });
    return query ? ordered.filter((chat) => chat.title.toLowerCase().includes(query) || chat.messages.some((message) => message.content.toLowerCase().includes(query))) : ordered;
  }, [chats, chatSearch, showArchived, chatSort, chatWorkspaces, activeWorkspace]);
  const visibleMessages = useMemo(() => {
    const query = messageSearch.trim().toLowerCase();
    if (!current || !query) return current?.messages || [];
    return current.messages.filter((message) => message.content.toLowerCase().includes(query));
  }, [current, messageSearch]);
  const commandItems = useMemo(() => {
    const query = commandQuery.trim().toLowerCase();
    const commands = [
      ...COMMANDS,
      ...scopedSavedPrompts.map((savedPrompt) => ({
        label: savedPrompt.name,
        description: savedPrompt.prompt.replace(/\s+/g, " ").slice(0, 120),
        action: `saved-prompt:${savedPrompt.id}`,
      })),
    ];
    return query ? commands.filter((command) => `${command.label} ${command.description}`.toLowerCase().includes(query)) : commands;
  }, [commandQuery, scopedSavedPrompts]);
  const currentStats = useMemo(() => {
    const messages = current?.messages || [];
    const words = messages.reduce((total, message) => total + message.content.trim().split(/\s+/).filter(Boolean).length, 0);
    return { messages: messages.length, words, responses: messages.filter((message) => message.role === "assistant" && message.content).length, readingMinutes: Math.max(1, Math.ceil(words / 220)) };
  }, [current]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chats, activeChat]);

  useEffect(() => {
    const errorCode = new URLSearchParams(window.location.search).get("error");
    if (errorCode) {
      setAuthError(`Sign-in could not be completed (${errorCode}). Please try again.`);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (window.sessionStorage.getItem("ai-com-play-sign-in-intro") !== "true") return;
    window.sessionStorage.removeItem("ai-com-play-sign-in-intro");
    signInIntroStartedAtRef.current = Date.now();
    setShowSignInIntro(true);
  }, []);

  useEffect(() => {
    if (!showSignInIntro) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimumDuration = reducedMotion ? 700 : 16000;
    const elapsed = Date.now() - signInIntroStartedAtRef.current;
    const duration = session ? Math.max(0, minimumDuration - elapsed) : Math.max(0, (reducedMotion ? 2000 : 16000) - elapsed);
    const timer = window.setTimeout(() => setShowSignInIntro(false), duration);
    return () => window.clearTimeout(timer);
  }, [showSignInIntro, session]);

  useEffect(() => {
    if (!session || guestMode) return;
    fetch("/api/chats").then((response) => response.json()).then((data) => {
      setChats(data.chats || []);
      if (data.chats?.[0]) setActiveChat(data.chats[0].id);
    }).catch(() => setError("Could not load your chats."));
  }, [session, guestMode]);

  useEffect(() => { void loadModels(); }, []);

  useEffect(() => {
    if (!session || guestMode) {
      setDocuments([]);
      setSelectedDocumentIds([]);
      return;
    }
    fetch("/api/documents")
      .then((response) => response.json())
      .then((data: { documents?: DocumentItem[] }) => setDocuments(data.documents || []))
      .catch(() => setDocumentNotice("Could not load your documents."));
  }, [session, guestMode]);

  useEffect(() => {
    setProfileName(session?.user?.name || "");
  }, [session?.user?.name]);

  useEffect(() => {
    if (!preferenceScope) return;
    const savedInstructions = window.localStorage.getItem("ai-com-instructions");
    const savedTemperatureRaw = window.localStorage.getItem("ai-com-temperature");
    const savedTemperature = savedTemperatureRaw === null ? Number.NaN : Number(savedTemperatureRaw);
    const savedTheme = window.localStorage.getItem(scopedPreferenceKey(preferenceScope, "theme"));
    const savedAccent = window.localStorage.getItem(scopedPreferenceKey(preferenceScope, "accent"));
    setFocusMode(window.localStorage.getItem("ai-com-focus-mode") === "true");
    const savedMode = window.localStorage.getItem("ai-com-mode");
    if (savedMode === "focused" || savedMode === "balanced" || savedMode === "creative") setAiMode(savedMode);
    try {
      const savedWorkspaces = JSON.parse(window.localStorage.getItem("ai-com-workspaces") || "null") as unknown;
      const savedChatWorkspaces = JSON.parse(window.localStorage.getItem("ai-com-chat-workspaces") || "null") as unknown;
      const savedChatTags = JSON.parse(window.localStorage.getItem("ai-com-chat-tags") || "null") as unknown;
      if (Array.isArray(savedWorkspaces) && savedWorkspaces.every((value): value is string => typeof value === "string") && savedWorkspaces.length) setWorkspaces([...new Set(["General", ...savedWorkspaces])]);
      if (savedChatWorkspaces && typeof savedChatWorkspaces === "object") setChatWorkspaces(savedChatWorkspaces as Record<string, string>);
      if (savedChatTags && typeof savedChatTags === "object") setChatTags(savedChatTags as Record<string, string[]>);
    } catch {
      window.localStorage.removeItem("ai-com-workspaces");
      window.localStorage.removeItem("ai-com-chat-workspaces");
    }
    if (savedInstructions) setCustomInstructions(savedInstructions);
    setTheme(savedTheme === "light" || savedTheme === "dark" ? savedTheme : DEFAULT_THEME);
    setAccentColor(savedAccent && ACCENT_COLORS.some((color) => color.value === savedAccent) ? savedAccent : DEFAULT_ACCENT);
    if (Number.isFinite(savedTemperature)) setTemperature(Math.min(1.5, Math.max(0, savedTemperature)));
  }, [preferenceScope]);

  useEffect(() => {
    if (!preferenceScope) {
      setSavedPrompts([]);
      setSavedPromptsScope("");
      return;
    }

    const key = savedPromptsKey(preferenceScope);
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(key) || "[]");
      const prompts = Array.isArray(parsed)
        ? parsed.filter(isSavedPrompt).slice(0, 50)
        : [];
      setSavedPrompts(prompts);
      setSavedPromptsScope(preferenceScope);
    } catch {
      window.localStorage.removeItem(key);
      setSavedPrompts([]);
      setSavedPromptsScope(preferenceScope);
    }
  }, [preferenceScope]);

  useEffect(() => {
    window.localStorage.setItem("ai-com-focus-mode", String(focusMode));
  }, [focusMode]);

  useEffect(() => {
    window.localStorage.setItem("ai-com-mode", aiMode);
  }, [aiMode]);

  useEffect(() => {
    if (!preferenceScope) return;
    window.localStorage.setItem(scopedPreferenceKey(preferenceScope, "theme"), theme);
  }, [preferenceScope, theme]);

  useEffect(() => {
    if (!preferenceScope) return;
    window.localStorage.setItem(scopedPreferenceKey(preferenceScope, "accent"), accentColor);
  }, [preferenceScope, accentColor]);

  useEffect(() => {
    const updateOnline = () => setIsOnline(navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => { window.removeEventListener("online", updateOnline); window.removeEventListener("offline", updateOnline); };
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ai-com-workspaces", JSON.stringify(workspaces));
  }, [workspaces]);

  useEffect(() => {
    window.localStorage.setItem("ai-com-chat-workspaces", JSON.stringify(chatWorkspaces));
  }, [chatWorkspaces]);

  useEffect(() => {
    window.localStorage.setItem("ai-com-chat-tags", JSON.stringify(chatTags));
  }, [chatTags]);

  useEffect(() => {
    if (!activeChat) {
      setInput("");
      return;
    }
    setInput(window.localStorage.getItem(`ai-com-draft-${activeChat}`) || "");
  }, [activeChat]);

  useEffect(() => {
    if (!activeChat) return;
    const key = `ai-com-draft-${activeChat}`;
    if (input.trim()) window.localStorage.setItem(key, input);
    else window.localStorage.removeItem(key);
  }, [activeChat, input]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = "48px";
    composer.style.height = `${Math.min(composer.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const savedVoice = window.localStorage.getItem("ai-com-voice");
    if (savedVoice) setSelectedVoiceName(savedVoice);
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
  }, []);

  useEffect(() => {
    if (!showSettings) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [showSettings]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setShowCommandPalette(true);
        setCommandQuery("");
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        if (!loading && (session || guestMode)) void newChat();
      }
      if (event.key === "Escape") {
        setShowCommandPalette(false);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [guestMode, loading, session]);

  function playSignInIntro() {
    window.sessionStorage.setItem("ai-com-play-sign-in-intro", "true");
    signInIntroStartedAtRef.current = Date.now();
    setShowSignInIntro(true);
  }

  async function startSignIn(provider: "github") {
    setAuthError("");
    setAuthNotice("");
    setGithubBusy(true);
    try {
      const result = await signIn(provider, { callbackUrl: "/", redirect: false });
      if (result?.error) {
        setAuthError(`Could not start sign-in: ${result.error}. Check that this provider is configured.`);
        return;
      }
      if (result?.url) {
        playSignInIntro();
        window.location.assign(result.url);
      }
      else setAuthError("Could not start sign-in. Please try again.");
    } finally {
      setGithubBusy(false);
    }
  }

  async function submitEmailAuth() {
    setAuthError("");
    setAuthNotice("");
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        const registration = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: authName, email: authEmail, password: authPassword }),
        });
        const registrationData = await registration.json().catch(() => ({}));
        if (!registration.ok) {
          setAuthError(registrationData.error || "Could not create your account.");
          return;
        }
        setAuthMode("signin");
        setAuthPassword("");
        setAuthNotice("Account created. Now sign in with your email and password.");
        return;
      }

      const result = await signIn("credentials", {
        email: authEmail,
        password: authPassword,
        callbackUrl: "/",
        redirect: false,
      });
      if (result?.error) {
        setAuthError("Email or password is incorrect.");
        return;
      }
      if (result?.url) {
        playSignInIntro();
        window.location.assign(result.url);
      }
      else setAuthError("Could not sign in. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  function continueAsGuest() {
    const guestChat = { id: `guest-${Date.now()}`, title: "New Chat", pinned: false, archived: false, messages: [] };
    setGuestMode(true);
    setShowGuestWarning(false);
    setAuthError("");
    setChats([guestChat]);
    setChatWorkspaces({ [guestChat.id]: "General" });
    setActiveWorkspace("General");
    setActiveChat(guestChat.id);
  }

  async function newChat() {
    if (guestMode) {
      const guestChat = { id: `guest-${Date.now()}`, title: "New Chat", pinned: false, archived: false, messages: [] };
      setChats((previous) => [guestChat, ...previous]);
      setChatWorkspaces((previous) => ({ ...previous, [guestChat.id]: activeWorkspace }));
      setActiveChat(guestChat.id);
      return;
    }
    const response = await fetch("/api/chat/new", { method: "POST" });
    const data = await response.json();
    if (!response.ok) return setError(data.error || "Could not create a chat.");
    setChats((previous) => [data.chat, ...previous]);
    setChatWorkspaces((previous) => ({ ...previous, [data.chat.id]: activeWorkspace }));
    setActiveChat(data.chat.id);
  }

  function createWorkspace() {
    const name = window.prompt("Name this project (up to 32 characters):")?.trim().replace(/\s+/g, " ").slice(0, 32);
    if (!name || name.toLowerCase() === "general") return;
    if (workspaces.some((workspace) => workspace.toLowerCase() === name.toLowerCase())) {
      setError("A project with that name already exists.");
      return;
    }
    setWorkspaces((previous) => [...previous, name]);
    setActiveWorkspace(name);
  }

  function deleteWorkspace() {
    if (activeWorkspace === "General" || !window.confirm(`Delete the project “${activeWorkspace}”? Its chats will move to General.`)) return;
    setChatWorkspaces((previous) => Object.fromEntries(Object.entries(previous).map(([chatId, workspace]) => [chatId, workspace === activeWorkspace ? "General" : workspace])));
    setWorkspaces((previous) => previous.filter((workspace) => workspace !== activeWorkspace));
    setActiveWorkspace("General");
  }

  function closeCommandPalette() {
    setShowCommandPalette(false);
    setCommandQuery("");
  }

  function persistSavedPrompts(prompts: SavedPrompt[]) {
    if (!preferenceScope) {
      setSavedPromptError("Sign in to save prompt templates.");
      return false;
    }
    try {
      window.localStorage.setItem(savedPromptsKey(preferenceScope), JSON.stringify(prompts));
    } catch {
      setSavedPromptError("Could not save prompts in this browser. Check available storage.");
      return false;
    }
    setSavedPrompts(prompts);
    setSavedPromptsScope(preferenceScope);
    return true;
  }

  function addSavedPrompt() {
    const name = savedPromptName.trim();
    const prompt = savedPromptText.trim();
    if (!name || !prompt) {
      setSavedPromptError("Enter a name and prompt template.");
      return;
    }
    if (!editingSavedPromptId && scopedSavedPrompts.length >= 50) {
      setSavedPromptError("You can save up to 50 prompt templates.");
      return;
    }

    const updatedPrompts = editingSavedPromptId
      ? scopedSavedPrompts.map((item) => item.id === editingSavedPromptId ? { ...item, name, prompt } : item)
      : [...scopedSavedPrompts, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name, prompt }];
    const saved = persistSavedPrompts(updatedPrompts);
    if (!saved) return;
    setSavedPromptName("");
    setSavedPromptText("");
    setEditingSavedPromptId("");
    setSavedPromptError("");
  }

  function editSavedPrompt(prompt: SavedPrompt) {
    setEditingSavedPromptId(prompt.id);
    setSavedPromptName(prompt.name);
    setSavedPromptText(prompt.prompt);
    setSavedPromptError("");
  }

  function cancelSavedPromptEdit() {
    setEditingSavedPromptId("");
    setSavedPromptName("");
    setSavedPromptText("");
    setSavedPromptError("");
  }

  function deleteSavedPrompt(id: string) {
    const saved = persistSavedPrompts(scopedSavedPrompts.filter((item) => item.id !== id));
    if (saved && editingSavedPromptId === id) cancelSavedPromptEdit();
  }

  function useSavedPrompt(prompt: SavedPrompt) {
    setInput(prompt.prompt);
    setShowSettings(false);
    closeCommandPalette();
  }

  function runCommand(command: CommandItem) {
    closeCommandPalette();
    if (command.action.startsWith("prompt:")) {
      setInput(command.action.slice("prompt:".length));
      return;
    }
    if (command.action.startsWith("saved-prompt:")) {
      const prompt = scopedSavedPrompts.find((item) => `saved-prompt:${item.id}` === command.action);
      if (prompt) setInput(prompt.prompt);
      return;
    }
    if (command.action === "new-chat") void newChat();
    if (command.action === "search-chat") {
      setShowMessageSearch(true);
      window.setTimeout(() => document.getElementById("message-search")?.focus(), 0);
    }
    if (command.action === "web-search") openTool("search");
    if (command.action === "image") openTool("image");
    if (command.action === "export") exportCurrentChat();
    if (command.action === "export-text") exportCurrentChatText();
    if (command.action === "export-html") exportCurrentChatHtml();
    if (command.action === "export-word") exportCurrentChatWord();
    if (command.action === "copy-chat") void copyCurrentChat();
    if (command.action === "share-chat") void shareCurrentChat();
    if (command.action === "share-link") void createShareLink();
    if (command.action === "compare-models") void compareModels();
    if (command.action === "print-chat") printCurrentChat();
    if (command.action === "tag-chat" && activeChat) tagChat(activeChat);
    if (command.action === "theme") setTheme((previous) => previous === "dark" ? "light" : "dark");
    if (command.action === "stats") setShowStats(true);
    if (command.action === "reuse-last") {
      const lastPrompt = [...(current?.messages || [])].reverse().find((message) => message.role === "user")?.content;
      if (lastPrompt) setInput(lastPrompt);
      else setError("This chat does not have a previous prompt yet.");
    }
    if (command.action === "edit-last") beginEditLastPrompt();
    if (command.action === "settings") setShowSettings(true);
    if (command.action === "focus") setFocusMode((previous) => !previous);
  }

  async function createImportedChat(title: string, messages: Message[]) {
    const safeTitle = title.trim().slice(0, 80) || "Imported chat";
    if (guestMode) {
      const chat = { id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: safeTitle, pinned: false, archived: false, messages };
      setChats((previous) => [chat, ...previous]);
      setChatWorkspaces((previous) => ({ ...previous, [chat.id]: activeWorkspace }));
      setActiveChat(chat.id);
      return true;
    }
    const response = await fetch("/api/chat/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: safeTitle, messages }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.chat) {
      setError(data.error || "Could not import that chat.");
      return false;
    }
    setChats((previous) => [data.chat, ...previous]);
    setChatWorkspaces((previous) => ({ ...previous, [data.chat.id]: activeWorkspace }));
    setActiveChat(data.chat.id);
    return true;
  }

  async function duplicateChat(chatId: string) {
    const chat = chats.find((item) => item.id === chatId);
    if (!chat) return;
    setError("");
    await createImportedChat(`${chat.title} (copy)`, chat.messages);
    setChatMenuId("");
  }

  async function branchFromMessage(message: Message) {
    if (!current) return;
    const messageIndex = current.messages.indexOf(message);
    if (messageIndex < 0) return;
    await createImportedChat(`${current.title} · Branch`, current.messages.slice(0, messageIndex + 1));
    setError("");
  }

  function beginEditLastPrompt() {
    if (!current) return;
    const index = current.messages.map((message) => message.role).lastIndexOf("user");
    if (index < 0) {
      setError("This chat does not have a previous prompt yet.");
      return;
    }
    beginEditMessage(current.messages[index], index);
  }

  async function importChatFile(file: File) {
    setImportBusy(true);
    setError("");
    try {
      const parsed = JSON.parse(await file.text()) as { chat?: Partial<Chat>; chats?: Array<Partial<Chat>> };
      const candidates = parsed.chats || (parsed.chat ? [parsed.chat] : []);
      const validChats = candidates.map((chat) => {
        const messages = Array.isArray(chat.messages) ? chat.messages.filter((message): message is Message => Boolean(message) && (message.role === "user" || message.role === "assistant") && typeof message.content === "string").slice(0, 200) : [];
        return { title: typeof chat.title === "string" ? chat.title : "Imported chat", messages };
      }).filter((chat) => chat.messages.length > 0);
      if (!validChats.length) {
        setError("That file does not contain any usable chats.");
        return;
      }
      let importedCount = 0;
      for (const chat of validChats.slice(0, 20)) {
        if (await createImportedChat(chat.title, chat.messages)) importedCount += 1;
      }
      setDocumentNotice(`Imported ${importedCount} chat${importedCount === 1 ? "" : "s"}.`);
    } catch {
      setError("That chat file is not valid JSON.");
    } finally {
      setImportBusy(false);
    }
  }

  function fallbackChatTitle(text: string) {
    const cleaned = text.replace(/\s+/g, " ").trim();
    return cleaned.length > 52 ? `${cleaned.slice(0, 49).trimEnd()}…` : cleaned || "New Chat";
  }

  async function autoTitleChat(chatId: string) {
    try {
      const response = await fetch(`/api/chats/${chatId}/auto-title`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.chat) {
        setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, title: data.chat.title } : chat));
      }
    } catch {
      // The chat still has its fallback title if the title request cannot finish.
    }
  }

  async function deleteChat(chatId: string) {
    const chat = chats.find((item) => item.id === chatId);
    if (!chat || !window.confirm(`Delete “${chat.title}”? This cannot be undone.`)) return;

    if (!guestMode) {
      const response = await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not delete that chat.");
        setChatMenuId("");
        return;
      }
    }

    const remaining = chats.filter((item) => item.id !== chatId);
    setChats(remaining);
    setChatMenuId("");
    if (activeChat === chatId) setActiveChat(remaining[0]?.id || "");
  }

  function beginRenameChat(chat: Chat) {
    setChatMenuId(chat.id);
    setRenameChatId(chat.id);
    setRenameChatTitle(chat.title === "New Chat" ? "" : chat.title);
  }

  async function renameChat(chatId: string) {
    const title = renameChatTitle.trim();
    if (!title) {
      setError("Enter a name for the chat.");
      return;
    }
    if (title.length > 80) {
      setError("Chat names must be 80 characters or fewer.");
      return;
    }

    if (!guestMode) {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not rename that chat.");
        return;
      }
    }

    setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, title } : chat));
    setRenameChatId("");
    setChatMenuId("");
  }

  async function copyMessage(content: string, messageKey: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageKey(messageKey);
      window.setTimeout(() => setCopiedMessageKey(""), 1600);
    } catch {
      setError("Could not copy that message.");
    }
  }

  function exportCurrentChat() {
    if (!current) return;
    const markdown = [`# ${current.title}`, "", ...current.messages.map((message) => `## ${message.role === "user" ? "You" : "AI.com"}\n\n${message.content}`), ""].join("\n");
    const download = document.createElement("a");
    download.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    download.download = `${current.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "ai-com-chat"}.md`;
    download.click();
    URL.revokeObjectURL(download.href);
  }

  function chatTranscript(chat: Chat) {
    return [`${chat.title}`, "", ...chat.messages.map((message) => `${message.role === "user" ? "You" : "AI.com"}:\n${message.content}`), ""].join("\n");
  }

  function exportCurrentChatText() {
    if (!current) return;
    const download = document.createElement("a");
    download.href = URL.createObjectURL(new Blob([chatTranscript(current)], { type: "text/plain" }));
    download.download = `${current.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "ai-com-chat"}.txt`;
    download.click();
    URL.revokeObjectURL(download.href);
  }

  function exportCurrentChatHtml() {
    if (!current) return;
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character] || character));
    const body = current.messages.map((message) => `<article><h2>${message.role === "user" ? "You" : "AI.com"}</h2><p>${escapeHtml(message.content).replace(/\n/g, "<br>")}</p></article>`).join("\n");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(current.title)}</title><style>body{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;line-height:1.5;color:#20232a}article{margin:24px 0;padding:16px;border:1px solid #ddd;border-radius:10px}h1{color:#4f46e5}h2{font-size:12px;text-transform:uppercase;color:#697386}</style></head><body><h1>${escapeHtml(current.title)}</h1>${body}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const download = document.createElement("a"); download.href = url; download.download = `${current.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "ai-com-chat"}.html`; download.click(); URL.revokeObjectURL(url);
  }

  function exportCurrentChatWord() {
    if (!current) return;
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character] || character));
    const body = current.messages.map((message) => `<h2>${message.role === "user" ? "You" : "AI.com"}</h2><p>${escapeHtml(message.content).replace(/\n/g, "<br>")}</p>`).join("");
    const html = `<html><head><meta charset="utf-8"></head><body><h1>${escapeHtml(current.title)}</h1>${body}</body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: "application/msword" }));
    const download = document.createElement("a"); download.href = url; download.download = `${current.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "ai-com-chat"}.doc`; download.click(); URL.revokeObjectURL(url);
  }

  async function copyCurrentChat() {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(chatTranscript(current));
      setError("Conversation copied to your clipboard.");
      window.setTimeout(() => setError(""), 1800);
    } catch {
      setError("Could not copy the conversation.");
    }
  }

  function downloadJson(filename: string, value: unknown) {
    const download = document.createElement("a");
    download.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
    download.download = filename;
    download.click();
    URL.revokeObjectURL(download.href);
  }

  function exportCurrentChatJson() {
    if (!current) return;
    downloadJson(`${current.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "ai-com-chat"}.json`, {
      app: "AI.com",
      exportedAt: new Date().toISOString(),
      chat: current,
    });
  }

  function exportAllChats() {
    if (!chats.length) return;
    downloadJson("ai-com-chats.json", {
      app: "AI.com",
      exportedAt: new Date().toISOString(),
      chats,
    });
  }

  async function shareCurrentChat() {
    if (!current) return;
    const transcript = chatTranscript(current);
    try {
      let shareText = transcript;
      if (!guestMode) {
        const response = await fetch("/api/shares", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: current.id }) });
        const data = await response.json().catch(() => ({})) as { url?: string; error?: string };
        if (response.ok && data.url) shareText = data.url;
        else if (data.error) throw new Error(data.error);
      }
      if (navigator.share) {
        await navigator.share({ title: current.title, text: shareText });
      } else {
        await navigator.clipboard.writeText(shareText);
        setError(shareText.startsWith("http") ? "Share link copied." : "Conversation copied so you can share it.");
        window.setTimeout(() => setError(""), 2200);
      }
    } catch (shareError) {
      if (!(shareError instanceof DOMException && shareError.name === "AbortError")) setError("Could not share this conversation.");
    }
  }

  async function createShareLink() {
    if (!current || guestMode) {
      setError("Sign in to create a saved share link.");
      return;
    }
    const response = await fetch("/api/shares", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: current.id }) });
    const data = await response.json().catch(() => ({})) as { url?: string; error?: string };
    if (!response.ok || !data.url) { setError(data.error || "Could not create a share link."); return; }
    await navigator.clipboard.writeText(data.url).catch(() => undefined);
    setError("Private share link copied.");
    window.setTimeout(() => setError(""), 2200);
  }

  function printCurrentChat() {
    if (!current) return;
    window.print();
  }

  async function compareModels() {
    const prompt = input.trim();
    if (!current || !prompt || comparisonBusy) {
      if (!prompt) setError("Write a question first so the models have something to compare.");
      return;
    }
    const candidates = [...new Set([selectedModel, ...models])].filter(Boolean).slice(0, 3);
    if (candidates.length < 2) {
      setError("Install or start at least two Ollama models to compare them.");
      return;
    }
    setComparisonBusy(true);
    setComparisonResults([]);
    try {
      const results = await Promise.all(candidates.map(async (model): Promise<ComparisonResult> => {
        try {
          const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chatId: current.id, guest: true, model, messages: [{ role: "user", content: prompt }], temperature }),
          });
          if (!response.ok) {
            const data = await response.json().catch(() => ({})) as { error?: string };
            return { model, answer: "", error: data.error || "Model request failed." };
          }
          return { model, answer: await response.text() };
        } catch {
          return { model, answer: "", error: "Could not reach Ollama." };
        }
      }));
      setComparisonResults(results);
    } finally {
      setComparisonBusy(false);
    }
  }

  function tagChat(chatId: string) {
    const chat = chats.find((item) => item.id === chatId);
    if (!chat) return;
    const tag = window.prompt("Add a short tag to this chat:", chatTags[chatId]?.[0] || "")?.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!tag) return;
    setChatTags((previous) => ({ ...previous, [chatId]: [...new Set([...(previous[chatId] || []), tag])] }));
    setChatMenuId("");
  }

  async function streamAssistantResponse(chatId: string, requestMessages: Message[], regenerate = false, replaceFromIndex?: number) {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLoading(true);
    try {
      if (selectedModel && preparedModel !== selectedModel) {
        const ready = await prepareModel(selectedModel);
        if (!ready) return;
      }
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId, messages: requestMessages, guest: guestMode, model: selectedModel || undefined, documentIds: guestMode ? [] : selectedDocumentIds, regenerate, replaceFromIndex, systemInstruction: customInstructions.trim() || undefined, temperature }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Chat request failed.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          answer += decoder.decode();
          break;
        }
        answer += decoder.decode(value, { stream: true });
        setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, messages: [...requestMessages, { role: "assistant", content: answer }] } : chat));
      }
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") setError("Response stopped.");
      else setError(requestError instanceof Error ? requestError.message : "Chat request failed.");
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || !current || loading) return;
    setError("");
    const requestMessages = [...current.messages, { role: "user" as const, content: text }];
    const chatId = current.id;
    const shouldAutoTitle = current.title === "New Chat" && current.messages.length === 0;
    if (guestMode && shouldAutoTitle) {
      setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, title: fallbackChatTitle(text) } : chat));
    }
    setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, messages: [...requestMessages, { role: "assistant", content: "" }] } : chat));
    setInput("");
    await streamAssistantResponse(chatId, requestMessages);
    if (!guestMode && shouldAutoTitle) void autoTitleChat(chatId);
  }

  function beginEditMessage(message: Message, index: number) {
    if (message.role !== "user" || loading) return;
    setEditingMessageIndex(index);
    setEditingMessageText(message.content);
    setError("");
  }

  function cancelEditMessage() {
    setEditingMessageIndex(null);
    setEditingMessageText("");
  }

  async function saveEditedMessage() {
    if (!current || editingMessageIndex === null || loading) return;
    const text = editingMessageText.trim();
    if (!text) {
      setError("Enter a message before retrying.");
      return;
    }
    const message = current.messages[editingMessageIndex];
    if (!message || message.role !== "user") return;
    const requestMessages: Message[] = [...current.messages.slice(0, editingMessageIndex), { role: "user", content: text }];
    const chatId = current.id;
    setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, messages: [...requestMessages, { role: "assistant", content: "" }] } : chat));
    cancelEditMessage();
    await streamAssistantResponse(chatId, requestMessages, false, editingMessageIndex);
  }

  async function regenerateResponse() {
    if (!current || loading) return;
    const lastUserIndex = current.messages.map((message) => message.role).lastIndexOf("user");
    if (lastUserIndex < 0) return;
    setError("");
    const requestMessages = current.messages.slice(0, lastUserIndex + 1);
    const chatId = current.id;
    setChats((previous) => previous.map((chat) => chat.id === chatId ? { ...chat, messages: [...requestMessages, { role: "assistant", content: "" }] } : chat));
    await streamAssistantResponse(chatId, requestMessages, true);
  }

  function stopGenerating() {
    abortControllerRef.current?.abort();
  }

  function toggleVoiceInput() {
    if (listening) {
      speechRecognitionRef.current?.stop();
      return;
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setError("Voice input is not supported by this browser. Try Chrome or Edge.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript || "").join(" ").trim();
      if (transcript) setInput((previous) => `${previous}${previous ? " " : ""}${transcript}`);
    };
    recognition.onerror = () => {
      setListening(false);
      setError("Voice input could not start. Check your microphone permission.");
    };
    recognition.onend = () => {
      setListening(false);
      speechRecognitionRef.current = null;
    };
    speechRecognitionRef.current = recognition;
    setError("");
    setListening(true);
    recognition.start();
  }

  function toggleReadAloud(content: string, messageKey: string) {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setError("Read aloud is not supported by this browser. Try Chrome or Edge.");
      return;
    }
    if (speakingMessageKey === messageKey) {
      window.speechSynthesis.cancel();
      setSpeakingMessageKey("");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    const selectedVoice = voices.find((voice) => voice.name === selectedVoiceName);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.onend = () => setSpeakingMessageKey("");
    utterance.onerror = () => {
      setSpeakingMessageKey("");
      setError("Read aloud could not finish.");
    };
    setError("");
    setSpeakingMessageKey(messageKey);
    window.speechSynthesis.speak(utterance);
  }

  function toggleMessageFeedback(messageKey: string, value: "up" | "down") {
    setMessageFeedback((previous) => {
      if (previous[messageKey] === value) {
        const next = { ...previous };
        delete next[messageKey];
        return next;
      }
      return { ...previous, [messageKey]: value };
    });
  }

  function saveAiPreferences() {
    window.localStorage.setItem("ai-com-instructions", customInstructions.trim());
    window.localStorage.setItem("ai-com-temperature", String(temperature));
    window.localStorage.setItem("ai-com-voice", selectedVoiceName);
    setPreferencesNotice("AI preferences saved on this browser.");
  }

  function chooseAiMode(mode: "focused" | "balanced" | "creative") {
    setAiMode(mode);
    setTemperature(AI_MODE_TEMPERATURES[mode]);
    setPreferencesNotice(`${mode[0].toUpperCase()}${mode.slice(1)} mode selected. Save AI preferences to keep it.`);
  }

  function resetLocalPreferences() {
    ["ai-com-instructions", "ai-com-temperature", "ai-com-voice", "ai-com-focus-mode", "ai-com-mode", "ai-com-theme", "ai-com-accent"].forEach((key) => window.localStorage.removeItem(key));
    if (preferenceScope) {
      window.localStorage.removeItem(scopedPreferenceKey(preferenceScope, "theme"));
      window.localStorage.removeItem(scopedPreferenceKey(preferenceScope, "accent"));
    }
    setCustomInstructions("");
    setTemperature(0.7);
    setSelectedVoiceName("");
    setFocusMode(false);
    setAiMode("balanced");
    setTheme(DEFAULT_THEME);
    setAccentColor(DEFAULT_ACCENT);
    setPreferencesNotice("Local AI preferences reset.");
  }

  function openTool(mode: "search" | "image") {
    setToolMode((previous) => previous === mode ? "" : mode);
    setToolNotice("");
    setSearchResults([]);
    if (mode === "image") setGeneratedImage("");
  }

  async function runWebSearch() {
    const query = toolQuery.trim();
    if (!query || toolBusy) return;
    setToolBusy(true);
    setToolNotice("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setToolNotice(data.error || "Could not search the web.");
        return;
      }
      setSearchResults(data.results || []);
      if (!data.results?.length) setToolNotice("No results found. Try a different search.");
    } catch {
      setToolNotice("Could not search the web.");
    } finally {
      setToolBusy(false);
    }
  }

  async function createImage() {
    const prompt = toolQuery.trim();
    if (!prompt || toolBusy) return;
    setToolBusy(true);
    setToolNotice("");
    setGeneratedImage("");
    try {
      const response = await fetch("/api/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setToolNotice(data.error || "Could not create the image.");
        return;
      }
      if (data.image) {
        setGeneratedImage(data.image);
        return;
      }
      if (!data.id) {
        setToolNotice("The image service did not return a job.");
        return;
      }
      setToolNotice("Image queued. Waiting for a free worker…");
      for (let attempt = 0; attempt < 60; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 2_000));
        const statusResponse = await fetch(`/api/images?id=${encodeURIComponent(data.id)}`);
        const statusData = await statusResponse.json().catch(() => ({}));
        if (!statusResponse.ok) {
          setToolNotice(statusData.error || "The image service could not finish the job.");
          return;
        }
        if (statusData.status === "complete" && statusData.image) {
          setGeneratedImage(statusData.image);
          setToolNotice("");
          return;
        }
        setToolNotice(statusData.queuePosition ? `Image queued · position ${statusData.queuePosition}…` : "Image is still processing…");
      }
      setToolNotice("The image queue is still busy. You can try again without waiting for another long request.");
    } catch {
      setToolNotice("Could not create the image.");
    } finally {
      setToolBusy(false);
    }
  }

  function useQuickPrompt(prompt: string) {
    setInput(prompt);
  }

  async function uploadDocument(file: File) {
    setDocumentsBusy(true);
    setDocumentNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/documents", { method: "POST", body: formData });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setDocumentNotice(data.error || "Could not upload that document.");
        return;
      }
      if (data.document) setDocuments((previous) => [data.document, ...previous]);
      setDocumentNotice("Document uploaded. Select it when you want AI.com to use it.");
    } catch {
      setDocumentNotice("Could not reach the server to upload that document.");
    } finally {
      setDocumentsBusy(false);
    }
  }

  async function uploadDocuments(files: File[]) {
    for (const file of files.slice(0, 10)) await uploadDocument(file);
    if (files.length > 1) setDocumentNotice(`Processed ${Math.min(files.length, 10)} documents.`);
  }

  function handleDocumentDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingFile(false);
    const files = Array.from(event.dataTransfer.files || []);
    if (files.length) void uploadDocuments(files);
  }

  async function deleteDocument(documentId: string) {
    const document = documents.find((item) => item.id === documentId);
    if (!document || !window.confirm(`Remove ${document.name} from your documents?`)) return;
    setDeletingDocumentId(documentId);
    try {
      const response = await fetch(`/api/documents/${documentId}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setDocumentNotice(data.error || "Could not remove that document.");
        return;
      }
      setDocuments((previous) => previous.filter((item) => item.id !== documentId));
      setSelectedDocumentIds((previous) => previous.filter((id) => id !== documentId));
      setDocumentNotice("Document removed.");
    } finally {
      setDeletingDocumentId("");
    }
  }

  function toggleDocument(documentId: string) {
    setSelectedDocumentIds((previous) => previous.includes(documentId) ? previous.filter((id) => id !== documentId) : [...previous, documentId]);
  }

  function toggleAllDocuments() {
    setSelectedDocumentIds((previous) => previous.length === documents.length ? [] : documents.map((document) => document.id));
  }

  async function deleteSelectedDocuments() {
    const ids = selectedDocumentIds.filter((id) => documents.some((document) => document.id === id));
    if (!ids.length || !window.confirm(`Remove ${ids.length} selected document${ids.length === 1 ? "" : "s"}?`)) return;
    setDocumentsBusy(true);
    try {
      const responses = await Promise.all(ids.map((id) => fetch(`/api/documents/${id}`, { method: "DELETE" })));
      if (responses.some((response) => !response.ok)) {
        setDocumentNotice("Some documents could not be removed.");
        return;
      }
      setDocuments((previous) => previous.filter((document) => !ids.includes(document.id)));
      setSelectedDocumentIds([]);
      setDocumentNotice(`Removed ${ids.length} document${ids.length === 1 ? "" : "s"}.`);
    } finally {
      setDocumentsBusy(false);
    }
  }

  async function loadModels() {
    setModelBusy(true);
    setModelStatus("Loading models…");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    try {
      const response = await fetch("/api/models");
      const data = await response.json() as { models?: string[]; defaultModel?: string; available?: boolean };
      const availableModels = Array.isArray(data.models) ? data.models : [];
      setModels(availableModels);
      setPreparedModel("");
      setSelectedModel((previous) => previous && availableModels.includes(previous) ? previous : data.defaultModel && availableModels.includes(data.defaultModel) ? data.defaultModel : availableModels[0] || "");
      setModelStatus(data.available === false ? "Start Ollama to see your models" : "");
      setModelLastSyncedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    } catch {
      setModelStatus("Could not load Ollama models");
      setModelLastSyncedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
    } finally {
      setModelBusy(false);
    }
  }

  async function prepareModel(model: string) {
    if (!model) return true;
    setModelBusy(true);
    setModelStatus(`Loading ${model}…`);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    try {
      const response = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setModelStatus(data.error || "Could not load that model");
        setError(data.error || "Could not load the selected model.");
        return false;
      }
      setPreparedModel(model);
      setModelStatus(`● ${model} ready`);
      return true;
    } catch {
      setModelStatus("Could not load the selected model");
      setError("Could not load the selected model.");
      return false;
    } finally {
      setModelBusy(false);
    }
  }

  async function selectModel(model: string) {
    setSelectedModel(model);
    setPreparedModel("");
    if (model) await prepareModel(model);
  }

  async function downloadRecommendedModel(model: string) {
    if (modelDownloadBusy) return;
    setModelDownloadBusy(model);
    setModelDownloadNotice("");
    try {
      const response = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pull", model }),
      });
      const data = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not download that model.");
      setModelDownloadNotice(`${model} downloaded. Refreshing your model list…`);
      await loadModels();
      setModelDownloadNotice(`${model} is ready in the model selector.`);
    } catch (downloadError) {
      setModelDownloadNotice(downloadError instanceof Error ? downloadError.message : "Could not download that model.");
    } finally {
      setModelDownloadBusy("");
    }
  }

  async function togglePinChat(chatId: string) {
    const chat = chats.find((item) => item.id === chatId);
    if (!chat) return;
    const pinned = !chat.pinned;
    if (!guestMode) {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not update that chat.");
        return;
      }
    }
    setChats((previous) => previous.map((item) => item.id === chatId ? { ...item, pinned } : item));
    setChatMenuId("");
  }

  async function toggleArchiveChat(chatId: string) {
    const chat = chats.find((item) => item.id === chatId);
    if (!chat) return;
    const archived = !chat.archived;
    if (!guestMode) {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "Could not update that chat.");
        setChatMenuId("");
        return;
      }
    }
    setChats((previous) => previous.map((item) => item.id === chatId ? { ...item, archived } : item));
    setChatMenuId("");
    if (archived && activeChat === chatId) {
      setActiveChat(chats.find((item) => item.id !== chatId && !item.archived)?.id || "");
      setShowArchived(false);
    }
  }

  function toggleChatSelection(chatId: string) {
    setSelectedChatIds((previous) => previous.includes(chatId) ? previous.filter((id) => id !== chatId) : [...previous, chatId]);
  }

  function moveChatToWorkspace(chatId: string, workspace: string) {
    if (!workspaces.includes(workspace)) return;
    setChatWorkspaces((previous) => ({ ...previous, [chatId]: workspace }));
    setChatMenuId("");
  }

  function bulkMoveChats() {
    const ids = selectedChatIds.filter((id) => chats.some((chat) => chat.id === id));
    if (!ids.length || !workspaces.includes(bulkMoveWorkspace)) return;
    setChatWorkspaces((previous) => ({
      ...previous,
      ...Object.fromEntries(ids.map((chatId) => [chatId, bulkMoveWorkspace])),
    }));
    setSelectedChatIds([]);
    setSelectChatsMode(false);
  }

  async function bulkArchiveChats() {
    const ids = selectedChatIds.filter((id) => chats.some((chat) => chat.id === id));
    if (!ids.length) return;
    const archived = !showArchived;
    if (!guestMode) {
      const responses = await Promise.all(ids.map((id) => fetch(`/api/chats/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived }) })));
      if (responses.some((response) => !response.ok)) {
        setError("Some chats could not be updated.");
        return;
      }
    }
    setChats((previous) => previous.map((chat) => ids.includes(chat.id) ? { ...chat, archived } : chat));
    if (ids.includes(activeChat) && archived) setActiveChat(chats.find((chat) => !ids.includes(chat.id) && !chat.archived)?.id || "");
    setSelectedChatIds([]);
    setSelectChatsMode(false);
  }

  async function bulkDeleteChats() {
    const ids = selectedChatIds.filter((id) => chats.some((chat) => chat.id === id));
    if (!ids.length || !window.confirm(`Delete ${ids.length} selected chat${ids.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    if (!guestMode) {
      const responses = await Promise.all(ids.map((id) => fetch(`/api/chats/${id}`, { method: "DELETE" })));
      if (responses.some((response) => !response.ok)) {
        setError("Some chats could not be deleted.");
        return;
      }
    }
    const remaining = chats.filter((chat) => !ids.includes(chat.id));
    setChats(remaining);
    if (ids.includes(activeChat)) setActiveChat(remaining[0]?.id || "");
    setSelectedChatIds([]);
    setSelectChatsMode(false);
  }

  async function saveProfile() {
    setProfileBusy(true);
    setProfileNotice("");
    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setProfileNotice(data.error || "Could not save your profile.");
        return;
      }
      await updateSession?.({ name: data.name });
      setProfileNotice("Profile saved.");
    } finally {
      setProfileBusy(false);
    }
  }

  async function loadAdminUsers(token: string) {
    setAdminUsersLoading(true);
    setAdminUsersError("");
    try {
      const response = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAdminUsersError(data.error || "Could not load users.");
        return;
      }
      setAdminUsers(data.users || []);
    } finally {
      setAdminUsersLoading(false);
    }
  }

  async function deleteAdminUser(userId: string, email: string | null) {
    if (!adminToken || !window.confirm(`Delete ${email || "this user"} and all of their saved chats?`)) return;
    setAdminUsersError("");
    const response = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ userId }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setAdminUsersError(data.error || "Could not delete that user.");
      return;
    }
    await loadAdminUsers(adminToken);
  }

  async function deleteAccount() {
    if (deleteConfirmation !== "DELETE") {
      setAccountError("Type DELETE exactly to confirm.");
      return;
    }

    setAccountError("");
    setAccountBusy(true);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAccountError(data.error || "Could not delete your account.");
        return;
      }
      await signOut({ callbackUrl: "/" });
    } finally {
      setAccountBusy(false);
    }
  }

  async function activateAdminMode() {
    setAdminError("");
    setAdminBusy(true);
    try {
      const response = await fetch("/api/admin/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: adminCode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAdminError(data.error || "Could not activate admin mode.");
        return;
      }
      if (!data.token) {
        setAdminError("The server did not return an admin session token.");
        return;
      }
      setAdminToken(data.token);
      setAdminMode(true);
      setAdminCode("");
      await loadAdminUsers(data.token);
      setShowAdminAnimation(true);
      window.setTimeout(() => setShowAdminAnimation(false), 2400);
    } finally {
      setAdminBusy(false);
    }
  }

  if (!session && !guestMode) {
    return <main style={styles.center}>
      <section style={styles.login}>
        <div style={styles.logo}>✦</div>
        <h1 style={styles.title}>AI.com</h1>
        <p style={styles.muted}>Your private, persistent AI workspace.</p>
        {authNotice && <div style={styles.notice}>{authNotice}</div>}
        {authError && <div style={styles.error}>{authError}</div>}
        {authMode === "signup" && <input value={authName} onChange={(event) => setAuthName(event.target.value)} placeholder="Name (optional)" style={styles.authInput} autoComplete="name" />}
        <input value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="Email" type="email" required style={styles.authInput} autoComplete="email" />
        <input value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="Password" type="password" required minLength={8} style={styles.authInput} autoComplete={authMode === "signup" ? "new-password" : "current-password"} />
        {authMode === "signup" && <p style={styles.authHint}>Use at least 8 characters.</p>}
        <button type="button" style={styles.primary} disabled={authBusy} onClick={() => void submitEmailAuth()}>{authBusy ? <BusyLabel label="Please wait…" /> : authMode === "signup" ? "Create account with email" : "Continue with email"}</button>
        <button type="button" style={styles.textButton} onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setAuthError(""); setAuthNotice(""); }}>{authMode === "signin" ? "Create a new account" : "I already have an account"}</button>
        <div style={styles.authDivider}>or continue with</div>
        <button style={styles.primary} disabled={githubBusy} onClick={() => void startSignIn("github")}>{githubBusy ? <BusyLabel label="Opening GitHub…" /> : "Continue with GitHub"}</button>
        <button style={styles.guestButton} onClick={() => setShowGuestWarning(true)}>Continue without signing in</button>
        {showGuestWarning && <div style={styles.warning}>
          <strong style={styles.warningTitle}>Use AI.com as a guest?</strong>
          <p>Your chats and settings will not be saved. Sign in if you want your conversation history available later.</p>
          <div style={styles.warningActions}>
            <button style={styles.primary} onClick={continueAsGuest}>Continue as guest</button>
            <button style={styles.cancel} onClick={() => setShowGuestWarning(false)}>Cancel</button>
          </div>
        </div>}
      </section>
      {showSignInIntro && <SignInIntro />}
    </main>;
  }

  return <main style={{ ...styles.shell, "--accent": accentColor === "rainbow" ? "#8d7bff" : accentColor } as CSSProperties} data-focus-mode={focusMode ? "true" : undefined} data-theme={theme} data-accent={accentColor}>
    <aside className="app-sidebar" style={styles.sidebar}>
      <div className="brand-mark" tabIndex={0} role="img" aria-label="AI.com">
        <svg className="brand-spiral" viewBox="0 0 40 40" aria-hidden="true">
          <defs>
            <linearGradient id="brand-rainbow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff4d6d" />
              <stop offset="18%" stopColor="#ff9f1c" />
              <stop offset="36%" stopColor="#ffe66d" />
              <stop offset="54%" stopColor="#43e6a5" />
              <stop offset="72%" stopColor="#39baf7" />
              <stop offset="88%" stopColor="#8d7bff" />
              <stop offset="100%" stopColor="#ff4fd8" />
            </linearGradient>
          </defs>
          <path className="brand-spiral-path" pathLength="1" d="M20 4C10 4 4 10 4 20s7 16 17 16 15-6 15-15S31 8 23 8 10 13 10 20s4 10 10 10 9-4 9-9-3-7-7-7-7 3-7 7 2 5 5 5" />
        </svg>
        <span className="brand-name">AI.com</span>
      </div>
      {guestMode && <div style={styles.guestBadge}>Guest mode · not saved</div>}
      <button className="accent-action" style={styles.newChat} onClick={() => void newChat()}>＋ New chat</button>
      <div style={styles.workspacePanel}><div style={styles.workspaceHeader}><strong>Projects</strong><button style={styles.workspaceAdd} onClick={createWorkspace} aria-label="Create project">＋</button></div><select value={activeWorkspace} onChange={(event) => setActiveWorkspace(event.target.value)} style={styles.workspaceSelect} aria-label="Choose project">{workspaces.map((workspace) => <option key={workspace} value={workspace}>{workspace}</option>)}</select>{activeWorkspace !== "General" && <button style={styles.workspaceDelete} onClick={deleteWorkspace}>Delete project</button>}</div>
      {!guestMode && <div style={{ ...styles.library, ...(isDraggingFile ? styles.libraryDragging : {}) }} onDragOver={(event) => { event.preventDefault(); setIsDraggingFile(true); }} onDragLeave={() => setIsDraggingFile(false)} onDrop={handleDocumentDrop}>
        <div style={styles.libraryHeader}><strong>Documents</strong><span style={styles.libraryCount}>{documents.length}</span></div>
        <p style={styles.libraryHint}>Select documents to give them to AI.com as reference material.</p>
        <input ref={fileInputRef} type="file" accept=".txt,.md,.markdown,.csv,.json,.log,.html,.htm,.xml,.yaml,.yml,text/*" multiple style={{ display: "none" }} onChange={(event) => { const files = Array.from(event.target.files || []); if (files.length) void uploadDocuments(files); event.target.value = ""; }} />
        <button style={styles.uploadButton} disabled={documentsBusy} onClick={() => fileInputRef.current?.click()}>{documentsBusy ? <BusyLabel kind="sync" label="Uploading…" /> : "＋ Upload document"}</button>
        <input ref={chatImportInputRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importChatFile(file); event.target.value = ""; }} />
        {isDraggingFile && <p style={styles.dropNotice}>Drop a text document here to upload it</p>}
        {documentNotice && <p style={styles.documentNotice}>{documentNotice}</p>}
        {documents.length > 0 && <div style={styles.documentActions}><button style={styles.documentAction} onClick={toggleAllDocuments}>{selectedDocumentIds.length === documents.length ? "Clear selection" : "Select all"}</button><span>{selectedDocumentIds.length ? `${selectedDocumentIds.length} selected` : ""}</span><button style={styles.bulkDeleteButton} disabled={!selectedDocumentIds.length || documentsBusy} onClick={() => void deleteSelectedDocuments()}>Remove selected</button></div>}
        {documents.map((document) => <div key={document.id} style={styles.documentRow}>
          <label style={styles.documentLabel}><input type="checkbox" checked={selectedDocumentIds.includes(document.id)} onChange={() => toggleDocument(document.id)} /><span title={document.name}>{document.name}</span></label>
          <button style={styles.documentRemove} disabled={deletingDocumentId === document.id} onClick={() => void deleteDocument(document.id)} aria-label={`Remove ${document.name}`}>{deletingDocumentId === document.id ? <span className="button-spinner" aria-hidden="true" /> : "×"}</button>
        </div>)}
        {!documents.length && <p style={styles.libraryEmpty}>No documents uploaded yet.</p>}
      </div>}
      <div style={styles.chatFilterRow}><input value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} placeholder={showArchived ? "Search archived chats" : "Search chats"} style={styles.chatSearch} aria-label="Search chats" /><button style={styles.archiveToggle} onClick={() => { setShowArchived((previous) => !previous); setChatMenuId(""); }}>{showArchived ? "Active" : "Archived"}</button></div>
      <label style={styles.sortLabel}>Sort<select value={chatSort} onChange={(event) => setChatSort(event.target.value as "recent" | "title" | "oldest")} style={styles.sortSelect}><option value="recent">Recent</option><option value="title">Title</option><option value="oldest">Oldest</option></select></label>
      <button style={styles.exportAllButton} onClick={exportAllChats} disabled={!chats.length}>Export all chats</button>
      {!guestMode && <button style={styles.exportAllButton} onClick={() => chatImportInputRef.current?.click()} disabled={importBusy}>{importBusy ? <BusyLabel kind="sync" label="Importing chats…" /> : "Import chats"}</button>}
      <div style={styles.bulkChatBar}><button style={styles.documentAction} onClick={() => { setSelectChatsMode((previous) => !previous); setSelectedChatIds([]); }}>{selectChatsMode ? "Cancel selection" : "Select chats"}</button>{selectChatsMode && <><span>{selectedChatIds.length} selected</span><select value={bulkMoveWorkspace} onChange={(event) => setBulkMoveWorkspace(event.target.value)} style={styles.bulkMoveSelect} aria-label="Move selected chats to project">{workspaces.map((workspace) => <option key={workspace} value={workspace}>{workspace}</option>)}</select><button style={styles.documentAction} disabled={!selectedChatIds.length} onClick={bulkMoveChats}>Move</button><button style={styles.documentAction} disabled={!selectedChatIds.length} onClick={() => void bulkArchiveChats()}>{showArchived ? "Restore" : "Archive"}</button><button style={styles.bulkDeleteButton} disabled={!selectedChatIds.length} onClick={() => void bulkDeleteChats()}>Delete</button></>}</div>
      <div style={styles.chatList}>{visibleChats.map((chat) => <div key={chat.id} style={styles.chatRow}>
        {selectChatsMode && <input type="checkbox" checked={selectedChatIds.includes(chat.id)} onChange={() => toggleChatSelection(chat.id)} aria-label={`Select ${chat.title}`} />}        <button onClick={() => { setActiveChat(chat.id); setChatMenuId(""); }} style={{ ...styles.chatItem, ...(chat.id === activeChat ? styles.selected : {}) }}><span style={styles.chatTitle}>{chat.pinned ? "★ " : ""}{chat.title}</span></button>
        <button style={styles.chatMenuButton} onClick={() => setChatMenuId(chatMenuId === chat.id ? "" : chat.id)} aria-label={`Options for ${chat.title}`}>⋯</button>
        {chatMenuId === chat.id && <div style={styles.chatMenu}>{renameChatId === chat.id ? <>
          <input value={renameChatTitle} onChange={(event) => setRenameChatTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void renameChat(chat.id); if (event.key === "Escape") setRenameChatId(""); }} placeholder="Chat name" style={styles.chatRenameInput} autoFocus maxLength={80} />
          <div style={styles.chatMenuActions}><button style={styles.chatSaveButton} onClick={() => void renameChat(chat.id)}>Save</button><button style={styles.chatCancelButton} onClick={() => setRenameChatId("")}>Cancel</button></div>
        </> : <><button style={styles.chatRenameButton} onClick={() => void togglePinChat(chat.id)}>{chat.pinned ? "Unpin chat" : "Pin chat"}</button><button style={styles.chatRenameButton} onClick={() => beginRenameChat(chat)}>Rename chat</button><label style={styles.chatMoveLabel}>Move to<select value={chatWorkspaces[chat.id] || "General"} onChange={(event) => moveChatToWorkspace(chat.id, event.target.value)} style={styles.chatMoveSelect} aria-label={`Move ${chat.title} to project`}>{workspaces.map((workspace) => <option key={workspace} value={workspace}>{workspace}</option>)}</select></label><button style={styles.chatRenameButton} onClick={() => void toggleArchiveChat(chat.id)}>{chat.archived ? "Restore chat" : "Archive chat"}</button><button style={styles.chatRenameButton} onClick={() => void duplicateChat(chat.id)}>Duplicate chat</button><button style={styles.chatDeleteButton} onClick={() => void deleteChat(chat.id)}>Delete chat</button></>}</div>}
      </div>)}{!visibleChats.length && <p style={styles.chatSearchEmpty}>{chats.length ? `No ${showArchived ? "archived " : "active "}chats match your search.` : "No chats yet."}</p>}</div>
      {!guestMode && <button style={styles.logout} onClick={() => { setShowSettings(true); setShowDeleteConfirm(false); setDeleteConfirmation(""); setAccountError(""); }}>Settings</button>}
      {guestMode ? <button style={styles.logout} onClick={() => { setGuestMode(false); setChats([]); setActiveChat(""); }}>Exit guest mode</button> : <button style={styles.logout} onClick={() => void signOut({ callbackUrl: "/" })}>Log out</button>}
    </aside>
    <section className="app-main" style={styles.main}>
      <header style={styles.header}><div><strong>AI.com</strong><div style={styles.mutedSmall}>{guestMode ? "Guest mode · chats are not saved" : session?.user?.email}</div></div><div className="header-controls-with-status" style={styles.headerControls}><button style={styles.exportButton} onClick={exportCurrentChat} disabled={!current}>Export MD</button><button style={styles.exportButton} onClick={exportCurrentChatJson} disabled={!current}>Export JSON</button><label style={styles.modelLabel}>Ollama model<select aria-label="Choose an Ollama model" value={selectedModel} onChange={(event) => void selectModel(event.target.value)} disabled={!models.length || modelBusy || loading} style={styles.modelSelect}><option value="">No model found</option>{models.map((model) => <option key={model} value={model}>{model}</option>)}</select></label><button style={styles.modelRefresh} onClick={() => void loadModels()} disabled={modelBusy || loading} aria-label="Refresh Ollama models" title="Refresh Ollama models">{modelBusy ? <span className="button-spinner" aria-hidden="true" /> : "↻"}</button>{modelBusy ? <span className="model-loading-status"><ActivityIndicator kind="thinking" label={modelStatus || "Loading model"} /></span> : <span style={styles.status}>{modelStatus || "● Ready"}</span>}</div></header>
      <div style={styles.chatMetaBar}><div style={styles.chatMetaInfo}><strong>{current?.title || "No active chat"}</strong><span>{currentStats.messages} messages · {currentStats.words} words · {currentStats.responses} responses · ~{currentStats.readingMinutes} min read</span></div><div style={styles.chatMetaActions}><button style={styles.metaButton} onClick={() => { setShowMessageSearch((previous) => !previous); setMessageSearch(""); }}>⌕ Find</button><button style={styles.metaButton} onClick={() => setFocusMode((previous) => !previous)}>{focusMode ? "Exit focus" : "Focus"}</button><button style={styles.metaButton} onClick={() => { setShowCommandPalette(true); setCommandQuery(""); }}>⌘ Commands</button></div></div>{showMessageSearch && <div style={styles.messageSearchBar}><input id="message-search" value={messageSearch} onChange={(event) => setMessageSearch(event.target.value)} placeholder="Find in this chat…" style={styles.messageSearchInput} autoFocus /><span style={styles.searchCount}>{messageSearch.trim() ? visibleMessages.length + " match" + (visibleMessages.length === 1 ? "" : "es") : "Type to search"}</span><button style={styles.metaButton} onClick={() => { setShowMessageSearch(false); setMessageSearch(""); }}>Close</button></div>}<div style={styles.messages}>{current && current.messages.length === 0 && <div style={styles.quickPrompts}><p style={styles.quickPromptTitle}>Try a quick start</p><div style={styles.quickPromptList}><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Explain this topic in simple terms: ")}>Explain simply</button><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Help me brainstorm ideas for: ")}>Brainstorm ideas</button><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Make a short plan for: ")}>Make a plan</button><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Summarize this clearly: ")}>Summarize</button><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Improve this writing while keeping my meaning: ")}>Improve writing</button><button style={styles.quickPrompt} onClick={() => useQuickPrompt("Review this code and point out bugs: ")}>Review code</button></div></div>}{current ? visibleMessages.map((message, index) => { const messageKey = `${current.id}-${index}`; return <div key={index} style={{ ...styles.bubble, alignSelf: message.role === "user" ? "flex-end" : "flex-start", background: message.role === "user" ? "#4f46e5" : "#1b1e27" }}><div style={styles.messageHeader}><div style={styles.role}>{message.role === "user" ? "You" : "AI.com"}</div>{message.role === "assistant" && message.content ? <div style={styles.messageActions}><button style={styles.copyButton} onClick={() => void copyMessage(message.content, messageKey)}>{copiedMessageKey === messageKey ? "Copied" : "Copy"}</button><button style={styles.copyButton} onClick={() => toggleReadAloud(message.content, messageKey)}>{speakingMessageKey === messageKey ? "Stop voice" : "Read aloud"}</button><button style={{ ...styles.copyButton, ...(messageFeedback[messageKey] === "up" ? styles.feedbackActive : {}) }} onClick={() => toggleMessageFeedback(messageKey, "up")} aria-label="Mark response helpful">👍</button><button style={{ ...styles.copyButton, ...(messageFeedback[messageKey] === "down" ? styles.feedbackActive : {}) }} onClick={() => toggleMessageFeedback(messageKey, "down")} aria-label="Mark response unhelpful">👎</button>{index === current.messages.length - 1 && !loading && <button style={styles.copyButton} onClick={() => void regenerateResponse()}>Regenerate</button>}</div> : message.role === "user" && message.content ? <div style={styles.messageActions}><button style={styles.copyButton} onClick={() => useQuickPrompt(message.content)}>Use again</button><button style={styles.copyButton} onClick={() => void branchFromMessage(message)}>Branch here</button></div> : null}</div><div className="markdown">{message.content ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown> : loading ? <ActivityIndicator kind="thinking" label="Thinking" /> : null}</div></div>; }) : <div style={styles.empty}><h2>Start a new conversation</h2><p style={styles.muted}>{guestMode ? "This guest conversation will disappear when you leave." : "Create a chat, ask a question, and your history will stay linked to your account."}</p><button style={styles.primary} onClick={() => void newChat()}>＋ New chat</button></div>}<div ref={bottomRef} /></div>
      {editingMessageIndex !== null && <div style={styles.editPanel}>
        <div style={styles.editPanelHeader}><strong>Edit prompt</strong><button style={styles.closeButton} onClick={cancelEditMessage} aria-label="Cancel editing">×</button></div>
        <textarea value={editingMessageText} onChange={(event) => setEditingMessageText(event.target.value)} rows={4} maxLength={12000} style={styles.editTextarea} autoFocus />
        <div style={styles.editActions}><span style={styles.mutedSmall}>The messages after this prompt will be replaced.</span><button style={styles.cancel} onClick={cancelEditMessage}>Cancel</button><button style={styles.primarySmall} onClick={() => void saveEditedMessage()} disabled={!editingMessageText.trim() || loading}>{loading ? <BusyLabel label="Retrying…" /> : "Save & retry"}</button></div>
      </div>}
      {error && <div style={styles.error}>{error}</div>}
      {toolMode && <div style={styles.toolPanel}>
        <div style={styles.toolPanelHeader}><strong>{toolMode === "search" ? "Search the web" : "Create an image"}</strong><button style={styles.closeButton} onClick={() => setToolMode("")} aria-label="Close tool">×</button></div>
        <p style={styles.toolHelp}>{toolMode === "search" ? "Search results come from the web. Check sources before relying on them." : "Describe the image you want. Images are created through a free volunteer service and may take a little while."}</p>
        <div style={styles.toolInputRow}><input value={toolQuery} onChange={(event) => setToolQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void (toolMode === "search" ? runWebSearch() : createImage()); }} placeholder={toolMode === "search" ? "Search for something…" : "A cozy cabin under the northern lights…"} style={styles.toolInput} maxLength={toolMode === "search" ? 200 : 800} /><button style={styles.toolAction} disabled={toolBusy || !toolQuery.trim()} onClick={() => void (toolMode === "search" ? runWebSearch() : createImage())}>{toolBusy ? <BusyLabel kind={toolMode === "image" ? "image" : "sync"} label={toolMode === "image" ? "Creating…" : "Searching…"} /> : toolMode === "search" ? "Search" : "Generate"}</button></div>
        {toolMode === "image" && toolBusy && <div className="image-generation-stage" role="status" aria-live="polite"><div className="image-generation-orb" aria-hidden="true"><span /></div><ActivityIndicator kind="image" label="Creating your image" large /></div>}
        {toolNotice && <p style={styles.toolNotice}>{toolNotice}</p>}
        {toolMode === "search" && searchResults.length > 0 && <div style={styles.searchResults}>{searchResults.map((result) => <article key={result.url} style={styles.searchResult}><a href={result.url} target="_blank" rel="noreferrer" style={styles.searchResultTitle}>{result.title}</a><p style={styles.searchResultUrl}>{result.url}</p>{result.snippet && <p style={styles.searchResultSnippet}>{result.snippet}</p>}</article>)}</div>}
        {toolMode === "image" && generatedImage && <div style={styles.imageResult}><img src={generatedImage} alt={toolQuery} style={styles.generatedImage} /><a href={generatedImage} download="ai-com-image.jpg" style={styles.downloadImage}>Download image</a></div>}
      </div>}
      <div style={styles.composer}>
        <div style={styles.composerMain}>
          <textarea
            ref={composerRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void sendMessage();
              }
            }}
            placeholder={current ? "Message AI.com…" : "Create a chat first"}
            aria-label="Message AI.com"
            disabled={!current || loading}
            rows={1}
            maxLength={12_000}
            style={{ ...styles.input, minHeight: 48, maxHeight: 180, overflowY: "auto", resize: "none" }}
          />
          {selectedDocumentIds.length > 0 && <span style={styles.selectedDocuments}>{selectedDocumentIds.length} document{selectedDocumentIds.length === 1 ? "" : "s"} selected</span>}
          {input.trim() && activeChat && <span style={styles.draftHint}>Draft saved <button style={styles.clearDraftButton} onClick={() => setInput("")}>Clear</button></span>}
          <div style={styles.composerTools}>
            <button style={{ ...styles.toolButton, ...(toolMode === "search" ? styles.toolButtonActive : {}) }} onClick={() => openTool("search")} disabled={!current}>⌕ Web</button>
            <button style={{ ...styles.toolButton, ...(toolMode === "image" ? styles.toolButtonActive : {}) }} onClick={() => openTool("image")} disabled={!current}>✦ Image</button>
            <button style={styles.toolButton} onClick={beginEditLastPrompt} disabled={!current || loading || !current.messages.some((message) => message.role === "user")}>Edit last prompt</button>
            <span style={styles.shortcutHint}>Enter sends · Shift+Enter for a new line · Ctrl/⌘ K: commands · Shift+N: new chat</span>
          </div>
        </div>
        <button onClick={toggleVoiceInput} disabled={!current || loading} style={{ ...styles.voiceButton, ...(listening ? styles.voiceActive : {}) }} aria-label={listening ? "Stop voice input" : "Start voice input"}>{listening ? "■" : "🎙"}</button>
        <button onClick={() => loading ? stopGenerating() : void sendMessage()} disabled={!current} style={{ ...styles.send, ...(loading ? styles.stop : {}) }}>{loading ? "Stop" : "Send"}</button>
      </div>
    </section>
    {comparisonResults.length > 0 && <div style={styles.comparisonPanel}><div style={styles.toolPanelHeader}><strong>Model comparison</strong><button style={styles.closeButton} onClick={() => setComparisonResults([])} aria-label="Close model comparison">×</button></div><p style={styles.toolHelp}>The same prompt was sent to several installed Ollama models.</p><div style={styles.comparisonGrid}>{comparisonResults.map((result) => <article key={result.model} style={styles.comparisonCard}><strong>{result.model}</strong>{result.error ? <p style={styles.error}>{result.error}</p> : <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{result.answer}</ReactMarkdown></div>}</article>)}</div></div>}
    {!isOnline && <div style={styles.offlineBanner} role="status">Offline mode: drafts and downloaded app features remain available, but sign-in, Ollama, and cloud saves need a connection.</div>}
    {showStats && <div style={styles.overlay} role="presentation" onClick={() => setShowStats(false)}><section style={styles.statsCard} role="dialog" aria-modal="true" aria-labelledby="stats-title" onClick={(event) => event.stopPropagation()}><div style={styles.settingsHeader}><h2 id="stats-title" style={styles.settingsTitle}>Usage statistics</h2><button style={styles.closeButton} onClick={() => setShowStats(false)} aria-label="Close usage statistics">×</button></div><div style={styles.statsGrid}><div><strong>{chats.length}</strong><span>Chats</span></div><div><strong>{chats.reduce((total, chat) => total + chat.messages.length, 0)}</strong><span>Messages</span></div><div><strong>{chats.reduce((total, chat) => total + chat.messages.reduce((count, message) => count + message.content.trim().split(/\s+/).filter(Boolean).length, 0), 0)}</strong><span>Words</span></div><div><strong>{documents.length}</strong><span>Documents</span></div></div><p style={styles.preferencesHelp}>These totals are calculated from the conversations currently loaded in this browser.</p></section></div>}
    {showSettings && <div style={styles.overlay} role="presentation" onClick={() => setShowSettings(false)}>
      <section style={styles.settings} role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(event) => event.stopPropagation()}>
        <div style={styles.settingsHeader}><h2 id="settings-title" style={styles.settingsTitle}>Settings</h2><button style={styles.closeButton} onClick={() => setShowSettings(false)} aria-label="Close settings">×</button></div>
        <p style={styles.mutedSmall}>Signed in as</p>
        <p style={styles.accountEmail}>{session?.user?.email}</p>
        <div style={styles.profileZone}>
          <h3 style={styles.profileTitle}>Profile</h3>
          <input value={profileName} onChange={(event) => { setProfileName(event.target.value); setProfileNotice(""); }} placeholder="Display name" style={styles.authInput} autoComplete="name" />
          <button style={styles.profileButton} disabled={profileBusy} onClick={() => void saveProfile()}>{profileBusy ? <BusyLabel label="Saving…" /> : "Save profile"}</button>
          {profileNotice && <p style={styles.profileNotice}>{profileNotice}</p>}
        </div>
        <div style={styles.aiPreferencesZone}>
          <h3 style={styles.profileTitle}>AI preferences</h3>
          <p style={styles.preferencesHelp}>These preferences stay in this browser and are included with your next messages.</p>
          <textarea value={customInstructions} onChange={(event) => { setCustomInstructions(event.target.value); setPreferencesNotice(""); }} placeholder="Example: Be concise, explain new words, and use simple steps." rows={4} maxLength={2000} style={styles.preferencesTextarea} />
          <label style={styles.temperatureLabel}>Response mode</label>
          <div style={styles.modeRow}>{(["focused", "balanced", "creative"] as const).map((mode) => <button key={mode} style={{ ...styles.modeButton, ...(aiMode === mode ? styles.modeButtonActive : {}) }} onClick={() => chooseAiMode(mode)}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}</div>
          <label style={styles.temperatureLabel}>Creativity <span>{temperature.toFixed(1)}</span></label>
          <input type="range" min="0" max="1.5" step="0.1" value={temperature} onChange={(event) => { setTemperature(Number(event.target.value)); setPreferencesNotice(""); }} style={styles.temperatureSlider} />
          <p style={styles.preferencesHelp}>Lower is more focused. Higher is more varied.</p>
          <label style={styles.temperatureLabel}>Read aloud voice</label>
          <select value={selectedVoiceName} onChange={(event) => { setSelectedVoiceName(event.target.value); setPreferencesNotice(""); }} style={styles.voiceSelect}>
            <option value="">Browser default</option>
            {voices.map((voice) => <option key={`${voice.name}-${voice.lang}`} value={voice.name}>{voice.name} ({voice.lang})</option>)}
          </select>
          <p style={styles.preferencesHelp}>{voices.length ? "Choose a voice installed in your browser or operating system." : "No voice list is available yet. The browser default will be used."}</p>
          <button style={styles.profileButton} onClick={saveAiPreferences}>Save AI preferences</button>
          {preferencesNotice && <p style={styles.profileNotice}>{preferencesNotice}</p>}
        </div>
        <div style={styles.aiPreferencesZone}>
          <h3 style={styles.profileTitle}>Saved prompts</h3>
          <p style={styles.preferencesHelp}>Create reusable prompt templates for this account on this browser. They also appear in the command palette.</p>
          <input value={savedPromptName} onChange={(event) => { setSavedPromptName(event.target.value); setSavedPromptError(""); }} placeholder="Template name" maxLength={60} style={styles.authInput} />
          <textarea value={savedPromptText} onChange={(event) => { setSavedPromptText(event.target.value); setSavedPromptError(""); }} placeholder="Write the prompt you want to reuse…" rows={3} maxLength={4000} style={styles.preferencesTextarea} />
          {savedPromptError && <p style={styles.toolNotice}>{savedPromptError}</p>}
          <button style={styles.profileButton} disabled={!savedPromptName.trim() || !savedPromptText.trim() || (!editingSavedPromptId && scopedSavedPrompts.length >= 50)} onClick={addSavedPrompt}>{editingSavedPromptId ? "Update prompt template" : "Save prompt template"}</button>
          {editingSavedPromptId && <button style={styles.secondaryButton} onClick={cancelSavedPromptEdit}>Cancel edit</button>}
          {scopedSavedPrompts.length > 0
            ? <div style={styles.modelCatalog}>{scopedSavedPrompts.map((prompt) => <div key={prompt.id} style={styles.modelCatalogRow}>
              <div style={styles.modelCatalogInfo}><strong>{prompt.name}</strong><span>{prompt.prompt.replace(/\s+/g, " ").slice(0, 100)}</span></div>
              <div style={styles.savedPromptActions}>
                <button style={styles.modelDownloadButton} onClick={() => useSavedPrompt(prompt)}>Use</button>
                <button style={styles.modelDownloadButton} onClick={() => editSavedPrompt(prompt)}>Edit</button>
                <button style={styles.savedPromptDelete} onClick={() => deleteSavedPrompt(prompt.id)} aria-label={`Delete ${prompt.name}`}>Delete</button>
              </div>
            </div>)}</div>
            : <p style={styles.preferencesHelp}>No saved prompts yet.</p>}
        </div>
        <div style={styles.appearanceZone}>
          <h3 style={styles.profileTitle}>Workspace</h3>
          <label style={styles.temperatureLabel}>Appearance<select value={theme} onChange={(event) => setTheme(event.target.value as "dark" | "light")} style={styles.voiceSelect}><option value="dark">Dark</option><option value="light">Light</option></select></label>
          <label style={styles.temperatureLabel}>Accent color<select value={accentColor} onChange={(event) => setAccentColor(event.target.value)} style={styles.voiceSelect}>{ACCENT_COLORS.map((color) => <option key={color.value} value={color.value}>{color.label}</option>)}</select></label>
          <p style={styles.preferencesHelp}>Ollama: {modelStatus || "Connected"} · {models.length} model{models.length === 1 ? "" : "s"}{modelLastSyncedAt ? ` · refreshed ${modelLastSyncedAt}` : ""}</p>
          <h4 style={styles.modelCatalogTitle}>Free local models</h4>
          <p style={styles.preferencesHelp}>These run on your computer through Ollama and do not need an API key. Downloads use disk space only when you choose one.</p>
          <div style={styles.modelCatalog}>
            {LOCAL_MODEL_CATALOG.map((item) => {
              const installed = models.includes(item.model);
              const downloading = modelDownloadBusy === item.model;
              return <div key={item.model} style={styles.modelCatalogRow}>
                <div style={styles.modelCatalogInfo}><strong>{item.label}</strong><span>{item.description} · {item.size}</span></div>
                <button style={styles.modelDownloadButton} disabled={installed || Boolean(modelDownloadBusy) || modelBusy || loading} onClick={() => void downloadRecommendedModel(item.model)}>
                  {downloading ? <BusyLabel label="Downloading…" /> : installed ? "Installed" : "Download"}
                </button>
              </div>;
            })}
          </div>
          {modelDownloadNotice && <p style={styles.profileNotice}>{modelDownloadNotice}</p>}
          <label style={styles.toggleRow}><input type="checkbox" checked={focusMode} onChange={(event) => setFocusMode(event.target.checked)} /><span><strong>Focus mode</strong><small>Hide the sidebar while you work. Your setting is saved in this browser.</small></span></label>
          <button style={styles.profileButton} onClick={() => { setShowCommandPalette(true); setCommandQuery(""); }}>Open command palette</button>
          <button style={styles.secondaryButton} onClick={resetLocalPreferences}>Reset local preferences</button>
        </div>
        <div style={styles.adminZone}>
          <h3 style={styles.adminTitle}>Admin mode</h3>
          {adminMode ? <>
            <p style={styles.adminActive}>Admin mode is active for this session.</p>
            <div style={styles.adminUsersBox}>
              <strong style={styles.adminUsersTitle}>Users</strong>
              <p style={styles.adminText}>Passwords are never viewable. Email accounts are shown as “Email/password.”</p>
              {adminUsersLoading && <p style={styles.adminText}><ActivityIndicator kind="sync" label="Syncing users" /></p>}
              {adminUsersError && <div style={styles.error}>{adminUsersError}</div>}
              {!adminUsersLoading && adminUsers.length === 0 && <p style={styles.adminText}>No users found.</p>}
              {adminUsers.map((user) => <div key={user.id} style={styles.adminUserRow}>
                <div style={styles.adminUserDetails}><strong>{user.email || "No email"}</strong><span>{user.name || "No display name"} · {user.hasPassword ? "Email/password" : user.providers.join(", ") || "Other sign-in"} · {user.chatCount} chat{user.chatCount === 1 ? "" : "s"}</span><small>Joined {new Date(user.createdAt).toLocaleDateString()}</small></div>
                {user.email === session?.user?.email ? <span style={styles.currentUserLabel}>You</span> : <button style={styles.adminDeleteButton} onClick={() => void deleteAdminUser(user.id, user.email)}>Delete</button>}
              </div>)}
            </div>
          </> : <>
            <p style={styles.adminText}>Enter the server-only activation code to enable admin mode for this session.</p>
            <input value={adminCode} onChange={(event) => setAdminCode(event.target.value)} placeholder="Activation code" type="password" style={styles.authInput} autoComplete="off" />
            {adminError && <div style={styles.error}>{adminError}</div>}
            <button style={styles.adminButton} disabled={adminBusy} onClick={() => void activateAdminMode()}>{adminBusy ? <BusyLabel label="Activating…" /> : "Activate admin mode"}</button>
          </>}
        </div>
        <div style={styles.dangerZone}>
          <h3 style={styles.dangerTitle}>Delete account</h3>
          <p style={styles.dangerText}>This permanently deletes your account, saved chats, and messages. This cannot be undone.</p>
          {!showDeleteConfirm ? <button style={styles.dangerButton} onClick={() => { setShowDeleteConfirm(true); setAccountError(""); }}>Delete account</button> : <div>
            <p style={styles.dangerText}>Type <strong>DELETE</strong> below to confirm.</p>
            <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} placeholder="DELETE" style={styles.authInput} autoComplete="off" />
            {accountError && <div style={styles.error}>{accountError}</div>}
            <div style={styles.warningActions}><button style={styles.dangerButton} disabled={accountBusy} onClick={() => void deleteAccount()}>{accountBusy ? <BusyLabel label="Deleting…" /> : "Permanently delete"}</button><button style={styles.cancel} onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmation(""); }}>Cancel</button></div>
          </div>}
        </div>
      </section>
    </div>}
    {showCommandPalette && <div style={styles.commandOverlay} role="presentation" onClick={closeCommandPalette}>
      <section style={styles.commandPalette} role="dialog" aria-modal="true" aria-label="Command palette" onClick={(event) => event.stopPropagation()}>
        <div style={styles.commandHeader}><strong>Command palette</strong><span style={styles.commandHint}>Esc to close</span></div>
        <input value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Search actions and prompt templates…" style={styles.commandInput} autoFocus />
        <div style={styles.commandList}>{commandItems.map((command) => <button key={command.action} className="commandItem" style={styles.commandItem} onClick={() => runCommand(command)}><span><strong>{command.label}</strong><small>{command.description}</small></span><span style={styles.commandArrow}>↵</span></button>)}{!commandItems.length && <p style={styles.commandEmpty}>No matching commands.</p>}</div>
      </section>
    </div>}
    {showAdminAnimation && <div style={styles.adminAnimation} role="status">
      <div style={styles.adminAnimationCard}><div style={styles.adminCheck}>✓</div><h2 style={styles.adminAnimationTitle}>Admin mode activated</h2><p style={styles.adminAnimationText}>Active for this session only.</p></div>
    </div>}
    {showSignInIntro && <SignInIntro />}
  </main>;
}

const styles: Record<string, CSSProperties> = {
  shell: { display: "flex", minHeight: "100vh" },
  sidebar: { width: 280, padding: 18, background: "#101219", borderRight: "1px solid #262a35", display: "flex", flexDirection: "column", gap: 14 },
  brand: { fontSize: 20, fontWeight: 700, padding: "6px 4px 18px" },
  logo: { width: 58, height: 58, borderRadius: 18, background: "var(--accent)", display: "grid", placeItems: "center", fontSize: 28, marginBottom: 16 },
  logoSmall: { color: "#8d87ff", marginRight: 8 },
  newChat: { border: 0, borderRadius: 10, padding: 12, color: "white", background: "var(--accent)", fontWeight: 700 },
  workspacePanel: { border: "1px solid #343947", borderRadius: 10, padding: 10, background: "#151821" },
  workspaceHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", color: "#d9dce6", fontSize: 12, marginBottom: 7 },
  workspaceAdd: { border: "1px solid #4b4f61", borderRadius: 6, padding: "1px 6px", background: "transparent", color: "#bdb8ff", fontSize: 15 },
  workspaceSelect: { width: "100%", border: "1px solid #343947", borderRadius: 7, padding: "7px 8px", background: "#0d1017", color: "white", fontSize: 12 },
  workspaceDelete: { width: "100%", border: 0, background: "transparent", color: "#ffbec9", textAlign: "left", padding: "7px 0 0", fontSize: 11 },
  library: { border: "1px solid #343947", borderRadius: 11, padding: 11, background: "#151821" },
  libraryDragging: { border: "1px solid #817aff", background: "#211e43", boxShadow: "0 0 0 2px rgba(129, 122, 255, .18)" },
  libraryHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", color: "white", fontSize: 13 },
  libraryCount: { color: "#8e93a3", fontSize: 12 },
  libraryHint: { color: "#8e93a3", fontSize: 11, lineHeight: 1.4, margin: "7px 0" },
  uploadButton: { width: "100%", border: "1px solid #4b4f61", borderRadius: 8, padding: 8, background: "#202431", color: "white", fontSize: 12 },
  documentNotice: { color: "#a8f0ce", fontSize: 11, lineHeight: 1.35, margin: "8px 0 0" },
  dropNotice: { color: "#bdb8ff", fontSize: 11, lineHeight: 1.35, margin: "8px 0 0" },
  documentRow: { display: "flex", alignItems: "center", gap: 5, marginTop: 7 },
  documentActions: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 9, color: "#8e93a3", fontSize: 11 },
  documentAction: { border: "1px solid #343947", borderRadius: 6, padding: "4px 7px", background: "transparent", color: "#c8cad3", fontSize: 11 },
  documentLabel: { display: "flex", alignItems: "center", gap: 5, minWidth: 0, flex: 1, color: "#d9dce6", fontSize: 12 },
  documentRemove: { border: 0, background: "transparent", color: "#aeb2c0", padding: "0 3px", fontSize: 16, lineHeight: 1 },
  libraryEmpty: { color: "#777d8d", fontSize: 11, margin: "9px 0 0" },
  chatList: { flex: 1, overflowY: "auto" },
  chatSearch: { width: "100%", boxSizing: "border-box", border: "1px solid #343947", borderRadius: 9, padding: "9px 10px", background: "#151821", color: "white", outline: "none" },
  chatFilterRow: { display: "flex", gap: 6, alignItems: "center" },
  archiveToggle: { flexShrink: 0, border: "1px solid #343947", borderRadius: 8, padding: "8px 8px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  sortLabel: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, color: "#8e93a3", fontSize: 11 },
  sortSelect: { border: "1px solid #343947", borderRadius: 7, padding: "5px 7px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  exportAllButton: { width: "100%", border: "1px solid #343947", borderRadius: 8, padding: "7px 9px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  chatSearchEmpty: { color: "#777d8d", fontSize: 12, textAlign: "center", margin: "12px 4px" },
  bulkChatBar: { display: "flex", alignItems: "center", gap: 6, minHeight: 28, color: "#8e93a3", fontSize: 11 },
  bulkMoveSelect: { maxWidth: 110, border: "1px solid #343947", borderRadius: 6, padding: "4px 5px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  bulkDeleteButton: { border: "1px solid #713442", borderRadius: 6, padding: "4px 7px", background: "transparent", color: "#ffbec9", fontSize: 11 },
  chatRow: { position: "relative", display: "flex", alignItems: "center", gap: 3, marginBottom: 4 },
  chatItem: { flex: 1, minWidth: 0, textAlign: "left", border: 0, color: "#d9dce6", background: "transparent", borderRadius: 9, padding: "11px 10px", marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  chatTitle: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" },
  chatMenuButton: { flexShrink: 0, border: 0, borderRadius: 8, background: "transparent", color: "#9ca2b1", padding: "7px 8px", fontSize: 18, lineHeight: 1 },
  chatMenu: { position: "absolute", top: 38, right: 3, zIndex: 3, minWidth: 120, padding: 5, border: "1px solid #3b4050", borderRadius: 9, background: "#202431", boxShadow: "0 12px 30px rgba(0,0,0,.35)" },
  chatRenameButton: { width: "100%", border: 0, borderRadius: 6, background: "transparent", color: "white", padding: "8px 10px", textAlign: "left", fontSize: 12 },
  chatMoveLabel: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 7, color: "#c8cad3", padding: "7px 10px", fontSize: 12 },
  chatMoveSelect: { maxWidth: 100, border: "1px solid #4b4f61", borderRadius: 5, padding: "4px 5px", background: "#11141c", color: "white", fontSize: 11 },
  chatDeleteButton: { width: "100%", border: 0, borderRadius: 6, background: "transparent", color: "#ffbec9", padding: "8px 10px", textAlign: "left", fontSize: 12 },
  chatRenameInput: { width: "100%", boxSizing: "border-box", border: "1px solid #555b70", borderRadius: 6, padding: "7px 8px", background: "#11141c", color: "white", fontSize: 12, outline: "none" },
  chatMenuActions: { display: "flex", gap: 5, marginTop: 5 },
  chatSaveButton: { flex: 1, border: 0, borderRadius: 6, background: "var(--accent)", color: "white", padding: "6px 5px", fontSize: 11 },
  chatCancelButton: { flex: 1, border: "1px solid #4b4f61", borderRadius: 6, background: "transparent", color: "#c8cad3", padding: "6px 5px", fontSize: 11 },
  selected: { background: "#262b3a" },
  logout: { border: "1px solid #343947", background: "transparent", color: "#c8cad3", borderRadius: 9, padding: 10 },
  guestBadge: { borderRadius: 8, padding: "8px 10px", background: "#3f3216", color: "#f6d98b", fontSize: 12 },
  main: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 28px", borderBottom: "1px solid #262a35" },
  headerControls: { display: "flex", alignItems: "center", gap: 14 },
  exportButton: { border: "1px solid #343947", borderRadius: 8, padding: "7px 10px", background: "#151821", color: "#d9dce6", fontSize: 12 },
  modelRefresh: { border: "1px solid #343947", borderRadius: 8, padding: "6px 9px", background: "#151821", color: "#d9dce6", fontSize: 16, lineHeight: 1 },
  modelLabel: { display: "flex", alignItems: "center", gap: 7, color: "#8e93a3", fontSize: 12 },
  modelSelect: { border: "1px solid #343947", borderRadius: 8, padding: "7px 9px", background: "#151821", color: "white", maxWidth: 190 },
  status: { color: "#70d6a0", fontSize: 13 },
  messages: { flex: 1, display: "flex", flexDirection: "column", gap: 14, padding: "28px min(8vw, 100px)", overflowY: "auto" },
  chatMetaBar: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 28px", borderBottom: "1px solid #1d202a", background: "#0d0f14" },
  chatMetaInfo: { display: "flex", alignItems: "center", gap: 10, minWidth: 0, color: "#c8cad3", fontSize: 12 },
  chatMetaActions: { display: "flex", alignItems: "center", gap: 6, flexShrink: 0 },
  metaButton: { border: "1px solid #343947", borderRadius: 7, padding: "5px 8px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  messageSearchBar: { display: "flex", alignItems: "center", gap: 8, padding: "8px 28px", borderBottom: "1px solid #262a35", background: "#11141c" },
  messageSearchInput: { flex: 1, minWidth: 0, border: "1px solid #383d4b", borderRadius: 7, padding: "7px 9px", background: "#0d1017", color: "white", outline: "none", fontSize: 12 },
  searchCount: { color: "#8e93a3", fontSize: 11, whiteSpace: "nowrap" },
  editPanel: { margin: "0 20px 12px", padding: 14, border: "1px solid #4b4f61", borderRadius: 12, background: "#181b27" },
  editPanelHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", color: "white", fontSize: 13, marginBottom: 8 },
  editTextarea: { width: "100%", boxSizing: "border-box", resize: "vertical", border: "1px solid #4b4f61", borderRadius: 8, padding: "9px 10px", background: "#0d1017", color: "white", outline: "none", font: "inherit", lineHeight: 1.45 },
  editActions: { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 8 },
  bubble: { maxWidth: "min(760px, 82%)", padding: "14px 16px", borderRadius: 15, lineHeight: 1.55 },
  messageHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 },
  messageActions: { display: "flex", alignItems: "center", gap: 5 },
  role: { fontSize: 11, opacity: 0.65, marginBottom: 5, fontWeight: 700, textTransform: "uppercase" },
  copyButton: { border: "1px solid #4b4f61", borderRadius: 6, padding: "4px 7px", background: "transparent", color: "#c8cad3", fontSize: 11 },
  feedbackActive: { border: "1px solid #a9a5ff", background: "#302c68", color: "white" },
  composer: { display: "flex", gap: 10, padding: 20, borderTop: "1px solid #262a35" },
  composerMain: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 },
  composerTools: { display: "flex", alignItems: "center", gap: 6, paddingLeft: 2 },
  toolButton: { border: "1px solid #343947", borderRadius: 7, padding: "4px 8px", background: "transparent", color: "#c8cad3", fontSize: 11 },
  toolButtonActive: { border: "1px solid #817aff", background: "#302c68", color: "white" },
  toolPanel: { margin: "0 20px 12px", padding: 14, border: "1px solid #343947", borderRadius: 12, background: "#151821" },
  comparisonPanel: { margin: "0 20px 12px", padding: 14, border: "1px solid #514b9a", borderRadius: 12, background: "#171629" },
  comparisonGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, maxHeight: 360, overflowY: "auto" },
  comparisonCard: { padding: 12, border: "1px solid #343947", borderRadius: 10, background: "#11141c", color: "#d9dce6", lineHeight: 1.45 },
  offlineBanner: { position: "fixed", top: 0, left: 0, right: 0, zIndex: 80, padding: "7px 14px", background: "#6b4d12", color: "#ffe9a6", textAlign: "center", fontSize: 12 },
  statsCard: { width: "min(520px, 100%)", boxSizing: "border-box", padding: 24, border: "1px solid #343947", borderRadius: 16, background: "#11141c", boxShadow: "0 20px 70px rgba(0,0,0,.45)" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, margin: "20px 0" },
  toolPanelHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", color: "white", fontSize: 14 },
  toolHelp: { color: "#8e93a3", fontSize: 12, margin: "6px 0 10px", lineHeight: 1.4 },
  toolInputRow: { display: "flex", gap: 8 },
  toolInput: { flex: 1, minWidth: 0, border: "1px solid #383d4b", borderRadius: 8, padding: "9px 10px", background: "#0d1017", color: "white", outline: "none" },
  toolAction: { border: 0, borderRadius: 8, padding: "0 14px", background: "var(--accent)", color: "white", fontWeight: 700 },
  toolNotice: { color: "#f6d98b", fontSize: 12, margin: "9px 0 0" },
  searchResults: { display: "grid", gap: 8, marginTop: 12, maxHeight: 310, overflowY: "auto" },
  searchResult: { borderTop: "1px solid #2d3240", paddingTop: 9 },
  searchResultTitle: { color: "#bdb8ff", fontWeight: 700, fontSize: 13 },
  searchResultUrl: { color: "#70d6a0", fontSize: 10, margin: "4px 0", overflowWrap: "anywhere" },
  searchResultSnippet: { color: "#c8cad3", fontSize: 12, lineHeight: 1.4, margin: 0 },
  imageResult: { marginTop: 12, display: "grid", justifyItems: "start", gap: 9 },
  generatedImage: { display: "block", width: "min(100%, 420px)", maxHeight: 420, objectFit: "contain", borderRadius: 10, border: "1px solid #343947", background: "#0d1017" },
  downloadImage: { color: "#bdb8ff", fontSize: 12 },
  selectedDocuments: { color: "#a9a5ff", fontSize: 11, paddingLeft: 4 },
  draftHint: { color: "#70d6a0", fontSize: 10, paddingLeft: 4, display: "inline-flex", alignItems: "center", gap: 5 },
  clearDraftButton: { border: 0, background: "transparent", color: "#a9a5ff", fontSize: 10, padding: 0, textDecoration: "underline" },
  shortcutHint: { color: "#777d8d", fontSize: 10, paddingLeft: 4 },
  voiceButton: { border: "1px solid #343947", borderRadius: 12, minWidth: 46, background: "#151821", color: "#d9dce6", fontSize: 17 },
  voiceActive: { border: "1px solid #e05c6f", background: "#4d1f2a", color: "#ffbec9" },
  input: { flex: 1, minWidth: 0, border: "1px solid #343947", background: "#151821", color: "white", borderRadius: 12, padding: "13px 15px", outline: "none" },
  send: { border: 0, borderRadius: 12, padding: "0 20px", background: "var(--accent)", color: "white", fontWeight: 700 },
  stop: { background: "#b8324b" },
  quickPrompts: { margin: "auto", textAlign: "center", maxWidth: 500 },
  quickPromptTitle: { color: "#8e93a3", fontSize: 13, marginBottom: 10 },
  quickPromptList: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  quickPrompt: { border: "1px solid #343947", borderRadius: 9, padding: "9px 11px", background: "#151821", color: "#d9dce6", fontSize: 12 },
  center: { minHeight: "100vh", display: "grid", placeItems: "center", background: "#08090c" },
  login: { width: "min(380px, 90vw)", textAlign: "center", padding: 34, border: "1px solid #292e3b", borderRadius: 20, background: "#11141c" },
  title: { margin: "0 0 8px", fontSize: 34 },
  muted: { color: "#969baa", lineHeight: 1.5 },
  mutedSmall: { color: "#8e93a3", fontSize: 12, marginTop: 4 },
  primary: { width: "100%", border: 0, borderRadius: 10, padding: 13, marginTop: 18, background: "var(--accent)", color: "white", fontWeight: 700 },
  secondary: { width: "100%", border: "1px solid #383d4b", borderRadius: 10, padding: 12, marginTop: 10, background: "transparent", color: "white" },
  authInput: { width: "100%", boxSizing: "border-box", border: "1px solid #383d4b", borderRadius: 10, padding: 12, marginTop: 10, background: "#0d1017", color: "white", outline: "none" },
  authHint: { color: "#8e93a3", fontSize: 12, margin: "8px 0 0", textAlign: "left" },
  notice: { margin: "12px 0 0", padding: "10px 12px", borderRadius: 8, background: "#173b31", color: "#a8f0ce", fontSize: 13, lineHeight: 1.4 },
  textButton: { border: 0, background: "transparent", color: "#a9a5ff", padding: 10, marginTop: 4 },
  authDivider: { color: "#6f7483", fontSize: 12, margin: "12px 0 2px", textTransform: "uppercase", letterSpacing: 1 },
  guestButton: { width: "100%", border: 0, padding: 12, marginTop: 14, background: "transparent", color: "#b9bdc9", textDecoration: "underline" },
  warning: { marginTop: 18, padding: 14, borderRadius: 12, border: "1px solid #806622", background: "#2b2414", color: "#f6e8b7", textAlign: "left", fontSize: 13, lineHeight: 1.45 },
  warningTitle: { display: "block", marginBottom: 6, color: "white" },
  warningActions: { display: "flex", gap: 8, marginTop: 8 },
  cancel: { flex: 1, border: "1px solid #63552d", borderRadius: 10, padding: 12, background: "transparent", color: "#f6e8b7" },
  overlay: { position: "fixed", inset: 0, background: "rgba(0, 0, 0, 0.68)", display: "grid", alignItems: "start", justifyItems: "center", overflowY: "auto", overscrollBehavior: "contain", padding: 20, zIndex: 10 },
  settings: { width: "min(460px, 100%)", maxHeight: "calc(100vh - 40px)", boxSizing: "border-box", overflowY: "auto", overscrollBehavior: "contain", padding: 24, margin: "0 auto", border: "1px solid #343947", borderRadius: 16, background: "#11141c", boxShadow: "0 20px 70px rgba(0,0,0,.45)" },
  appearanceZone: { border: "1px solid #343947", borderRadius: 12, padding: 16, marginBottom: 16, background: "#151821" },
  modelCatalogTitle: { margin: "16px 0 4px", color: "white", fontSize: 13 },
  modelCatalog: { display: "grid", gap: 8, marginTop: 8 },
  modelCatalogRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "9px 10px", border: "1px solid #2f3441", borderRadius: 9, background: "#0d1017" },
  modelCatalogInfo: { display: "grid", gap: 3, minWidth: 0, color: "#d9dce6", fontSize: 12 },
  modelDownloadButton: { flexShrink: 0, border: "1px solid #4b4f61", borderRadius: 7, padding: "7px 9px", background: "#151821", color: "#c8cad3", fontSize: 11 },
  savedPromptActions: { display: "flex", flexShrink: 0, gap: 6 },
  savedPromptDelete: { border: "1px solid #713442", borderRadius: 7, padding: "7px 9px", background: "transparent", color: "#ffbec9", fontSize: 11 },
  toggleRow: { display: "flex", alignItems: "flex-start", gap: 9, marginTop: 12, color: "#d9dce6", fontSize: 13 },
  commandOverlay: { position: "fixed", inset: 0, zIndex: 30, display: "grid", alignItems: "start", justifyItems: "center", paddingTop: "12vh", background: "rgba(4, 5, 10, .76)" },
  commandPalette: { width: "min(620px, calc(100vw - 32px))", maxHeight: "70vh", overflow: "hidden", border: "1px solid #4b4f61", borderRadius: 16, background: "#151821", boxShadow: "0 24px 90px rgba(0,0,0,.6)" },
  commandHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 18px 10px", color: "white" },
  commandHint: { color: "#777d8d", fontSize: 11 },
  commandInput: { width: "calc(100% - 28px)", margin: "0 14px 10px", border: "1px solid #4b4f61", borderRadius: 9, padding: "11px 12px", background: "#0d1017", color: "white", outline: "none" },
  commandList: { maxHeight: "calc(70vh - 110px)", overflowY: "auto", padding: "0 8px 10px" },
  commandItem: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, border: 0, borderRadius: 9, padding: "11px 10px", background: "transparent", color: "white", textAlign: "left" },
  commandArrow: { color: "#817aff", fontSize: 16 },
  commandEmpty: { color: "#8e93a3", padding: "16px 10px", fontSize: 13 },
  settingsHeader: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  settingsTitle: { margin: 0, fontSize: 24 },
  closeButton: { border: 0, background: "transparent", color: "#bfc3cf", fontSize: 26, lineHeight: 1, padding: 4 },
  accountEmail: { margin: "4px 0 22px", color: "white", overflowWrap: "anywhere" },
  profileZone: { border: "1px solid #343947", borderRadius: 12, padding: 16, marginBottom: 16, background: "#151821" },
  profileTitle: { margin: "0 0 4px", color: "white", fontSize: 16 },
  profileButton: { border: 0, borderRadius: 9, padding: 10, background: "var(--accent)", color: "white", fontWeight: 700, marginTop: 10 },
  secondaryButton: { border: "1px solid #4b4f61", borderRadius: 9, padding: 10, background: "transparent", color: "#c8cad3", fontWeight: 700, marginTop: 10 },
  profileNotice: { color: "#a8f0ce", fontSize: 12, margin: "8px 0 0" },
  aiPreferencesZone: { border: "1px solid #343947", borderRadius: 12, padding: 16, marginBottom: 16, background: "#151821" },
  preferencesHelp: { color: "#8e93a3", fontSize: 12, lineHeight: 1.45, margin: "6px 0 10px" },
  preferencesTextarea: { width: "100%", boxSizing: "border-box", resize: "vertical", border: "1px solid #383d4b", borderRadius: 9, padding: 10, background: "#0d1017", color: "white", outline: "none", fontFamily: "inherit", lineHeight: 1.4 },
  temperatureLabel: { display: "flex", justifyContent: "space-between", color: "#d9dce6", fontSize: 12, marginTop: 14 },
  modeRow: { display: "flex", gap: 6, marginTop: 8 },
  modeButton: { flex: 1, border: "1px solid #343947", borderRadius: 7, padding: "7px 5px", background: "transparent", color: "#c8cad3", fontSize: 11 },
  modeButtonActive: { border: "1px solid var(--accent)", background: "color-mix(in srgb, var(--accent) 25%, transparent)", color: "white" },
  temperatureSlider: { width: "100%", accentColor: "var(--accent)", margin: "10px 0 0" },
  voiceSelect: { width: "100%", boxSizing: "border-box", border: "1px solid #383d4b", borderRadius: 9, padding: "9px 10px", marginTop: 8, background: "#0d1017", color: "white" },
  adminZone: { border: "1px solid #3e3a86", borderRadius: 12, padding: 16, marginBottom: 16, background: "#17162b" },
  adminTitle: { margin: "0 0 8px", color: "#c9c5ff", fontSize: 16 },
  adminText: { color: "#b7b3df", fontSize: 13, lineHeight: 1.5 },
  adminActive: { color: "#a8f0ce", fontSize: 13, lineHeight: 1.5 },
  adminButton: { border: 0, borderRadius: 9, padding: 11, background: "var(--accent)", color: "white", fontWeight: 700, marginTop: 10 },
  adminUsersBox: { marginTop: 14, borderTop: "1px solid #3e3a86", paddingTop: 14 },
  adminUsersTitle: { display: "block", color: "white", marginBottom: 4 },
  adminUserRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #2d2a55" },
  adminUserDetails: { display: "flex", flexDirection: "column", gap: 3, minWidth: 0, overflow: "hidden" },
  adminUserEmail: { overflowWrap: "anywhere" },
  currentUserLabel: { color: "#a8f0ce", fontSize: 12, flexShrink: 0 },
  adminDeleteButton: { border: "1px solid #a6465a", borderRadius: 8, padding: "7px 9px", background: "transparent", color: "#ffbec9", flexShrink: 0 },
  adminAnimation: { position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "rgba(8, 7, 28, 0.78)", zIndex: 20 },
  adminAnimationCard: { padding: "34px 44px", border: "1px solid #776cff", borderRadius: 20, background: "#17162b", textAlign: "center", boxShadow: "0 0 70px rgba(101, 92, 246, .5)", animation: "adminCardIn 420ms ease-out" },
  adminCheck: { width: 58, height: 58, display: "grid", placeItems: "center", margin: "0 auto 14px", borderRadius: "50%", background: "var(--accent)", color: "white", fontSize: 32, animation: "adminCheckPop 700ms cubic-bezier(.2, 1.5, .4, 1)" },
  adminAnimationTitle: { margin: 0, color: "white", fontSize: 24 },
  adminAnimationText: { margin: "8px 0 0", color: "#b7b3df" },
  dangerZone: { border: "1px solid #713442", borderRadius: 12, padding: 16, background: "#25151b" },
  dangerTitle: { margin: "0 0 8px", color: "#ffbec9", fontSize: 16 },
  dangerText: { color: "#d8aeb7", fontSize: 13, lineHeight: 1.5 },
  dangerButton: { border: 0, borderRadius: 9, padding: 11, background: "#b8324b", color: "white", fontWeight: 700 },
  empty: { margin: "auto", textAlign: "center", maxWidth: 430 },
  error: { margin: "10px 20px", padding: "10px 12px", borderRadius: 8, background: "#4d1f2a", color: "#ffbec9", fontSize: 13 },
};
