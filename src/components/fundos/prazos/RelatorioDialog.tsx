import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RelatorioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The cycle on screen ("YYYY-MM"): the period starts and ends on it by default. */
  ciclo: string;
  busy: boolean;
  onExport: (de: string, ate: string) => void;
}

/** Asks the period of the Excel report: a first and a last month, inclusive. */
export function RelatorioDialog({ open, onOpenChange, ciclo, busy, onExport }: RelatorioDialogProps) {
  const [de, setDe] = useState(ciclo);
  const [ate, setAte] = useState(ciclo);

  useEffect(() => {
    if (open) {
      setDe(ciclo);
      setAte(ciclo);
    }
  }, [open, ciclo]);

  const invertido = de !== "" && ate !== "" && de > ate;
  const valido = de !== "" && ate !== "" && !invertido;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Exportar para Excel</DialogTitle>
          <DialogDescription>
            Uma linha por prazo do período, com a situação, quem concluiu ou marcou como não
            cumprida e quando, e as notas.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="relatorio-de">De</Label>
            <Input id="relatorio-de" type="month" value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="relatorio-ate">Até</Label>
            <Input id="relatorio-ate" type="month" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
        </div>
        {invertido && <p className="text-[12px] text-destructive">O período começa depois de terminar.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!valido || busy} onClick={() => onExport(de, ate)}>
            {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Exportar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
