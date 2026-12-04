import type { ReactNode } from "react";
import type { Config } from "@/store/config";
import SolarProgrammingBroken from "~icons/solar/programming-broken";
import MdiEmojiLolOutline from "~icons/mdi/emoji-lol-outline";
import ArcticonsMotive from "~icons/arcticons/motive";

/** Quote sets offered in the practice toolbar and the test settings dialog. */
export const QUOTE_SETS: { value: Config["quotes"]; en: string; de: string; icon: ReactNode }[] = [
    { value: "motivational-quotes", en: "Motivate", de: "Motivation", icon: <ArcticonsMotive /> },
    { value: "programming-quotes", en: "Coders", de: "Code", icon: <SolarProgrammingBroken /> },
    { value: "funny-quotes", en: "Funny", de: "Witzig", icon: <MdiEmojiLolOutline /> },
];
