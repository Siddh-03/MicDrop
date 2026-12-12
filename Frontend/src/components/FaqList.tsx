import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { Faq } from "@/lib/faq";

const FaqList = ({ items }: { items: Faq[] }) => (
  <Accordion type="single" collapsible className="w-full border-t">
    {items.map((faq, index) => (
      <AccordionItem key={faq.question} value={`item-${index}`}>
        <AccordionTrigger className="py-5 text-left text-base font-semibold hover:no-underline sm:text-lg">
          {faq.question}
        </AccordionTrigger>
        <AccordionContent className="max-w-prose text-base text-muted-foreground">
          {faq.answer}
        </AccordionContent>
      </AccordionItem>
    ))}
  </Accordion>
);

export default FaqList;
