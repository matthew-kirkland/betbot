import { ValueTransformer } from 'typeorm';

// pg returns NUMERIC columns as strings ("2.100"); this converts them to numbers on read.
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value == null ? value : parseFloat(value)),
};
