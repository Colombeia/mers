export interface Bank {
  code: string;
  name: string;
  value: string;
}

export const VENEZUELAN_BANKS: Bank[] = [
  { code: "0102", name: "BANCO DE VENEZUELA", value: "banco_venezuela" },
  { code: "0156", name: "100% BANCO", value: "100_banco" },
  { code: "0172", name: "BANCAMIGA BANCO UNIVERSAL, C.A.", value: "bancamiga" },
  { code: "0114", name: "BANCARIBE", value: "bancaribe" },
  { code: "0171", name: "BANCO ACTIVO", value: "banco_activo" },
  { code: "0128", name: "BANCO CARONÍ", value: "banco_caroni" },
  { code: "0163", name: "BANCO DEL TESORO", value: "banco_tesoro" },
  { code: "0175", name: "BANCO DIGITAL DE LOS TRABAJADORES, BANCO UNIVERSAL", value: "banco_digital_trabajadores" },
  { code: "0115", name: "BANCO EXTERIOR", value: "banco_exterior" },
  { code: "0151", name: "BANCO FONDO COMÚN", value: "banco_fondo_comun" },
  { code: "0105", name: "BANCO MERCANTIL", value: "banco_mercantil" },
  { code: "0191", name: "BANCO NACIONAL DE CREDITO", value: "banco_nacional_credito" },
  { code: "0138", name: "BANCO PLAZA", value: "banco_plaza" },
  { code: "0137", name: "BANCO SOFITASA", value: "banco_sofitasa" },
  { code: "0104", name: "BANCO VENEZOLANO DE CREDITO", value: "banco_venezolano_credito" },
  { code: "0168", name: "BANCRECER", value: "bancrecer" },
  { code: "0134", name: "BANESCO", value: "banesco" },
  { code: "0177", name: "BANFANB", value: "banfanb" },
  { code: "0146", name: "BANGENTE", value: "bangente" },
  { code: "0174", name: "BANPLUS", value: "banplus" },
  { code: "0108", name: "BBVA PROVINCIAL", value: "bbva_provincial" },
  { code: "0157", name: "DELSUR BANCO UNIVERSAL", value: "delsur" },
  { code: "0601", name: "INSTITUTO MUNICIPAL DE CREDITO POPULAR", value: "imcp" },
  { code: "0178", name: "N58 BANCO DIGITAL BANCO MICROFINANCIERO SA", value: "n58_banco_digital" },
  { code: "0169", name: "R4 BANCO MICROFINANCIERO C.A.", value: "r4_banco_microfinanciero" },
];

export const getBankName = (value: string): string => {
  const bank = VENEZUELAN_BANKS.find((b) => b.value === value);
  return bank ? `${bank.name} (${bank.code})` : value;
};
