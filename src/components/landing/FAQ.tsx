import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import type { LandingContent } from "@/lib/landing/types";
import { pickText } from "@/lib/landing/text";
import { BubbleField } from "./aquatic/BubbleField";

export function FAQ({ data, lang }: { data: LandingContent["faq"]; lang: string }) {
  if (!data.enabled || data.items.length === 0) return null;
  return (
    <section className="relative max-w-3xl mx-auto px-6 py-16">
      <div aria-hidden className="absolute inset-y-0 -left-32 w-64 opacity-60 hidden md:block">
        <BubbleField />
      </div>
      <div aria-hidden className="absolute inset-y-0 -right-32 w-64 opacity-60 hidden md:block">
        <BubbleField />
      </div>
      <h2 className="relative text-3xl md:text-4xl font-bold text-center">{pickText(data.title, lang)}</h2>
      <Accordion type="single" collapsible className="relative mt-8">
        {data.items.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger className="text-start">{pickText(item.q, lang)}</AccordionTrigger>
            <AccordionContent>{pickText(item.a, lang)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
