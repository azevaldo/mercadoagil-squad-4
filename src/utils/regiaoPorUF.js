export const ufsPorRegiao = {
  Norte: ['AC', 'AP', 'AM', 'PA', 'RO', 'RR', 'TO'],
  Nordeste: ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE'],
  'Centro-Oeste': ['DF', 'GO', 'MT', 'MS'],
  Sudeste: ['ES', 'MG', 'RJ', 'SP'],
  Sul: ['PR', 'RS', 'SC'],
};

export const ufsValidas = Object.values(ufsPorRegiao).flat();

export function regiaoPorUF(uf) {
  if (typeof uf !== 'string') {
    return null;
  }

  const ufNormalizada = uf.trim().toUpperCase();

  return (
    Object.keys(ufsPorRegiao).find((regiao) =>
      ufsPorRegiao[regiao].includes(ufNormalizada),
    ) ?? null
  );
}
