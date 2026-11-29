import { Card, Chip } from "@heroui/react";
import { Check, Mail } from "lucide-react";
import KeyLink from "@/components/ui/KeyLink";
import TextLink from "@/components/ui/TextLink";
import "@/styles/ui.css";
import "@/styles/advertise.css";

const EMAIL = "marketing@ninjatype.com";
const HREF = `mailto:${EMAIL}?subject=${encodeURIComponent("Advertising on NinjaType")}`;
const INCLUDE = ["Your brand and website", "What you'd like to promote", "A budget that feels comfortable"];

/** "Smaller budget?" card below the pricing plans: email for a personal, custom offer. Built from the shared kit (/components/). */
export default function BudgetInquiry() {
    return <section id="budget" aria-label="Smaller budget">
        <Card className="adv-inquiry">
            <Card.Header>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <Card.Title>Smaller budget? Email us for a custom offer</Card.Title>
                    <Chip size="sm" variant="soft" color="accent"><Chip.Label>Flexible options</Chip.Label></Chip>
                </div>
                <Card.Description>Include these in your message and we’ll reply personally, usually within a few days.</Card.Description>
            </Card.Header>
            <Card.Content>
                <ul className="adv-checks">{INCLUDE.map(pt => <li key={pt}><Check size={16} aria-hidden="true" />{pt}</li>)}</ul>
            </Card.Content>
            <Card.Footer className="adv-inquiry-footer">
                <KeyLink variant="primary" href={HREF}><Mail size={16} aria-hidden="true" />Email us</KeyLink>
                <TextLink variant="underline" href={HREF}>{EMAIL}</TextLink>
            </Card.Footer>
        </Card>
    </section>;
}
