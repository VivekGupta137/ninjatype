import { useEffect, useRef, useState } from "react";
import { fetchSignupCaptchaKey } from "@/lib/accountApi";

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

/** Whether sign-up needs a Turnstile token. `null` while the config loads (treat as "not ready"). */
export function useSignupCaptchaKey(): string | null | undefined {
    const [key, setKey] = useState<string | null | undefined>(undefined);
    useEffect(() => { let live = true; void fetchSignupCaptchaKey().then(k => { if (live) setKey(k); }); return () => { live = false; }; }, []);
    return key;
}

/**
 * Cloudflare Turnstile for account creation. Calls `onToken("")` whenever the token is missing, expired or consumed.
 * Bump `attempt` after each submit: a token is single-use, so the widget resets for a fresh check.
 */
export default function SignupCaptcha({ siteKey, attempt, onToken, action = "signup" }: { siteKey: string; attempt: number; onToken: (token: string) => void; action?: "signup" }) {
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
                sitekey: siteKey, action, theme: "auto", appearance: "interaction-only", size: "flexible",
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
        {failed && <p className="acct-note" role="alert">The security check could not load. <button type="button" className="acct-captcha-retry" onClick={() => setRetry(n => n + 1)}>Try again</button></p>}
    </div>;
}
