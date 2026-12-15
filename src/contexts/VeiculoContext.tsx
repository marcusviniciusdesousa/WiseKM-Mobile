import { desc } from "drizzle-orm";
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import { db } from "../db/client";
import { Veiculo, veiculos } from "../db/schema";

interface VeiculoContextData {
  listaVeiculos: Veiculo[];
  veiculoAtivo: Veiculo | null;
  carregando: boolean;
  selecionarVeiculo: (id: string) => void;
  recarregarVeiculos: () => Promise<void>;
}

const VeiculoContext = createContext<VeiculoContextData>({
  listaVeiculos: [],
  veiculoAtivo: null,
  carregando: true,
  selecionarVeiculo: () => {},
  recarregarVeiculos: async () => {},
});

export function VeiculoProvider({ children }: { children: React.ReactNode }) {
  const [listaVeiculos, setListaVeiculos] = useState<Veiculo[]>([]);
  const [veiculoAtivoId, setVeiculoAtivoId] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregarVeiculos = useCallback(async () => {
    try {
      const resultado = await db
        .select()
        .from(veiculos)
        .orderBy(desc(veiculos.atualizadoEm));

      setListaVeiculos(resultado);

      if (resultado.length === 0) {
        setVeiculoAtivoId(null);
      } else {
        setVeiculoAtivoId((atualId) => {
          const aindaExiste = resultado.some((v) => v.id === atualId);
          return aindaExiste ? atualId : resultado[0].id;
        });
      }
    } catch (error) {
      console.error("Erro ao carregar veículos:", error);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    recarregarVeiculos();
  }, [recarregarVeiculos]);

  const selecionarVeiculo = useCallback((id: string) => {
    setVeiculoAtivoId(id);
  }, []);

  const veiculoAtivo =
    listaVeiculos.find((v) => v.id === veiculoAtivoId) ??
    listaVeiculos[0] ??
    null;

  return (
    <VeiculoContext.Provider
      value={{
        listaVeiculos,
        veiculoAtivo,
        carregando,
        selecionarVeiculo,
        recarregarVeiculos,
      }}
    >
      {children}
    </VeiculoContext.Provider>
  );
}

export function useVeiculo() {
  return useContext(VeiculoContext);
}