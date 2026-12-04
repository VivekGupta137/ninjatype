import { useEffect, useRef, useState, type ReactNode } from "react";
import KeyButton from "@/components/ui/KeyButton";
import { fetchAuthConfig, type AuthConfig } from "@/lib/accountApi";

/** Turnstile action per form; must match `CAPTCHA_ACTIONS` in `src/server/account/auth.ts`. */
export type CaptchaAction = "signup" | "reset" | "verify";

interface TurnstileAPI {
    render(container: HTMLElement, options: Record<string, unknown>): string;
    remove(id: string): void;
    reset(id: string): void;
}
/** Typed locally: the multiplayer widget declares a different `window.turnstile` shape. */
const api = () => (window as unknown as { turnstile?: TurnstileAPI }).turnstile;

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
    if (api()) return Promise.resolve();
    loading ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        const fail = () => { script.remove(); loading = null; reject(new Error("Security check could not load.")); };
        const timer = setTimeout(fail, 10_000);
        script.onload = () => { clearTimeout(timer); resolve(); };
        script.onerror = () => { clearTimeout(timer); fail(); };
        document.head.append(script);
    });
    return loading;
}

/** Public auth settings; `undefined` while loading (treat as "not ready"). */
export function useAuthConfig(): AuthConfig | undefined {
    const [config, setConfig] = useState<AuthConfig | undefined>(undefined);
    useEffect(() => { let live = true; void fetchAuthConfig().then(c => { if (live) setConfig(c); }); return () => { live = false; }; }, []);
    return config;
}

/** Turnstile site key: `null` = bot protection off, `undefined` = still loading. */
export function useSignupCaptchaKey(): string | null | undefined {
    return useAuthConfig()?.signupCaptchaSiteKey;
}

/**
 * State for one captcha-protected form. `ready` is false until a token is available (or protection is off);
 * call `consumed()` after every submit, because a token works once.
 */
export function useCaptcha(action: CaptchaAction, enabled = true): { token: string; ready: boolean; consumed: () => void; widget: ReactNode } {
    const key = useSignupCaptchaKey();
    const [token, setToken] = useState("");
    const [attempt, setAttempt] = useState(0);
    const on = enabled && !!key;
    return {
        token,
        ready: !enabled || key === null || (key !== undefined && !!token),
        consumed: () => setAttempt(n => n + 1),
        widget: on ? <SignupCaptcha siteKey={key} attempt={attempt} onToken={setToken} action={action} /> : null,
    };
}

/**
 * Cloudflare Turnstile for account creation and email-sending forms. Calls `onToken("")` whenever the token is missing, expired or consumed.
 * Bump `attempt` after each submit: a token is single-use, so the widget resets for a fresh check.
 */
export default function SignupCaptcha({ siteKey, attempt, onToken, action = "signup" }: { siteKey: string; attempt: number; onToken: (token: string) => void; action?: CaptchaAction }) {
    const box = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);
    const cb = useRef(onToken); cb.current = onToken;
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let cancelled = false, id: string | undefined;
        setFailed(false); cb.current("");
        void loadScript().then(() => {
            if (cancelled || !box.current || !api()) return;
            id = api()!.render(box.current, {
                sitekey: siteKey, action, theme: "auto", appearance: "always", size: "normal",
                callback: (t: string) => { if (!cancelled) cb.current(t); },
                "expired-callback": () => { if (!cancelled) cb.current(""); },
                "error-callback": () => { if (!cancelled) { cb.current(""); setFailed(true); } },
                "timeout-callback": () => { if (!cancelled) cb.current(""); },
            });
            widget.current = id;
        }).catch(() => { if (!cancelled) setFailed(true); });
        return () => {
            cancelled = true;
            if (widget.current === id) widget.current = null;
            if (id) { try { api()?.remove(id); } catch { /* container may already be detached */ } }
        };
    }, [siteKey, action, retry]);

    useEffect(() => {
        cb.current("");
        if (widget.current && api()) { try { api()!.reset(widget.current); } catch { setRetry(n => n + 1); } }
    }, [attempt]);

    return <div className="acct-captcha">
        <div ref={box} />
        {failed && <p className="acct-note" role="alert">The security check could not load. <KeyButton size="sm" variant="ghost" onPress={() => setRetry(n => n + 1)}>Try again</KeyButton></p>}
    </div>;
}
