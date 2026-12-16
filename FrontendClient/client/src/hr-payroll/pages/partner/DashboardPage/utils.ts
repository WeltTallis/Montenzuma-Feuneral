import { generateMonthOptions } from '@hr/utils/dateHelpers';
import { formatCurrency } from '@hr/utils/formatters';

const ALL_VALUE = 'all';

export const monthOptions = [
  { value: ALL_VALUE, label: 'All' },
  ...generateMonthOptions(12).map((o) => ({
    value: o.value,
    label: o.label,
  })),
];

export const formatKES = formatCurrency;
