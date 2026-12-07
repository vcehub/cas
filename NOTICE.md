# Notices

## This calculator

Copyright (C) 2026 VCE Hub.

Everything in this repository is licensed under the GNU General Public License, version 3 or later (`LICENSE`), except where a file says otherwise. This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.

## Axiom

`features/cas/engine/domain.ts` and `features/cas/engine/eval-domain.ts`, and parts of `canonical.ts`, `evaluate.ts`, `translate.ts`, `format.ts` and `decimal.ts` in the same folder, come from Axiom, https://github.com/notnooob/axiom (Copyright (C) 2026 the Axiom contributors), under the GNU General Public License, version 3 or later: the `domain()` command, the forms answers are written in, and how Float n shows a decimal below 1. Axiom is itself derived from this calculator. Changed here in December 2026: those forms apply to the first calculator only (`engine/forms.ts`), `domain()` keeps a root under a whole power and writes a point left out that has a parameter in it as two intervals, and `1-(cos(x))^2` is left as it is.

## Giac

Giac, by Bernard Parisse and Renée De Graeve, Institut Fourier, Université Grenoble Alpes. GNU General Public License, version 3 or later. The build the calculator loads (`giacwasm.js`, giac 1.9.0-996) is not stored in this repository; its source is attached to the `giac-1.9.0` release, and `public/cas/giac/SOURCE.md` records where it came from. Giac's source lists the libraries it includes and their licences.

## Used by the calculator, under their own licences

- React, Next.js, Radix UI, clsx, tailwind-merge, Supabase JS: MIT
- class-variance-authority: Apache 2.0
- Lucide icons: ISC
- STIX Two Text (the maths font, loaded from Google Fonts): SIL Open Font License 1.1
- Roboto Condensed (the second layout's screen font, `features/cas/classpad/skin/fonts/web/`, licence beside it): SIL Open Font License 1.1

## Trademarks

TI-Nspire is a trademark of Texas Instruments. ClassPad is a trademark of Casio Computer Co., Ltd. VCE Hub is not affiliated with Texas Instruments or Casio. VCE is a registered trademark of the VCAA, which does not endorse this calculator.
