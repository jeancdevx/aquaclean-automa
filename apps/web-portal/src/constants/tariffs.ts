export type ServiceModality = 'normal' | 'expres'

export interface GarmentTariff {
  codigo: string
  nombre: string
  precioUnitario: number
  unidad: 'kg' | 'und'
  unidadLabel: string
  delicado: boolean
}

export const TARIFF_CATALOG: GarmentTariff[] = [
  {
    codigo: 'LAV_KG',
    nombre: 'Lavado, secado y doblado al peso',
    precioUnitario: 5.5,
    unidad: 'kg',
    unidadLabel: 'kg',
    delicado: false
  },
  {
    codigo: 'PLAN_CAM',
    nombre: 'Planchado de camisa o blusa',
    precioUnitario: 4.0,
    unidad: 'und',
    unidadLabel: 'prenda',
    delicado: false
  },
  {
    codigo: 'LAV_SECO',
    nombre: 'Lavado en seco (seda, lana o terno)',
    precioUnitario: 18.0,
    unidad: 'und',
    unidadLabel: 'prenda',
    delicado: true
  },
  {
    codigo: 'EDREDON',
    nombre: 'Lavado de edredón o cubrecama',
    precioUnitario: 25.0,
    unidad: 'und',
    unidadLabel: 'prenda',
    delicado: false
  },
  {
    codigo: 'DESMANCHADO',
    nombre: 'Pretratamiento desmanchado intenso',
    precioUnitario: 8.0,
    unidad: 'und',
    unidadLabel: 'prenda',
    delicado: true
  }
]

export const EXPRES_SURCHARGE_RATE = 0.4

export const MIN_WEIGHT_KG = 1.0
