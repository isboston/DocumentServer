/*
 * SPDX-License-Identifier: AGPL-3.0-only
 * SPDX-FileCopyrightText: Euro-Office contributors
 */

import { test, expect } from '@playwright/test';
import { editorApi, openNewEditor } from '../helpers';

// sdkjs/slide/themes/src. allthemesgen silently skips unreadable files.
const THEMES = [
  '01_blank',
  '02_basic',
  '03_classic',
  '04_official',
  '05_green leaf',
  '06_lines',
  '07_office',
  '08_safari',
  '09_dotted',
  '10_corner',
  '11_tort',
  '12_agreement',
  '13_alliance',
  '14_alphabet',
  '15_central accent',
  '16_crystalline',
  '17_development',
  '18_fluorite',
  '19_galaxy',
  '20_geometry',
  '21_gradient echo',
  '22_leisurely',
  '23_luminescentia',
  '24_memory book',
  '25_nexus',
  '26_prisma',
  '27_retro game',
  '28_shades of aurora',
  '29_silent flow',
  '30_spaces and faces',
  '31_the project',
  '32_the strategy',
  '33_thesis',
  '34_urban',
  '35_watercolor light',
  '36_wild nature',
];

test(
  'Presentation editor lists all built-in themes',
  { tag: ['@presentation', '@regression'] },
  async ({ page }) => {
    const { editorPage } = await openNewEditor(page, 'a.try-editor.slide', /\.pptx/);
    const themes = await editorApi(editorPage, () => {
      const w = window as unknown as { AscCommon: { g_defaultThemes: string[] } };
      return w.AscCommon.g_defaultThemes;
    });

    const missing = THEMES.filter((name) => !themes.includes(name));
    expect(missing, 'Missing themes').toEqual([]);
    expect(themes).toHaveLength(THEMES.length);
  },
);
