import { ADVOCATES_PART_1 } from './advocates_part1';
import { ADVOCATES_PART_2 } from './advocates_part2';
import { ADVOCATES_PART_3 } from './advocates_part3';
import { ADVOCATES_PART_4 } from './advocates_part4';
import type { Advocate } from './types';

export type { Advocate };

export const ADVOCATES: Advocate[] = [
  ...ADVOCATES_PART_1,
  ...ADVOCATES_PART_2,
  ...ADVOCATES_PART_3,
  ...ADVOCATES_PART_4,
];

export const TOTAL_ADVOCATES = ADVOCATES.length;
export const ADVOCATES_WITH_PHONE = ADVOCATES.filter((a) => a.phone.trim().length > 0).length;
export const ADVOCATES_WITHOUT_PHONE = TOTAL_ADVOCATES - ADVOCATES_WITH_PHONE;
