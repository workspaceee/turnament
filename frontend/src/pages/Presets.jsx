import { useEffect, useState } from "react";
import { Plus, Save, Trash2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/common";
import HoldButton from "@/components/HoldButton";
import { useApi } from "@/lib/live";
import { call } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function Presets() {
  const { data: presets, reload } = useApi("/presets", { poll: 0 });
  const [sel, setSel] = useState(null);
  const [f, setF] = useState(null);
  useEffect(() => {
    if (!sel && presets?.length) setSel(presets[0].id);
  }, [presets, sel]);
  useEffect(() => {
    const p = presets?.find((x) => x.id === sel);
    if (p) setF({ ...p });
  }, [sel, presets]);
  const save = async () => {
    const body = { name: f.name, description: f.description || "", commands: f.commands };
    const r = await (f.id ? call("put", `/presets/${f.id}`, body, { success: "Пресет сохранён" }) : call("post", "/presets", body, { success: "Пресет создан" })).catch(() => null);
    if (r) { await reload(); setSel(r.id); }
  };
  const lines = (f?.commands || "").split("\n").filter((l) => l.trim() && !l.trim().startsWith("//")).length;
  return (
    <div className="px-8 py-8 max-w-[1760px]">
      <PageHeader title="Пресеты конфигов" subtitle="Команды по строке, отправляются по RCON по очереди. Переменные: {team1} {team2} {map} {match} {tournament} {bo}. Строки с // — комментарии.">
        <Button onClick={() => { setSel(null); setF({ name: "Новый пресет", description: "", commands: "// команды по строке\nmp_maxrounds 24\n" }); }} data-testid="presets-add-button"><Plus className="h-4 w-4 mr-1.5" /> Пресет</Button>
      </PageHeader>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-4 space-y-2">
          {(presets || []).map((p) => (
            <button key={p.id} onClick={() => setSel(p.id)} data-testid="preset-list-item" className={cn("w-full text-left panel px-4 py-3 transition-colors", sel === p.id ? "border-[hsl(var(--primary))]" : "hover:border-[hsl(var(--ring)/0.35)]")}>
              <div className="font-medium flex items-center gap-2"><SlidersHorizontal className="h-4 w-4 text-[hsl(var(--muted-foreground))]" /> {p.name}</div>
              {p.description && <div className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">{p.description}</div>}
            </button>
          ))}
        </div>
        <div className="col-span-8">
          {f && (
            <div className="panel p-5 space-y-3" data-testid="preset-editor">
              <div className="grid grid-cols-2 gap-3">
                <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Название" data-testid="preset-name-input" />
                <Input value={f.description || ""} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Описание" data-testid="preset-description-input" />
              </div>
              <Textarea value={f.commands} onChange={(e) => setF({ ...f, commands: e.target.value })} rows={22} className="font-mono text-xs leading-5 surface-0" data-testid="preset-commands-textarea" spellCheck={false} />
              <div className="flex items-center justify-between">
                <span className="text-xs text-[hsl(var(--muted-foreground))]">{lines} команд</span>
                <div className="flex gap-2">
                  {f.id && <HoldButton onConfirm={async () => { await call("delete", `/presets/${f.id}`, null, { success: "Пресет удалён" }); setSel(null); setF(null); reload(); }} testId="preset-delete-hold-button"><Trash2 className="h-4 w-4" /> Удалить</HoldButton>}
                  <Button onClick={save} disabled={!f.name?.trim() || !f.commands?.trim()} data-testid="preset-save-button"><Save className="h-4 w-4 mr-1.5" /> Сохранить</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
