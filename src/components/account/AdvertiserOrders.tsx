import { useEffect, useState } from "react";
import { Card, Chip } from "@heroui/react";
import KeyButton from "@/components/ui/KeyButton";
import KeyLink from "@/components/ui/KeyLink";
import { fetchOrders, type AdvertiserRecord } from "@/lib/accountApi";
import { EDITABLE } from "@/lib/advertiserForm";

const STATUS = {
    pending_payment: { label: "Awaiting payment", color: "warning" },
    paid: { label: "Private preview · not submitted", color: "accent" },
    changes_requested: { label: "Changes requested", color: "warning" },
    submitted: { label: "Submitted for review", color: "accent" },
    active: { label: "Published", color: "success" },
    rejected: { label: "Declined", color: "danger" },
} as const;

export function AdvertiserOrderCard({ order }: { order: AdvertiserRecord }) {
    const status = STATUS[order.status];
    const canEdit = EDITABLE.includes(order.status) && !(order.status === "pending_payment" && order.checkoutLocked);
    const product = order.kind === "review" ? "Sponsored blog review" : "Sponsorship";
    const fields = [
        ["Brand name", order.brand],
        ["Logo URL", order.logoUrl],
        ["Official website URL", order.websiteUrl],
        [order.kind === "review" ? "Product or working sample URL" : "Dedicated landing-page URL", order.landingUrl],
        ["Short description", order.description],
        ["Contact email", order.contactEmail],
    ];

    return <Card render={props => <article {...props} />} className="acct-card acct-advertiser-card">
        <header className="acct-head acct-advertiser-card-head">
            <h3>{product}</h3>
            <Chip size="sm" variant="soft" color={status.color}><Chip.Label>{status.label}</Chip.Label></Chip>
        </header>
        <dl className="acct-advertiser-details">
            {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <footer className="acct-advertiser-card-foot">
            {order.status === "changes_requested" && order.reviewNote && <p className="acct-note"><strong>Reviewer note:</strong> {order.reviewNote}</p>}
            {order.status === "submitted" && <p className="acct-note">These details are locked while our team reviews them.</p>}
            <KeyLink href={`/advertise/?manage=${order.kind}${canEdit ? "&edit=1" : ""}`} aria-label={`${canEdit ? "Update details" : "View order"}: ${product}`}>
                {canEdit ? "Update details" : "View order"}
            </KeyLink>
        </footer>
    </Card>;
}

export default function AdvertiserOrders() {
    const [orders, setOrders] = useState<AdvertiserRecord[] | null>(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (window.location.hash === "#advertiser-orders") document.getElementById("advertiser-orders")?.scrollIntoView();
    }, []);

    useEffect(() => {
        let current = true;
        void fetchOrders().then(result => { if (current) setOrders(result); }, () => { if (current) setError(true); });
        return () => { current = false; };
    }, [attempt]);

    return <section id="advertiser-orders" className="acct-stack acct-advertiser" aria-labelledby="acct-advertiser-title">
        <div>
            <h2 id="acct-advertiser-title">Advertiser details</h2>
            <p className="acct-note">View the information you saved or sent for review for each order.</p>
        </div>
        {error ? <div>
            <p className="acct-note" role="alert">Could not load your advertiser details.</p>
            <KeyButton onPress={() => { setError(false); setAttempt(n => n + 1); }}>Try again</KeyButton>
        </div> : orders === null ? <p className="acct-note" role="status">Loading advertiser details…</p>
            : orders.length === 0 ? <Card className="acct-card">
                <p className="acct-note">You haven’t saved any advertiser details yet.</p>
                <div className="acct-actions"><KeyLink href="/advertise/">See advertising options</KeyLink></div>
            </Card> : orders.map(order => <AdvertiserOrderCard key={order.kind} order={order} />)}
    </section>;
}
