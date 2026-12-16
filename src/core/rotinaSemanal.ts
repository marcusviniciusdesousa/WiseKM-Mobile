import { expoDb } from "../db/client";

export interface DiaRotina {
  diaSemana: number; // 0 = Seg, 1 = Ter, 2 = Qua, 3 = Qui, 4 = Sex, 5 = Sáb, 6 = Dom
  sigla: string;
  nomeCompleto: string;
  km: number;
  descricao: string;
}

export const DIAS_SEMANA_PADRAO: Omit<DiaRotina, "km" | "descricao">[] = [
  { diaSemana: 0, sigla: "Seg", nomeCompleto: "Segunda-feira" },
  { diaSemana: 1, sigla: "Ter", nomeCompleto: "Terça-feira" },
  { diaSemana: 2, sigla: "Qua", nomeCompleto: "Quarta-feira" },
  { diaSemana: 3, sigla: "Qui", nomeCompleto: "Quinta-feira" },
  { diaSemana: 4, sigla: "Sex", nomeCompleto: "Sexta-feira" },
  { diaSemana: 5, sigla: "Sáb", nomeCompleto: "Sábado" },
  { diaSemana: 6, sigla: "Dom", nomeCompleto: "Domingo" },
];

// Cria tabela local para armazenar a rotina semanal personalizada de cada veículo
expoDb.execSync(`
  CREATE TABLE IF NOT EXISTS rotina_semanal (
    veiculo_id TEXT NOT NULL,
    dia_semana INTEGER NOT NULL,
    km REAL NOT NULL DEFAULT 0,
    descricao TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (veiculo_id, dia_semana)
  );
`);

export function carregarRotinaVeiculo(veiculoId: string): DiaRotina[] {
  const rows = expoDb.getAllSync<{
    dia_semana: number;
    km: number;
    descricao: string;
  }>(
    "SELECT dia_semana, km, descricao FROM rotina_semanal WHERE veiculo_id = ?",
    [veiculoId]
  );

  const mapa = new Map<number, { km: number; descricao: string }>();
  rows.forEach((r) =>
    mapa.set(r.dia_semana, { km: r.km ?? 0, descricao: r.descricao ?? "" })
  );

  return DIAS_SEMANA_PADRAO.map((d) => ({
    ...d,
    km: mapa.get(d.diaSemana)?.km ?? 0,
    descricao: mapa.get(d.diaSemana)?.descricao ?? "",
  }));
}

export function salvarRotinaVeiculo(
  veiculoId: string,
  dias: DiaRotina[]
): void {
  dias.forEach((d) => {
    expoDb.runSync(
      `INSERT OR REPLACE INTO rotina_semanal (veiculo_id, dia_semana, km, descricao)
       VALUES (?, ?, ?, ?)`,
      [veiculoId, d.diaSemana, Math.max(0, d.km), d.descricao.trim()]
    );
  });
}

export interface ResumoRotinaSemanal {
  kmSemanal: number;
  kmDiarioMedio: number;
  kmMensalProjetado: number;
  kmAnualProjetado: number;
  diasAtivos: number;
}

export function calcularResumoRotina(dias: DiaRotina[]): ResumoRotinaSemanal {
  const kmSemanal = dias.reduce((acc, d) => acc + Math.max(0, d.km), 0);
  const diasAtivos = dias.filter((d) => d.km > 0).length;

  return {
    kmSemanal,
    kmDiarioMedio: kmSemanal / 7,
    kmMensalProjetado: kmSemanal * (30 / 7),
    kmAnualProjetado: kmSemanal * (365 / 7),
    diasAtivos,
  };
}
