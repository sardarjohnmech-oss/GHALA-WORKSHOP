export type CertKey = 'tpi' | 'mpi' | 'c1' | 'c2';

export type CertStatus = 'exp' | 'soon' | 'ok' | 'none';

export type SortKey = 'sl' | 'exp' | 'loc';

export type ExpiryWindow = 30 | 60 | 90;

export interface EquipmentRecord {
  sl: string;
  no: string;
  desc: string;
  loc: string;
  tpi: string | null;
  mpi: string | null;
  c1: string | null;
  c2: string | null;
  qr: string;
  link: string;
}

export interface CertEvaluation {
  key: CertKey;
  label: string;
  date: string;
  days: number;
  status: Exclude<CertStatus, 'none'>;
}

export interface EvaluatedEquipment {
  item: EquipmentRecord;
  index: number;
  searchKey: string;
  certs: CertEvaluation[];
  allCerts: CertEvaluation[];
  status: CertStatus;
  minDays: number;
}

export interface FilterState {
  q: string;
  status: '' | Exclude<CertStatus, 'none'>;
  cert: '' | CertKey;
  loc: string;
  sort: SortKey;
}
