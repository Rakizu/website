// SPDX-License-Identifier: MIT

import { MESSAGES_EN } from './messages-en';
import { MESSAGES_ID } from './messages-id';
import type { ExcatLocale, ExcatMessages } from './types';

export const EXCAT_LOCALES: readonly ExcatLocale[] = ['id', 'en'];

export function isExcatLocale(val: unknown): val is ExcatLocale {
  return val === 'id' || val === 'en';
}

export function getExcatMessages(locale: ExcatLocale): ExcatMessages {
  return locale === 'en' ? MESSAGES_EN : MESSAGES_ID;
}

export type { ExcatDockTabId, ExcatLocale, ExcatMessages } from './types';
