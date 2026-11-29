import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import ProfileAvatar from "@/components/account/ProfileAvatar";
import { ProBadge } from "@/components/ui/ProBadge";
import { Megaphone } from "lucide-react";
import { Hint } from "@/components/ui/InfoTip";
import { $account, refreshAccount } from "@/store/account";
import { DEFAULT_PROFILE_AVATAR, loadProfileAvatar, type ProfileAvatar as AvatarChoice } from "@/lib/profileAvatar";
import "@/styles/navbar.css";

/**
 * Signed-in profile picture for the top row, in place of the "Pro" link.
 * Advertisers get an "ADVERTISER" pill (a separate account type from Pro); Pro members get the "★ PRO" pill; free members get an "Upgrade" pill below it.
 * Renders nothing until the account is known to be signed in (the server and first paint show the Pro link).
 */
export default function NavProfile({ currentPath }: { currentPath: string }) {
    const account = useStore($account);
    const userId = account.status === "in" ? account.user.id : null;
    const [avatar, setAvatar] = useState<AvatarChoice>(DEFAULT_PROFILE_AVATAR);
    useEffect(() => { if ($account.get().status === "loading") void refreshAccount(); }, []);
    useEffect(() => { if (userId) setAvatar(loadProfileAvatar(userId)); }, [userId]);
    if (account.status !== "in") return null;

    const { user, pro, advertiser } = account;
    const onAccount = currentPath.startsWith("/account/");
    const label = advertiser ? `Your account (${user.name}, Advertiser)` : pro ? `Your account (${user.name}, Pro)` : `Your account (${user.name})`;
    return (
        <span className="navbar-profile">
            <Hint text={user.name}>
                <a href="/account/" className="navbar-profile-link" aria-label={label} aria-current={onAccount ? "page" : undefined} data-active={onAccount}>
                    <ProfileAvatar username={user.id} style={avatar.style} variant={avatar.variant} initial={(user.name.trim()[0] || user.email[0] || "?").toUpperCase()} size={44} />
                </a>
            </Hint>
            {advertiser ? <a href="/account/#advertiser-orders" className="pro-pill pro-pill--advertiser navbar-profile-pill" aria-label="Advertiser account"><Megaphone size={9} aria-hidden="true" />ADVERTISER</a> : pro ? <ProBadge className="navbar-profile-pill" /> : <a href="/pro/" className="pro-pill navbar-profile-pill" aria-label="Upgrade to Pro">Upgrade</a>}
        </span>
    );
}
