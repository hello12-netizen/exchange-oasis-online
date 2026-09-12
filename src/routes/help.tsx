import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help centre — Tick Trade" },
      {
        name: "description",
        content:
          "Answers about Tick Trade contracts, deposits with M-Pesa and USDT, withdrawals, payouts and account security.",
      },
      { property: "og:title", content: "Tick Trade help centre" },
      { property: "og:description", content: "Common questions about trading, deposits and payouts." },
    ],
  }),
  component: HelpPage,
});

const FAQ = [
  {
    q: "How does a tick contract work?",
    a: "You pick a market, a contract type and a stake. The contract settles on the next tick of the market, and your payout is credited immediately if your prediction was correct.",
  },
  {
    q: "What is the difference between the demo and real account?",
    a: "Every new account starts with $10,000 of demo funds so you can practise risk-free. The real account only holds money you have deposited and profits you have made.",
  },
  {
    q: "How long do deposits take?",
    a: "M-Pesa and USDT deposits are usually confirmed within minutes. Card deposits can take longer depending on your bank. Each request gets a reference code you can track in History.",
  },
  {
    q: "When can I withdraw?",
    a: "Any time your real balance covers the amount. The amount is held while the payout is reviewed, then sent to the M-Pesa number, wallet address or card you provided.",
  },
  {
    q: "How are payouts calculated?",
    a: "Each contract type has a fixed probability. The payout is the inverse of that probability, less a small trading margin, so lower-probability predictions pay more.",
  },
  {
    q: "Is my account secure?",
    a: "Balances and trades are stored server-side and are never editable from the browser. Sign in is protected by your password or your Google account.",
  },
];

function HelpPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-2xl px-5 py-12">
        <Link to="/" className="text-sm text-muted-foreground">
          ← Back home
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Help centre</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Everything you need to know about trading, funding and cashing out.
        </p>

        <Accordion type="single" collapsible className="mt-8">
          {FAQ.map((item) => (
            <AccordionItem key={item.q} value={item.q}>
              <AccordionTrigger className="text-left">{item.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </div>
  );
}
