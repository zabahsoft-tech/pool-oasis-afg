import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { LocalizedText } from "@/lib/landing/types";

interface Props {
  label: string;
  value: LocalizedText;
  onChange: (v: LocalizedText) => void;
  multiline?: boolean;
}

export function LocalizedField({ label, value, onChange, multiline }: Props) {
  const safe: LocalizedText = { en: "", fa: "", ps: "", ...((value as Partial<LocalizedText>) || {}) } as LocalizedText;
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">{label}</Label>
      <Tabs defaultValue="en">
        <TabsList className="h-8">
          <TabsTrigger value="en" className="text-xs">EN</TabsTrigger>
          <TabsTrigger value="fa" className="text-xs">FA</TabsTrigger>
          <TabsTrigger value="ps" className="text-xs">PS</TabsTrigger>
        </TabsList>
        {(["en", "fa", "ps"] as const).map((l) => (
          <TabsContent key={l} value={l} className="mt-2">
            {multiline ? (
              <Textarea value={safe[l]} onChange={(e) => onChange({ ...safe, [l]: e.target.value })} dir={l === "en" ? "ltr" : "rtl"} />
            ) : (
              <Input value={safe[l]} onChange={(e) => onChange({ ...safe, [l]: e.target.value })} dir={l === "en" ? "ltr" : "rtl"} />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
