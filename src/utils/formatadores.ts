export function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatarKm(km: number): string {
  return `${Math.round(km).toLocaleString("pt-BR")} km`;
}

export function labelTipoVeiculo(tipo: string): string {
  switch (tipo) {
    case "CARRO":
      return "Carro";
    case "MOTO":
      return "Moto";
    case "CAMINHAO":
      return "Caminhão";
    default:
      return tipo;
  }
}

export function labelPerfilCusto(perfil: string): string {
  switch (perfil) {
    case "POPULAR":
      return "Popular / Baixo Custo";
    case "MEDIO":
      return "Médio Custo";
    case "ALTO_CUSTO":
      return "Alto Custo / Premium";
    case "UTILITARIO":
      return "Utilitário / Trabalho";
    case "PERSONALIZADO":
      return "Personalizado";
    default:
      return perfil;
  }
}